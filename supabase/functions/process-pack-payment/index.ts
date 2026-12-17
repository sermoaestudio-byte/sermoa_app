import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

const STATUS_DETAIL_MESSAGES: Record<string, string> = {
  accredited: '¡Listo! Se acreditó tu pago.',
  pending_contingency: 'Estamos procesando tu pago. En cuanto Mercado Pago lo apruebe, tus créditos se activarán automáticamente.',
  pending_review_manual: 'Tu pago está en revisión por seguridad. En cuanto se apruebe, tus créditos se activarán automáticamente.',
  pending_waiting_payment: 'Generamos tu comprobante de pago. Una vez abonado, tus créditos se activarán automáticamente.',
  pending_waiting_transfer: 'Estamos esperando la transferencia. Una vez confirmada, tus créditos se activarán automáticamente.',
  cc_rejected_bad_filled_card_number: 'Revisá el número de la tarjeta e intentá nuevamente.',
  cc_rejected_bad_filled_date: 'Revisá la fecha de vencimiento de la tarjeta.',
  cc_rejected_bad_filled_other: 'Revisá los datos ingresados de la tarjeta.',
  cc_rejected_bad_filled_security_code: 'Revisá el código de seguridad (CVV) de la tarjeta.',
  cc_rejected_blacklist: 'No pudimos procesar tu pago con esta tarjeta. Probá con otro medio de pago.',
  cc_rejected_call_for_authorize: 'Debés autorizar este pago con tu banco o emisor de la tarjeta.',
  cc_rejected_card_disabled: 'Tu tarjeta no está activa. Contactá a tu banco para habilitarla o usá otro medio de pago.',
  cc_rejected_card_error: 'No pudimos procesar tu pago con esta tarjeta. Intentá nuevamente o probá con otra.',
  cc_rejected_duplicated_payment: 'Ya realizaste un pago por ese monto recientemente. Si necesitás volver a pagar, usá otra tarjeta o Mercado Pago.',
  cc_rejected_high_risk: 'Tu pago fue rechazado por seguridad. Probá con otro medio de pago o con tu cuenta de Mercado Pago.',
  cc_rejected_insufficient_amount: 'Tu tarjeta no tiene fondos suficientes para completar el pago.',
  cc_rejected_invalid_installments: 'Tu tarjeta no procesa pagos en la cantidad de cuotas seleccionada.',
  cc_rejected_max_attempts: 'Superaste el límite de intentos permitidos con esta tarjeta. Probá con otra o con Mercado Pago.',
  cc_rejected_other_reason: 'Tu banco o emisor rechazó el pago. Probá con otra tarjeta o con tu cuenta de Mercado Pago.',
};

function getFriendlyStatusMessage(status: string, statusDetail?: string): string {
  if (statusDetail && STATUS_DETAIL_MESSAGES[statusDetail]) {
    return STATUS_DETAIL_MESSAGES[statusDetail];
  }
  if (status === 'approved') {
    return '¡Pago confirmado con éxito!';
  }
  if (status === 'in_process' || status === 'pending') {
    return 'Estamos procesando tu pago. Tus créditos se activarán automáticamente apenas Mercado Pago lo confirme.';
  }
  return 'Mercado Pago no pudo autorizar la transacción. Por favor intentá con otra tarjeta o con tu cuenta de Mercado Pago.';
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { purchase_id, form_data, idempotency_key, device_id } = await req.json();

    if (!purchase_id || !form_data || !form_data.payment_method_id) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Faltan datos requeridos para procesar el pago (purchase_id o form_data).'
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const mpAccessToken = Deno.env.get('MP_ACCESS_TOKEN');

    if (!mpAccessToken) {
      return new Response(
        JSON.stringify({ success: false, error: 'MP_ACCESS_TOKEN no configurado en los secrets de Supabase' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 1. Obtener la compra desde la base de datos (nunca confiar en el monto enviado por el cliente)
    const { data: purchase, error: purchaseError } = await supabase
      .from('pack_purchases')
      .select('*')
      .eq('id', purchase_id)
      .single();

    if (purchaseError || !purchase) {
      return new Response(
        JSON.stringify({ success: false, error: 'La orden de compra no existe.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Idempotencia: si ya está pagada, respondemos aprobada sin volver a cobrar
    if (purchase.status === 'paid') {
      return new Response(
        JSON.stringify({
          success: true,
          status: 'approved',
          status_detail: 'accredited',
          status_message: '¡Pago confirmado con éxito!',
          payment_id: purchase.mp_payment_id,
          already_paid: true
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Obtener datos del pack y del perfil para enriquecer el pago (mejora la tasa de aprobación)
    const [{ data: pack }, { data: profile }] = await Promise.all([
      supabase.from('credit_packs').select('*').eq('id', purchase.pack_id).maybeSingle(),
      supabase.from('profiles').select('first_name, last_name, email').eq('id', purchase.user_id).maybeSingle()
    ]);

    const amount = Math.round(Number(purchase.amount) * 100) / 100;
    const webhookUrl = `${supabaseUrl}/functions/v1/mercadopago-webhook`;
    const packTitle = pack?.name ? `SERMOA - ${pack.name}` : 'SERMOA - Pack de Clases';

    // Armar objeto payer sanitizado
    const rawPayer = form_data.payer || {};
    const payer: Record<string, any> = {
      email: rawPayer.email || profile?.email || 'alumno@sermoa.app'
    };

    if (rawPayer.first_name || profile?.first_name) {
      payer.first_name = rawPayer.first_name || profile?.first_name;
    }
    if (rawPayer.last_name || profile?.last_name) {
      payer.last_name = rawPayer.last_name || profile?.last_name;
    }
    if (rawPayer.entity_type) {
      payer.entity_type = rawPayer.entity_type;
    }
    if (rawPayer.identification?.type && rawPayer.identification?.number) {
      payer.identification = {
        type: String(rawPayer.identification.type),
        number: String(rawPayer.identification.number)
      };
    }
    if (rawPayer.address && Object.keys(rawPayer.address).length > 0) {
      payer.address = rawPayer.address;
    }

    // Armar payload para POST /v1/payments
    const paymentPayload: Record<string, any> = {
      transaction_amount: amount,
      description: packTitle,
      statement_descriptor: 'SERMOA PILATES',
      payment_method_id: form_data.payment_method_id,
      payer,
      external_reference: purchase.id,
      notification_url: webhookUrl,
      additional_info: {
        items: [
          {
            id: purchase.pack_id,
            title: packTitle,
            description: pack?.description || `${purchase.credits} créditos para clases de Pilates`,
            category_id: 'services',
            quantity: 1,
            unit_price: amount
          }
        ]
      }
    };

    if (form_data.token) {
      paymentPayload.token = form_data.token;
      paymentPayload.installments = Number(form_data.installments) || 1;
    } else if (form_data.installments) {
      paymentPayload.installments = Number(form_data.installments);
    }

    if (form_data.issuer_id !== undefined && form_data.issuer_id !== null && form_data.issuer_id !== '') {
      const numericIssuer = Number(form_data.issuer_id);
      paymentPayload.issuer_id = Number.isNaN(numericIssuer) ? form_data.issuer_id : numericIssuer;
    }

    if (form_data.payment_method_option_id) {
      paymentPayload.payment_method_option_id = form_data.payment_method_option_id;
    }
    if (form_data.processing_mode) {
      paymentPayload.processing_mode = form_data.processing_mode;
    }
    if (form_data.transaction_details) {
      paymentPayload.transaction_details = form_data.transaction_details;
    }
    if (form_data.metadata) {
      paymentPayload.metadata = form_data.metadata;
    }

    // Clave de idempotencia única por intento (cada token de tarjeta es único; permite reintentar si se rechaza)
    const mpIdempotencyKey =
      idempotency_key ||
      (form_data.token ? `${purchase.id}-${form_data.token}` : `${purchase.id}-${crypto.randomUUID()}`);

    const mpHeaders: Record<string, string> = {
      'Authorization': `Bearer ${mpAccessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': mpIdempotencyKey
    };
    if (device_id) {
      mpHeaders['X-meli-session-id'] = String(device_id);
    }

    const mpRes = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: mpHeaders,
      body: JSON.stringify(paymentPayload)
    });

    const mpData = await mpRes.json();

    if (!mpRes.ok) {
      console.error('Error de Mercado Pago al crear pago:', JSON.stringify(mpData));
      const causeDesc = mpData?.cause?.[0]?.description;
      const errMsg = causeDesc || mpData?.message || 'Mercado Pago rechazó la solicitud de pago.';
      return new Response(
        JSON.stringify({
          success: false,
          error: errMsg,
          details: mpData
        }),
        { status: mpRes.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const paymentStatus = mpData.status as string; // 'approved' | 'in_process' | 'pending' | 'rejected' | 'cancelled'
    const statusDetail = mpData.status_detail as string | undefined;
    const mpPaymentId = String(mpData.id);

    console.log(`Pago procesado para compra ${purchase.id}. MP ID: ${mpPaymentId}, Estado: ${paymentStatus} (${statusDetail})`);

    // 3. Actualizar la base de datos según el estado devuelto por Mercado Pago
    if (paymentStatus === 'approved') {
      const { error: accreditError } = await supabase.rpc('accredit_pack_purchase', {
        p_purchase_id: purchase.id,
        p_mp_payment_id: mpPaymentId
      });

      if (accreditError) {
        console.error(`Error al ejecutar accredit_pack_purchase para ${purchase.id}:`, accreditError);
        return new Response(
          JSON.stringify({
            success: false,
            error: 'El pago fue aprobado por Mercado Pago, pero hubo un error al acreditar tus créditos. Contactá al estudio con tu comprobante.',
            payment_id: mpPaymentId
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } else if (paymentStatus === 'rejected' || paymentStatus === 'cancelled') {
      await supabase
        .from('pack_purchases')
        .update({
          status: paymentStatus,
          mp_payment_id: mpPaymentId
        })
        .eq('id', purchase.id);
    } else {
      // pending / in_process: guardamos el mp_payment_id y esperamos confirmación vía webhook
      await supabase
        .from('pack_purchases')
        .update({
          status: 'pending',
          mp_payment_id: mpPaymentId
        })
        .eq('id', purchase.id);
    }

    return new Response(
      JSON.stringify({
        success: true,
        status: paymentStatus,
        status_detail: statusDetail || null,
        status_message: getFriendlyStatusMessage(paymentStatus, statusDetail),
        payment_id: mpPaymentId,
        external_resource_url: mpData.transaction_details?.external_resource_url || null
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    console.error('Error interno en process-pack-payment:', err);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Error interno al procesar el pago',
        message: err.message
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
