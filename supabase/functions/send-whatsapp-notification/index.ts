import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8';
import { sendWhatsAppTemplateMessage, maskPhoneNumber } from '../_shared/whatsapp.ts';

const functionCorsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/**
 * Edge Function: send-whatsapp-notification
 * Proyecto: Sermoa App
 * 
 * Acciones soportadas:
 * 1. 'test_manual_creditos_bajos': Prueba manual aislada de servidor (requiere INTERNAL_TEST_TOKEN).
 * 2. 'process_booking_credit_alert': Automatización de aviso tras reserva (requiere JWT de usuario válido).
 * 
 * Reglas de seguridad e idempotencia:
 * - El destinatario en modo de prueba es EXCLUSIVAMENTE WHATSAPP_AUTHORIZED_TEST_PHONE.
 * - Idempotencia atómica en public.whatsapp_logs mediante UNIQUE(idempotency_key).
 * - Distingue 'accepted_by_meta' de entrega real.
 */

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: functionCorsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const internalTestToken = Deno.env.get('INTERNAL_TEST_TOKEN') ?? '';

  if (!supabaseUrl || !supabaseServiceKey || !supabaseAnonKey) {
    return new Response(JSON.stringify({ error: 'Missing internal server configuration' }), {
      status: 500,
      headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // 1. Extracción de cabeceras de autenticación
  const customTokenHeader = req.headers.get('x-internal-token')?.trim();
  const authHeader = req.headers.get('Authorization') ?? '';
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();

  // Cliente administrativo (solo para whatsapp_logs internos y validación de usuarios)
  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  try {
    const body = await req.json().catch(() => ({}));
    const { action } = body;

    // Obtener número de prueba autorizado
    const authorizedPhone = Deno.env.get('WHATSAPP_AUTHORIZED_TEST_PHONE');
    if (!authorizedPhone) {
      return new Response(JSON.stringify({
        error: 'WHATSAPP_AUTHORIZED_TEST_PHONE is not configured in Supabase Secrets',
      }), {
        status: 500,
        headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const maskedPhone = maskPhoneNumber(authorizedPhone);

    // =========================================================================
    // ACCIÓN 1: test_manual_creditos_bajos (PRUEBA MANUAL EXISTENTE)
    // =========================================================================
    if (action === 'test_manual_creditos_bajos') {
      let isManualAuthorized = false;

      // Requiere obligatoriamente INTERNAL_TEST_TOKEN o SERVICE_ROLE_KEY
      if (internalTestToken && internalTestToken.length >= 32) {
        if (customTokenHeader === internalTestToken || bearerToken === internalTestToken) {
          isManualAuthorized = true;
        }
      }

      if (!isManualAuthorized && bearerToken && bearerToken === supabaseServiceKey) {
        isManualAuthorized = true;
      }

      if (!isManualAuthorized) {
        return new Response(JSON.stringify({ error: 'Unauthorized: Server secret required for manual test' }), {
          status: 401,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { idempotency_key } = body;
      if (!idempotency_key || typeof idempotency_key !== 'string' || idempotency_key.trim().length === 0) {
        return new Response(JSON.stringify({ error: 'idempotency_key is required' }), {
          status: 400,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const templateName = 'sermoa_creditos_bajos';
      const languageCode = 'es_AR';
      const testParameters = [
        { type: 'text' as const, text: 'Flor' },
        { type: 'text' as const, text: '2' },
        { type: 'text' as const, text: 'Pack 8' },
      ];

      // Reserva atómica en whatsapp_logs
      const { data: initialLog, error: insertError } = await supabaseAdmin
        .from('whatsapp_logs')
        .insert({
          idempotency_key: idempotency_key.trim(),
          template_name: templateName,
          recipient_phone_masked: maskedPhone,
          status: 'pending',
        })
        .select('id')
        .single();

      if (insertError) {
        if (insertError.code === '23505' || insertError.message?.includes('duplicate key')) {
          return new Response(JSON.stringify({
            error: 'Duplicate request: this idempotency_key has already been processed or is currently in progress.',
          }), {
            status: 409,
            headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ error: 'Failed to record pending log entry', details: insertError.message }), {
          status: 500,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const metaResult = await sendWhatsAppTemplateMessage({
        recipientPhone: authorizedPhone,
        templateName,
        languageCode,
        parameters: testParameters,
      });

      return await handleMetaResponse(supabaseAdmin, initialLog.id, metaResult, maskedPhone, templateName);
    }

    // =========================================================================
    // ACCIÓN 2: process_booking_credit_alert (AUTOMATIZACIÓN POST-RESERVA)
    // =========================================================================
    if (action === 'process_booking_credit_alert') {
      const { booking_id, student_id } = body;

      if (!booking_id || !student_id) {
        return new Response(JSON.stringify({ error: 'booking_id and student_id are required' }), {
          status: 400,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Exigencia estricta: Requiere sesión de usuario válida (JWT) para evaluar auth.uid() en la RPC
      if (!bearerToken) {
        return new Response(JSON.stringify({ error: 'Unauthorized: User session token required' }), {
          status: 401,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Validar que el JWT pertenezca a un usuario activo de Supabase Auth
      const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(bearerToken);
      if (authErr || !user) {
        return new Response(JSON.stringify({ error: 'Unauthorized: Invalid or expired user session' }), {
          status: 401,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Cliente Supabase con anon key + Authorization Bearer del usuario para que auth.uid() funcione en la RPC
      const userSupabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: {
          headers: {
            Authorization: `Bearer ${bearerToken}`,
          },
        },
        auth: { persistSession: false },
      });

      // 1. Invocar la RPC como el usuario autenticado
      const { data: authResult, error: rpcError } = await userSupabase.rpc('check_and_authorize_low_credits_alert', {
        p_booking_id: booking_id,
        p_student_id: student_id,
      });

      if (rpcError) {
        return new Response(JSON.stringify({ error: 'RPC evaluation failed', details: rpcError.message }), {
          status: 400,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Si la base de datos determinó que no corresponde enviar aviso
      if (!authResult || authResult.authorized !== true) {
        return new Response(JSON.stringify({
          success: false,
          skipped: true,
          reason: authResult?.reason || 'conditions_not_met',
          details: authResult,
        }), {
          status: 200,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 2. Extraer los datos auditados por la RPC
      const { student_first_name, remaining_credits, pack_name, idempotency_key } = authResult;
      const templateName = 'sermoa_creditos_bajos';
      const languageCode = 'es_AR';

      const alertParameters = [
        { type: 'text' as const, text: String(student_first_name) },
        { type: 'text' as const, text: String(remaining_credits) },
        { type: 'text' as const, text: String(pack_name) },
      ];

      // 3. Reserva atómica en whatsapp_logs (con student_id asociado) usando service_role
      const { data: initialLog, error: insertError } = await supabaseAdmin
        .from('whatsapp_logs')
        .insert({
          student_id,
          idempotency_key,
          template_name: templateName,
          recipient_phone_masked: maskedPhone,
          status: 'pending',
        })
        .select('id')
        .single();

      if (insertError) {
        if (insertError.code === '23505' || insertError.message?.includes('duplicate key')) {
          return new Response(JSON.stringify({
            success: false,
            skipped: true,
            reason: 'already_notified_for_this_cycle',
          }), {
            status: 200,
            headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ error: 'Failed to record pending log entry', details: insertError.message }), {
          status: 500,
          headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 4. Enviar a Meta (Hacia el número de prueba autorizado)
      const metaResult = await sendWhatsAppTemplateMessage({
        recipientPhone: authorizedPhone,
        templateName,
        languageCode,
        parameters: alertParameters,
      });

      return await handleMetaResponse(supabaseAdmin, initialLog.id, metaResult, maskedPhone, templateName);
    }

    return new Response(JSON.stringify({ error: 'Invalid action requested' }), {
      status: 400,
      headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err: any) {
    return new Response(JSON.stringify({
      error: 'Unexpected server exception',
      message: err?.message?.substring(0, 200) || 'Internal error',
    }), {
      status: 500,
      headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function handleMetaResponse(
  supabaseAdmin: any,
  logId: string,
  metaResult: any,
  maskedPhone: string,
  templateName: string
) {
  if (metaResult.success && metaResult.messageId) {
    const { error: updateErr } = await supabaseAdmin
      .from('whatsapp_logs')
      .update({
        status: 'accepted_by_meta',
        meta_message_id: metaResult.messageId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', logId);

    if (updateErr) {
      console.error('Error actualizando log de WhatsApp (accepted_by_meta):', updateErr);
      // No reintentamos enviar a Meta: el mensaje ya fue aceptado por Meta
    }

    return new Response(JSON.stringify({
      success: true,
      status: 'accepted_by_meta',
      meta_message_id: metaResult.messageId,
      recipient_masked: maskedPhone,
      template: templateName,
    }), {
      status: 200,
      headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
    });
  } else {
    const finalStatus = metaResult.errorCode === 'NETWORK_ERROR' ? 'failed_network' : 'rejected_by_meta';

    const { error: updateErr } = await supabaseAdmin
      .from('whatsapp_logs')
      .update({
        status: finalStatus,
        meta_error_code: metaResult.errorCode ?? 'UNKNOWN',
        meta_error_message: metaResult.errorMessage ?? 'Request failed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', logId);

    if (updateErr) {
      console.error('Error actualizando log de WhatsApp (failure):', updateErr);
      // No reintentamos: se preserva el estado sin bucles automáticos
    }

    return new Response(JSON.stringify({
      success: false,
      status: finalStatus,
      error_code: metaResult.errorCode,
      error_message: metaResult.errorMessage,
    }), {
      status: 502,
      headers: { ...functionCorsHeaders, 'Content-Type': 'application/json' },
    });
  }
}
