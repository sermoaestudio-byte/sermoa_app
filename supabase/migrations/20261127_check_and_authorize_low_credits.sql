-- Migración: RPC para validación y autorización segura del aviso de créditos bajos (Corregido con credits_used)
-- Proyecto: Sermoa App
-- Paso 2: Automatización de créditos bajos tras reserva exitosa

CREATE OR REPLACE FUNCTION public.check_and_authorize_low_credits_alert(
    p_booking_id UUID,
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_auth_id UUID;
    v_caller_role VARCHAR(50);
    v_caller_studio_id UUID;
    v_student profiles%ROWTYPE;
    v_booking bookings%ROWTYPE;
    v_class classes%ROWTYPE;
    v_last_purchase pack_purchases%ROWTYPE;
    v_last_payment payments%ROWTYPE;
    v_pack credit_packs%ROWTYPE;
    v_purchase_effective_date TIMESTAMPTZ;
    v_payment_effective_date TIMESTAMPTZ;
    v_cycle_id TEXT;
    v_idempotency_key VARCHAR(120);
    v_pack_name VARCHAR(255);
BEGIN
    -- 1. Identificación del llamante autenticado en Supabase Auth
    v_caller_auth_id := auth.uid();
    IF v_caller_auth_id IS NULL THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'unauthenticated');
    END IF;

    -- Obtener perfil del llamante con comprobación estricta
    SELECT role, studio_id INTO v_caller_role, v_caller_studio_id
    FROM public.profiles
    WHERE auth_user_id = v_caller_auth_id;

    IF v_caller_role IS NULL OR v_caller_studio_id IS NULL THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'caller_profile_not_found');
    END IF;

    -- 2. Validación de permisos y pertenencia al estudio (comparación segura contra NULL)
    SELECT * INTO v_student
    FROM public.profiles
    WHERE id = p_student_id;

    IF v_student.id IS NULL OR v_student.studio_id IS NULL THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'student_not_found');
    END IF;

    -- Solo el propio alumno o un admin del mismo estudio
    IF v_caller_role IS DISTINCT FROM 'admin' AND v_student.auth_user_id IS DISTINCT FROM v_caller_auth_id THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'unauthorized_access_to_student');
    END IF;

    IF v_student.studio_id IS DISTINCT FROM v_caller_studio_id THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'different_studio');
    END IF;

    -- 3. Verificación de la reserva en base de datos
    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND student_id = p_student_id;

    IF v_booking.id IS NULL THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'booking_not_found');
    END IF;

    -- Estado estrictamente 'confirmed'
    IF v_booking.status IS DISTINCT FROM 'confirmed' THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'booking_not_confirmed');
    END IF;

    -- Descartar reservas que no consumen créditos utilizando la columna real credits_used
    IF v_booking.credits_used IS NOT NULL AND v_booking.credits_used <= 0 THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'credits_not_used');
    END IF;

    -- Verificar que la reserva pertenezca a una clase del mismo estudio
    SELECT * INTO v_class
    FROM public.classes
    WHERE id = v_booking.class_id;

    IF v_class.id IS NULL OR v_class.studio_id IS DISTINCT FROM v_student.studio_id THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'class_studio_mismatch');
    END IF;

    -- Verificar que la reserva sea reciente (creada en los últimos 30 minutos)
    IF v_booking.created_at IS NULL OR v_booking.created_at < (NOW() - INTERVAL '30 minutes') THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'booking_not_recent');
    END IF;

    -- 4. Verificación del saldo persistido en el servidor
    -- El saldo debe existir y estar en el rango 0..2
    IF v_student.credits_balance IS NULL OR v_student.credits_balance < 0 OR v_student.credits_balance > 2 THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'credits_above_threshold_or_invalid', 'balance', v_student.credits_balance);
    END IF;

    -- 5. Verificación de consentimiento vigente
    IF v_student.whatsapp_notifications_enabled IS NOT TRUE 
       OR v_student.whatsapp_consent_at IS NULL 
       OR (v_student.whatsapp_revoked_at IS NOT NULL AND v_student.whatsapp_consent_at <= v_student.whatsapp_revoked_at) THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'no_active_consent');
    END IF;

    -- 6. Obtención y desduplicación del ciclo de compra acreditado
    -- Vía A: Compras online (Mercado Pago)
    SELECT * INTO v_last_purchase
    FROM public.pack_purchases
    WHERE user_id = p_student_id AND status = 'paid' AND studio_id = v_student.studio_id
    ORDER BY COALESCE(paid_at, created_at) DESC
    LIMIT 1;

    -- Vía B: Pagos / compras manuales por administración (excluyendo pagos generados por MP)
    SELECT * INTO v_last_payment
    FROM public.payments
    WHERE student_id = p_student_id 
      AND payment_type = 'income' 
      AND status = 'completed' 
      AND pack_id IS NOT NULL 
      AND studio_id = v_student.studio_id
      AND payment_method IS DISTINCT FROM 'mercadopago'
    ORDER BY created_at DESC
    LIMIT 1;

    v_purchase_effective_date := CASE WHEN v_last_purchase.id IS NOT NULL THEN COALESCE(v_last_purchase.paid_at, v_last_purchase.created_at) ELSE NULL END;
    v_payment_effective_date := CASE WHEN v_last_payment.id IS NOT NULL THEN v_last_payment.created_at ELSE NULL END;

    IF v_purchase_effective_date IS NOT NULL AND (v_payment_effective_date IS NULL OR v_purchase_effective_date >= v_payment_effective_date) THEN
        v_cycle_id := 'mp_' || v_last_purchase.id::text;
        SELECT * INTO v_pack FROM public.credit_packs WHERE id = v_last_purchase.pack_id;
    ELSIF v_payment_effective_date IS NOT NULL THEN
        v_cycle_id := 'pay_' || v_last_payment.id::text;
        SELECT * INTO v_pack FROM public.credit_packs WHERE id = v_last_payment.pack_id;
    ELSE
        RETURN jsonb_build_object('authorized', false, 'reason', 'no_accredited_purchase_cycle');
    END IF;

    -- Detección de pase libre / ilimitado en el modelo real
    IF v_pack.id IS NOT NULL AND (v_pack.credits_count IS NULL OR v_pack.credits_count >= 999) THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'unlimited_plan_excluded');
    END IF;

    v_pack_name := COALESCE(v_pack.name, 'tu pack de clases');

    -- 7. Clave única de idempotencia por ciclo de compra del alumno
    v_idempotency_key := 'low_credits_' || p_student_id || '_purchase_' || v_cycle_id;

    -- Comprobar si ya existe un intento registrado para este ciclo en whatsapp_logs
    IF EXISTS (
        SELECT 1 FROM public.whatsapp_logs 
        WHERE idempotency_key = v_idempotency_key
    ) THEN
        RETURN jsonb_build_object('authorized', false, 'reason', 'already_notified_for_this_cycle');
    END IF;

    -- 8. Respuesta autorizada con los datos auditados en el servidor
    RETURN jsonb_build_object(
        'authorized', true,
        'student_id', p_student_id,
        'student_first_name', COALESCE(v_student.first_name, 'Alumno'),
        'remaining_credits', v_student.credits_balance,
        'pack_name', v_pack_name,
        'idempotency_key', v_idempotency_key
    );
END;
$$;

-- Permisos de ejecución: Solo authenticated (con validación interna auth.uid())
REVOKE ALL ON FUNCTION public.check_and_authorize_low_credits_alert(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_and_authorize_low_credits_alert(UUID, UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.check_and_authorize_low_credits_alert(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_authorize_low_credits_alert(UUID, UUID) TO service_role;
