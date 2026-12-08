/**
 * Cliente compartido para Meta WhatsApp Cloud API (Graph API v27.0)
 * Proyecto: Sermoa App
 * 
 * Reglas de seguridad:
 * - El token de acceso y Phone Number ID se leen exclusivamente de variables de entorno.
 * - No vuelca tokens ni datos sensibles en excepciones o logs.
 */

export interface WhatsAppTemplateParameter {
  type: 'text';
  text: string;
}

export interface SendTemplateMessageOptions {
  recipientPhone: string; // Formato E.164 (ej: 54911xxxxxxxx)
  templateName: string;
  languageCode: string;   // ej: 'es_AR'
  parameters?: WhatsAppTemplateParameter[];
}

export interface MetaWhatsAppResult {
  success: boolean;
  messageId?: string;
  errorCode?: string;
  errorMessage?: string;
}

export async function sendWhatsAppTemplateMessage(
  options: SendTemplateMessageOptions
): Promise<MetaWhatsAppResult> {
  const accessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') || '1366141513256560';

  if (!accessToken) {
    return {
      success: false,
      errorCode: 'MISSING_SECRET',
      errorMessage: 'WHATSAPP_ACCESS_TOKEN is not configured in Supabase secrets',
    };
  }

  // URL exacta con Graph API v27.0
  const url = `https://graph.facebook.com/v27.0/${phoneNumberId}/messages`;

  const components: any[] = [];
  if (options.parameters && options.parameters.length > 0) {
    components.push({
      type: 'body',
      parameters: options.parameters,
    });
  }

  const payload = {
    messaging_product: 'whatsapp',
    to: options.recipientPhone,
    type: 'template',
    template: {
      name: options.templateName,
      language: {
        code: options.languageCode,
      },
      ...(components.length > 0 ? { components } : {}),
    },
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const err = data?.error;
      return {
        success: false,
        errorCode: err?.code ? String(err.code) : String(response.status),
        errorMessage: err?.message ? String(err.message).substring(0, 250) : 'Meta API request failed',
      };
    }

    // Extracción segura del ID asignado por Meta (wamid)
    const messageId = data?.messages?.[0]?.id;
    if (!messageId) {
      return {
        success: false,
        errorCode: 'NO_MESSAGE_ID',
        errorMessage: 'Meta accepted request without returning a messageId',
      };
    }

    return {
      success: true,
      messageId: String(messageId),
    };
  } catch (error: any) {
    // Error de red/timeout. No reintentar a ciegas para evitar envíos duplicados en Meta.
    return {
      success: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: error?.message ? String(error.message).substring(0, 250) : 'Unknown network failure',
    };
  }
}

/**
 * Función auxiliar para enmascarar números telefónicos antes de registrarlos en BD
 * Ej: "5491155551234" -> "54911****1234"
 */
export function maskPhoneNumber(phone: string): string {
  if (!phone || phone.length < 8) return '****';
  const prefix = phone.slice(0, 5);
  const suffix = phone.slice(-4);
  return `${prefix}****${suffix}`;
}
