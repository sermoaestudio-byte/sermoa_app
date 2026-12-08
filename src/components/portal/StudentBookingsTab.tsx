import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarX,
  Clock,
  MapPin,
  User,
  History,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  XCircle,
  ArrowLeft
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Booking, WaitlistEntry, ClassSchedule, Profile, AttendanceRecord } from '../../types';
import { useStudioStore } from '../../store/studioStore';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  formatToDMY,
  getBookingStartTimestampAR,
  isBookingUpcomingAR,
  canCancelBookingAR,
} from '../../utils/date';

interface StudentBookingsTabProps {
  student: Profile;
  onBackToHome?: () => void;
}

type HistoryFilter = 'all' | 'attended' | 'cancelled' | 'no_show';
type HistoryCategory = 'attended' | 'cancelled' | 'no_show' | 'pending_attendance';

interface ResolvedHistoryItem {
  booking: Booking;
  cls?: ClassSchedule;
  branchName?: string;
  instructorName: string;
  startTimeMs: number;
  category: HistoryCategory;
  badgeLabel: string;
  resultLabel: string;
  creditOutcome: 'completed' | 'refunded' | 'lost' | 'pending';
}

export const StudentBookingsTab: React.FC<StudentBookingsTabProps> = ({ student, onBackToHome }) => {
  const {
    studio,
    bookings,
    waitlist,
    classes,
    branches,
    profiles,
    attendances,
    cancelBooking,
  } = useStudioStore();

  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [bookingToCancel, setBookingToCancel] = useState<string | null>(null);
  const [promotedOffer, setPromotedOffer] = useState<{
    classId: string;
    className: string;
    time: string;
    branchName: string;
  } | null>(null);

  const cancellationWindowHours = studio?.cancellation_window_hours ?? 2;
  const nowMs = Date.now();

  const studentBookings = useMemo(
    () => bookings.filter((b: Booking) => b.student_id === student.id),
    [bookings, student.id]
  );

  // Mapa de asistencias reales por booking_id (prioriza el registro más reciente si existiera más de uno)
  const attendanceByBookingId = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    (attendances || [])
      .filter((a: AttendanceRecord) => a.student_id === student.id && a.booking_id)
      .forEach((a: AttendanceRecord) => {
        const existing = map.get(a.booking_id);
        if (!existing || (a.timestamp || '') > (existing.timestamp || '')) {
          map.set(a.booking_id, a);
        }
      });
    return map;
  }, [attendances, student.id]);

  // 1. MIS TURNOS RESERVADOS: solo confirmados cuyo inicio aún no llegó (hora Argentina), del más próximo al más lejano
  const upcomingBookings = useMemo(() => {
    return studentBookings
      .map((b: Booking) => {
        const cls = classes.find((c: ClassSchedule) => c.id === b.class_id);
        const startTimeMs = getBookingStartTimestampAR(b.booking_date, b.start_time || cls?.start_time) ?? 0;
        return { booking: b, cls, startTimeMs };
      })
      .filter(({ booking, cls }) => isBookingUpcomingAR(booking, cls?.start_time, nowMs))
      .sort((a, b) => a.startTimeMs - b.startTimeMs);
  }, [studentBookings, classes, nowMs]);

  // 2. HISTORIAL DE MIS TURNOS: turnos pasados, asistidos, cancelados o no asistió, del más reciente al más antiguo
  const historyItems = useMemo<ResolvedHistoryItem[]>(() => {
    const upcomingIds = new Set(upcomingBookings.map((item) => item.booking.id));

    return studentBookings
      .filter((b: Booking) => !upcomingIds.has(b.id))
      .map((b: Booking): ResolvedHistoryItem => {
        const cls = classes.find((c: ClassSchedule) => c.id === b.class_id);
        const branch = branches.find((item) => item.id === cls?.branch_id);
        const instructor = cls?.instructor_id
          ? profiles.find((p: Profile) => p.id === cls.instructor_id)
          : undefined;
        const instructorName = instructor
          ? `${instructor.first_name || ''} ${instructor.last_name || ''}`.trim()
          : '';

        const startTimeMs = getBookingStartTimestampAR(b.booking_date, b.start_time || cls?.start_time) ?? 0;
        const attendance = attendanceByBookingId.get(b.id);
        const statusStr = String(b.status || '');

        let category: HistoryCategory = 'no_show';
        let badgeLabel = 'No asistió';
        let resultLabel = 'Turno perdido';
        let creditOutcome: ResolvedHistoryItem['creditOutcome'] = 'lost';

        if (
          attendance?.status === 'present' ||
          attendance?.status === 'late' ||
          statusStr === 'attended'
        ) {
          category = 'attended';
          badgeLabel = 'Asistido';
          resultLabel = 'Clase realizada';
          creditOutcome = 'completed';
        } else if (
          statusStr === 'cancelled_in_time' ||
          statusStr === 'cancelled_late' ||
          statusStr === 'cancelled_by_user' ||
          statusStr === 'cancelled_by_admin'
        ) {
          category = 'cancelled';
          badgeLabel = 'Cancelado';
          if (statusStr === 'cancelled_in_time') {
            resultLabel = 'Crédito recuperado';
            creditOutcome = 'refunded';
          } else if (statusStr === 'cancelled_late') {
            resultLabel = 'Crédito perdido';
            creditOutcome = 'lost';
          } else if (b.credit_deducted === false) {
            resultLabel = 'Crédito recuperado';
            creditOutcome = 'refunded';
          } else {
            resultLabel = 'Cancelación registrada';
            creditOutcome = 'pending';
          }
        } else if (
          attendance?.status === 'no_show' ||
          attendance?.status === 'absent_with_notice' ||
          statusStr === 'no_show'
        ) {
          category = 'no_show';
          badgeLabel = 'No asistió';
          resultLabel = 'Crédito perdido';
          creditOutcome = 'lost';
        }

        return {
          booking: b,
          cls,
          branchName: branch?.name,
          instructorName: instructorName || 'Profesor por confirmar',
          startTimeMs,
          category,
          badgeLabel,
          resultLabel,
          creditOutcome,
        };
      })
      .sort((a, b) => b.startTimeMs - a.startTimeMs);
  }, [studentBookings, upcomingBookings, classes, branches, profiles, attendanceByBookingId]);

  const filteredHistoryItems = useMemo(() => {
    if (historyFilter === 'all') return historyItems;
    return historyItems.filter((item) => item.category === historyFilter);
  }, [historyItems, historyFilter]);

  const myWaitlist = waitlist.filter((w: WaitlistEntry) => w.student_id === student.id && w.status === 'waiting');

  const handleConfirmCancel = () => {
    if (bookingToCancel) {
      const res = cancelBooking(bookingToCancel);
      if (res && res.promotedUser && res.waitlistEntry) {
        const confirmLink = `${window.location.origin}/portal?action=confirm_waitlist&waitlist_id=${res.waitlistEntry.id}`;
        alert(`Reserva cancelada. Tu crédito ha sido reembolsado.\n\n[SIMULACIÓN WHATSAPP]\nMensaje enviado a ${res.promotedUser.first_name}:\n"¡Hola! Se liberó un turno que estabas esperando. Haz clic aquí para confirmar tu asistencia: ${confirmLink}"`);
      } else {
        alert('Reserva cancelada. Tu crédito ha sido reembolsado.');
      }
      setBookingToCancel(null);
    }
  };

  const handleAcceptPromotedSpot = () => {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
    });
    alert('¡Excelente! Tu cupo ha sido confirmado exitosamente.');
    setPromotedOffer(null);
  };

  const handleDeclinePromotedSpot = () => {
    alert('Has cedido tu lugar. El sistema le avisará automáticamente al siguiente alumno en la fila.');
    setPromotedOffer(null);
  };

  const filterButtons: { id: HistoryFilter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'attended', label: 'Asistidos' },
    { id: 'cancelled', label: 'Cancelados' },
    { id: 'no_show', label: 'No asistió' },
  ];

  const getEmptyHistoryMessage = () => {
    switch (historyFilter) {
      case 'attended':
        return 'Todavía no tenés clases registradas como asistidas.';
      case 'cancelled':
        return 'No tenés reservas canceladas en tu historial.';
      case 'no_show':
        return 'No tenés inasistencias registradas en tu historial.';
      default:
        return 'Todavía no tenés turnos anteriores en tu historial.';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mr-auto ml-0 my-6 animate-fade-in pb-8">
      
      {/* Top Navigation Bar with Back Button */}
      {onBackToHome && (
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center space-x-2 text-xs font-bold text-[#5E612B] hover:text-[#44261B] bg-white px-3.5 py-2 rounded-xl border border-[#E8D5B5] shadow-2xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Inicio</span>
          </button>

          <span className="text-xs font-black uppercase tracking-wider text-[#A68D74]">
            Mis Turnos
          </span>
        </div>
      )}

      {/* Promoted Waitlist Spot Alert Box */}
      {promotedOffer && (
        <div className="p-5 bg-gradient-to-r from-brand-50 to-emerald-50 border-2 border-brand-500 rounded-3xl shadow-soft animate-fade-in space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-2">
              <span className="p-2 bg-brand-600 text-white rounded-xl shadow-xs">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-700 bg-brand-100 px-2 py-0.5 rounded-full">
                  ¡Cupo Liberado en Lista de Espera!
                </span>
                <h4 className="text-base font-black text-slate-900 mt-0.5">
                  {promotedOffer.className}
                </h4>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Se liberó una vacante para tu turno ({promotedOffer.time} en {promotedOffer.branchName}). Tienes <strong>30 minutos</strong> para confirmar o ceder tu lugar al siguiente alumno en la cola.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <button
              onClick={handleAcceptPromotedSpot}
              className="py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white text-xs font-black rounded-2xl shadow-sm flex items-center justify-center space-x-1.5 transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Aceptar y Confirmar Cupo</span>
            </button>

            <button
              onClick={handleDeclinePromotedSpot}
              className="py-2.5 px-4 bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold rounded-2xl flex items-center justify-center space-x-1.5 transition-all"
            >
              <XCircle className="w-4 h-4" />
              <span>No puedo ir (Ceder lugar)</span>
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. MIS TURNOS RESERVADOS (PRÓXIMOS)                            */}
      {/* ============================================================== */}
      <section>
        <h3 className="text-base font-extrabold text-[#44261B] mb-3.5 flex items-center space-x-2">
          <Calendar className="w-4 h-4 text-[#5E612B]" />
          <span>Mis Turnos Reservados ({upcomingBookings.length})</span>
        </h3>

        {upcomingBookings.length === 0 ? (
          <div className="p-8 bg-white rounded-3xl border border-[#E8D5B5] text-center text-xs text-[#A68D74]">
            No tienes turnos próximos reservados actualmente.
          </div>
        ) : (
          <div className="space-y-3">
            {upcomingBookings.map(({ booking: b, cls }) => {
              const branch = branches.find((item) => item.id === cls?.branch_id);
              const instructor = cls?.instructor_id
                ? profiles.find((p: Profile) => p.id === cls.instructor_id)
                : undefined;
              const instructorName = instructor
                ? `${instructor.first_name || ''} ${instructor.last_name || ''}`.trim()
                : '';

              const canCancel = canCancelBookingAR(b, cls?.start_time, cancellationWindowHours, nowMs);

              return (
                <div
                  key={b.id}
                  className="bg-white rounded-3xl p-5 border border-[#E8D5B5] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:border-[#5E612B]/40"
                >
                  <div className="min-w-0">
                    <span
                      className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full text-[#F4E8D1] inline-block mb-1 shadow-2xs"
                      style={{ backgroundColor: cls?.color || '#5E612B' }}
                    >
                      {cls?.title || 'Clase'}
                    </span>
                    <div className="text-xs font-bold text-[#44261B] flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                      <div className="flex items-center space-x-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                        <span>{cls?.start_time || b.start_time} a {cls?.end_time} hs</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#C18749] shrink-0" />
                        <span>{formatToDMY(b.booking_date)}</span>
                      </div>
                    </div>
                    <div className="text-[11px] text-[#A68D74] flex items-center space-x-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C18749] shrink-0" />
                      <span className="truncate">{branch?.name || 'Sede Sermoa'}</span>
                    </div>
                    <div className="text-[11px] text-[#A68D74] flex items-center space-x-1.5 mt-0.5">
                      <User className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                      <span className="truncate">{instructorName || 'Profesor por confirmar'}</span>
                    </div>
                  </div>

                  {canCancel ? (
                    <button
                      type="button"
                      onClick={() => setBookingToCancel(b.id)}
                      className="px-3.5 py-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      Cancelar
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E8D5B5] text-[11px] font-bold text-[#A68D74] shrink-0 self-start sm:self-center">
                      Plazo de cancelación cerrado
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Waitlist Section */}
      {myWaitlist.length > 0 && (
        <section>
          <h3 className="text-base font-extrabold text-[#44261B] mb-3 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-600" />
            <span>En Lista de Espera ({myWaitlist.length})</span>
          </h3>

          <div className="space-y-3">
            {myWaitlist.map((w) => {
              const cls = classes.find((c: ClassSchedule) => c.id === w.class_id);
              const branch = branches.find((item) => item.id === cls?.branch_id);

              return (
                <div
                  key={w.id}
                  className="bg-amber-50/70 rounded-3xl p-5 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-extrabold text-slate-900 text-sm">
                        {cls?.title}
                      </span>
                      <span className="bg-amber-200 text-amber-900 font-extrabold text-[10px] px-2 py-0.5 rounded-full">
                        Posición #{w.position} en la fila
                      </span>
                    </div>
                    <span className="text-xs text-slate-600 mt-1 block">
                      ⏰ {cls?.start_time} hs • {branch?.name}. Te llegará un WhatsApp automático si se libera un cupo.
                    </span>
                  </div>

                  {/* Simulator button */}
                  <button
                    onClick={() =>
                      setPromotedOffer({
                        classId: cls?.id || '',
                        className: cls?.title || 'Pilates Reformer',
                        time: `${cls?.start_time} hs`,
                        branchName: branch?.name || 'Sede Palermo',
                      })
                    }
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs self-start sm:self-auto"
                  >
                    Simular Aviso WhatsApp
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Divisor entre Próximos e Historial */}
      <hr className="border-t border-[#E8D5B5]/80 my-2" />

      {/* ============================================================== */}
      {/* 2. HISTORIAL DE MIS TURNOS                                     */}
      {/* ============================================================== */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-[#44261B] flex items-center space-x-2">
            <History className="w-4 h-4 text-[#5E612B]" />
            <span>Historial de Mis Turnos</span>
          </h3>
          <p className="text-xs text-[#A68D74] mt-1">
            Consultá tus clases anteriores y el estado de tus reservas.
          </p>
        </div>

        {/* Filtros interactivos */}
        <div className="flex flex-wrap items-center gap-2">
          {filterButtons.map((btn) => {
            const isActive = historyFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setHistoryFilter(btn.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#5E612B] text-[#F4E8D1] border-[#5E612B] shadow-2xs'
                    : 'bg-white text-[#44261B] border-[#E8D5B5] hover:bg-[#FAF8F5]'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {/* Listado de historial */}
        {filteredHistoryItems.length === 0 ? (
          <div className="p-8 bg-white rounded-3xl border border-[#E8D5B5] text-center text-xs text-[#A68D74]">
            {getEmptyHistoryMessage()}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredHistoryItems.map((item) => {
              const { booking: b, cls, branchName, instructorName, category, badgeLabel, resultLabel, creditOutcome } = item;

              const badgeStyle =
                category === 'attended'
                  ? 'bg-[#E9F2E8] text-[#3F5D3A] border-[#C9DEC6]'
                  : category === 'cancelled'
                    ? 'bg-[#F6EEDC] text-[#8E6A2A] border-[#E6D3A8]'
                    : category === 'no_show'
                      ? 'bg-[#FCECEC] text-[#A83B3B] border-[#F2C9C9]'
                      : 'bg-[#FAF8F5] text-[#7D6651] border-[#E8D5B5]';

              const footerTextColor =
                creditOutcome === 'completed'
                  ? 'text-[#3F5D3A]'
                  : creditOutcome === 'refunded'
                    ? 'text-[#8E6A2A]'
                    : creditOutcome === 'lost'
                      ? 'text-[#A83B3B]'
                      : 'text-[#A68D74]';

              return (
                <div
                  key={b.id}
                  className="bg-white rounded-3xl p-5 border border-[#E8D5B5] shadow-xs transition-all"
                >
                  {/* Fila superior: datos del turno + etiqueta de estado */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full text-[#F4E8D1] inline-block mb-1 shadow-2xs"
                        style={{ backgroundColor: cls?.color || '#5E612B' }}
                      >
                        {cls?.title || 'Clase'}
                      </span>
                      <div className="text-xs font-bold text-[#44261B] flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                        <div className="flex items-center space-x-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                          <span>{cls?.start_time || b.start_time}{cls?.end_time ? ` a ${cls.end_time}` : ''} hs</span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#C18749] shrink-0" />
                          <span>{formatToDMY(b.booking_date)}</span>
                        </div>
                      </div>
                      <div className="text-[11px] text-[#A68D74] flex items-center space-x-1.5 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-[#C18749] shrink-0" />
                        <span className="truncate">{branchName || 'Sede Sermoa'}</span>
                      </div>
                      <div className="text-[11px] text-[#A68D74] flex items-center space-x-1.5 mt-0.5">
                        <User className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                        <span className="truncate">{instructorName}</span>
                      </div>
                    </div>

                    {/* Etiqueta de estado derecha */}
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 self-start ${badgeStyle}`}
                    >
                      {category === 'attended' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      {category === 'cancelled' && <CalendarX className="w-3.5 h-3.5 shrink-0" />}
                      {category === 'no_show' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                      {category === 'pending_attendance' && <Clock className="w-3.5 h-3.5 shrink-0" />}
                      <span>{badgeLabel}</span>
                    </span>
                  </div>

                  {/* Línea divisoria + resultado del turno/crédito */}
                  <div className="mt-4 pt-3 border-t border-[#E8D5B5]/60 flex items-center space-x-1.5 text-[11px] font-bold">
                    <span className={`inline-flex items-center gap-1.5 ${footerTextColor}`}>
                      {creditOutcome === 'completed' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      {creditOutcome === 'refunded' && <CalendarX className="w-3.5 h-3.5 shrink-0" />}
                      {creditOutcome === 'lost' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                      {creditOutcome === 'pending' && <Clock className="w-3.5 h-3.5 shrink-0" />}
                      <span>{resultLabel}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Confirmation Dialog for Cancellation */}
      <ConfirmDialog
        isOpen={!!bookingToCancel}
        title="¿Deseas cancelar esta reserva?"
        message="Si cancelas con anticipación, tu crédito será reembolsado automáticamente y el lugar se le ofrecerá al siguiente alumno en lista de espera."
        confirmText="Confirmar Cancelación"
        cancelText="Volver"
        variant="danger"
        onConfirm={handleConfirmCancel}
        onCancel={() => setBookingToCancel(null)}
      />

    </div>
  );
};
