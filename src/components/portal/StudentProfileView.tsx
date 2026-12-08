import React, { useRef, useState, useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Sparkles,
  Camera,
  CheckCircle2,
  Calendar,
  CreditCard,
  Heart,
  QrCode,
  User,
  ChevronRight,
  Target,
  Award,
  ArrowLeft,
  Flame,
  Clock,
  LogOut,
  CalendarCheck,
  TrendingUp,
  Check,
  Lock,
  Edit2,
  X,
  AlertCircle
} from 'lucide-react';
import { Profile, Studio } from '../../types';
import { useStudioStore } from '../../store/studioStore';
import { useConfirm } from '../../contexts/ConfirmContext';
import { formatToDMY } from '../../utils/date';

interface StudentProfileViewProps {
  student: Profile;
  studio: Studio;
  onBackToHome: () => void;
  onOpenCheckinGPS: () => void;
  onLogout?: () => void | Promise<void>;
  onGoToPayments?: () => void;
  onOpenBuyPack?: () => void;
  onGoToBookings?: () => void;
}

const AVAILABLE_GOALS = [
  'Mejorar mi postura',
  'Ganar fuerza',
  'Mejorar mi flexibilidad',
  'Reducir el estrés',
  'Tonificación muscular',
  'Complementar otro deporte',
  'Bienestar general',
];

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  student,
  studio,
  onBackToHome,
  onOpenCheckinGPS,
  onLogout,
  onGoToPayments,
  onOpenBuyPack,
  onGoToBookings,
}) => {
  const { updateStudent, logout, updateWhatsAppConsent, attendances } = useStudioStore();
  const { confirm } = useConfirm();
  
  // Feedback Toasts
  const [saveSuccessToast, setSaveSuccessToast] = useState(false);
  const [photoSavedToast, setPhotoSavedToast] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // WhatsApp consent state
  const [isUpdatingWhatsApp, setIsUpdatingWhatsApp] = useState(false);

  // File Input for avatar
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showQRModal, setShowQRModal] = useState(false);

  // Section 2: Personal Data Edit State
  const [isEditingData, setIsEditingData] = useState(false);
  const [isSavingData, setIsSavingData] = useState(false);
  const [formData, setFormData] = useState({
    first_name: student.first_name || '',
    last_name: student.last_name || '',
    birth_date: student.birth_date || '',
    city: student.city || '',
  });

  // Section 5: Goals Edit State
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [isSavingGoal, setIsSavingGoal] = useState(false);
  const [selectedGoals, setSelectedGoals] = useState<string[]>(
    student.training_goals && student.training_goals.length > 0
      ? student.training_goals
      : []
  );

  // Synchronize when student prop updates
  React.useEffect(() => {
    setFormData({
      first_name: student.first_name || '',
      last_name: student.last_name || '',
      birth_date: student.birth_date || '',
      city: student.city || '',
    });
    if (student.training_goals) {
      setSelectedGoals(student.training_goals);
    }
  }, [student]);

  // QR Token
  const qrPassPayload = JSON.stringify({
    student_id: student.id,
    dni: student.id_number || '38921450',
    name: `${student.first_name} ${student.last_name}`,
    token: `SERMOA-PASS-${student.id}-${Date.now().toString().slice(-4)}`,
  });

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const handleToggleWhatsAppConsent = async () => {
    const isCurrentlyEnabled = !!student.whatsapp_notifications_enabled;
    const isConfirmed = await confirm(
      isCurrentlyEnabled
        ? '¿Deseas pausar las notificaciones automáticas por WhatsApp sobre tus pagos, créditos y vencimientos?'
        : '¿Deseas activar las notificaciones por WhatsApp para recibir avisos de pagos aprobados, saldo de clases y vencimientos?',
      {
        title: isCurrentlyEnabled ? 'Pausar Notificaciones' : 'Activar Notificaciones',
        confirmText: isCurrentlyEnabled ? 'Pausar' : 'Activar',
        type: isCurrentlyEnabled ? 'warning' : 'info',
      }
    );

    if (isConfirmed) {
      setIsUpdatingWhatsApp(true);
      try {
        const res = await updateWhatsAppConsent(!isCurrentlyEnabled, 'toggle');
        if (!res.success) {
          alert(res.message || 'No se pudo actualizar tu preferencia en el servidor. Intenta nuevamente.');
        }
      } finally {
        setIsUpdatingWhatsApp(false);
      }
    }
  };

  const handleLogout = async () => {
    const isConfirmed = await confirm('¿Deseas cerrar tu sesión?', {
      title: 'Cerrar Sesión',
      confirmText: 'Cerrar Sesión',
      type: 'warning',
    });
    if (isConfirmed) {
      if (onLogout) {
        await onLogout();
      } else {
        await logout();
        window.location.hash = '#login';
      }
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2.5 * 1024 * 1024) {
        alert('Por favor selecciona una foto de menos de 2.5MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const base64 = uploadEvent.target?.result as string;
        if (base64) {
          updateStudent(student.id, { avatar_url: base64 });
          setPhotoSavedToast(true);
          setTimeout(() => setPhotoSavedToast(false), 3000);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Save Personal Data with Validation
  const handleSavePersonalData = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validar nombre y apellido no vacíos
    if (!formData.first_name.trim() || !formData.last_name.trim()) {
      setErrorMessage('El nombre y el apellido son obligatorios.');
      return;
    }

    // Validar fecha de nacimiento no futura
    if (formData.birth_date) {
      const birthDate = new Date(formData.birth_date + 'T00:00:00');
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (birthDate > today) {
        setErrorMessage('La fecha de nacimiento no puede ser una fecha futura.');
        return;
      }
    }

    setIsSavingData(true);
    try {
      updateStudent(student.id, {
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        birth_date: formData.birth_date || undefined,
        city: formData.city.trim() || undefined,
      });

      setIsEditingData(false);
      setSaveSuccessToast(true);
      setTimeout(() => setSaveSuccessToast(false), 3000);
    } catch (err: any) {
      setErrorMessage('No se pudieron guardar los cambios. Intenta nuevamente.');
    } finally {
      setIsSavingData(false);
    }
  };

  const handleCancelPersonalData = () => {
    setFormData({
      first_name: student.first_name || '',
      last_name: student.last_name || '',
      birth_date: student.birth_date || '',
      city: student.city || '',
    });
    setErrorMessage(null);
    setIsEditingData(false);
  };

  // Toggle Goal Selection
  const toggleGoal = (goal: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  // Save Training Goals
  const handleSaveGoals = async () => {
    setIsSavingGoal(true);
    try {
      updateStudent(student.id, {
        training_goals: selectedGoals,
      });
      setIsEditingGoal(false);
      setSaveSuccessToast(true);
      setTimeout(() => setSaveSuccessToast(false), 3000);
    } catch (err) {
      alert('Error al guardar objetivos.');
    } finally {
      setIsSavingGoal(false);
    }
  };

  const handleCancelGoals = () => {
    setSelectedGoals(student.training_goals || []);
    setIsEditingGoal(false);
  };

  // =========================================================================
  // CALCULATED ACTIVITY METRICS (REAL DATA ONLY)
  // =========================================================================
  const { totalAttended, thisMonthAttended, consecutiveWeeks, monthsInStudio } = useMemo(() => {
    // 1. Filtrar asistencias efectivas del alumno (present o late)
    const validAttendances = (attendances || []).filter(
      (a) => a.student_id === student.id && (a.status === 'present' || a.status === 'late')
    );

    const totalAttended = validAttendances.length;

    // 2. Clases este mes (mes y año calendario actual)
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const thisMonthAttended = validAttendances.filter((a) => {
      const d = new Date(a.timestamp);
      return !isNaN(d.getTime()) && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }).length;

    // 3. Semanas consecutivas de asistencia (semanas de Lunes a Domingo)
    // Se obtiene el identificador de semana ISO 'YYYY-Wxx' de cada asistencia efectiva
    const getWeekKey = (date: Date): string => {
      const target = new Date(date.valueOf());
      const dayNr = (date.getDay() + 6) % 7; // Lunes = 0, Domingo = 6
      target.setDate(target.getDate() - dayNr + 3); // Jueves de la misma semana
      const firstThursday = target.valueOf();
      target.setMonth(0, 1);
      if (target.getDay() !== 4) {
        target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
      }
      const weekNumber = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
      return `${target.getFullYear()}-W${String(weekNumber).padStart(2, '0')}`;
    };

    const attendedWeeks = new Set<string>();
    validAttendances.forEach((a) => {
      const d = new Date(a.timestamp);
      if (!isNaN(d.getTime())) {
        attendedWeeks.add(getWeekKey(d));
      }
    });

    let consecutiveWeeks = 0;
    if (attendedWeeks.size > 0) {
      // Comenzar evaluando desde la semana actual o la semana inmediata anterior
      const checkDate = new Date();
      let currentKey = getWeekKey(checkDate);
      
      // Si esta semana todavía no asistió, verificar si asistió la semana pasada
      if (!attendedWeeks.has(currentKey)) {
        checkDate.setDate(checkDate.getDate() - 7);
        currentKey = getWeekKey(checkDate);
      }

      // Contar hacia atrás semanas consecutivas
      while (attendedWeeks.has(currentKey)) {
        consecutiveWeeks++;
        checkDate.setDate(checkDate.getDate() - 7);
        currentKey = getWeekKey(checkDate);
      }
    }

    // 4. Meses completos transcurridos desde fecha de ingreso
    let monthsInStudio = 0;
    if (student.created_at) {
      const created = new Date(student.created_at);
      if (!isNaN(created.getTime())) {
        const yearsDiff = now.getFullYear() - created.getFullYear();
        let months = yearsDiff * 12 + (now.getMonth() - created.getMonth());
        // Descontar si el día del mes actual es menor al día de ingreso
        if (now.getDate() < created.getDate()) {
          months--;
        }
        monthsInStudio = Math.max(0, months);
      }
    }

    return { totalAttended, thisMonthAttended, consecutiveWeeks, monthsInStudio };
  }, [attendances, student.id, student.created_at]);

  const isUnlimited = student.credits_balance === 999;
  const isUpToDate = (student.debt_amount ?? 0) <= 0;

  return (
    <div className="max-w-4xl mr-auto ml-0 my-6 space-y-6 animate-fade-in pb-12">
      {/* Toast Notification de Guardado */}
      {saveSuccessToast && (
        <div className="fixed top-5 right-5 z-50 bg-[#5E612B] text-[#F4E8D1] px-4 py-2.5 rounded-2xl shadow-lg flex items-center space-x-2 text-xs font-bold animate-fade-in border border-[#E8D5B5]">
          <CheckCircle2 className="w-4 h-4 text-[#F4E8D1]" />
          <span>¡Cambios guardados exitosamente!</span>
        </div>
      )}

      {/* Toast Notification de Foto */}
      {photoSavedToast && (
        <div className="fixed top-5 right-5 z-50 bg-[#5E612B] text-[#F4E8D1] px-4 py-2.5 rounded-2xl shadow-lg flex items-center space-x-2 text-xs font-bold animate-fade-in border border-[#E8D5B5]">
          <CheckCircle2 className="w-4 h-4 text-[#F4E8D1]" />
          <span>¡Foto de credencial actualizada!</span>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handlePhotoUpload}
        accept="image/*"
        className="hidden"
      />

      {/* Top Navigation Bar with Back Button */}
      <div className="flex items-center justify-between pt-1">
        <button
          onClick={onBackToHome}
          className="flex items-center space-x-2 text-xs font-bold text-[#5E612B] hover:text-[#44261B] bg-white px-3.5 py-2 rounded-xl border border-[#E8D5B5] shadow-2xs transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al Inicio</span>
        </button>

        <span className="text-[11px] font-bold text-[#A68D74] uppercase tracking-wider">
          Mi Perfil de Alumno
        </span>
      </div>

      {/* ============================================================== */}
      {/* 1. MEMBER PASS: CREDENCIAL DIGITAL (CONSERVADO ÍNTEGRAMENTE)   */}
      {/* ============================================================== */}
      <div className="rounded-[28px] overflow-hidden border border-[#E8D5B5] bg-white shadow-soft transition-all">
        {/* Pass Top Banner */}
        <div
          className="relative p-6 sm:p-7 text-white overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #44261B 0%, #5E612B 40%, #545D31 70%, #C18749 100%)',
          }}
        >
          {/* Decorative watercolor orbs */}
          <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-[#D98E2A]/20 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-44 h-44 rounded-full bg-[#E8D5B5]/25 blur-xl pointer-events-none" />
          
          {/* Pilates Silhouette con fondo transparente real */}
          <img
            src="/pilates-silhouette.png"
            alt=""
            className="absolute -right-4 -bottom-6 w-44 h-44 opacity-20 pointer-events-none select-none invert"
          />

          {/* Card Top Row */}
          <div className="relative z-10 flex items-start justify-between">
            <div>
              <div className="flex items-center space-x-2">
                <span className="tracking-[0.2em] uppercase text-[11px] font-black text-[#F4E8D1]">
                  {studio.name || 'SERMOA'}
                </span>
                <span className="text-[10px] text-[#E8D5B5]/80 font-semibold">• ESTUDIO</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight mt-1 text-[#F4E8D1] uppercase">
                MEMBER PASS
              </h2>
            </div>

            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-black/25 backdrop-blur-md border border-[#F4E8D1]/30 text-[#F4E8D1] text-[10px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-[#D98E2A]" />
                <span>{isUnlimited ? 'VIP GOLD' : 'SERMOA CLUB'}</span>
              </div>
            </div>
          </div>

          {/* Card Middle: Categoría / Mensaje motivacional */}
          <div className="relative z-10 my-4 flex items-center justify-between gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur-md border border-[#F4E8D1]/30 flex items-center justify-center shrink-0">
              <Heart className="w-6 h-6 text-[#F4E8D1] fill-[#D98E2A]/50" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black text-[#F4E8D1]">
                Estás en la <span className="underline decoration-[#D98E2A]">categoría inicial</span>.
              </p>
              <p className="text-[10px] text-[#F4E8D1]/85 mt-0.5 leading-snug">
                Para subir de categoría, deberás llegar a los <strong>cuatro meses</strong> de renovación continua.
              </p>
            </div>
          </div>

          {/* Card Bottom Meta */}
          <div className="relative z-10 border-t border-[#F4E8D1]/20 pt-2 flex items-center justify-between text-[10px] text-[#F4E8D1]/80 font-medium">
            <span>Sede Principal & Red Sermoa</span>
            <span className="text-[#F4E8D1] font-bold">2026 Pass</span>
          </div>
        </div>

        {/* Pass Bottom Details */}
        <div className="p-5 sm:p-6 bg-[#FAF8F5]">
          <div className="flex items-center space-x-4">
            {/* Foto del Alumno con Botón de Cambio */}
            <div className="relative group shrink-0">
              <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white shadow-soft bg-[#F4E8D1] flex items-center justify-center">
                {student.avatar_url ? (
                  <img
                    src={student.avatar_url}
                    alt={`${student.first_name} ${student.last_name}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-[#5E612B] bg-gradient-to-br from-[#F4E8D1] to-[#E8D5B5]">
                    <User className="w-8 h-8 text-[#5E612B]" />
                  </div>
                )}
              </div>
              
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#5E612B] text-white flex items-center justify-center shadow-md hover:bg-[#44261B] transition-transform active:scale-95 cursor-pointer"
                title="Cambiar foto de perfil"
              >
                <Camera className="w-3 h-3 text-[#F4E8D1]" />
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                Alumno / Titular
              </span>
              <h3 className="text-base sm:text-lg font-black text-[#44261B] truncate uppercase">
                {student.last_name ? `${student.last_name}, ${student.first_name}` : student.first_name}
              </h3>
              <p className="text-xs text-[#5E612B] font-medium">
                DNI: <span className="font-bold text-[#44261B]">{student.id_number || 'No especificado'}</span>
                <span className="ml-2 font-normal text-[#A68D74]">• Nivel: <strong className="text-[#B74E2A]">{isUnlimited ? 'VIP GOLD' : 'SERMOA'}</strong></span>
              </p>
            </div>
          </div>

          {/* Opción discreta de notificaciones por WhatsApp */}
          <div className="mt-4 pt-3.5 border-t border-[#E8D5B5]/60 flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  student.whatsapp_notifications_enabled ? 'bg-emerald-500 ring-3 ring-emerald-100' : 'bg-slate-300'
                }`}
              />
              <span className="text-[11px] font-bold text-[#44261B]">
                WhatsApp:{' '}
                <span className={student.whatsapp_notifications_enabled ? 'text-emerald-700' : 'text-slate-500'}>
                  {student.whatsapp_notifications_enabled ? 'Alertas activas' : 'Alertas desactivadas'}
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleWhatsAppConsent}
              disabled={isUpdatingWhatsApp}
              className="text-[11px] font-bold text-[#5E612B] hover:text-[#44261B] underline transition-colors cursor-pointer disabled:opacity-50"
            >
              {isUpdatingWhatsApp ? 'Guardando...' : (student.whatsapp_notifications_enabled ? 'Pausar avisos' : 'Activar avisos')}
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. MIS DATOS PERSONALES (NUEVA SECCIÓN)                       */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E8D5B5] shadow-xs space-y-4">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-[#E8D5B5]/60 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] flex items-center justify-center">
              <User className="w-5 h-5 text-[#5E612B]" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-black uppercase text-[#44261B] tracking-wider">
                MIS DATOS PERSONALES
              </h4>
              <span className="text-[11px] text-[#A68D74]">
                Administrá tu información personal
              </span>
            </div>
          </div>

          {!isEditingData && (
            <button
              type="button"
              onClick={() => setIsEditingData(true)}
              className="text-xs font-bold text-[#5E612B] hover:text-[#44261B] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
          )}
        </div>

        {/* Mensaje de error de validación */}
        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs font-semibold animate-fade-in">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Grilla de 2 Columnas */}
        {isEditingData ? (
          <form onSubmit={handleSavePersonalData} className="space-y-4 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Columna 1 - Fila 1: Nombre (Editable) */}
              <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]">
                <label className="text-[10px] text-[#A68D74] block uppercase font-bold mb-1">
                  Nombre *
                </label>
                <input
                  type="text"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  required
                  className="w-full text-xs font-extrabold text-[#44261B] bg-white border border-[#E8D5B5] rounded-xl px-2.5 py-2 focus:ring-1 focus:ring-[#5E612B] outline-none"
                  placeholder="Tu nombre"
                />
              </div>

              {/* Columna 2 - Fila 1: Apellido (Editable) */}
              <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]">
                <label className="text-[10px] text-[#A68D74] block uppercase font-bold mb-1">
                  Apellido *
                </label>
                <input
                  type="text"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  required
                  className="w-full text-xs font-extrabold text-[#44261B] bg-white border border-[#E8D5B5] rounded-xl px-2.5 py-2 focus:ring-1 focus:ring-[#5E612B] outline-none"
                  placeholder="Tu apellido"
                />
              </div>

              {/* Columna 1 - Fila 2: DNI (Solo Lectura) */}
              <div className="p-3 bg-[#F4E8D1]/30 rounded-2xl border border-[#E8D5B5]/60 relative">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#A68D74] block uppercase font-bold">DNI</span>
                  <Lock className="w-3 h-3 text-[#A68D74]" />
                </div>
                <span className="text-xs font-bold text-[#44261B] block mt-1">
                  {student.id_number || 'Sin completar'}
                </span>
              </div>

              {/* Columna 2 - Fila 2: Fecha de Nacimiento (Editable) */}
              <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]">
                <label className="text-[10px] text-[#A68D74] block uppercase font-bold mb-1">
                  Fecha de Nacimiento
                </label>
                <input
                  type="date"
                  value={formData.birth_date}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })}
                  className="w-full text-xs font-bold text-[#44261B] bg-white border border-[#E8D5B5] rounded-xl px-2.5 py-1.5 focus:ring-1 focus:ring-[#5E612B] outline-none"
                />
              </div>

              {/* Columna 1 - Fila 3: Correo electrónico (Solo Lectura) */}
              <div className="p-3 bg-[#F4E8D1]/30 rounded-2xl border border-[#E8D5B5]/60 relative">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Correo Electrónico</span>
                  <Lock className="w-3 h-3 text-[#A68D74]" />
                </div>
                <span className="text-xs font-bold text-[#44261B] block mt-1 truncate">
                  {student.email || 'Sin completar'}
                </span>
              </div>

              {/* Columna 2 - Fila 3: Número de WhatsApp (Solo Lectura) */}
              <div className="p-3 bg-[#F4E8D1]/30 rounded-2xl border border-[#E8D5B5]/60 relative">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Número de WhatsApp</span>
                  <Lock className="w-3 h-3 text-[#A68D74]" />
                </div>
                <span className="text-xs font-bold text-[#44261B] block mt-1">
                  {student.phone || 'Sin completar'}
                </span>
              </div>

              {/* Columna 1 - Fila 4: Localidad (Editable) */}
              <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]">
                <label className="text-[10px] text-[#A68D74] block uppercase font-bold mb-1">
                  Localidad
                </label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="w-full text-xs font-bold text-[#44261B] bg-white border border-[#E8D5B5] rounded-xl px-2.5 py-2 focus:ring-1 focus:ring-[#5E612B] outline-none"
                  placeholder="Ej: Palermo, CABA"
                />
              </div>

              {/* Columna 2 - Fila 4: Fecha de Ingreso (Solo Lectura) */}
              <div className="p-3 bg-[#F4E8D1]/30 rounded-2xl border border-[#E8D5B5]/60 relative">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Fecha de Ingreso</span>
                  <Lock className="w-3 h-3 text-[#A68D74]" />
                </div>
                <span className="text-xs font-bold text-[#44261B] block mt-1">
                  {student.created_at ? formatToDMY(student.created_at.split('T')[0]) : 'Sin completar'}
                </span>
              </div>
            </div>

            {/* Botones de acción */}
            <div className="flex justify-end items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCancelPersonalData}
                disabled={isSavingData}
                className="px-4 py-2 text-xs font-bold text-[#A68D74] hover:text-[#44261B] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSavingData}
                className="px-5 py-2 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {isSavingData ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Columna 1 - Fila 1: Nombre */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Nombre</span>
              <span className="text-xs font-extrabold text-[#44261B] block mt-0.5">
                {student.first_name || 'Sin completar'}
              </span>
            </div>

            {/* Columna 2 - Fila 1: Apellido */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Apellido</span>
              <span className="text-xs font-extrabold text-[#44261B] block mt-0.5">
                {student.last_name || 'Sin completar'}
              </span>
            </div>

            {/* Columna 1 - Fila 2: DNI */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">DNI</span>
              <span className="text-xs font-bold text-[#44261B] block mt-0.5">
                {student.id_number || 'Sin completar'}
              </span>
            </div>

            {/* Columna 2 - Fila 2: Fecha de nacimiento */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Fecha de nacimiento</span>
              <span className="text-xs font-bold text-[#44261B] block mt-0.5">
                {student.birth_date ? formatToDMY(student.birth_date) : 'Sin completar'}
              </span>
            </div>

            {/* Columna 1 - Fila 3: Correo electrónico */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Correo electrónico</span>
              <span className="text-xs font-bold text-[#44261B] block mt-0.5 truncate">
                {student.email || 'Sin completar'}
              </span>
            </div>

            {/* Columna 2 - Fila 3: Número de WhatsApp */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Número de WhatsApp</span>
              <span className="text-xs font-bold text-[#44261B] block mt-0.5">
                {student.phone || 'Sin completar'}
              </span>
            </div>

            {/* Columna 1 - Fila 4: Localidad */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Localidad</span>
              <span className="text-xs font-bold text-[#44261B] block mt-0.5">
                {student.city || 'Sin completar'}
              </span>
            </div>

            {/* Columna 2 - Fila 4: Fecha de ingreso */}
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/60">
              <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Fecha de ingreso</span>
              <span className="text-xs font-bold text-[#44261B] block mt-0.5">
                {student.created_at ? formatToDMY(student.created_at.split('T')[0]) : 'Sin completar'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 3. PLAN ACTUAL (CONSERVADO ÍNTEGRAMENTE)                      */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl p-5 border border-[#E8D5B5] shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#E8D5B5]/60 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] flex items-center justify-center">
              <Award className="w-5 h-5 text-[#5E612B]" />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase text-[#44261B] tracking-wider">
                Plan Actual
              </h4>
              <span className="text-[11px] text-[#A68D74]">
                Detalle de tu suscripción en Sermoa
              </span>
            </div>
          </div>
          {student.status === 'pending_approval' ? (
            <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
              Validación Médica Pendiente
            </span>
          ) : (
            <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-[#F4E8D1] text-[#5E612B] border border-[#E8D5B5]">
              Activo
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="p-3 bg-[#F7F3EC] rounded-2xl border border-[#E8D5B5]/60">
            <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Tipo de Pase</span>
            <span className="text-sm font-extrabold text-[#44261B] block mt-0.5">
              {isUnlimited ? 'Pase Libre Mensual' : 'Pack Clases Activas'}
            </span>
          </div>

          <div className="p-3 bg-[#F7F3EC] rounded-2xl border border-[#E8D5B5]/60">
            <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Saldo Restante</span>
            <span className="text-sm font-black text-[#5E612B] block mt-0.5">
              {isUnlimited ? 'Ilimitado' : `${student.credits_balance ?? 0} clases`}
            </span>
            {student.status === 'pending_approval' && (
              <span className="text-[9px] font-extrabold text-amber-800 bg-amber-100/90 border border-amber-200 px-1.5 py-0.5 rounded-md inline-block mt-1">
                Pendiente de aprobación para su uso
              </span>
            )}
          </div>

          <div className="p-3 bg-[#F7F3EC] rounded-2xl border border-[#E8D5B5]/60">
            <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Estado de Cuota</span>
            <span className={`text-xs font-bold block mt-0.5 ${isUpToDate ? 'text-[#5E612B]' : 'text-[#B74E2A]'}`}>
              {isUpToDate ? 'Al Día (Sin deuda)' : `Pendiente $${student.debt_amount}`}
            </span>
          </div>

          <div className="p-3 bg-[#F7F3EC] rounded-2xl border border-[#E8D5B5]/60">
            <span className="text-[10px] text-[#A68D74] block uppercase font-bold">Vigencia</span>
            <span className="text-xs font-bold text-[#44261B] block mt-0.5">
              Renovación continua
            </span>
          </div>
        </div>

        {/* Acciones directas del plan */}
        <div className="flex items-center gap-2.5 pt-2">
          {onOpenBuyPack && (
            <button
              type="button"
              onClick={onOpenBuyPack}
              className="flex-1 py-2.5 px-3 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-xl text-xs font-bold transition-all text-center cursor-pointer shadow-xs active:scale-98"
            >
              Comprar / Renovar Pack
            </button>
          )}
          {onGoToPayments && (
            <button
              type="button"
              onClick={onGoToPayments}
              className="flex-1 py-2.5 px-3 bg-[#F4E8D1] hover:bg-white text-[#44261B] border border-[#E8D5B5] rounded-xl text-xs font-bold transition-all text-center cursor-pointer shadow-2xs active:scale-98"
            >
              Mis Pagos & Facturas
            </button>
          )}
        </div>

        {student.status === 'pending_approval' && (
          <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-300/80 flex items-start gap-3 text-amber-950 mt-3 animate-fade-in">
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
            <div>
              <h5 className="text-xs font-black uppercase tracking-wider text-amber-900">
                Créditos en Espera de Validación Médica
              </h5>
              <p className="text-xs text-amber-900 font-semibold mt-0.5 leading-relaxed">
                Podrás disfrutar de tus créditos una vez que el administrador valide tu ficha médica.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 4. MI ACTIVIDAD (NUEVA SECCIÓN)                               */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E8D5B5] shadow-xs space-y-4">
        {/* Cabecera */}
        <div className="flex items-center space-x-2.5 border-b border-[#E8D5B5]/60 pb-3">
          <div className="w-9 h-9 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-[#5E612B]" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-black uppercase text-[#44261B] tracking-wider">
              MI ACTIVIDAD
            </h4>
            <span className="text-[11px] text-[#A68D74]">
              Tu recorrido en Sermoa
            </span>
          </div>
        </div>

        {/* Grilla 2x2 de Estadísticas */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          {/* Tarjeta 1: Clases realizadas */}
          <div className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/80 flex flex-col items-center justify-center text-center">
            <div className="w-9 h-9 rounded-full bg-[#F4E8D1] text-[#5E612B] flex items-center justify-center mb-2 shadow-2xs">
              <CalendarCheck className="w-4 h-4 text-[#5E612B]" />
            </div>
            <span className="text-2xl font-black text-[#5E612B] block leading-none">
              {totalAttended}
            </span>
            <span className="text-[11px] font-bold text-[#A68D74] mt-1.5 block">
              Clases realizadas
            </span>
          </div>

          {/* Tarjeta 2: Clases este mes */}
          <div className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/80 flex flex-col items-center justify-center text-center">
            <div className="w-9 h-9 rounded-full bg-[#F4E8D1] text-[#C18749] flex items-center justify-center mb-2 shadow-2xs">
              <Calendar className="w-4 h-4 text-[#C18749]" />
            </div>
            <span className="text-2xl font-black text-[#5E612B] block leading-none">
              {thisMonthAttended}
            </span>
            <span className="text-[11px] font-bold text-[#A68D74] mt-1.5 block">
              Clases este mes
            </span>
          </div>

          {/* Tarjeta 3: Semanas consecutivas */}
          <div className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/80 flex flex-col items-center justify-center text-center">
            <div className="w-9 h-9 rounded-full bg-[#F4E8D1] text-[#D98E2A] flex items-center justify-center mb-2 shadow-2xs">
              <Flame className="w-4 h-4 text-[#D98E2A]" />
            </div>
            <span className="text-2xl font-black text-[#5E612B] block leading-none">
              {consecutiveWeeks}
            </span>
            <span className="text-[11px] font-bold text-[#A68D74] mt-1.5 block">
              Semanas consecutivas
            </span>
          </div>

          {/* Tarjeta 4: Meses en Sermoa */}
          <div className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5]/80 flex flex-col items-center justify-center text-center">
            <div className="w-9 h-9 rounded-full bg-[#F4E8D1] text-[#B74E2A] flex items-center justify-center mb-2 shadow-2xs">
              <Heart className="w-4 h-4 text-[#B74E2A]" />
            </div>
            <span className="text-2xl font-black text-[#5E612B] block leading-none">
              {monthsInStudio}
            </span>
            <span className="text-[11px] font-bold text-[#A68D74] mt-1.5 block">
              Meses en Sermoa
            </span>
          </div>
        </div>

        {/* Botón Ver mi historial de clases */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onGoToBookings}
            className="w-full py-3 px-4 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-2xl text-xs font-extrabold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
          >
            <Clock className="w-4 h-4 text-[#F4E8D1]" />
            <span>Ver mi historial de clases</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 5. MI OBJETIVO (AMPLIADO CON ETIQUETAS MULTI-SELECCIÓN)       */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E8D5B5] shadow-xs space-y-4">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-[#E8D5B5]/60 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F7F3EC] border border-[#E8D5B5] text-[#B74E2A] flex items-center justify-center">
              <Target className="w-5 h-5 text-[#B74E2A]" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-black uppercase text-[#44261B] tracking-wider">
                MI OBJETIVO
              </h4>
              <span className="text-[11px] text-[#A68D74]">
                Personalizá tu entrenamiento
              </span>
            </div>
          </div>

          {!isEditingGoal && (
            <button
              type="button"
              onClick={() => setIsEditingGoal(true)}
              className="text-xs font-bold text-[#5E612B] hover:text-[#44261B] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
          )}
        </div>

        {/* Contenido de Objetivos */}
        {isEditingGoal ? (
          <div className="space-y-4 pt-1">
            <p className="text-xs text-[#A68D74]">
              Seleccioná uno o varios objetivos principales que quieras trabajar:
            </p>

            <div className="flex flex-wrap gap-2.5">
              {AVAILABLE_GOALS.map((goal) => {
                const isSelected = selectedGoals.includes(goal);
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => toggleGoal(goal)}
                    className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer border ${
                      isSelected
                        ? 'bg-[#5E612B] text-white border-[#5E612B] shadow-2xs'
                        : 'bg-[#FAF8F5] text-[#44261B] border-[#E8D5B5] hover:border-[#5E612B]'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                    <span>{goal}</span>
                  </button>
                );
              })}
            </div>

            {/* Botones de acción */}
            <div className="flex justify-end items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCancelGoals}
                disabled={isSavingGoal}
                className="px-4 py-2 text-xs font-bold text-[#A68D74] hover:text-[#44261B] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveGoals}
                disabled={isSavingGoal}
                className="px-5 py-2 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {isSavingGoal ? 'Guardando...' : 'Guardar objetivos'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            {selectedGoals.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {selectedGoals.map((goal) => (
                  <span
                    key={goal}
                    className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#5E612B] text-white shadow-2xs flex items-center gap-1.5"
                  >
                    <Check className="w-3 h-3 text-[#F4E8D1]" />
                    <span>{goal}</span>
                  </span>
                ))}
              </div>
            ) : (
              <div className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-dashed border-[#E8D5B5] text-center">
                <p className="text-xs text-[#A68D74] font-medium">
                  Sin objetivos seleccionados. Hacé clic en <strong>Editar</strong> para personalizar tu entrenamiento.
                </p>
              </div>
            )}

            {/* Preservación de notas médicas existentes */}
            {student.medical_notes && (
              <div className="p-3 bg-[#F4E8D1]/30 rounded-xl border border-[#E8D5B5]/60 text-xs text-[#44261B] flex items-start gap-2">
                <Flame className="w-4 h-4 text-[#D98E2A] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="text-[#5E612B]">Observaciones registradas:</strong> {student.medical_notes}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 6. CERRAR SESIÓN                                               */}
      {/* ============================================================== */}
      <div className="pt-2 pb-6 text-center">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full sm:w-auto px-6 py-3 rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold transition-all inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar Sesión de Mi Cuenta</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* MODAL DE QR DE INGRESO (CONSERVADO)                           */}
      {/* ============================================================== */}
      {showQRModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full text-center shadow-2xl border border-[#E8D5B5]">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#44261B] bg-[#F4E8D1] px-3 py-1 rounded-full border border-[#E8D5B5]">
                Pase de Acceso Sermoa
              </span>
              <button
                onClick={() => setShowQRModal(false)}
                className="text-[#A68D74] hover:text-[#44261B] text-sm font-bold p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <h3 className="text-lg font-black text-[#44261B]">
              {student.first_name} {student.last_name}
            </h3>
            <p className="text-xs text-[#5E612B] mb-4">
              DNI: {student.id_number || '38.921.450'}
            </p>

            <div className="p-4 bg-[#F7F3EC] border-2 border-dashed border-[#E8D5B5] rounded-3xl inline-block shadow-inner my-2">
              <QRCodeSVG
                value={qrPassPayload}
                size={190}
                level="H"
                includeMargin={true}
              />
            </div>

            <p className="text-[11px] text-[#A68D74] mt-3 leading-relaxed">
              Muestra este código al profesor o acerca tu pantalla al tótem de recepción al ingresar.
            </p>

            <button
              onClick={() => setShowQRModal(false)}
              className="mt-5 w-full py-3 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] font-extrabold text-xs rounded-2xl transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
