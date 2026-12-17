import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { X, CheckCircle2, AlertCircle, Loader2, ShieldCheck, Clock, ExternalLink, Smartphone } from 'lucide-react';
import { initMercadoPago, Payment } from '@mercadopago/sdk-react';
import confetti from 'canvas-confetti';
import { supabase } from '../../lib/supabase';
import { CreditPack } from '../../types';

interface MercadoPagoModalProps {
  isOpen: boolean;
  onClose: () => void;
  pack: CreditPack | null;
  userId: string;
  userEmail?: string;
  userName?: string;
  onPaymentSuccess?: (creditsAdded: number) => void;
}

type PaymentSubmitHandler = React.ComponentProps<typeof Payment>['onSubmit'];
type PaymentErrorHandler = NonNullable<React.ComponentProps<typeof Payment>['onError']>;

export const MercadoPagoModal: React.FC<MercadoPagoModalProps> = ({
  isOpen,
  onClose,
  pack,
  userId,
  userEmail,
  userName,
  onPaymentSuccess,
}) => {
  const [loadingPreference, setLoadingPreference] = useState(true);
  const [preferenceId, setPreferenceId] = useState<string | null>(null);
  const [purchaseId, setPurchaseId] = useState<string | null>(null);
  const [initPoint, setInitPoint] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'pending' | 'approved' | 'rejected'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [ticketUrl, setTicketUrl] = useState<string | null>(null);

  const onPaymentSuccessRef = useRef(onPaymentSuccess);
  onPaymentSuccessRef.current = onPaymentSuccess;

  const purchaseIdRef = useRef<string | null>(null);
  purchaseIdRef.current = purchaseId;

  const packRef = useRef<CreditPack | null>(null);
  packRef.current = pack;

  const hasNotifiedSuccessRef = useRef(false);
  const lastFetchedPackIdRef = useRef<string | null>(null);

  const notifyApproved = useCallback(() => {
    setPaymentStatus('approved');
    setStatusMessage(null);

    if (hasNotifiedSuccessRef.current) return;
    hasNotifiedSuccessRef.current = true;

    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (_) {}

    if (onPaymentSuccessRef.current && packRef.current) {
      onPaymentSuccessRef.current(packRef.current.credits_count);
    }
  }, []);

  // Inicializar Mercado Pago con la clave pública
  useEffect(() => {
    const publicKey = import.meta.env.VITE_MERCADO_PAGO_PUBLIC_KEY;
    if (publicKey && publicKey !== 'tu-public-key-aqui') {
      try {
        initMercadoPago(publicKey, { locale: 'es-AR' });
      } catch (err) {
        console.warn('Mercado Pago ya inicializado o error:', err);
      }
    }
  }, []);

  // Limpiar estado al cerrar modal
  useEffect(() => {
    if (!isOpen) {
      setPreferenceId(null);
      setPurchaseId(null);
      setInitPoint(null);
      setErrorMsg(null);
      setPaymentStatus('idle');
      setStatusMessage(null);
      setTicketUrl(null);
      setLoadingPreference(true);
      lastFetchedPackIdRef.current = null;
      hasNotifiedSuccessRef.current = false;
    }
  }, [isOpen]);

  // Crear la orden / preferencia al abrir el modal (solo una vez por pack)
  const packId = pack?.id;
  useEffect(() => {
    if (!isOpen || !packId || !userId) return;
    if (preferenceId && lastFetchedPackIdRef.current === packId) return;

    lastFetchedPackIdRef.current = packId;
    let isMounted = true;
    setLoadingPreference(true);
    setErrorMsg(null);
    setPaymentStatus('idle');
    setStatusMessage(null);
    setTicketUrl(null);
    hasNotifiedSuccessRef.current = false;

    const createPreference = async () => {
      try {
        const origin = window.location.origin;
        // Mercado Pago exige HTTPS para back_urls. En local redirige a la URL oficial en Vercel
        const cleanBaseUrl = origin.includes('localhost') || origin.includes('127.0.0.1')
          ? 'https://sermoa-app.vercel.app'
          : origin;

        // Llamada a la Edge Function
        const { data, error } = await supabase.functions.invoke('create-pack-purchase', {
          body: {
            pack_id: packId,
            user_id: userId,
            payer_email: userEmail || 'alumno@sermoa.app',
            payer_name: userName || 'Alumno Sermoa',
            back_url: cleanBaseUrl
          }
        });

        if (error || !data?.success) {
          let detailedMsg = data?.error;
          if (error && (error as any).context) {
            try {
              const errBody = await (error as any).context.json();
              detailedMsg = errBody?.details?.message || errBody?.error || errBody?.message || detailedMsg;
            } catch (_) {}
          }
          throw new Error(detailedMsg || error?.message || 'No se pudo generar la orden de pago');
        }

        if (isMounted) {
          const publicKey = import.meta.env.VITE_MERCADO_PAGO_PUBLIC_KEY || '';
          const isSandboxKey = publicKey.startsWith('TEST-');
          setPreferenceId(data.preference_id);
          setPurchaseId(data.purchase_id);
          setInitPoint(
            isSandboxKey
              ? (data.sandbox_init_point || data.init_point)
              : (data.init_point || data.sandbox_init_point)
          );
          setLoadingPreference(false);
        }
      } catch (err: any) {
        console.error('Error al inicializar pago con Mercado Pago:', err);
        if (isMounted) {
          setErrorMsg(err.message || 'Error al conectar con la pasarela de pagos.');
          setLoadingPreference(false);
        }
      }
    };

    createPreference();

    return () => {
      isMounted = false;
    };
  }, [isOpen, packId, userId, preferenceId, userEmail, userName]);

  // Escuchar en tiempo real la confirmación del Webhook
  useEffect(() => {
    if (!purchaseId) return;

    const channel = supabase
      .channel(`purchase-${purchaseId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'pack_purchases',
          filter: `id=eq.${purchaseId}`
        },
        (payload: any) => {
          const newStatus = payload.new.status;
          if (newStatus === 'paid') {
            notifyApproved();
          } else if (newStatus === 'rejected' || newStatus === 'cancelled') {
            setPaymentStatus('rejected');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [purchaseId, notifyApproved]);

  // Detectar celular y navegadores embebidos (Instagram/Facebook/TikTok)
  const isMobile = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  }, []);

  const isInAppBrowser = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Instagram|FBAN|FBAV|TikTok/i.test(navigator.userAgent);
  }, []);

  // Memoizar props del Payment Brick para evitar desmontajes y reinicios en cada render
  const brickInitialization = useMemo(() => {
    if (!pack || !preferenceId) return null;
    const trimmedName = (userName || '').trim();
    const nameParts = trimmedName ? trimmedName.split(/\s+/) : [];
    const firstName = nameParts[0];
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined;

    return {
      amount: Number(pack.price),
      // En celular, Mercado Pago Wallet se abre con enlace directo para disparar la app nativa
      ...(!isMobile ? { preferenceId } : {}),
      payer: {
        entityType: 'individual' as const,
        ...(userEmail ? { email: userEmail } : {}),
        ...(firstName ? { firstName } : {}),
        ...(lastName ? { lastName } : {}),
      }
    };
  }, [pack?.price, preferenceId, userEmail, userName, isMobile]);

  const brickCustomization = useMemo(
    () => ({
      paymentMethods: {
        creditCard: 'all' as const,
        debitCard: 'all' as const,
        ticket: 'all' as const,
        ...(!isMobile ? { mercadoPago: 'all' as const } : {}),
      },
      visual: {
        style: {
          theme: 'default' as const
        }
      }
    }),
    [isMobile]
  );

  // Enviar pago con tarjeta / ticket al backend (POST /v1/payments)
  const handleBrickSubmit: PaymentSubmitHandler = useCallback(
    async ({ selectedPaymentMethod, formData }) => {
      // Wallet / Mercado Crédito se procesan mediante la preferenceId de Mercado Pago
      if (
        selectedPaymentMethod === 'wallet_purchase' ||
        selectedPaymentMethod === 'onboarding_credits' ||
        !formData?.payment_method_id
      ) {
        setPaymentStatus('processing');
        setStatusMessage('Estamos esperando la confirmación de Mercado Pago. Tus créditos se activarán automáticamente.');
        return;
      }

      const activePurchaseId = purchaseIdRef.current;
      if (!activePurchaseId) {
        setStatusMessage('No se encontró la orden de compra activa. Cerrá el modal e intentá nuevamente.');
        setPaymentStatus('rejected');
        return;
      }

      setPaymentStatus('processing');
      setStatusMessage('Procesando tu pago con Mercado Pago...');
      setTicketUrl(null);

      try {
        const deviceId = (window as any).MP_DEVICE_SESSION_ID || undefined;
        const { data, error } = await supabase.functions.invoke('process-pack-payment', {
          body: {
            purchase_id: activePurchaseId,
            selected_payment_method: selectedPaymentMethod,
            form_data: formData,
            device_id: deviceId
          }
        });

        if (error || !data?.success) {
          let detailedMsg = data?.error || data?.status_message;
          if (error && (error as any).context) {
            try {
              const errBody = await (error as any).context.json();
              detailedMsg =
                errBody?.error ||
                errBody?.details?.cause?.[0]?.description ||
                errBody?.details?.message ||
                errBody?.message ||
                detailedMsg;
            } catch (_) {}
          }
          setStatusMessage(
            detailedMsg || 'No pudimos procesar tu pago. Verificá los datos de tu tarjeta o probá con otro medio de pago.'
          );
          setPaymentStatus('rejected');
          return;
        }

        if (data.status === 'approved') {
          notifyApproved();
        } else if (data.status === 'in_process' || data.status === 'pending') {
          setStatusMessage(
            data.status_message ||
              'Estamos procesando tu pago. Tus créditos se activarán automáticamente apenas Mercado Pago lo confirme.'
          );
          setTicketUrl(data.external_resource_url || null);
          setPaymentStatus('pending');
        } else {
          setStatusMessage(
            data.status_message ||
              'Mercado Pago no pudo autorizar la transacción. Por favor intentá con otra tarjeta o con tu cuenta de Mercado Pago.'
          );
          setPaymentStatus('rejected');
        }
      } catch (err: any) {
        console.error('Error al procesar el pago con tarjeta:', err);
        setStatusMessage(
          err?.message || 'Ocurrió un error de conexión al procesar el pago. Por favor intentá nuevamente.'
        );
        setPaymentStatus('rejected');
      }
    },
    [notifyApproved]
  );

  const handleBrickError: PaymentErrorHandler = useCallback((error) => {
    console.error('Error en Payment Brick:', error);
  }, []);

  if (!isOpen || !pack) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#44261B]/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#FAF8F5] w-full max-w-lg rounded-3xl shadow-2xl border border-[#E8D5B5] overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div 
          className="p-6 text-[#F4E8D1] flex items-center justify-between shrink-0 relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #44261B 0%, #5E612B 60%, #C18749 100%)',
          }}
        >
          <div className="relative z-10">
            <div className="flex items-center space-x-2 text-[10px] uppercase font-bold tracking-widest text-[#E8D5B5] mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E8D5B5]" />
              <span>Pago Seguro con Mercado Pago</span>
            </div>
            <h2 className="text-xl font-extrabold text-[#F4E8D1]">
              {pack.name}
            </h2>
            <p className="text-xs text-[#E8D5B5]/90 mt-0.5">
              {pack.credits_count} clases disponibles • Vigencia {pack.validity_days} días
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-[#E8D5B5] hover:text-white flex items-center justify-center transition-all shrink-0 z-10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Total a abonar */}
        <div className="bg-white px-6 py-3 border-b border-[#E8D5B5] flex items-center justify-between">
          <span className="text-xs font-bold text-[#A68D74]">Total a abonar</span>
          <span className="text-lg font-black text-[#44261B] tracking-tight">
            ${Number(pack.price).toLocaleString('es-AR')} ARS
          </span>
        </div>

        {/* Contenido / Estado */}
        <div className="p-6 overflow-y-auto flex-1 bg-[#FAF8F5]">
          {paymentStatus === 'approved' ? (
            <div className="text-center py-8 animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-[#eaede7] text-[#5E612B] flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#cadbcd]">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-extrabold text-[#44261B] mb-2">
                ¡Pago Confirmado con Éxito!
              </h3>
              <p className="text-sm text-[#5E612B] leading-relaxed mb-6">
                Se acreditaron <strong>{pack.credits_count} créditos</strong> en tu cuenta. Ya puedes reservar tus clases.
              </p>
              <button
                onClick={onClose}
                className="w-full py-3.5 bg-[#44261B] hover:bg-[#5E612B] text-[#F4E8D1] text-xs font-extrabold rounded-2xl transition-all shadow-md cursor-pointer"
              >
                Volver a la App y Reservar
              </button>
            </div>
          ) : paymentStatus === 'pending' ? (
            <div className="text-center py-8 animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-[#F4E8D1] text-[#C18749] flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#E8D5B5]">
                <Clock className="w-9 h-9" />
              </div>
              <h3 className="text-xl font-extrabold text-[#44261B] mb-2">
                Pago pendiente de confirmación
              </h3>
              <p className="text-xs text-[#6B5744] leading-relaxed mb-6">
                {statusMessage || 'Mercado Pago está procesando tu pago. Tus créditos se acreditarán automáticamente en cuanto se confirme.'}
              </p>
              {ticketUrl && (
                <a
                  href={ticketUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center space-x-2 w-full py-3.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold rounded-2xl transition-all shadow-md mb-3"
                >
                  <span>Ver comprobante de pago</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              <button
                onClick={onClose}
                className="w-full py-3 bg-white hover:bg-[#F4E8D1]/50 text-[#44261B] border border-[#E8D5B5] text-xs font-bold rounded-2xl transition-all cursor-pointer"
              >
                Entendido, volver a la App
              </button>
            </div>
          ) : paymentStatus === 'rejected' ? (
            <div className="text-center py-8 animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-rose-50 text-[#CB563C] flex items-center justify-center mx-auto mb-4 shadow-sm border border-rose-200">
                <AlertCircle className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-extrabold text-[#44261B] mb-2">
                El pago no pudo ser procesado
              </h3>
              <p className="text-xs text-[#A68D74] leading-relaxed mb-6">
                {statusMessage || 'Mercado Pago no pudo autorizar la transacción. Por favor intenta con otro medio de pago.'}
              </p>
              <button
                onClick={() => {
                  setPaymentStatus('idle');
                  setStatusMessage(null);
                  setTicketUrl(null);
                }}
                className="w-full py-3.5 bg-[#44261B] hover:bg-[#5E612B] text-[#F4E8D1] text-xs font-extrabold rounded-2xl transition-all shadow-md cursor-pointer"
              >
                Reintentar Pago
              </button>
            </div>
          ) : loadingPreference ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#5E612B] animate-spin" />
              <p className="text-xs font-medium text-[#A68D74]">
                Conectando de forma segura con Mercado Pago...
              </p>
            </div>
          ) : errorMsg ? (
            <div className="py-6 text-center">
              <div className="p-4 bg-[#F4E8D1]/60 rounded-2xl border border-[#E8D5B5] text-[#44261B] text-xs mb-4 text-left leading-relaxed">
                <strong>Aviso:</strong> {errorMsg}
              </div>

              {/* Botón de contingencia con redirección si el brick falla */}
              {initPoint && (
                <a
                  href={initPoint}
                  {...(!isMobile ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="inline-flex items-center justify-center w-full py-3 bg-[#009EE3] hover:bg-[#0089C8] text-white text-xs font-bold rounded-2xl transition-all shadow-md mb-2"
                >
                  {isMobile ? 'Abrir en la app de Mercado Pago' : 'Continuar en la web de Mercado Pago'}
                </a>
              )}

              <button
                onClick={onClose}
                className="text-xs font-bold text-[#A68D74] hover:text-[#44261B] mt-2 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          ) : brickInitialization ? (
            <div className="space-y-4">
              {/* En celular: enlace directo en la misma pestaña para que Android/iOS abran la app oficial de Mercado Pago */}
              {isMobile && initPoint && (
                <div className="space-y-3">
                  <a
                    href={initPoint}
                    className="flex items-center justify-center space-x-2.5 w-full py-3.5 px-4 bg-[#009EE3] hover:bg-[#0089C8] active:scale-[0.99] text-white rounded-2xl transition-all shadow-md"
                  >
                    <Smartphone className="w-5 h-5 shrink-0" />
                    <div className="text-left">
                      <div className="text-sm font-extrabold leading-tight">
                        Pagar con la app de Mercado Pago
                      </div>
                      <div className="text-[11px] text-white/90 font-medium">
                        Dinero en cuenta, Mercado Crédito o tarjetas guardadas
                      </div>
                    </div>
                  </a>

                  {isInAppBrowser && (
                    <p className="text-[11px] text-[#A68D74] text-center leading-snug px-2">
                      Si no se abre la app automáticamente, tocá los tres puntos arriba y elegí <strong>Abrir en Chrome / Safari</strong>.
                    </p>
                  )}

                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-px flex-1 bg-[#E8D5B5]" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#A68D74]">
                      o pagá con tarjeta aquí
                    </span>
                    <div className="h-px flex-1 bg-[#E8D5B5]" />
                  </div>
                </div>
              )}

              {/* Contenedor del Payment Brick */}
              <div className="min-h-[280px]">
                <Payment
                  initialization={brickInitialization}
                  customization={brickCustomization}
                  onSubmit={handleBrickSubmit}
                  onError={handleBrickError}
                />
              </div>

              {paymentStatus === 'processing' && (
                <div className="p-4 bg-[#eaede7] rounded-2xl border border-[#cadbcd] text-[#5E612B] text-xs flex items-center space-x-3">
                  <Loader2 className="w-5 h-5 animate-spin shrink-0 text-[#5E612B]" />
                  <span>{statusMessage || 'Estamos esperando la confirmación de Mercado Pago. Tus créditos se activarán automáticamente.'}</span>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-[#E8D5B5] flex items-center justify-between text-[11px] text-[#A68D74]">
          <span>Transacción encriptada SSL 256-bit</span>
          <span className="font-bold text-[#44261B]">SERMOA Pilates Studio</span>
        </div>

      </div>
    </div>
  );
};
