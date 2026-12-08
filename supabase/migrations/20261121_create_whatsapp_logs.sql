-- Migración: Creación de la tabla de auditoría e idempotencia de WhatsApp
-- Proyecto: Sermoa App
-- Paso 1: Logs mínimos técnicos sin datos sensibles ni números completos

-- 1. Creación de tabla estricta (sin IF NOT EXISTS para detectar ejecuciones duplicadas accidentales)
CREATE TABLE public.whatsapp_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Identificador del alumno si aplica (NULL en pruebas manuales)
    student_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    
    -- Clave estricta de idempotencia para evitar envíos duplicados o simultáneos
    idempotency_key VARCHAR(120) NOT NULL,
    
    -- Nombre técnico de la plantilla aprobada en Meta
    template_name VARCHAR(60) NOT NULL,
    
    -- Número anonimizado/enmascarado para verificación visual (ej: +54911****1234)
    -- NO se guarda el número completo por privacidad
    recipient_phone_masked VARCHAR(24) NOT NULL,
    
    -- Estados técnicos estrictos:
    -- 'pending': intento reservado en BD antes de contactar a Meta
    -- 'accepted_by_meta': Meta recibió la solicitud de envío y retornó wamid
    -- 'rejected_by_meta': Meta devolvió un error HTTP/Graph API
    -- 'blocked_no_consent': el alumno no posee consentimiento activo vigente
    -- 'failed_network': timeout o falla de red local antes de recibir ack
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    
    -- Identificador de mensaje devuelto por Meta (ej: wamid.HBgL...)
    meta_message_id VARCHAR(100),
    
    -- Código numérico o mensaje técnico de error de Meta (sin volcar JSONs con datos personales)
    meta_error_code VARCHAR(50),
    meta_error_message VARCHAR(255),
    
    -- Marcas de tiempo de auditoría
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    
    -- Restricción UNIQUE para garantizar idempotencia a nivel concurrente
    CONSTRAINT uq_whatsapp_logs_idempotency UNIQUE (idempotency_key)
);

-- 2. Índices de consulta administrativa
CREATE INDEX idx_whatsapp_logs_student_id ON public.whatsapp_logs(student_id);
CREATE INDEX idx_whatsapp_logs_created_at ON public.whatsapp_logs(created_at DESC);
CREATE INDEX idx_whatsapp_logs_meta_id ON public.whatsapp_logs(meta_message_id);

-- 3. SEGURIDAD RIGUROSA Y PRIVILEGIOS:
-- Habilitar RLS estricto.
ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;

-- Al NO crear ninguna política FOR SELECT/INSERT/UPDATE/DELETE para 'authenticated' o 'anon',
-- la API pública de Supabase (PostgREST) bloquea automáticamente todas las lecturas y escrituras.

-- 4. Revocar explícitamente privilegios de tabla para roles públicos por defensa en profundidad:
REVOKE ALL ON TABLE public.whatsapp_logs FROM anon, authenticated;

-- 5. Otorgar acceso exclusivamente a service_role (usado por las Edge Functions internamente) y a postgres (superusuario)
GRANT ALL ON TABLE public.whatsapp_logs TO service_role, postgres;
