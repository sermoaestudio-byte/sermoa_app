import React, { useState } from 'react';
import {
  MessageCircle,
  CreditCard,
  Ticket,
  CalendarClock,
  X,
  ShieldCheck,
  Check
} from 'lucide-react';
import { Profile } from '../../types';

interface StudentWhatsAppConsentModalProps {
  isOpen: boolean;
  student: Profile;
  onAccept: () => void | Promise<void>;
  onDismiss: () => void | Promise<void>; // "Ahora no"
  onClose: () => void; // Cierre neutral ("X")
}

export const StudentWhatsAppConsentModal: React.FC<StudentWhatsAppConsentModalProps> = ({
  isOpen,
  student,
  onAccept,
  onDismiss,
  onClose,
}) => {
  const [isChecked, setIsChecked] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSave = async () => {
    setIsSubmitting(true);
    try {
      if (isChecked) {
        await onAccept();
      } else {
        await onDismiss();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDismissClick = async () => {
    setIsSubmitting(true);
    try {
      await onDismiss();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-[#E8D5B5] relative text-left">
        
        {/* Botón cerrar "X" neutral: no asume consentimiento */}
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="absolute top-5 right-5 p-1.5 rounded-xl text-[#A68D74] hover:text-[#44261B] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
          title="Cerrar ventana"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Encabezado */}
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-[#5E612B]/10 border border-[#5E612B]/20 flex items-center justify-center text-[#5E612B] shrink-0">
            <MessageCircle className="w-6 h-6 text-[#5E612B]" />
          </div>
          <div className="pr-6">
            <h3 className="text-lg font-black text-[#44261B] tracking-tight">
              Activá tus notificaciones por WhatsApp
            </h3>
            <p className="text-xs text-[#A68D74] font-medium">
              Avisos automáticos de tus clases y packs
            </p>
          </div>
        </div>

        {/* Explicación de los 3 eventos */}
        <div className="space-y-2.5 my-4">
          <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60 flex items-start space-x-3">
            <div className="w-7 h-7 rounded-lg bg-white border border-[#E8D5B5] flex items-center justify-center shrink-0 mt-0.5 text-[#5E612B]">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-[#44261B]">Pago Aprobado & Pack Activo</h5>
              <p className="text-[11px] text-slate-600 leading-snug">
                Confirmación instantánea cuando se acredite tu pago y se habiliten tus créditos.
              </p>
            </div>
          </div>

          <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60 flex items-start space-x-3">
            <div className="w-7 h-7 rounded-lg bg-white border border-[#E8D5B5] flex items-center justify-center shrink-0 mt-0.5 text-[#B74E2A]">
              <Ticket className="w-4 h-4" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-[#44261B]">Aviso de Créditos Bajos</h5>
              <p className="text-[11px] text-slate-600 leading-snug">
                Te avisaremos cuando te queden 2 clases o menos para no quedarte sin cupo.
              </p>
            </div>
          </div>

          <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60 flex items-start space-x-3">
            <div className="w-7 h-7 rounded-lg bg-white border border-[#E8D5B5] flex items-center justify-center shrink-0 mt-0.5 text-[#D98E2A]">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-[#44261B]">Vencimiento Próximo de Pack</h5>
              <p className="text-[11px] text-slate-600 leading-snug">
                Recordatorio 3 días antes de la fecha de vencimiento de tu membresía.
              </p>
            </div>
          </div>
        </div>

        {/* Teléfono registrado */}
        <div className="flex items-center justify-between text-[11px] px-1 py-1.5 text-slate-500">
          <span>Celular destinatario:</span>
          <span className="font-bold text-[#44261B]">
            {student.phone || 'Teléfono no asignado'}
          </span>
        </div>

        {/* Casilla de verificación de consentimiento */}
        <div className="mt-3 p-3 bg-[#FAF8F5] border border-[#E8D5B5] rounded-2xl">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={(e) => setIsChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#5E612B] focus:ring-[#5E612B] accent-[#5E612B] cursor-pointer shrink-0"
            />
            <span className="text-xs text-slate-700 font-medium leading-relaxed">
              Quiero recibir notificaciones automáticas de Sermoa por WhatsApp
            </span>
          </label>
        </div>

        {/* Acciones */}
        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSubmitting}
            className="w-full py-3 px-4 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-2xl text-xs font-extrabold shadow-sm transition-all flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{isSubmitting ? 'Guardando...' : (isChecked ? 'Activar notificaciones' : 'Guardar mi elección')}</span>
          </button>

          <button
            type="button"
            onClick={handleDismissClick}
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 text-xs font-bold text-[#A68D74] hover:text-[#44261B] transition-colors text-center cursor-pointer disabled:opacity-50"
          >
            Ahora no
          </button>
        </div>

        <p className="text-[10px] text-center text-slate-400 mt-2">
          Podrás modificar esta preferencia en cualquier momento desde tu perfil.
        </p>
      </div>
    </div>
  );
};
