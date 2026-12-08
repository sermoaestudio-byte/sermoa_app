// ==============================================================================
// DATE & TIME HELPERS (SPANISH LOCALE)
// ==============================================================================

export const DAYS_SPANISH = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DAYS_SPANISH_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MONTHS_SPANISH = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

/**
 * Obtiene la fecha en formato YYYY-MM-DD
 */
export function toISODateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Obtiene la fecha actual en formato YYYY-MM-DD en zona horaria de Argentina
 * (America/Argentina/Buenos_Aires), independiente de la zona horaria del navegador.
 */
export function getTodayArgentinaISO(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback con offset fijo UTC-3 (Argentina no usa horario de verano)
  }
  const arDate = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const y = arDate.getUTCFullYear();
  const m = String(arDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(arDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Obtiene el día de la semana (0=Domingo .. 6=Sábado) para una fecha YYYY-MM-DD
 * sin desplazamientos de zona horaria.
 */
export function getDayOfWeekFromISODate(isoDate: string): number {
  const clean = isoDate.split('T')[0];
  const [y, m, d] = clean.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Suma o resta días calendario a una fecha YYYY-MM-DD sin desplazamientos de huso horario.
 */
export function addDaysToISODate(isoDate: string, days: number): string {
  const clean = isoDate.split('T')[0];
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Obtiene los 7 días (Lunes a Domingo) de la semana correspondiente a referenceIsoDate,
 * identificando el día actual según la hora oficial de Argentina.
 */
export function getArgentinaWeekDates(
  referenceIsoDate: string = getTodayArgentinaISO()
): {
  dateStr: string;
  dayName: string;
  dayNumber: number;
  dayOfWeek: number;
  isToday: boolean;
  isPast: boolean;
}[] {
  const todayAR = getTodayArgentinaISO();
  const dow = getDayOfWeekFromISODate(referenceIsoDate);
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const mondayStr = addDaysToISODate(referenceIsoDate, mondayOffset);

  const week = [];
  for (let i = 0; i < 7; i++) {
    const dateStr = addDaysToISODate(mondayStr, i);
    const dayOfWeek = getDayOfWeekFromISODate(dateStr);
    const dayNumber = Number(dateStr.split('-')[2]);
    week.push({
      dateStr,
      dayName: DAYS_SPANISH_SHORT[dayOfWeek],
      dayNumber,
      dayOfWeek,
      isToday: dateStr === todayAR,
      isPast: dateStr < todayAR,
    });
  }
  return week;
}

/**
 * Determina si una clase corresponde exactamente a la fecha YYYY-MM-DD indicada,
 * diferenciando estrictamente clases recurrentes de clases con fecha específica.
 */
export function doesClassOccurOnDate(
  cls: {
    is_recurring?: boolean;
    day_of_week?: number;
    date?: string;
    is_cancelled?: boolean;
    is_active?: boolean;
  },
  isoDate: string
): boolean {
  if (cls.is_cancelled || cls.is_active === false) return false;
  const cleanTarget = isoDate.split('T')[0];
  if (cls.is_recurring) {
    return cls.day_of_week === getDayOfWeekFromISODate(cleanTarget);
  }
  return Boolean(cls.date && cls.date.split('T')[0] === cleanTarget);
}

/**
 * Determina si el estado de una reserva corresponde a un alumno inscripto en el turno
 * (excluye cualquier tipo de cancelación: cancelled_in_time, cancelled_late,
 * cancelled_by_user, cancelled_by_admin, etc.).
 * Mantiene 'no_show' visible para que el profesor pueda revertir una marca de asistencia.
 */
export function isActiveBookingStatus(status?: string): boolean {
  return status === 'confirmed' || status === 'attended' || status === 'no_show';
}

/**
 * Formatea una fecha ISO (YYYY-MM-DD) al formato estándar local DD/MM/YYYY
 */
export function formatToDMY(dateStr: string): string {
  if (!dateStr) return '';
  const cleanDate = dateStr.split('T')[0];
  const parts = cleanDate.split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d}/${m}/${y}`;
  }
  return dateStr;
}

/**
 * Obtiene el timestamp UTC (ms) del inicio de una clase interpretando la fecha y hora
 * en zona horaria de Argentina (America/Argentina/Buenos_Aires, UTC-3 sin DST).
 */
export function getBookingStartTimestampAR(bookingDate?: string, startTime?: string): number | null {
  if (!bookingDate) return null;
  const cleanDate = bookingDate.split('T')[0].trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null;

  const rawTime = (startTime || '00:00').trim();
  const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!timeMatch) return null;

  const hh = timeMatch[1].padStart(2, '0');
  const mm = timeMatch[2].padStart(2, '0');
  const ss = (timeMatch[3] || '00').padStart(2, '0');

  const ms = Date.parse(`${cleanDate}T${hh}:${mm}:${ss}-03:00`);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Determina si una reserva corresponde a un turno próximo (confirmado y cuyo inicio
 * aún no llegó en hora de Argentina).
 */
export function isBookingUpcomingAR(
  booking: { status: string; booking_date: string; start_time?: string },
  classStartTime?: string,
  nowMs: number = Date.now()
): boolean {
  if (booking.status !== 'confirmed') return false;
  const startMs = getBookingStartTimestampAR(booking.booking_date, booking.start_time || classStartTime);
  if (startMs === null) return false;
  return startMs > nowMs;
}

/**
 * Determina si una reserva confirmada se encuentra dentro del plazo permitido
 * para cancelación según las horas de anticipación configuradas por el estudio (hora Argentina).
 */
export function canCancelBookingAR(
  booking: { status: string; booking_date: string; start_time?: string },
  classStartTime: string | undefined,
  cancellationWindowHours: number = 2,
  nowMs: number = Date.now()
): boolean {
  if (booking.status !== 'confirmed') return false;
  const startMs = getBookingStartTimestampAR(booking.booking_date, booking.start_time || classStartTime);
  if (startMs === null || startMs <= nowMs) return false;

  const safeHours = Number.isFinite(cancellationWindowHours) && cancellationWindowHours >= 0
    ? cancellationWindowHours
    : 2;
  const windowMs = safeHours * 60 * 60 * 1000;
  return startMs - nowMs >= windowMs;
}

/**
 * Formatea una fecha amigablemente (ej: "Lunes 10 de Agosto")
 */
export function formatFriendlyDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dayName = DAYS_SPANISH[date.getDay()];
  const monthName = MONTHS_SPANISH[date.getMonth()];
  return `${dayName} ${d} de ${monthName}`;
}

/**
 * Obtiene los días de la semana actual a partir de una fecha dada
 */
export function getWeekDates(baseDate: Date = new Date()): { date: Date; dateStr: string; dayName: string; dayNumber: number; isToday: boolean }[] {
  const current = new Date(baseDate);
  const dayOfWeek = current.getDay(); // 0 is Sunday
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Adjust so Monday is first
  
  const monday = new Date(current);
  monday.setDate(current.getDate() + mondayOffset);

  const todayStr = toISODateString(new Date());
  const week = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = toISODateString(d);
    week.push({
      date: d,
      dateStr,
      dayName: DAYS_SPANISH_SHORT[d.getDay()],
      dayNumber: d.getDate(),
      isToday: dateStr === todayStr,
    });
  }

  return week;
}

/**
 * Valida si la hora actual está dentro de la ventana de checkin permitida para una clase
 * (ej: desde 20 min antes hasta 15 min después del inicio)
 */
export function isCheckinTimeWindowOpen(
  classDateStr: string,
  startTimeStr: string,
  minutesBefore: number = 20,
  minutesAfter: number = 20
): { isOpen: boolean; message: string } {
  const [y, m, d] = classDateStr.split('-').map(Number);
  const [h, min] = startTimeStr.split(':').map(Number);
  
  const classStart = new Date(y, m - 1, d, h, min, 0);
  const windowStart = new Date(classStart.getTime() - minutesBefore * 60000);
  const windowEnd = new Date(classStart.getTime() + minutesAfter * 60000);
  const now = new Date();

  if (now < windowStart) {
    const diffMin = Math.round((windowStart.getTime() - now.getTime()) / 60000);
    return {
      isOpen: false,
      message: `El check-in se habilitará ${diffMin} minutos antes de la clase (${startTimeStr} hs).`,
    };
  }

  if (now > windowEnd) {
    return {
      isOpen: false,
      message: `La ventana de check-in para esta clase (${startTimeStr} hs) ha expirado.`,
    };
  }

  return {
    isOpen: true,
    message: 'Ventana de check-in abierta.',
  };
}
