import React, { useState, useEffect } from 'react';
import {
  Home,
  Calendar,
  Clock,
  MapPin,
  QrCode,
  User,
  Plus,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  LogOut,
  Menu,
  ArrowLeft,
  ShieldCheck,
  ArrowRight,
  CreditCard
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useStudioStore } from '../../store/studioStore';
import {
  MONTHS_SPANISH,
  getTodayArgentinaISO,
  getDayOfWeekFromISODate,
  getArgentinaWeekDates,
  addDaysToISODate,
  doesClassOccurOnDate,
  getBookingStartTimestampAR,
  isBookingUpcomingAR,
} from '../../utils/date';

/**
 * Determina la fecha laboral inicial del calendario del alumno (Lunes a Viernes) en horario de Argentina.
 * Durante sábado y domingo apunta al lunes de la próxima semana laboral sin alterar la fecha real del sistema.
 */
function getStudentWorkdayDateStr(todayIso: string): string {
  const dow = getDayOfWeekFromISODate(todayIso);
  if (dow === 6) return addDaysToISODate(todayIso, 2);
  if (dow === 0) return addDaysToISODate(todayIso, 1);
  return todayIso;
}

/**
 * Formatea el encabezado del rango semanal contemplando mismo mes, cambio de mes y cambio de año.
 */
function formatStudentWeekRangeLabel(startIso: string, endIso: string): string {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startMonth = (MONTHS_SPANISH[sm - 1] || '').toLowerCase();
  const endMonth = (MONTHS_SPANISH[em - 1] || '').toLowerCase();

  if (sy !== ey) {
    return `Semana del ${sd} de ${startMonth} de ${sy} al ${ed} de ${endMonth} de ${ey}`;
  }
  if (sm !== em) {
    return `Semana del ${sd} de ${startMonth} al ${ed} de ${endMonth}`;
  }
  return `Semana del ${sd} al ${ed} de ${startMonth}`;
}
import { StudentRegisterView } from './StudentRegisterView';
import { StudentHomeDashboard } from './StudentHomeDashboard';
import { StudentProfileView } from './StudentProfileView';
import { StudentBookingsTab } from './StudentBookingsTab';
import { StudentRoutinesTab } from './StudentRoutinesTab';
import { StudentPaymentsTab } from './StudentPaymentsTab';
import { StudentCheckinModal } from '../checkin/StudentCheckinModal';
import { BuyPackModal } from '../payments/BuyPackModal';
import { StudentWhatsAppConsentModal } from './StudentWhatsAppConsentModal';
import { useConfirm } from '../../contexts/ConfirmContext';
import { ClassSchedule } from '../../types';
import { Dumbbell } from 'lucide-react';

export interface StudentPortalViewProps {
  onNavigate?: (view: string) => void;
}

export const StudentPortalView: React.FC<StudentPortalViewProps> = ({ onNavigate }) => {
  const {
    studio,
    branches,
    activities,
    classes,
    profiles,
    currentStudentId,
    setCurrentStudentId,
    bookClass,
    currentUser,
    currentRole,
    bookings,
    waitlist,
    processWaitlistResponse,
    expireWaitlistEntry,
    getEnrichedClasses,
    logout,
    updateWhatsAppConsent,
  } = useStudioStore();
  const { confirm } = useConfirm();

  const handleLogout = async () => {
    const isConfirmed = await confirm('¿Deseas cerrar tu sesión?', {
      title: 'Cerrar Sesión',
      confirmText: 'Cerrar Sesión',
      type: 'warning',
    });
    if (isConfirmed) {
      if (onNavigate) {
        onNavigate('login');
      }
      await logout();
      window.location.hash = '#login';
    }
  };

  const isStaff = currentUser?.role === 'admin' || currentUser?.role === 'instructor' || currentRole === 'admin' || currentRole === 'instructor';
  const staffRole = (currentUser?.role === 'instructor' || currentRole === 'instructor') ? 'instructor' : 'admin';

  const handleGoToStaff = () => {
    const target = staffRole === 'instructor' ? 'classes' : 'dashboard';
    if (onNavigate) {
      onNavigate(target);
    } else {
      window.location.hash = `#${target}`;
    }
  };

  const [activeTab, setActiveTab] = useState<'home' | 'my_profile' | 'schedule' | 'my_bookings' | 'my_routines' | 'my_payments' | 'register'>('home');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedDiscipline, setSelectedDiscipline] = useState('');
  const [selectedInstructorId, setSelectedInstructorId] = useState('');
  const [collapsedDays, setCollapsedDays] = useState<Record<string, boolean>>({});
  const [weekRefDateStr, setWeekRefDateStr] = useState<string>(() =>
    getStudentWorkdayDateStr(getTodayArgentinaISO())
  );
  const [scheduleViewMode, setScheduleViewMode] = useState<'calendar' | 'list'>('calendar');
  const [showCheckinGPSModal, setShowCheckinGPSModal] = useState(false);
  const [isBuyPackOpen, setIsBuyPackOpen] = useState(false);
  const [feedbackModal, setFeedbackModal] = useState<{
    isOpen: boolean;
    type: 'success' | 'error' | 'waitlist' | 'info';
    title: string;
    message: string;
    className?: string;
    time?: string;
    date?: string;
  } | null>(null);

  // Toggle de colapso de día
  const toggleDayCollapse = (dateStr: string, defaultState: boolean) => {
    setCollapsedDays((prev) => {
      const current = prev[dateStr] !== undefined ? prev[dateStr] : defaultState;
      return { ...prev, [dateStr]: !current };
    });
  };

  // Si Mercado Pago redirige al Portal con confirmación de pago
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashQueryIndex = window.location.hash.indexOf('?');
    const hashParams = hashQueryIndex !== -1 ? new URLSearchParams(window.location.hash.substring(hashQueryIndex)) : null;

    const status = searchParams.get('status') || searchParams.get('collection_status') || hashParams?.get('status') || hashParams?.get('collection_status');
    const hasPurchaseId = searchParams.has('purchase_id') || hashParams?.has('purchase_id');
    const isApproved = status === 'success' || status === 'approved' || (hasPurchaseId && status !== 'failure' && status !== 'rejected');

    if (isApproved) {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      setActiveTab('my_payments');
      // Limpiar parámetros de la URL manteniendo hash limpio del portal alumno
      window.history.replaceState({}, document.title, window.location.pathname + '#portal-alumno');
    }
  }, []);

  // Waitlist Confirmation state
  const [pendingWaitlistId, setPendingWaitlistId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'confirm_waitlist') {
      const waitlistId = params.get('waitlist_id');
      if (waitlistId) {
        setPendingWaitlistId(waitlistId);
      }
    }
  }, []);

  // Simulación de login: permitimos elegir un estudiante para probar
  const students = profiles.filter((p) => p.role === 'client');
  // Usamos el estudiante emulado (si es estudiante), o el que esté seleccionado, o currentUser si es estudiante
  const currentStudent = profiles.find((p) => p.id === currentStudentId && p.role === 'client') || (currentUser?.role === 'client' ? currentUser : null);

  // Modal de autorización de WhatsApp (Alumnos existentes - una sola vez)
  const [isWhatsAppModalDismissedSession, setIsWhatsAppModalDismissedSession] = useState(false);

  // Se muestra si el alumno no ha sido consultado (whatsapp_prompted_at no definido) y no descartó temporalmente en la sesión
  const shouldShowWhatsAppModal = Boolean(
    currentStudent &&
    currentStudent.role === 'client' &&
    !currentStudent.whatsapp_prompted_at &&
    !isWhatsAppModalDismissedSession &&
    !sessionStorage.getItem(`wa_modal_dismissed_${currentStudent.id}`)
  );

  const handleAcceptWhatsApp = async () => {
    if (!currentStudent) return;
    const res = await updateWhatsAppConsent(true, 'accept');
    if (!res.success) {
      alert(res.message || 'No se pudo guardar tu autorización en el servidor. Intenta nuevamente.');
    }
  };

  const handleDismissWhatsApp = async () => {
    if (!currentStudent) return;
    const res = await updateWhatsAppConsent(false, 'dismiss');
    if (!res.success) {
      alert(res.message || 'No se pudo registrar tu elección en el servidor. Intenta nuevamente.');
    }
  };

  const handleCloseWhatsAppModal = () => {
    if (!currentStudent) return;
    // Cierre neutral ("X"): NO asume consentimiento en la base de datos,
    // solo pospone el cartel en esta sesión para no entorpecer la navegación.
    sessionStorage.setItem(`wa_modal_dismissed_${currentStudent.id}`, 'true');
    setIsWhatsAppModalDismissedSession(true);
  };

  // Expiration Checker for Waitlist
  useEffect(() => {
    const hasPendingWaitlist = waitlist.some((w) => w.status === 'pending_confirmation' && w.expires_at);
    if (!hasPendingWaitlist) return;

    const timer = setInterval(() => {
      const now = Date.now();
      waitlist.forEach((w) => {
        if (w.status === 'pending_confirmation' && w.expires_at) {
          if (now >= new Date(w.expires_at).getTime()) {
            expireWaitlistEntry(w.id);
          }
        }
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [waitlist]);

  const todayAR = getTodayArgentinaISO();
  const safeWeekRefDateStr =
    typeof weekRefDateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(weekRefDateStr)
      ? weekRefDateStr
      : getStudentWorkdayDateStr(todayAR);
  const businessWeekDays = getArgentinaWeekDates(safeWeekRefDateStr)
    .slice(0, 5)
    .map((d) => {
      const [, mm] = d.dateStr.split('-').map(Number);
      return {
        ...d,
        monthName: MONTHS_SPANISH[mm - 1] || '',
      };
    });

  // Flag interno para mostrar/ocultar el selector de Disciplina en Reservar Clase.
  // Actualmente el estudio opera solo con Pilates Reformer; poner en true si se suman nuevas actividades.
  const SHOW_DISCIPLINE_FILTER = false;

  // Identificación real en Supabase de la actividad Pilates Reformer
  const studioActivities = (activities || []).filter(
    (a) => !studio?.id || !a.studio_id || a.studio_id === studio.id
  );
  const pilatesReformerActivity =
    studioActivities.find((a) => a.name?.trim().toLowerCase() === 'pilates reformer') ||
    studioActivities.find((a) => a.name?.toLowerCase().includes('pilates reformer')) ||
    null;

  const isPilatesReformerClass = (c: ClassSchedule): boolean => {
    if (pilatesReformerActivity && c.activity_id) {
      return c.activity_id === pilatesReformerActivity.id;
    }
    const actName = (c.activity?.name || '').trim().toLowerCase();
    const titleName = (c.title || '').trim().toLowerCase();
    return actName.includes('pilates reformer') || titleName.includes('pilates reformer');
  };

  // Obtener clases enriquecidas activas del estudio actual
  const enrichedClasses = getEnrichedClasses();
  const activeStudioClasses = enrichedClasses.filter(
    (c) =>
      !c.is_cancelled &&
      c.is_active !== false &&
      (!studio?.id || !c.studio_id || c.studio_id === studio.id) &&
      (SHOW_DISCIPLINE_FILTER || isPilatesReformerClass(c))
  );

  const studioBranches = branches.filter(
    (b) => !studio?.id || !b.studio_id || b.studio_id === studio.id
  );

  // Disciplinas reales disponibles en el estudio (conservadas para futura reactivación del selector)
  const disciplineOptions = Array.from(
    new Map(
      [
        ...studioActivities.map((a) => a.name?.trim()),
        ...activeStudioClasses.map((c) => (c.activity?.name || c.title || '').trim()),
      ]
        .filter((name): name is string => Boolean(name))
        .map((name) => [name.toLowerCase(), name])
    ).values()
  ).sort((a, b) => a.localeCompare(b, 'es'));

  // Profesores reales del estudio (instructores o perfiles con clases activas asignadas)
  const activeClassInstructorIds = new Set(
    activeStudioClasses.map((c) => c.instructor_id).filter(Boolean)
  );
  const instructors = profiles.filter(
    (p) =>
      (!studio?.id || !p.studio_id || p.studio_id === studio.id) &&
      (p.role === 'instructor' || p.is_instructor || activeClassInstructorIds.has(p.id))
  );

  // Filtrado de clases según Sede, Profesor (y Disciplina cuando el selector esté habilitado)
  const filteredScheduleClasses = activeStudioClasses.filter((c) => {
    if (selectedBranchId && c.branch_id !== selectedBranchId) return false;
    if (selectedInstructorId && c.instructor_id !== selectedInstructorId) return false;
    if (SHOW_DISCIPLINE_FILTER && selectedDiscipline && selectedDiscipline !== 'ALL') {
      const targetDisc = selectedDiscipline.trim().toLowerCase();
      const matchActivity = (c.activity?.name || '').trim().toLowerCase().includes(targetDisc);
      const matchTitle = (c.title || '').trim().toLowerCase().includes(targetDisc);
      if (!matchActivity && !matchTitle) return false;
    }
    return true;
  });

  // Helper compartido para determinar si un turno ya pasó o inició en hora oficial de Argentina
  const isSlotPastOrStartedAR = (dateStr: string, startTime?: string): boolean => {
    if (dateStr < todayAR) return true;
    const startMs = getBookingStartTimestampAR(dateStr, startTime);
    if (startMs !== null) {
      return startMs <= Date.now();
    }
    return false;
  };

  // Helper compartido para obtener clases exactas del día (recurrentes vs fecha específica)
  const getClassesForDate = (dateStr: string) =>
    filteredScheduleClasses
      .filter((c) => doesClassOccurOnDate(c, dateStr))
      .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

  // Helper compartido para ocupación real (todos los alumnos, estudio, clase y fecha exacta, excluyendo cancelaciones)
  const getActiveBookingsForSlot = (classId: string, dateStr: string) =>
    (bookings || []).filter(
      (b) =>
        b.class_id === classId &&
        (!studio?.id || !b.studio_id || b.studio_id === studio.id) &&
        typeof b.booking_date === 'string' &&
        b.booking_date.split('T')[0] === dateStr &&
        (b.status === 'confirmed' || b.status === 'attended')
    );

  const handleBook = (cls: ClassSchedule, dateStr?: string) => {
    if (!currentStudent) return;

    const todayDateStr = getTodayArgentinaISO();
    const targetDateStr = dateStr || todayDateStr;

    // Validation: Date in the past (hora oficial de Argentina)
    if (targetDateStr < todayDateStr) {
      alert('No es posible reservar un turno de una fecha que ya pasó.');
      return;
    }

    // Validation: Time in the past or already started for today (hora oficial de Argentina)
    if (targetDateStr === todayDateStr && cls.start_time) {
      const startMs = getBookingStartTimestampAR(targetDateStr, cls.start_time);
      if (startMs !== null && startMs <= Date.now()) {
        setFeedbackModal({
          isOpen: true,
          type: 'info',
          title: 'Horario no disponible',
          message: 'El horario de inicio para esta clase ya ha pasado.',
          className: cls.title,
          time: cls.start_time,
          date: targetDateStr,
        });
        return;
      }
    }

    // Validación 1: Informe Médico obligatorio
    if (currentStudent.status === 'pending_approval' || !currentStudent.has_medical_certificate) {
      setFeedbackModal({
        isOpen: true,
        type: 'error',
        title: 'Informe Médico Requerido',
        message: currentStudent.status === 'pending_approval'
          ? 'Tu solicitud de registro y ficha médica están siendo evaluadas por la administración. Podrás reservar tus turnos una vez aprobada tu cuenta.'
          : 'Para reservar turnos es requisito obligatorio tener validado y aprobado el informe médico / apto físico por la administración.',
        className: cls.title,
        time: cls.start_time,
        date: targetDateStr,
      });
      return;
    }

    // Validación 2: Créditos disponibles requeridos
    const availableCredits = currentStudent.credits_balance || 0;
    if (availableCredits < 1) {
      setFeedbackModal({
        isOpen: true,
        type: 'info',
        title: 'Sin Créditos Disponibles',
        message: 'No cuentas con créditos disponibles para reservar esta clase. Por favor adquiere un pack de clases para continuar.',
        className: cls.title,
        time: cls.start_time,
        date: targetDateStr,
      });
      setIsBuyPackOpen(true);
      return;
    }

    // We need to pass the date because if we book for tomorrow, it shouldn't book for today.
    // If no date is passed, it falls back to the store default (today).
    const res = bookClass(cls.id, currentStudent.id, targetDateStr, false);

    if (!res.success) {
      if (res.message.toLowerCase().includes('créditos')) {
        setFeedbackModal({
          isOpen: true,
          type: 'info',
          title: 'Sin Créditos Disponibles',
          message: res.message || 'No cuentas con créditos disponibles para reservar turnos.',
          className: cls.title,
          time: cls.start_time,
          date: targetDateStr,
        });
        setIsBuyPackOpen(true);
      } else {
        setFeedbackModal({
          isOpen: true,
          type: 'error',
          title: res.message.toLowerCase().includes('médico') || res.message.toLowerCase().includes('revisión')
            ? 'Informe Médico Requerido'
            : 'No se pudo reservar',
          message: res.message || 'Ocurrió un inconveniente al procesar tu solicitud.',
          className: cls.title,
          time: cls.start_time,
          date: targetDateStr,
        });
      }
      return;
    }

    if (res.success) {
      if (res.isWaitlist) {
        setFeedbackModal({
          isOpen: true,
          type: 'waitlist',
          title: '¡Te anotaste en lista de espera!',
          message: res.message || 'Te notificaremos por WhatsApp y en la app apenas se libere un lugar.',
          className: cls.title,
          time: cls.start_time,
          date: targetDateStr,
        });
      } else {
        confetti({
          particleCount: 60,
          spread: 70,
          origin: { y: 0.65 },
          colors: ['#736355', '#a69688', '#44261B', '#E8D5B5'],
        });
        setFeedbackModal({
          isOpen: true,
          type: 'success',
          title: '¡Reserva Confirmada!',
          message: 'Tu lugar en la clase quedó reservado con éxito. ¡Te esperamos!',
          className: cls.title,
          time: cls.start_time,
          date: targetDateStr,
        });
      }
    } else {
      setFeedbackModal({
        isOpen: true,
        type: 'error',
        title: 'No se pudo reservar',
        message: res.message || 'Ocurrió un inconveniente al procesar tu solicitud.',
        className: cls.title,
        time: cls.start_time,
        date: targetDateStr,
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F2EB]/60 pb-24 relative overflow-x-hidden flex font-sans selection:bg-[#E8D5B5] selection:text-[#44261B]">

      {/* Decorative Silhouette Watermark in Background (Contraste artístico Sermoa en el lateral) */}
      <div
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden flex items-center justify-end pr-4 sm:pr-8 md:pr-12"
        aria-hidden="true"
      >
        <img
          src="/pilates-silhouette.png"
          alt=""
          className="w-[280px] sm:w-[420px] md:w-[500px] lg:w-[520px] max-w-none opacity-[0.22] select-none mix-blend-multiply translate-x-4 sm:translate-x-6 translate-y-2"
        />
      </div>



      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10 pb-24">

        {/* Student App Topbar */}
        <header className="bg-white/95 backdrop-blur-md border-b border-[#E8D5B5] sticky top-0 z-30 shadow-xs relative">
          <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between">
            <div className="flex items-center space-x-3">


              <div className="w-9 h-9 rounded-xl bg-white border border-[#E8D5B5] p-1 shadow-2xs flex items-center justify-center shrink-0">
                <img
                  src={studio.logo_url || '/logo.png'}
                  alt={studio.name}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h2 className="font-extrabold text-[#44261B] text-sm leading-tight">
                  {studio.name || 'Sermoa'} • Portal
                </h2>
                <span className="text-[11px] text-[#A68D74] font-medium">Pilates & Bienestar</span>
              </div>
            </div>

            {/* Controles superiores: Volver a Panel Admin / Selector de Alumno */}
            <div className="flex items-center space-x-2 sm:space-x-3">
              {isStaff && (
                <button
                  type="button"
                  onClick={handleGoToStaff}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#44261B] hover:bg-[#5E612B] text-[#F4E8D1] border border-[#E8D5B5] shadow-2xs transition-all cursor-pointer"
                  title={staffRole === 'instructor' ? 'Volver al panel del profesor' : 'Volver al panel del administrador'}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E8D5B5]" />
                  <span className="hidden sm:inline">{staffRole === 'instructor' ? 'Panel Profesor' : 'Panel Admin'}</span>
                  <span className="sm:hidden">Gestión</span>
                  <ArrowRight className="w-3 h-3 text-[#E8D5B5]" />
                </button>
              )}

              {isStaff && (
                <div className="flex items-center space-x-1.5">
                  <span className="text-[10px] font-bold text-[#A68D74] uppercase hidden md:inline-block">
                    Alumno:
                  </span>
                  <select
                    value={currentStudent?.id || ''}
                    onChange={(e) => setCurrentStudentId(e.target.value)}
                    className="text-xs border-[#E8D5B5] rounded-xl bg-[#FAF8F5] p-1.5 focus:ring-[#5E612B] focus:border-[#5E612B] max-w-[130px] sm:max-w-[150px] text-[#44261B] font-medium"
                    title="Simulador: Cambiar de Alumno"
                  >
                    <option value="" disabled>Emular Usuario...</option>
                    {students.map(s => (
                      <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Indicador de alumno activo */}
              {currentStudent && (
                <div className="flex items-center space-x-1.5 bg-[#FAF8F5] border border-[#E8D5B5] px-2.5 py-1 rounded-xl">
                  <div className="w-6 h-6 rounded-full bg-[#E8D5B5] text-[#44261B] font-black text-[10px] flex items-center justify-center shrink-0">
                    {currentStudent.first_name?.charAt(0) || 'A'}
                  </div>
                  <span className="text-xs font-bold text-[#44261B] max-w-[110px] truncate hidden sm:inline-block">
                    {currentStudent.first_name}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors border border-[#E8D5B5] cursor-pointer flex items-center justify-center"
                title="Cerrar Sesión"
              >
                <LogOut className="w-4 h-4 text-slate-500 hover:text-rose-600" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area con ancho amplio para el calendario y lista */}
        <main className="max-w-7xl mr-auto ml-0 px-4 sm:px-8 py-6 w-full">

          {/* TAB 1: SCHEDULE / BOOKING */}
          {activeTab === 'schedule' && (
            <div className="space-y-6 max-w-4xl mr-auto ml-0 my-6 animate-fade-in">

              {/* Top Navigation Bar with Back Button */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="flex items-center space-x-2 text-xs font-bold text-[#5E612B] hover:text-[#44261B] bg-white px-3.5 py-2 rounded-xl border border-[#E8D5B5] shadow-2xs transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Volver al Inicio</span>
                </button>

                <span className="text-xs font-black uppercase tracking-wider text-[#A68D74]">
                  Reservar Clase
                </span>
              </div>

              {/* Student Credit Summary Pill or Empty Register Banner */}
              {currentStudent ? (
                <>
                  <div
                    className="text-white rounded-3xl p-5 shadow-soft flex items-center justify-between gap-3 border border-[#E8D5B5]"
                    style={{
                      background: 'linear-gradient(135deg, #44261B 0%, #5E612B 45%, #C18749 100%)',
                    }}
                  >
                    <div>
                      <span className="text-[10px] font-bold tracking-widest uppercase text-[#F4E8D1]/80 block">
                        Estado de tu Membresía
                      </span>
                      <h3 className="text-xl font-extrabold mt-0.5 text-white tracking-wide">
                        {currentStudent.credits_balance === 999
                          ? 'TIENES PASE LIBRE (ILIMITADO)'
                          : !currentStudent.has_medical_certificate || currentStudent.status === 'pending_approval'
                            ? `TIENES ${currentStudent.credits_balance ?? 0} CRÉDITOS (EN ESPERA DE APROBACIÓN MÉDICA)`
                            : (currentStudent.credits_balance ?? 0) <= 0
                              ? '0 CRÉDITOS DISPONIBLES'
                              : `TIENES ${currentStudent.credits_balance} CRÉDITOS DISPONIBLES`}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('my_profile')}
                      className="px-3.5 py-2 bg-[#F4E8D1] text-[#44261B] font-extrabold text-xs rounded-xl shadow-xs hover:bg-white transition-colors flex items-center space-x-1.5 cursor-pointer shrink-0"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#5E612B]" />
                      <span>Ver Pase</span>
                    </button>
                  </div>

                  {(!currentStudent.has_medical_certificate || currentStudent.status === 'pending_approval') && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-amber-950 animate-fade-in shadow-xs">
                      <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-amber-900">
                          {currentStudent.status === 'pending_approval'
                            ? 'Ficha Médica y Registro en Revisión'
                            : 'Informe Médico Pendiente de Validación'}
                        </h4>
                        <p className="text-xs text-amber-900 font-semibold mt-0.5 leading-relaxed">
                          {currentStudent.status === 'pending_approval'
                            ? 'Podrás reservar turnos una vez que la administración valide tu ficha médica y autorice tu cuenta.'
                            : 'Para poder reservar clases, es requisito indispensable que la administración valide tu apto médico físico.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {currentStudent.has_medical_certificate && currentStudent.status === 'active' && (currentStudent.credits_balance || 0) <= 0 && (
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8D5B5] flex items-center justify-between gap-3 text-[#44261B] animate-fade-in shadow-xs">
                      <div className="flex items-center space-x-3">
                        <div className="p-2.5 rounded-xl bg-[#F4E8D1] text-[#5E612B] shrink-0">
                          <CreditCard className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black uppercase tracking-wider text-[#44261B]">
                            No tienes créditos disponibles
                          </h4>
                          <p className="text-xs text-slate-600 font-semibold mt-0.5 leading-relaxed">
                            Adquiere un pack de clases para poder reservar tus turnos en el estudio.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsBuyPackOpen(true)}
                        className="px-4 py-2 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer shadow-xs"
                      >
                        Comprar Pack
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-white rounded-3xl p-6 text-center border border-slate-200 shadow-soft space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto shadow-xs border border-brand-100">
                    <User className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">Bienvenido al Portal de Alumnos</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Aún no hay alumnos activos registrados en el sistema. Puedes completar tu ficha médica para solicitar tu ingreso.
                  </p>
                </div>
              )}

              {/* BARRA DE FILTROS Y SELECTOR DE VISTA */}
              <div className="bg-white p-4 sm:p-5 rounded-3xl border border-[#E8D5B5] shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Filtros: Sede, Disciplina, Profesor */}
                  <div className="flex flex-wrap items-center gap-3">
                    {/* Filtro Sede */}
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-[#A68D74]">Sede:</span>
                      <select
                        value={selectedBranchId}
                        onChange={(e) => setSelectedBranchId(e.target.value)}
                        className="px-3 py-1.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none shadow-2xs cursor-pointer"
                      >
                        <option value="">Todas las Sedes</option>
                        {studioBranches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Filtro Disciplina (oculto mientras el estudio opere solo con Pilates Reformer) */}
                    {SHOW_DISCIPLINE_FILTER && (
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-[#A68D74]">Disciplina:</span>
                        <select
                          value={selectedDiscipline}
                          onChange={(e) => setSelectedDiscipline(e.target.value)}
                          className="px-3 py-1.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none shadow-2xs cursor-pointer"
                        >
                          <option value="">Todas las Disciplinas</option>
                          {disciplineOptions.map((disc) => (
                            <option key={disc} value={disc}>
                              {disc.toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Filtro Profesor */}
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-[#A68D74]">Profesor:</span>
                      <select
                        value={selectedInstructorId}
                        onChange={(e) => setSelectedInstructorId(e.target.value)}
                        className="px-3 py-1.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none shadow-2xs cursor-pointer"
                      >
                        <option value="">Todos los Profesores</option>
                        {instructors.map((ins) => (
                          <option key={ins.id} value={ins.id}>
                            {ins.first_name} {ins.last_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Botón Reset Filtros (mantiene intacto el filtro interno de Pilates Reformer) */}
                    {(selectedBranchId || selectedInstructorId || (SHOW_DISCIPLINE_FILTER && selectedDiscipline)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBranchId('');
                          if (SHOW_DISCIPLINE_FILTER) setSelectedDiscipline('');
                          setSelectedInstructorId('');
                        }}
                        className="text-xs font-bold text-[#CB563C] hover:text-[#44261B] underline transition-colors cursor-pointer ml-1"
                      >
                        Limpiar Filtros
                      </button>
                    )}
                  </div>

                  {/* Switcher: Calendario vs Lista */}
                  <div className="flex items-center space-x-1.5 bg-[#FAF8F5] p-1 rounded-2xl border border-[#E8D5B5]/60 shrink-0">
                    <button
                      type="button"
                      onClick={() => setScheduleViewMode('calendar')}
                      className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${scheduleViewMode === 'calendar'
                        ? 'bg-[#5E612B] text-[#F4E8D1] shadow-2xs'
                        : 'text-[#A68D74] hover:text-[#44261B]'
                        }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Calendario</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScheduleViewMode('list')}
                      className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${scheduleViewMode === 'list'
                        ? 'bg-[#5E612B] text-[#F4E8D1] shadow-2xs'
                        : 'text-[#A68D74] hover:text-[#44261B]'
                        }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Por Día</span>
                    </button>
                  </div>
                </div>

                {/* Navegador de Semana (Lunes a Viernes) */}
                <div className="flex items-center justify-between pt-2 border-t border-[#E8D5B5]/40">
                  <button
                    type="button"
                    onClick={() =>
                      setWeekRefDateStr((prev) =>
                        addDaysToISODate(
                          typeof prev === 'string' && /^\d{4}-\d{2}-\d{2}/.test(prev)
                            ? prev
                            : getStudentWorkdayDateStr(todayAR),
                          -7
                        )
                      )
                    }
                    className="p-1.5 rounded-xl border border-[#E8D5B5] text-[#5E612B] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                    title="Semana anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center space-x-2 text-center">
                    <span className="text-xs sm:text-sm font-extrabold text-[#44261B]">
                      {businessWeekDays.length > 0
                        ? formatStudentWeekRangeLabel(
                            businessWeekDays[0].dateStr,
                            businessWeekDays[businessWeekDays.length - 1].dateStr
                          )
                        : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWeekRefDateStr(getStudentWorkdayDateStr(getTodayArgentinaISO()))}
                      className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-[#F4E8D1] text-[#5E612B] hover:bg-[#E8D5B5] transition-colors cursor-pointer"
                    >
                      Hoy
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setWeekRefDateStr((prev) =>
                        addDaysToISODate(
                          typeof prev === 'string' && /^\d{4}-\d{2}-\d{2}/.test(prev)
                            ? prev
                            : getStudentWorkdayDateStr(todayAR),
                          7
                        )
                      )
                    }
                    className="p-1.5 rounded-xl border border-[#E8D5B5] text-[#5E612B] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                    title="Semana siguiente"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* ========================================================================= */}
              {/* VISTA 1: FORMATO CALENDARIO SEMANAL (LUNES A VIERNES) */}
              {/* ========================================================================= */}
              {scheduleViewMode === 'calendar' && (
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 animate-fade-in">
                  {businessWeekDays.map((wd) => {
                    const dayClasses = getClassesForDate(wd.dateStr);
                    const isToday = wd.isToday;
                    const isPastDay = wd.isPast;

                    return (
                      <div
                        key={wd.dateStr}
                        className={`rounded-2xl border transition-all flex flex-col ${isPastDay
                          ? 'bg-[#FAF8F5]/50 border-slate-200 opacity-70'
                          : isToday
                            ? 'bg-[#FAF8F5] border-[#5E612B]/70 shadow-sm'
                            : 'bg-white border-[#E8D5B5]'
                          }`}
                      >
                        {/* Cabecera del día */}
                        <div
                          className={`p-3 text-center border-b ${isToday
                            ? 'bg-[#5E612B] text-[#F4E8D1]'
                            : isPastDay
                              ? 'bg-slate-100 border-slate-200 text-slate-500'
                              : 'border-[#E8D5B5]/60 bg-[#FAF8F5]'
                            } rounded-t-2xl`}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            <span className={`text-[11px] uppercase font-extrabold block ${isToday ? 'text-[#F4E8D1]' : isPastDay ? 'text-slate-500' : 'text-[#A68D74]'}`}>
                              {wd.dayName}
                            </span>
                            {isPastDay && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-slate-200 text-slate-600">
                                Pasado
                              </span>
                            )}
                          </div>
                          <span className={`text-base font-black block mt-0.5 ${isToday ? 'text-white' : isPastDay ? 'text-slate-500' : 'text-[#44261B]'}`}>
                            {wd.dayNumber}
                          </span>
                        </div>

                        {/* Lista de clases dentro de la columna del día */}
                        <div className="p-2.5 space-y-2.5 flex-1 min-h-[260px]">
                          {dayClasses.length === 0 ? (
                            <div className="h-full flex items-center justify-center p-3 text-center">
                              <span className="text-[11px] text-[#A68D74] italic">Sin clases</span>
                            </div>
                          ) : (
                            dayClasses.map((cls) => {
                              const classBookings = getActiveBookingsForSlot(cls.id, wd.dateStr);
                              const enrolled = classBookings.length;
                              const isFull = enrolled >= cls.max_capacity;

                              const isAlreadyBooked = currentStudent
                                ? classBookings.some((b) => b.student_id === currentStudent.id)
                                : false;

                              const instructorName = cls.instructor
                                ? `${cls.instructor.first_name} ${cls.instructor.last_name || ''}`.trim()
                                : 'Profesor Sermoa';

                              const isPastTime = isSlotPastOrStartedAR(wd.dateStr, cls.start_time);

                              return (
                                <div
                                  key={cls.id}
                                  className={`rounded-xl p-3 border shadow-2xs transition-all space-y-2 text-left ${isPastTime
                                    ? 'bg-slate-50/80 border-slate-200 text-slate-400'
                                    : 'bg-[#FAF8F5] hover:bg-white border-[#E8D5B5]'
                                    }`}
                                >
                                  {/* Horario y Cupos (sin la píldora repetitiva de disciplina) */}
                                  <div className="flex items-center justify-between gap-1">
                                    <div className={`flex items-center gap-1.5 text-xs font-black ${isPastTime ? 'text-slate-400' : 'text-[#44261B]'}`}>
                                      <Clock className={`w-3.5 h-3.5 ${isPastTime ? 'text-slate-400' : 'text-[#5E612B]'}`} />
                                      <span>{cls.start_time} a {cls.end_time} hs</span>
                                    </div>
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${isPastTime
                                        ? 'bg-slate-200/70 text-slate-500'
                                        : isFull
                                          ? 'bg-rose-100 text-[#CB563C]'
                                          : 'bg-[#eaede7] text-[#5E612B]'
                                        }`}
                                    >
                                      {isPastTime ? 'Finalizado' : `${enrolled}/${cls.max_capacity} cupos`}
                                    </span>
                                  </div>

                                  {/* Profesor */}
                                  <div className={`text-[11px] font-semibold truncate ${isPastTime ? 'text-slate-400' : 'text-[#A68D74]'}`}>
                                    {instructorName}
                                  </div>

                                  {/* Botón Reservar Turno */}
                                  {isAlreadyBooked ? (
                                    <div className="w-full py-1.5 rounded-xl bg-[#F4E8D1] text-[#5E612B] text-[11px] font-extrabold text-center border border-[#E8D5B5]">
                                      Anotado
                                    </div>
                                  ) : isPastTime ? (
                                    <div className="w-full py-1.5 rounded-xl bg-slate-100 text-slate-400 text-[11px] font-bold text-center border border-slate-200 select-none">
                                      No disponible
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleBook(cls, wd.dateStr)}
                                      className={`w-full py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${isFull
                                        ? 'bg-[#C18749] hover:bg-[#44261B] text-white'
                                        : 'bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1]'
                                        }`}
                                    >
                                      {isFull ? 'Lista Espera' : 'Reservar Turno'}
                                    </button>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ========================================================================= */}
              {/* VISTA 2: FORMATO LISTA POR DÍA / EN FILAS (CONFORME A IMAGEN 1) */}
              {/* ========================================================================= */}
              {scheduleViewMode === 'list' && (
                <div className="space-y-4 animate-fade-in">
                  {businessWeekDays.map((wd) => {
                    const dayClasses = getClassesForDate(wd.dateStr);
                    const isToday = wd.isToday;
                    const isPastDay = wd.isPast;
                    const defaultCollapsed = isPastDay;
                    const isCollapsed = collapsedDays[wd.dateStr] !== undefined ? collapsedDays[wd.dateStr] : defaultCollapsed;
                    const monthName = wd.monthName;

                    return (
                      <div
                        key={wd.dateStr}
                        className={`rounded-2xl border transition-all overflow-hidden ${isPastDay
                          ? 'bg-[#FAF8F5]/40 border-slate-200 opacity-75'
                          : isToday
                            ? 'bg-white border-[#5E612B]/70 shadow-sm ring-1 ring-[#5E612B]/20'
                            : 'bg-white border-[#E8D5B5] shadow-xs'
                          }`}
                      >
                        {/* Header del Día Plegable */}
                        <button
                          type="button"
                          onClick={() => toggleDayCollapse(wd.dateStr, defaultCollapsed)}
                          className={`w-full flex items-center justify-between px-4 sm:px-6 py-3.5 text-left transition-colors cursor-pointer ${isToday
                            ? 'bg-[#F4E8D1]/70 hover:bg-[#F4E8D1]'
                            : isPastDay
                              ? 'bg-slate-100/70 hover:bg-slate-100 text-slate-500'
                              : 'bg-[#FAF8F5] hover:bg-[#F4E8D1]/40'
                            }`}
                        >
                          <div className="flex items-center space-x-3">
                            <div className={`w-2 h-2 rounded-full ${isToday ? 'bg-[#5E612B]' : isPastDay ? 'bg-slate-400' : 'bg-[#A68D74]'}`} />
                            <div className="flex items-center gap-2">
                              <span className={`text-xs sm:text-sm font-black uppercase tracking-wider ${isPastDay ? 'text-slate-600' : 'text-[#44261B]'}`}>
                                {wd.dayName} {wd.dayNumber} DE {monthName.toUpperCase()}
                              </span>
                              {isToday && (
                                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#5E612B] text-white">
                                  Hoy
                                </span>
                              )}
                              {isPastDay && (
                                <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                                  Pasado
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center space-x-3">
                            <span className="text-xs font-bold text-[#A68D74]">
                              {dayClasses.length} {dayClasses.length === 1 ? 'clase' : 'clases'}
                            </span>
                            <div className="p-1 text-[#A68D74] hover:text-[#44261B] rounded-lg">
                              {isCollapsed ? (
                                <ChevronDown className="w-4 h-4 text-[#A68D74]" />
                              ) : (
                                <ChevronUp className="w-4 h-4 text-[#5E612B]" />
                              )}
                            </div>
                          </div>
                        </button>

                        {/* Contenido de Turnos en Filas */}
                        {!isCollapsed && (
                          <div className="divide-y divide-[#E8D5B5]/60 p-2 sm:p-3 bg-white">
                            {dayClasses.length > 0 ? (
                              dayClasses.map((cls) => {
                                const cellDateStr = wd.dateStr;
                                const classBookings = getActiveBookingsForSlot(cls.id, cellDateStr);
                                const enrolledCount = classBookings.length;
                                const isFull = enrolledCount >= cls.max_capacity;

                                // Verificar si este alumno ya está inscripto
                                const isAlreadyBooked = currentStudent
                                  ? classBookings.some((b) => b.student_id === currentStudent.id)
                                  : false;

                                const instructorName = cls.instructor
                                  ? `${cls.instructor.first_name} ${cls.instructor.last_name || ''}`.trim()
                                  : 'Profesor Sermoa';

                                const isPastTime = isSlotPastOrStartedAR(cellDateStr, cls.start_time);

                                return (
                                  <div
                                    key={cls.id}
                                    className={`p-3 sm:p-4 rounded-xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group relative border ${isPastTime
                                      ? 'bg-slate-50/70 border-slate-200 text-slate-400'
                                      : 'hover:bg-[#FAF8F5] border-transparent hover:border-[#E8D5B5]'
                                      }`}
                                  >
                                    {/* Izquierda: Horario, Disciplina, Profesor */}
                                    <div className="flex items-start sm:items-center space-x-3.5 flex-1 min-w-0">
                                      {/* Indicador de color */}
                                      <div
                                        className="w-2.5 h-2.5 rounded-full shrink-0 mt-1 sm:mt-0"
                                        style={{ backgroundColor: isPastTime ? '#cbd5e1' : (cls.activity?.color || cls.color || '#5E612B') }}
                                      />

                                      {/* Horario */}
                                      <div className={`font-black text-xs sm:text-sm tracking-tight shrink-0 min-w-[95px] ${isPastTime ? 'text-slate-400' : 'text-[#44261B]'}`}>
                                        {cls.start_time}–{cls.end_time}
                                      </div>

                                      <span className="text-[#E8D5B5] hidden sm:inline">|</span>

                                      {/* Disciplina */}
                                      <div className={`font-extrabold text-xs sm:text-sm truncate ${isPastTime ? 'text-slate-400' : 'text-[#44261B] group-hover:text-[#5E612B]'}`}>
                                        {cls.title}
                                      </div>

                                      <span className="text-[#E8D5B5] hidden sm:inline">|</span>

                                      {/* Profesor */}
                                      <div className={`text-xs font-semibold truncate ${isPastTime ? 'text-slate-400' : 'text-[#A68D74]'}`}>
                                        {instructorName}
                                      </div>
                                    </div>

                                    {/* Derecha: Cupos y Botón Reservar / Estado */}
                                    <div className="flex items-center justify-between sm:justify-end space-x-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E8D5B5]/50">
                                      {/* Cupos ocupados / capacidad total */}
                                      <span
                                        className={`text-xs font-extrabold px-2.5 py-1 rounded-full border ${isPastTime
                                          ? 'bg-slate-100 border-slate-200 text-slate-400'
                                          : isFull
                                            ? 'bg-rose-50 border-rose-200 text-[#CB563C]'
                                            : 'bg-[#eaede7] border-[#cadbcd] text-[#5E612B]'
                                          }`}
                                      >
                                        {isPastTime ? 'Finalizado' : `${enrolledCount}/${cls.max_capacity} cupos`}
                                      </span>

                                      {/* Botón de Acción */}
                                      {isAlreadyBooked ? (
                                        <span className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-[#F4E8D1] text-[#5E612B] text-xs font-extrabold border border-[#E8D5B5]">
                                          <CheckCircle2 className="w-3.5 h-3.5 text-[#5E612B]" />
                                          <span>Anotado</span>
                                        </span>
                                      ) : isPastTime ? (
                                        <span className="inline-block px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-400 border border-slate-200 select-none">
                                          No disponible
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleBook(cls, cellDateStr)}
                                          className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all shadow-xs cursor-pointer ${isFull
                                            ? 'bg-[#C18749] hover:bg-[#44261B] text-white'
                                            : 'bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1]'
                                            }`}
                                        >
                                          {isFull ? 'Lista Espera' : 'Reservar'}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })
                            ) : (
                              <div className="py-6 text-center text-[#A68D74]">
                                <p className="text-xs font-medium">No hay clases programadas para este día</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          )}

          {/* TAB 0: HOME DASHBOARD (Dashboard rediseñado: Próxima clase, Reservar, Plan unificado, Accesos rápidos) */}
          {activeTab === 'home' && currentStudent && (
            <StudentHomeDashboard
              student={currentStudent}
              studio={studio}
              onGoToSchedule={() => setActiveTab('schedule')}
              onGoToRoutines={() => setActiveTab('my_routines')}
              onGoToProfile={() => setActiveTab('my_profile')}
              onGoToBookings={() => setActiveTab('my_bookings')}
              onOpenBuyPack={() => setIsBuyPackOpen(true)}
              onOpenCheckinGPS={() => setShowCheckinGPSModal(true)}
            />
          )}

          {/* TAB 2: MY BOOKINGS */}
          {activeTab === 'my_bookings' && currentStudent && (
            <StudentBookingsTab
              student={currentStudent}
              onBackToHome={() => setActiveTab('home')}
            />
          )}

          {/* TAB: MY ROUTINES */}
          {activeTab === 'my_routines' && currentStudent && (
            <StudentRoutinesTab student={currentStudent} />
          )}

          {/* TAB: MIS PAGOS & COMPROBANTES */}
        {activeTab === 'my_payments' && currentStudent && (
          <StudentPaymentsTab
            student={currentStudent}
            studio={studio}
            onOpenBuyPack={() => setIsBuyPackOpen(true)}
          />
        )}

        {/* TAB: MI PERFIL (Credencial Member Pass, Plan actual y Objetivo) */}
          {activeTab === 'my_profile' && currentStudent && (
            <StudentProfileView
              student={currentStudent}
              studio={studio}
              onBackToHome={() => setActiveTab('home')}
              onOpenCheckinGPS={() => setShowCheckinGPSModal(true)}
              onLogout={handleLogout}
              onGoToPayments={() => setActiveTab('my_payments')}
              onOpenBuyPack={() => setIsBuyPackOpen(true)}
              onGoToBookings={() => setActiveTab('my_bookings')}
            />
          )}

          {/* TAB 4: NEW REGISTRATION */}
          {activeTab === 'register' && (
            <StudentRegisterView onGoToLogin={() => setActiveTab('schedule')} />
          )}

        </main>
      </div>



      {/* GPS Modal */}
      {showCheckinGPSModal && (
        <StudentCheckinModal onClose={() => setShowCheckinGPSModal(false)} />
      )}

      {/* Waitlist Confirmation Modal */}
      {pendingWaitlistId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-xl text-center">
            <div className="w-16 h-16 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-800 mb-2">¡Se liberó un lugar!</h3>
            <p className="text-sm text-slate-600 mb-6">
              El turno que estabas esperando ahora está disponible. ¿Deseas confirmar tu reserva? Si rechazas, pasaremos al siguiente en la lista.
            </p>
            <div className="flex flex-col space-y-3">
              <button
                onClick={() => {
                  const res = processWaitlistResponse(pendingWaitlistId, true);
                  if (res.success) {
                    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
                    alert('¡Reserva confirmada con éxito!');
                  } else {
                    alert('Hubo un error al confirmar la reserva.');
                  }
                  setPendingWaitlistId(null);
                  window.history.replaceState({}, document.title, window.location.pathname);
                }}
                className="w-full py-3.5 bg-brand-600 hover:bg-brand-700 text-white font-extrabold rounded-2xl transition-colors"
              >
                Sí, Confirmar Reserva
              </button>
              <button
                onClick={() => {
                  const res = processWaitlistResponse(pendingWaitlistId, false);
                  if (res.success) {
                    if (res.nextPromotedUser && res.waitlistEntry) {
                      const confirmLink = `${window.location.origin}/portal?action=confirm_waitlist&waitlist_id=${res.waitlistEntry.id}`;
                      alert(`Turno rechazado.\n\n[SIMULACIÓN WHATSAPP]\nMensaje enviado a ${res.nextPromotedUser.first_name} (siguiente en fila):\n"¡Hola! Se liberó un turno que estabas esperando. Haz clic aquí para confirmar: ${confirmLink}"`);
                    } else {
                      alert('Turno rechazado. No hay más alumnos en la lista de espera.');
                    }
                  }
                  setPendingWaitlistId(null);
                  window.history.replaceState({}, document.title, window.location.pathname);
                }}
                className="w-full py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition-colors"
              >
                No, Ceder mi Lugar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Compra de Packs con Mercado Pago */}
      {currentStudent && (
        <BuyPackModal
          isOpen={isBuyPackOpen}
          onClose={() => setIsBuyPackOpen(false)}
          student={currentStudent}
          onSuccess={() => {
            setIsBuyPackOpen(false);
            setActiveTab('schedule');
          }}
        />
      )}

      {/* Modal de Autorización de Notificaciones por WhatsApp (Alumnos Existentes) */}
      {currentStudent && (
        <StudentWhatsAppConsentModal
          isOpen={shouldShowWhatsAppModal}
          student={currentStudent}
          onAccept={handleAcceptWhatsApp}
          onDismiss={handleDismissWhatsApp}
          onClose={handleCloseWhatsAppModal}
        />
      )}

      {/* Modal Estético de Confirmación de Reserva / Lista de Espera */}
      {feedbackModal?.isOpen && (
        <div 
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md animate-fade-in"
          onClick={() => setFeedbackModal(null)}
        >
          <div 
            className="bg-white rounded-[2rem] max-w-sm w-full p-6 sm:p-7 shadow-2xl border border-[#E8D5B5]/40 text-center relative overflow-hidden animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Fondo decorativo sutil en degradé cálido */}
            <div className="absolute -top-16 -right-16 w-32 h-32 bg-[#E8D5B5]/30 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-16 -left-16 w-32 h-32 bg-[#736355]/10 rounded-full blur-2xl pointer-events-none" />

            {/* Ícono animado con badge temático */}
            <div className="relative mx-auto mb-5 w-20 h-20 flex items-center justify-center">
              <div 
                className={`absolute inset-0 rounded-full animate-ping opacity-20 ${
                  feedbackModal.type === 'success' ? 'bg-[#736355]' :
                  feedbackModal.type === 'waitlist' ? 'bg-amber-500' :
                  feedbackModal.type === 'info' ? 'bg-sky-500' : 'bg-rose-500'
                }`} 
              />
              <div 
                className={`w-20 h-20 rounded-full flex items-center justify-center shadow-lg border-2 border-white relative z-10 ${
                  feedbackModal.type === 'success' ? 'bg-gradient-to-br from-[#736355] to-[#44261B] text-white shadow-[#736355]/30' :
                  feedbackModal.type === 'waitlist' ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-amber-500/30' :
                  feedbackModal.type === 'info' ? 'bg-gradient-to-br from-sky-500 to-sky-600 text-white shadow-sky-500/30' :
                  'bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-rose-500/30'
                }`}
              >
                {feedbackModal.type === 'success' ? (
                  <CheckCircle2 className="w-10 h-10 stroke-[2.2]" />
                ) : feedbackModal.type === 'waitlist' ? (
                  <Clock className="w-10 h-10 stroke-[2.2]" />
                ) : feedbackModal.type === 'info' ? (
                  <AlertCircle className="w-10 h-10 stroke-[2.2]" />
                ) : (
                  <AlertCircle className="w-10 h-10 stroke-[2.2]" />
                )}
              </div>
            </div>

            {/* Título de estado */}
            <h3 className="text-xl font-extrabold text-[#44261B] tracking-tight mb-2">
              {feedbackModal.title}
            </h3>

            {/* Mensaje descriptivo */}
            <p className="text-xs text-[#736355] leading-relaxed mb-5 font-medium px-2">
              {feedbackModal.message}
            </p>

            {/* Tarjeta con detalles de la clase */}
            {(feedbackModal.className || feedbackModal.time || feedbackModal.date) && (
              <div className="bg-[#F5F2EB]/80 border border-[#E8D5B5]/60 rounded-2xl p-3.5 mb-6 text-left space-y-1.5">
                {feedbackModal.className && (
                  <div className="flex items-center gap-2 text-xs font-bold text-[#44261B]">
                    <Sparkles className="w-3.5 h-3.5 text-[#736355]" />
                    <span className="truncate">{feedbackModal.className}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px] text-[#736355] pt-0.5 border-t border-[#E8D5B5]/40 font-medium">
                  {feedbackModal.date && (
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-[#736355]/80" />
                      <span>{feedbackModal.date}</span>
                    </span>
                  )}
                  {feedbackModal.time && (
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-[#736355]/80" />
                      <span className="font-bold text-[#44261B]">{feedbackModal.time} hs</span>
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Botón de confirmación estético Sermoa */}
            <button
              onClick={() => setFeedbackModal(null)}
              className="w-full py-3.5 px-5 bg-gradient-to-r from-[#736355] to-[#44261B] hover:from-[#5e5045] hover:to-[#331c14] text-white font-bold rounded-2xl shadow-lg shadow-[#736355]/20 hover:shadow-xl transition-all transform active:scale-95 text-xs tracking-wide cursor-pointer"
            >
              ¡Entendido, gracias!
            </button>
          </div>
        </div>
      )}

      {/* Barra de Navegación Inferior Unificada para el Alumno */}
      <nav
        aria-label="Navegación del alumno"
        className="fixed bottom-0 inset-x-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-t border-[#E8D5B5] shadow-[0_-4px_20px_rgba(0,0,0,0.08)] safe-bottom py-1.5 px-2"
      >
        <div className="flex items-center justify-around w-full max-w-lg mx-auto">
          {[
            { id: 'home', label: 'Inicio', icon: Home },
            { id: 'schedule', label: 'Reservar', icon: Calendar },
            {
              id: 'my_bookings',
              label: 'Mis Turnos',
              icon: Clock,
              badge: currentStudent
                ? bookings.filter((b) => {
                    if (b.student_id !== currentStudent.id) return false;
                    const cls = classes.find((c) => c.id === b.class_id);
                    return isBookingUpcomingAR(b, cls?.start_time);
                  }).length
                : undefined,
            },
            { id: 'my_profile', label: 'Mi Perfil', icon: User },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all relative cursor-pointer text-center ${
                  isActive
                    ? 'text-[#5E612B] font-extrabold'
                    : 'text-[#A68D74] hover:text-[#44261B] font-semibold'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 transition-transform ${
                      isActive ? 'scale-110 text-[#5E612B]' : 'text-[#A68D74]'
                    }`}
                  />
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#5E612B] text-white text-[9px] font-black flex items-center justify-center shadow-xs">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-0.5 tracking-tight leading-none whitespace-nowrap">
                  {tab.label}
                </span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5E612B] mt-1" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

    </div>
  );
};
