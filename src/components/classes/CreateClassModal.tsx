import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Trash2,
  Calendar,
  Clock,
  HelpCircle,
  CheckSquare,
  Square,
  Sparkles,
  Info
} from 'lucide-react';
import { useStudioStore } from '../../store/studioStore';
import { ClassSchedule } from '../../types';
import { getTodayArgentinaISO, getDayOfWeekFromISODate } from '../../utils/date';

interface CreateClassModalProps {
  onClose: () => void;
}

type ScheduleMode = 'grilla' | 'rango' | 'manual';

interface ManualSlot {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  description: string;
}

// Reusable Tooltip Component for Help Icons
const FieldHelp: React.FC<{ text: string }> = ({ text }) => {
  const [show, setShow] = useState(false);

  return (
    <div className="relative inline-flex items-center ml-1">
      <button
        type="button"
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow(!show)}
        className="text-[#A68D74] hover:text-[#44261B] focus:outline-none transition-colors cursor-pointer"
        aria-label="Ayuda"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {show && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-56 p-2.5 bg-[#44261B] text-[#F4E8D1] text-[11px] font-normal leading-tight rounded-xl shadow-xl z-50 animate-fade-in pointer-events-none">
          <div className="relative">
            {text}
            {/* Arrow pointer */}
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-0.5 border-4 border-transparent border-t-[#44261B]" />
          </div>
        </div>
      )}
    </div>
  );
};

export const CreateClassModal: React.FC<CreateClassModalProps> = ({ onClose }) => {
  const { branches, profiles, activities, createClassesBatch, currentRole, currentUser } = useStudioStore();
  const isInstructor = currentRole === 'instructor';
  const activeInstructor = isInstructor && currentUser?.role === 'instructor' ? currentUser : null;
  const activeInstructorId = activeInstructor?.id || '';

  const instructors = isInstructor
    ? activeInstructor
      ? [activeInstructor]
      : []
    : profiles.filter((p) => p.role === 'instructor' || p.is_instructor);

  // 1. Tipo de Clase
  const [classType, setClassType] = useState<'recurring' | 'single'>('recurring');
  const [singleDate, setSingleDate] = useState(() =>
    isInstructor ? getTodayArgentinaISO() : new Date().toISOString().split('T')[0]
  );

  // 2. Sucursal & Profesor
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [instructorId, setInstructorId] = useState(
    isInstructor ? activeInstructorId : (instructors[0]?.id || '')
  );
  const [activityId, setActivityId] = useState(activities[0]?.id || '');

  useEffect(() => {
    if (isInstructor) {
      setInstructorId(activeInstructorId);
    }
  }, [isInstructor, activeInstructorId]);

  // 3. Rango de Fechas & Feriados
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [includeHolidays, setIncludeHolidays] = useState(true);

  // 4. Días de la Semana
  // 1=Lunes, 2=Martes, 3=Miércoles, 4=Jueves, 5=Viernes, 6=Sábado, 0=Domingo
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 3, 5]); // Default Lun, Mié, Vie

  // 5. Modo de Horarios (Grilla / Por Rango / Manual)
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('grilla');

  // If classType changes to 'single' and mode is 'grilla', auto-switch to 'rango'
  useEffect(() => {
    if (classType === 'single' && scheduleMode === 'grilla') {
      setScheduleMode('rango');
    }
  }, [classType, scheduleMode]);

  // Fields for Grilla & Por Rango
  const [commonTitle, setCommonTitle] = useState('Pilates Reformer');
  const [commonDescription, setCommonDescription] = useState('');
  const [classDurationMinutes, setClassDurationMinutes] = useState<number | ''>(60);
  const [intervalStep, setIntervalStep] = useState('1 Hora');

  // Grilla state: matrix of selected [dayIndex-hourString]
  const [gridSelection, setGridSelection] = useState<Record<string, boolean>>({});

  // Por Rango state
  const [rangeStartTime, setRangeStartTime] = useState('08:00');
  const [rangeEndTime, setRangeEndTime] = useState('12:00');

  // Manual state
  const [manualSlots, setManualSlots] = useState<ManualSlot[]>([
    {
      id: 'slot-1',
      startTime: '08:00',
      endTime: '09:00',
      title: 'Pilates Reformer Matutino',
      description: '',
    },
  ]);

  // 6. Capacidad, Créditos y Tarifario
  const [maxCapacity, setMaxCapacity] = useState<number | ''>(12);
  const [creditCost, setCreditCost] = useState(1.0);
  const [singleClassPrice, setSingleClassPrice] = useState<number | ''>('');
  const [allowPrivateBookings, setAllowPrivateBookings] = useState(false);
  const [allowCustomBookings, setAllowCustomBookings] = useState(false);

  const daysList = [
    { label: 'Lunes', dayIndex: 1 },
    { label: 'Martes', dayIndex: 2 },
    { label: 'Miércoles', dayIndex: 3 },
    { label: 'Jueves', dayIndex: 4 },
    { label: 'Viernes', dayIndex: 5 },
    { label: 'Sábado', dayIndex: 6 },
    { label: 'Domingo', dayIndex: 0 },
  ];

  const gridHours = [
    '07:00', '08:00', '09:00', '10:00', '11:00', '12:00',
    '13:00', '14:00', '15:00', '16:00', '17:00', '18:00',
    '19:00', '20:00', '21:00'
  ];

  const toggleDay = (dayIndex: number) => {
    if (selectedDays.includes(dayIndex)) {
      setSelectedDays(selectedDays.filter((d) => d !== dayIndex));
    } else {
      setSelectedDays([...selectedDays, dayIndex]);
    }
  };

  const toggleGridCell = (dayIndex: number, hourStr: string) => {
    const key = `${dayIndex}-${hourStr}`;
    setGridSelection((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const addManualSlot = () => {
    setManualSlots([
      ...manualSlots,
      {
        id: `slot-${Date.now()}`,
        startTime: '10:00',
        endTime: '11:00',
        title: commonTitle || 'Clase',
        description: '',
      },
    ]);
  };

  const removeManualSlot = (id: string) => {
    if (manualSlots.length <= 1) return;
    setManualSlots(manualSlots.filter((s) => s.id !== id));
  };

  const updateManualSlot = (id: string, field: keyof ManualSlot, value: string) => {
    setManualSlots(
      manualSlots.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isInstructor && !activeInstructorId) {
      return;
    }

    const effectiveInstructorId = isInstructor ? activeInstructorId : instructorId;

    if (classType === 'recurring' && (startDate || endDate) && (!startDate || !endDate)) {
      alert('Debes completar tanto la Fecha Inicial como la Fecha Final para crear un rango. Si deseas crear clases infinitas, deja ambos campos vacíos.');
      return;
    }

    const selectedBranch = branches.find((b) => b.id === branchId) || branches[0];
    const roomId = selectedBranch?.rooms?.[0]?.id || null;
    const act = activities.find((a) => a.id === activityId);
    const color = act?.color || '#54875e';

    const classesToCreate: Partial<ClassSchedule>[] = [];

    // Helper to determine dates for a given day of week
    const getDatesForDayIndex = (dIndex: number): { date?: string; is_recurring: boolean }[] => {
      if (classType === 'single') {
        return [{ date: singleDate, is_recurring: false }];
      }
      
      if (classType === 'recurring' && startDate && endDate) {
        const start = new Date(startDate + 'T12:00:00');
        const end = new Date(endDate + 'T12:00:00');
        const dates = [];
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          if (d.getDay() === dIndex) {
            dates.push({ date: d.toISOString().split('T')[0], is_recurring: false });
          }
        }
        return dates;
      }

      return [{ date: undefined, is_recurring: true }];
    };

    if (classType === 'recurring' && scheduleMode === 'grilla') {
      // Create a class for each checked grid cell
      for (const [key, isChecked] of Object.entries(gridSelection)) {
        if (!isChecked) continue;
        const [dayStr, start] = key.split('-');
        const dIndex = parseInt(dayStr, 10);

        // Compute end time based on duration
        const [h, m] = start.split(':').map(Number);
        const endMinutes = h * 60 + m + (Number(classDurationMinutes) || 60);
        const endH = String(Math.floor(endMinutes / 60)).padStart(2, '0');
        const endM = String(endMinutes % 60).padStart(2, '0');
        const end = `${endH}:${endM}`;

        const dates = getDatesForDayIndex(dIndex);

        for (const d of dates) {
          classesToCreate.push({
            title: commonTitle || act?.name || 'Clase',
            activity_id: activityId,
            branch_id: branchId,
            room_id: roomId,
            instructor_id: effectiveInstructorId,
            day_of_week: dIndex,
            start_time: start,
            end_time: end,
            max_capacity: Number(maxCapacity) || 12,
            single_class_price: singleClassPrice === '' ? undefined : singleClassPrice,
            is_recurring: d.is_recurring,
            date: d.date,
            color,
          });
        }
      }
    } else if (scheduleMode === 'rango') {
      // Generate slots between rangeStartTime and rangeEndTime for each selected day
      const [startH, startM] = rangeStartTime.split(':').map(Number);
      const [endH, endM] = rangeEndTime.split(':').map(Number);

      const startTotal = startH * 60 + startM;
      const endTotal = endH * 60 + endM;

      const days = classType === 'single'
        ? [isInstructor ? getDayOfWeekFromISODate(singleDate) : new Date(singleDate + 'T12:00:00').getDay()]
        : selectedDays;

      const duration = Number(classDurationMinutes) || 60;
      for (let curr = startTotal; curr + duration <= endTotal; curr += duration) {
        const slotStartH = String(Math.floor(curr / 60)).padStart(2, '0');
        const slotStartM = String(curr % 60).padStart(2, '0');
        const slotEndH = String(Math.floor((curr + duration) / 60)).padStart(2, '0');
        const slotEndM = String((curr + duration) % 60).padStart(2, '0');

        const start = `${slotStartH}:${slotStartM}`;
        const end = `${slotEndH}:${slotEndM}`;

        for (const dIndex of days) {
          const dates = getDatesForDayIndex(dIndex);
          for (const d of dates) {
            classesToCreate.push({
              title: commonTitle || act?.name || 'Clase',
              activity_id: activityId,
              branch_id: branchId,
              room_id: roomId,
              instructor_id: effectiveInstructorId,
              day_of_week: dIndex,
              start_time: start,
              end_time: end,
              max_capacity: Number(maxCapacity) || 12,
              single_class_price: singleClassPrice === '' ? undefined : singleClassPrice,
              is_recurring: d.is_recurring,
              date: d.date,
              color,
            });
          }
        }
      }
    } else {
      // Manual slots across selected days
      const days = classType === 'single'
        ? [isInstructor ? getDayOfWeekFromISODate(singleDate) : new Date(singleDate + 'T12:00:00').getDay()]
        : selectedDays;

      for (const slot of manualSlots) {
        for (const dIndex of days) {
          const dates = getDatesForDayIndex(dIndex);
          for (const d of dates) {
            classesToCreate.push({
              title: slot.title || commonTitle || act?.name || 'Clase',
              activity_id: activityId,
              branch_id: branchId,
              room_id: roomId,
              instructor_id: effectiveInstructorId,
              day_of_week: dIndex,
              start_time: slot.startTime,
              end_time: slot.endTime,
              max_capacity: Number(maxCapacity) || 12,
              single_class_price: singleClassPrice === '' ? undefined : singleClassPrice,
              is_recurring: d.is_recurring,
              date: d.date,
              color,
            });
          }
        }
      }
    }

    if (classesToCreate.length === 0) {
      alert('Por favor selecciona al menos un día y horario para crear la clase.');
      return;
    }

    createClassesBatch(classesToCreate);
    onClose();
  };

  // Bloquear scroll del fondo mientras el modal está abierto
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  if (isInstructor && !activeInstructorId) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-4 bg-[#44261B]/60 backdrop-blur-xs overflow-hidden overscroll-contain animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90dvh] sm:max-h-[88vh] shadow-2xl border border-[#E8D5B5] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (fijo) */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E8D5B5] flex items-center justify-between bg-[#FAF8F5] shrink-0">
          <h3 className="text-lg sm:text-xl font-extrabold text-[#44261B] tracking-tight">
            Nueva Clase
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#A68D74] hover:text-[#44261B] rounded-full hover:bg-[#F4E8D1] transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form: cuerpo scrolleable + pie fijo */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="px-5 sm:px-6 py-4 space-y-4 flex-1 min-h-0 overflow-y-auto overscroll-contain text-xs">
            {/* 1. Tipo de Clase (Radio Buttons) */}
            <div>
              <label className="block font-bold text-[#44261B] mb-1.5">
                <span className="text-[#B74E2A] mr-1">*</span>Tipo de Clase
              </label>
              <div className="flex flex-wrap items-center gap-5">
                <label className="flex items-center space-x-2 cursor-pointer font-semibold text-[#44261B]">
                  <input
                    type="radio"
                    name="classType"
                    value="recurring"
                    checked={classType === 'recurring'}
                    onChange={() => setClassType('recurring')}
                    className="w-4 h-4 accent-[#5E612B] focus:ring-[#5E612B]"
                  />
                  <span>Clase Recurrente</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer font-semibold text-[#44261B]">
                  <input
                    type="radio"
                    name="classType"
                    value="single"
                    checked={classType === 'single'}
                    onChange={() => {
                      setClassType('single');
                      if (scheduleMode === 'grilla') setScheduleMode('manual');
                    }}
                    className="w-4 h-4 accent-[#5E612B] focus:ring-[#5E612B]"
                  />
                  <span>Clase Única</span>
                </label>
              </div>

              {classType === 'single' && (
                <div className="mt-2.5 p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8D5B5] animate-fade-in max-w-xs">
                  <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                    Fecha de la Clase Única:
                  </label>
                  <input
                    type="date"
                    value={singleDate}
                    onChange={(e) => setSingleDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>
              )}
            </div>

            {/* 2. Sucursal */}
            <div>
              <label className="block font-bold text-[#44261B] mb-1">
                <span className="text-[#B74E2A] mr-1">*</span>Sucursal
              </label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.address})
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Profesor(es) & Disciplina */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#44261B] mb-1">
                  <span className="text-[#B74E2A] mr-1">*</span>Profesor(es)
                </label>
                <select
                  value={isInstructor ? activeInstructorId : instructorId}
                  disabled={isInstructor}
                  onChange={(e) => {
                    if (!isInstructor) setInstructorId(e.target.value);
                  }}
                  className={`w-full px-3 py-2 border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B] ${
                    isInstructor ? 'bg-[#FAF8F5] cursor-not-allowed text-[#A68D74]' : 'bg-white'
                  }`}
                >
                  {instructors.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name} ({p.role === 'admin' ? 'Dueño / Instructor' : 'Staff'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#44261B] mb-1">
                  <span className="text-[#B74E2A] mr-1">*</span>Disciplina
                </label>
                <select
                  value={activityId}
                  onChange={(e) => {
                    setActivityId(e.target.value);
                    const act = activities.find((a) => a.id === e.target.value);
                    if (act) setCommonTitle(act.name);
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                >
                  {activities.map((act) => (
                    <option key={act.id} value={act.id}>
                      {act.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 4. Rango de Fechas (Opcional) & Feriados */}
            {classType === 'recurring' && (
              <div className="space-y-2.5">
                <div>
                  <div className="flex items-center font-bold text-[#44261B] mb-1">
                    <span>Rango de Fechas (Opcional)</span>
                    <FieldHelp text="Define el período en el cual estará activa la recurrencia de estas clases. Si lo dejas vacío, se mantendrán activas indefinidamente." />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="date"
                      placeholder="Fecha inicial"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                    />
                    <input
                      type="date"
                      placeholder="Fecha final"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                    />
                  </div>
                </div>

                {/* Incluir feriados */}
                <label className="flex items-center space-x-2 cursor-pointer text-[#44261B] font-semibold">
                  <input
                    type="checkbox"
                    checked={includeHolidays}
                    onChange={(e) => setIncludeHolidays(e.target.checked)}
                    className="rounded accent-[#5E612B] focus:ring-[#5E612B] w-4 h-4"
                  />
                  <span className="flex items-center">
                    <span>Incluir feriados en las clases recurrentes</span>
                    <FieldHelp text="Si está marcado, las clases recurrentes se programarán normalmente incluso los días feriados nacionales." />
                  </span>
                </label>
              </div>
            )}

            {/* 5. Días de la Semana */}
            {classType === 'recurring' && (
              <div>
                <label className="block font-bold text-[#44261B] mb-1.5">
                  <span className="text-[#B74E2A] mr-1">*</span>Días de la Semana
                </label>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {daysList.map((d) => (
                    <label
                      key={d.dayIndex}
                      className="flex items-center space-x-2 cursor-pointer text-xs font-semibold text-[#44261B] select-none"
                    >
                      <input
                        type="checkbox"
                        checked={selectedDays.includes(d.dayIndex)}
                        onChange={() => toggleDay(d.dayIndex)}
                        className="rounded accent-[#5E612B] focus:ring-[#5E612B] w-4 h-4"
                      />
                      <span>{d.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* 6. Horarios * (Grilla / Por Rango / Manual) */}
            <div className="pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <label className="font-extrabold text-[#44261B] text-sm">
                  Horarios <span className="text-[#B74E2A]">*</span>
                </label>

                {/* Tabs Switcher: Grilla (Hidden on 'single' class type) | Por Rango | Manual */}
                <div className="flex p-0.5 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]">
                  {classType === 'recurring' && (
                    <button
                      type="button"
                      onClick={() => setScheduleMode('grilla')}
                      className={`px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                        scheduleMode === 'grilla'
                          ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
                          : 'text-[#A68D74] hover:text-[#44261B]'
                      }`}
                    >
                      Grilla
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setScheduleMode('rango')}
                    className={`px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                      scheduleMode === 'rango'
                        ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
                        : 'text-[#A68D74] hover:text-[#44261B]'
                    }`}
                  >
                    Por Rango
                  </button>

                  <button
                    type="button"
                    onClick={() => setScheduleMode('manual')}
                    className={`px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                      scheduleMode === 'manual'
                        ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
                        : 'text-[#A68D74] hover:text-[#44261B]'
                    }`}
                  >
                    Manual
                  </button>
                </div>
              </div>

              {/* MODE 1: GRILLA (Only when classType is recurring) */}
              {classType === 'recurring' && scheduleMode === 'grilla' && (
                <div className="bg-[#FAF8F5] rounded-2xl p-3.5 sm:p-4 border border-[#E8D5B5] space-y-3 animate-fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                        TÍTULO (OPCIONAL)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: Pilates Reformer"
                        value={commonTitle}
                        onChange={(e) => setCommonTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                        DESCRIPCIÓN (OPCIONAL)
                      </label>
                      <input
                        type="text"
                        placeholder="Breve descripción o nivel..."
                        value={commonDescription}
                        onChange={(e) => setCommonDescription(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center mb-1">
                        <span className="text-[11px] font-bold text-[#A68D74]">
                          DURACIÓN DE CADA CLASE (MINUTOS)
                        </span>
                        <FieldHelp text="Tiempo en minutos de duración de cada sesión (ej. 60 min para clases de una hora)." />
                      </div>
                      <input
                        type="number"
                        min="15"
                        max="180"
                        step="5"
                        value={classDurationMinutes}
                        onChange={(e) =>
                          setClassDurationMinutes(e.target.value === '' ? '' : Number(e.target.value))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center mb-1">
                        <span className="text-[11px] font-bold text-[#A68D74]">
                          INTERVALO DE HORARIOS
                        </span>
                        <FieldHelp text="Espaciado de tiempo entre los inicios de cada clase disponible en la grilla." />
                      </div>
                      <select
                        value={intervalStep}
                        onChange={(e) => setIntervalStep(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      >
                        <option value="1 Hora">1 Hora</option>
                        <option value="45 Minutos">45 Minutos</option>
                        <option value="30 Minutos">30 Minutos</option>
                      </select>
                    </div>
                  </div>

                  {/* Grid Table */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#A68D74] uppercase tracking-wider mb-1.5">
                      <span>SELECCIONA LOS HORARIOS EN LA GRILLA</span>
                    </div>

                    <div className="border border-[#E8D5B5] rounded-2xl bg-white overflow-x-auto max-h-52">
                      <table className="w-full text-center text-xs">
                        <thead className="bg-[#FAF8F5] text-[#44261B] font-extrabold text-[10px] sticky top-0 border-b border-[#E8D5B5] z-10">
                          <tr>
                            <th className="py-2 px-3 text-left">🕒 HORA</th>
                            {daysList
                              .filter((d) => selectedDays.includes(d.dayIndex))
                              .map((d) => (
                                <th key={d.dayIndex} className="py-2 px-2">
                                  {d.label.slice(0, 3).toUpperCase()}
                                </th>
                              ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8D5B5]/50 text-[#44261B]">
                          {gridHours.map((hour) => (
                            <tr key={hour} className="hover:bg-[#FAF8F5] transition-colors">
                              <td className="py-1.5 px-3 text-left font-bold text-[#44261B] text-xs whitespace-nowrap">
                                {hour} hs
                              </td>
                              {daysList
                                .filter((d) => selectedDays.includes(d.dayIndex))
                                .map((d) => {
                                  const key = `${d.dayIndex}-${hour}`;
                                  const isChecked = !!gridSelection[key];

                                  return (
                                    <td key={d.dayIndex} className="py-1.5 px-2">
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => toggleGridCell(d.dayIndex, hour)}
                                        className="rounded accent-[#5E612B] focus:ring-[#5E612B] w-4 h-4 cursor-pointer"
                                      />
                                    </td>
                                  );
                                })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE 2: POR RANGO */}
              {scheduleMode === 'rango' && (
                <div className="bg-[#FAF8F5] rounded-2xl p-3.5 sm:p-4 border border-[#E8D5B5] space-y-3 animate-fade-in">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                        DE (HORA INICIO)
                      </label>
                      <input
                        type="time"
                        value={rangeStartTime}
                        onChange={(e) => setRangeStartTime(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                        A (HORA FIN)
                      </label>
                      <input
                        type="time"
                        value={rangeEndTime}
                        onChange={(e) => setRangeEndTime(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                        TÍTULO (OPCIONAL)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: Pilates Reformer"
                        value={commonTitle}
                        onChange={(e) => setCommonTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                        DESCRIPCIÓN (OPCIONAL)
                      </label>
                      <input
                        type="text"
                        placeholder="Descripción de la clase..."
                        value={commonDescription}
                        onChange={(e) => setCommonDescription(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center mb-1">
                      <span className="text-[11px] font-bold text-[#A68D74]">
                        DURACIÓN DE CADA CLASE (MINUTOS)
                      </span>
                      <FieldHelp text="Tiempo en minutos de duración de cada sesión (ej. 60 min para clases de una hora)." />
                    </div>
                    <input
                      type="number"
                      min="15"
                      max="180"
                      step="5"
                      value={classDurationMinutes}
                      onChange={(e) => setClassDurationMinutes(Number(e.target.value))}
                      className="w-full max-w-xs px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                    />
                    <p className="text-[11px] text-[#A68D74] mt-1.5 flex items-center space-x-1">
                      <Info className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                      <span>Los horarios se generarán automáticamente dividiendo el rango ingresado.</span>
                    </p>
                  </div>
                </div>
              )}

              {/* MODE 3: MANUAL */}
              {scheduleMode === 'manual' && (
                <div className="bg-[#FAF8F5] rounded-2xl p-3.5 sm:p-4 border border-[#E8D5B5] space-y-3 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[#44261B]">
                      {manualSlots.length} horario{manualSlots.length > 1 ? 's' : ''} definido
                      {manualSlots.length > 1 ? 's' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={addManualSlot}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] hover:bg-[#F4E8D1] shadow-2xs cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#5E612B]" />
                      <span>Agregar horario</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {manualSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="p-3.5 bg-white rounded-2xl border border-[#E8D5B5] space-y-2.5 shadow-2xs relative"
                      >
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                              <span className="text-[#B74E2A] mr-1">*</span>Hora inicio
                            </label>
                            <input
                              type="time"
                              value={slot.startTime}
                              onChange={(e) => updateManualSlot(slot.id, 'startTime', e.target.value)}
                              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                              <span className="text-[#B74E2A] mr-1">*</span>Hora fin
                            </label>
                            <input
                              type="time"
                              value={slot.endTime}
                              onChange={(e) => updateManualSlot(slot.id, 'endTime', e.target.value)}
                              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                              Título (opcional)
                            </label>
                            <input
                              type="text"
                              placeholder="Título de la clase..."
                              value={slot.title}
                              onChange={(e) => updateManualSlot(slot.id, 'title', e.target.value)}
                              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#A68D74] mb-1">
                              Descripción (opcional)
                            </label>
                            <input
                              type="text"
                              placeholder="Descripción..."
                              value={slot.description}
                              onChange={(e) => updateManualSlot(slot.id, 'description', e.target.value)}
                              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                            />
                          </div>
                        </div>

                        {manualSlots.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeManualSlot(slot.id)}
                            className="text-[#B74E2A] hover:text-[#44261B] text-xs font-bold flex items-center space-x-1 pt-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar este horario</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 7. Capacidad máxima de alumnos */}
            <div>
              <div className="flex items-center font-bold text-[#44261B] mb-1">
                <span>
                  <span className="text-[#B74E2A] mr-1">*</span>Capacidad máxima de alumnos
                </span>
                <FieldHelp text="Cantidad máxima de cupos disponibles por clase. Una vez llena, los siguientes alumnos entrarán automáticamente en Lista de Espera." />
              </div>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={maxCapacity}
                onChange={(e) =>
                  setMaxCapacity(e.target.value === '' ? '' : Number(e.target.value))
                }
                className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-sm font-extrabold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
              />
            </div>

            {/* 8. Configuración de Créditos */}
            <div className="pt-1 space-y-2.5">
              <h4 className="font-extrabold text-[#44261B] text-sm">
                Configuración de Créditos
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center font-bold text-[#44261B] mb-1">
                    <span>
                      <span className="text-[#B74E2A] mr-1">*</span>Costo en créditos (Reserva normal)
                    </span>
                    <FieldHelp text="Cantidad de créditos que se descontarán del paquete del alumno al reservar esta clase (por defecto 1.0 crédito)." />
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="10"
                    value={creditCost}
                    onChange={(e) => setCreditCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-sm font-extrabold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>

                <div>
                  <div className="flex items-center font-bold text-[#44261B] mb-1">
                    <span>Tarifa Clase Suelta ($ ARS)</span>
                    <FieldHelp text="Precio de referencia para cobrar la clase suelta o sin pack a un alumno." />
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A68D74] font-bold text-sm">
                      $
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Ej: 6500"
                      value={singleClassPrice}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setSingleClassPrice(val ? Number(val) : '');
                      }}
                      className="w-full pl-7 pr-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-sm font-black text-[#44261B] placeholder:text-[#A68D74]/70 focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center space-x-2 cursor-pointer font-semibold text-[#44261B]">
                  <input
                    type="checkbox"
                    checked={allowPrivateBookings}
                    onChange={(e) => setAllowPrivateBookings(e.target.checked)}
                    className="rounded accent-[#5E612B] focus:ring-[#5E612B] w-4 h-4"
                  />
                  <span className="flex items-center">
                    <span>Permitir reservas privadas</span>
                    <FieldHelp text="Permite que un alumno reserve la clase completa de forma exclusiva para él o su grupo abonando el valor correspondiente." />
                  </span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer font-semibold text-[#44261B]">
                  <input
                    type="checkbox"
                    checked={allowCustomBookings}
                    onChange={(e) => setAllowCustomBookings(e.target.checked)}
                    className="rounded accent-[#5E612B] focus:ring-[#5E612B] w-4 h-4"
                  />
                  <span className="flex items-center">
                    <span>Permitir reservas personalizadas (con profesor adicional)</span>
                    <FieldHelp text="Permite habilitar clases personalizadas o individuales asignando un profesor adicional o tarifa especial." />
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Modal Actions Footer (fijo y siempre visible) */}
          <div className="px-5 sm:px-6 py-3.5 border-t border-[#E8D5B5] bg-[#FAF8F5] flex items-center justify-end space-x-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-white border border-[#E8D5B5] text-xs font-bold text-[#44261B] hover:bg-[#F4E8D1] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-xl bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold shadow-xs transition-all cursor-pointer"
            >
              Crear
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
