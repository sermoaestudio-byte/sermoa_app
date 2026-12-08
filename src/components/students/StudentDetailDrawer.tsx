import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Phone,
  Mail,
  Calendar,
  HeartPulse,
  Plus,
  FileCheck,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Edit2,
  Trash2,
  User,
  MapPin,
  ShieldAlert,
  Target,
  Activity,
  RefreshCw,
} from 'lucide-react';
import { Profile, Booking, PaymentTransaction } from '../../types';
import { useStudioStore } from '../../store/studioStore';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { formatToDMY } from '../../utils/date';
import { formatPaymentMethod } from '../../utils/paymentGrouping';

interface StudentDetailDrawerProps {
  student: Profile | null;
  onClose: () => void;
  onOpenPayment?: (studentId: string) => void;
  onEditStudent?: (student: Profile) => void;
  onDeleteStudent?: (student: Profile) => void;
}

const NOT_INFORMED = 'No informado';

const formatOrNotInformed = (value?: string | null): string => {
  if (!value || !value.trim()) return NOT_INFORMED;
  return value.trim();
};

const formatBirthDate = (birthDate?: string | null): string => {
  if (!birthDate || !birthDate.trim()) return NOT_INFORMED;
  const datePart = birthDate.split('T')[0];
  return formatToDMY(datePart) || NOT_INFORMED;
};

const formatJoinDate = (createdAt?: string | null): string => {
  if (!createdAt) return NOT_INFORMED;
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) return NOT_INFORMED;
  return parsed.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  });
};

const getStudentStatusMeta = (status?: string) => {
  switch (status) {
    case 'active':
      return {
        label: 'Activo',
        className: 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]',
      };
    case 'pending_approval':
      return {
        label: 'Pendiente de aprobación',
        className: 'bg-[#F4E8D1] text-[#C18749] border-[#E8D5B5]',
      };
    case 'inactive':
      return {
        label: 'Inactivo',
        className: 'bg-[#FAF8F5] text-[#A68D74] border-[#E8D5B5]',
      };
    case 'rejected':
      return {
        label: 'Rechazado',
        className: 'bg-[#B74E2A]/10 text-[#B74E2A] border-[#B74E2A]/30',
      };
    default:
      return {
        label: status || NOT_INFORMED,
        className: 'bg-[#FAF8F5] text-[#A68D74] border-[#E8D5B5]',
      };
  }
};

const getBookingStatusLabel = (status?: string): string => {
  switch (status) {
    case 'confirmed':
      return 'Confirmado';
    case 'attended':
      return 'Asistió';
    case 'cancelled':
      return 'Cancelado';
    case 'no_show':
      return 'Ausente';
    default:
      return status || '-';
  }
};

const extractDeclaredMedicalItems = (
  declaration?: Profile['medical_declaration']
): string[] => {
  if (!declaration || typeof declaration !== 'object') return [];
  const items: string[] = [];

  if (declaration.has_injuries) {
    const detail = declaration.injuries_detail?.trim();
    items.push(
      detail
        ? `Lesiones / antecedentes: ${detail}`
        : 'Declara lesiones o antecedentes posturales'
    );
  } else if (declaration.injuries_detail?.trim()) {
    items.push(`Lesiones / antecedentes: ${declaration.injuries_detail.trim()}`);
  }

  if (declaration.is_pregnant) {
    items.push('Embarazo declarado');
  }

  if (declaration.has_hypertension) {
    items.push('Hipertensión declarada');
  }

  if (declaration.has_cardiac_conditions) {
    items.push('Antecedentes cardíacos declarados');
  }

  if (declaration.taking_medications) {
    const medDetail = declaration.medications_detail?.trim();
    items.push(
      medDetail ? `Medicación: ${medDetail}` : 'Toma medicación declarada'
    );
  } else if (declaration.medications_detail?.trim()) {
    items.push(`Medicación: ${declaration.medications_detail.trim()}`);
  }

  return items;
};

export const StudentDetailDrawer: React.FC<StudentDetailDrawerProps> = ({
  student,
  onClose,
  onOpenPayment,
  onEditStudent,
  onDeleteStudent,
}) => {
  const {
    studio,
    profiles,
    creditPacks,
    bookings,
    payments,
    currentRole,
    currentUser,
    purchaseCreditPack,
    updateStudent,
  } = useStudioStore();

  const [selectedPackId, setSelectedPackId] = useState('');
  const [showBuyPack, setShowBuyPack] = useState(false);
  const [fetchedStudent, setFetchedStudent] = useState<Profile | null>(null);
  const [isRefreshingStudent, setIsRefreshingStudent] = useState(false);

  const isAdmin = currentRole === 'admin';
  const isStaff = currentRole === 'admin' || currentRole === 'instructor';
  const activeStudioId = currentUser?.studio_id || studio?.id;
  const studentId = student?.id || null;

  // Refrescar datos reales desde Supabase al abrir la ficha (restringido al mismo estudio y staff autorizado)
  useEffect(() => {
    setFetchedStudent(null);

    if (!isStaff || !studentId || !activeStudioId || !isSupabaseConfigured) {
      setIsRefreshingStudent(false);
      return;
    }

    let cancelled = false;
    setIsRefreshingStudent(true);

    const fetchFreshProfile = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', studentId)
          .eq('studio_id', activeStudioId)
          .eq('role', 'client')
          .maybeSingle();
        if (
          !cancelled &&
          !error &&
          data &&
          data.id === studentId &&
          data.studio_id === activeStudioId
        ) {
          setFetchedStudent(data as Profile);
        }
      } catch {
        // Mantenemos el perfil en memoria si falla el refresco
      } finally {
        if (!cancelled) setIsRefreshingStudent(false);
      }
    };

    void fetchFreshProfile();

    return () => {
      cancelled = true;
    };
  }, [isStaff, studentId, activeStudioId]);

  if (!student) return null;

  // Siempre leemos el perfil actualizado en tiempo real desde el store
  const storeStudent = profiles.find((p: Profile) => p.id === student.id) || student;

  // Combinamos el perfil refrescado de Supabase con cualquier edición local más reciente
  const currentStudent: Profile = (() => {
    if (!isStaff || !fetchedStudent || fetchedStudent.id !== student.id) {
      return storeStudent;
    }
    const storeTs = Date.parse(storeStudent.updated_at || '') || 0;
    const fetchedTs = Date.parse(fetchedStudent.updated_at || '') || 0;
    return storeTs > fetchedTs
      ? { ...fetchedStudent, ...storeStudent }
      : { ...storeStudent, ...fetchedStudent };
  })();

  const studentBookings = bookings.filter((b: Booking) => b.student_id === currentStudent.id);
  const studentPayments = payments.filter((p: PaymentTransaction) => p.student_id === currentStudent.id);
  const activeClasses = currentStudent.credits_balance ?? 0;
  const hasActiveClasses = activeClasses > 0;
  const confirmedBookingsCount = studentBookings.filter((b: Booking) => b.status === 'confirmed').length;

  const handleAssignPack = () => {
    if (!isAdmin || !selectedPackId) return;
    purchaseCreditPack(currentStudent.id, selectedPackId, 'transfer');
    setSelectedPackId('');
    setShowBuyPack(false);
  };

  // Aislamiento estricto por estudio del staff autenticado
  const belongsToActiveStudio =
    isStaff &&
    (!activeStudioId ||
      !currentStudent.studio_id ||
      currentStudent.studio_id === activeStudioId);

  const statusMeta = getStudentStatusMeta(currentStudent.status);
  const fullName = `${currentStudent.first_name || ''} ${currentStudent.last_name || ''}`.trim();
  const initials = `${(currentStudent.first_name || 'A')[0] || 'A'}${(currentStudent.last_name || '')[0] || ''}`.toUpperCase();
  const trainingGoals = Array.isArray(currentStudent.training_goals)
    ? currentStudent.training_goals.filter((g) => typeof g === 'string' && g.trim().length > 0)
    : [];
  const declaredMedicalItems = extractDeclaredMedicalItems(currentStudent.medical_declaration);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] overflow-hidden bg-[#44261B]/55 backdrop-blur-xs animate-fade-in flex justify-end"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl h-full overflow-y-auto shadow-2xl flex flex-col border-l border-[#E8D5B5]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="p-6 border-b border-[#E8D5B5] flex items-start justify-between sticky top-0 bg-[#FAF8F5]/95 backdrop-blur-sm z-10">
          <div className="flex items-center space-x-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] font-extrabold text-lg flex items-center justify-center shadow-xs overflow-hidden shrink-0">
              {currentStudent.avatar_url ? (
                <img src={currentStudent.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-extrabold text-[#44261B] truncate">
                  {fullName || NOT_INFORMED}
                </h3>
                <span
                  className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase border ${statusMeta.className}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <div className="flex items-center space-x-2 mt-0.5 text-xs text-[#A68D74]">
                <span>DNI: {formatOrNotInformed(currentStudent.id_number)}</span>
                {isRefreshingStudent && (
                  <span className="inline-flex items-center space-x-1 text-[10px] text-[#5E612B] font-semibold">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Actualizando...</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {isAdmin && onEditStudent && belongsToActiveStudio && (
              <button
                type="button"
                onClick={() => onEditStudent(currentStudent)}
                className="p-2 text-[#A68D74] hover:text-[#5E612B] hover:bg-[#F4E8D1] rounded-full transition-colors cursor-pointer"
                title="Editar Alumno"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            )}

            {isAdmin && onDeleteStudent && belongsToActiveStudio && (
              <button
                type="button"
                onClick={() => onDeleteStudent(currentStudent)}
                className="p-2 text-[#A68D74] hover:text-[#B74E2A] hover:bg-[#B74E2A]/10 rounded-full transition-colors cursor-pointer"
                title="Eliminar Alumno"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#A68D74] hover:text-[#44261B] rounded-full hover:bg-[#F4E8D1] transition-colors cursor-pointer"
              title="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        {!belongsToActiveStudio ? (
          <div className="p-8 flex-1 bg-[#FAF8F5] flex items-center justify-center">
            <div className="bg-white border border-[#E8D5B5] rounded-2xl p-6 text-center max-w-sm space-y-2 shadow-2xs">
              <ShieldAlert className="w-8 h-8 text-[#B74E2A] mx-auto" />
              <h4 className="font-extrabold text-[#44261B] text-sm">
                Acceso restringido
              </h4>
              <p className="text-xs text-[#A68D74]">
                Este alumno no pertenece al estudio del usuario autenticado.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5 flex-1 text-xs bg-[#FAF8F5]">
            {/* ============================================================ */}
            {/* 1. DATOS PERSONALES                                          */}
            {/* ============================================================ */}
            <section className="p-5 bg-white border border-[#E8D5B5] rounded-2xl shadow-2xs space-y-3.5">
              <div className="flex items-center space-x-2 pb-2 border-b border-[#E8D5B5]/60">
                <div className="w-7 h-7 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5" />
                </div>
                <h4 className="font-extrabold text-[#44261B] text-sm">
                  1. Datos personales
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70 sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                    Nombre y apellido
                  </span>
                  <span
                    className={`text-xs font-extrabold block mt-0.5 ${
                      fullName ? 'text-[#44261B]' : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {fullName || NOT_INFORMED}
                  </span>
                </div>

                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                    DNI
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 ${
                      currentStudent.id_number?.trim()
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatOrNotInformed(currentStudent.id_number)}
                  </span>
                </div>

                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#5E612B]" />
                    <span>Fecha de nacimiento</span>
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 ${
                      currentStudent.birth_date
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatBirthDate(currentStudent.birth_date)}
                  </span>
                </div>

                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] flex items-center gap-1">
                    <Mail className="w-3 h-3 text-[#5E612B]" />
                    <span>Correo electrónico</span>
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 truncate ${
                      currentStudent.email?.trim()
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatOrNotInformed(currentStudent.email)}
                  </span>
                </div>

                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#5E612B]" />
                    <span>Número de celular</span>
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 ${
                      currentStudent.phone?.trim()
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatOrNotInformed(currentStudent.phone)}
                  </span>
                </div>

                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#5E612B]" />
                    <span>Localidad</span>
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 ${
                      currentStudent.city?.trim()
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatOrNotInformed(currentStudent.city)}
                  </span>
                </div>

                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#5E612B]" />
                    <span>Fecha de ingreso</span>
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 ${
                      currentStudent.created_at
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatJoinDate(currentStudent.created_at)}
                  </span>
                </div>
              </div>
            </section>

            {/* ============================================================ */}
            {/* 2. CONTACTO DE EMERGENCIA                                    */}
            {/* ============================================================ */}
            <section className="p-5 bg-white border border-[#E8D5B5] rounded-2xl shadow-2xs space-y-3.5">
              <div className="flex items-center space-x-2 pb-2 border-b border-[#E8D5B5]/60">
                <div className="w-7 h-7 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#C18749] flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-3.5 h-3.5" />
                </div>
                <h4 className="font-extrabold text-[#44261B] text-sm">
                  2. Contacto de emergencia
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                    Contacto registrado
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 ${
                      currentStudent.emergency_contact_name?.trim()
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatOrNotInformed(currentStudent.emergency_contact_name)}
                  </span>
                </div>

                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#C18749]" />
                    <span>Número de teléfono</span>
                  </span>
                  <span
                    className={`text-xs font-bold block mt-0.5 ${
                      currentStudent.emergency_contact_phone?.trim()
                        ? 'text-[#44261B]'
                        : 'text-[#A68D74] italic font-medium'
                    }`}
                  >
                    {formatOrNotInformed(currentStudent.emergency_contact_phone)}
                  </span>
                </div>
              </div>
            </section>

            {/* ============================================================ */}
            {/* 3. INFORMACIÓN MÉDICA                                        */}
            {/* ============================================================ */}
            <section className="p-5 bg-white border border-[#E8D5B5] rounded-2xl shadow-2xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E8D5B5]/60">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#C18749] flex items-center justify-center shrink-0">
                    <HeartPulse className="w-3.5 h-3.5" />
                  </div>
                  <h4 className="font-extrabold text-[#44261B] text-sm">
                    3. Información médica
                  </h4>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStudent(currentStudent.id, {
                        has_medical_certificate: !currentStudent.has_medical_certificate,
                      })
                    }
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold transition-all cursor-pointer flex items-center space-x-1 border ${
                      currentStudent.has_medical_certificate
                        ? 'bg-[#eaede7] text-[#5E612B] hover:bg-[#cadbcd]/60 border-[#cadbcd]'
                        : 'bg-[#F4E8D1] text-[#44261B] hover:bg-[#E8D5B5] border-[#E8D5B5]'
                    }`}
                  >
                    <FileCheck className="w-3 h-3" />
                    <span>
                      {currentStudent.has_medical_certificate
                        ? 'Apto Validado'
                        : 'Validar Apto Médico'}
                    </span>
                  </button>
                )}
              </div>

              <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74]">
                  Estado del apto médico
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                    currentStudent.has_medical_certificate
                      ? 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                      : 'bg-[#F4E8D1] text-[#C18749] border-[#E8D5B5]'
                  }`}
                >
                  {currentStudent.has_medical_certificate ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Apto médico al día</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3 h-3" />
                      <span>Pendiente de validación</span>
                    </>
                  )}
                </span>
              </div>

              <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                  Observaciones médicas registradas
                </span>
                <p
                  className={`text-xs leading-relaxed ${
                    currentStudent.medical_notes?.trim()
                      ? 'text-[#44261B] font-medium'
                      : 'text-[#A68D74] italic'
                  }`}
                >
                  {formatOrNotInformed(currentStudent.medical_notes)}
                </p>
              </div>

              {declaredMedicalItems.length > 0 && (
                <div className="p-3 bg-[#F4E8D1]/50 rounded-xl border border-[#E8D5B5] space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C18749] block">
                    Antecedentes declarados
                  </span>
                  <ul className="space-y-1 text-xs text-[#44261B] font-medium list-disc pl-4">
                    {declaredMedicalItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* ============================================================ */}
            {/* 4. OBJETIVOS DE ENTRENAMIENTO                                */}
            {/* ============================================================ */}
            <section className="p-5 bg-white border border-[#E8D5B5] rounded-2xl shadow-2xs space-y-3">
              <div className="flex items-center space-x-2 pb-2 border-b border-[#E8D5B5]/60">
                <div className="w-7 h-7 rounded-xl bg-[#eaede7] border border-[#cadbcd] text-[#5E612B] flex items-center justify-center shrink-0">
                  <Target className="w-3.5 h-3.5" />
                </div>
                <h4 className="font-extrabold text-[#44261B] text-sm">
                  4. Objetivos de entrenamiento
                </h4>
              </div>

              {trainingGoals.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {trainingGoals.map((goal) => (
                    <span
                      key={goal}
                      className="px-3 py-1.5 rounded-full text-[11px] font-extrabold bg-[#eaede7] text-[#5E612B] border border-[#cadbcd]"
                    >
                      {goal}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#A68D74] italic bg-[#FAF8F5] border border-[#E8D5B5]/70 rounded-xl p-3">
                  {NOT_INFORMED}
                </p>
              )}
            </section>

            {/* ============================================================ */}
            {/* 5. PLAN Y ACTIVIDAD                                          */}
            {/* ============================================================ */}
            <section className="p-5 bg-white border border-[#E8D5B5] rounded-2xl shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E8D5B5]/60">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-xl bg-[#eaede7] border border-[#cadbcd] text-[#5E612B] flex items-center justify-center shrink-0">
                    <Activity className="w-3.5 h-3.5" />
                  </div>
                  <h4 className="font-extrabold text-[#44261B] text-sm">
                    5. Plan y actividad
                  </h4>
                </div>

                <span
                  className={`inline-flex items-center space-x-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                    hasActiveClasses
                      ? 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                      : 'bg-[#F4E8D1] text-[#C18749] border-[#E8D5B5]'
                  }`}
                >
                  {hasActiveClasses ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Al día • Habilitado</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Sin clases activas</span>
                    </>
                  )}
                </span>
              </div>

              {/* Clases disponibles + Estado del alumno */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3.5 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                    Clases disponibles
                  </span>
                  <div className="text-2xl font-black text-[#44261B] mt-0.5">
                    {activeClasses === 999
                      ? 'Pase Libre'
                      : `${activeClasses} ${activeClasses === 1 ? 'clase' : 'clases'}`}
                  </div>
                  <p className="text-[10px] text-[#A68D74] mt-1">
                    {hasActiveClasses
                      ? confirmedBookingsCount > 0
                        ? `${confirmedBookingsCount} turno(s) reservado(s)`
                        : 'Saldo pago disponible para reservar'
                      : 'Sin clases pagas disponibles'}
                  </p>
                </div>

                <div className="p-3.5 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                      Estado del alumno
                    </span>
                    <span
                      className={`inline-block mt-1.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  {isAdmin && (
                    <div className="pt-2.5">
                      {onOpenPayment ? (
                        <button
                          type="button"
                          onClick={() => onOpenPayment(currentStudent.id)}
                          className="w-full px-3 py-2 rounded-xl bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold shadow-xs transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          <span>Cobrar / Cargar Pack</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowBuyPack(!showBuyPack)}
                          className="w-full px-3 py-2 bg-[#FAF8F5] hover:bg-[#F4E8D1] border border-[#E8D5B5] rounded-xl text-xs font-extrabold text-[#5E612B] hover:text-[#44261B] flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Asignar Pack</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Assign Pack Form (solo Administrador si no hay onOpenPayment) */}
              {isAdmin && showBuyPack && (
                <div className="p-4 bg-[#FAF8F5] border border-[#E8D5B5] rounded-2xl animate-fade-in space-y-3">
                  <label className="block text-xs font-bold text-[#44261B]">
                    Seleccioná el Pack o Membresía a cargar:
                  </label>
                  <select
                    value={selectedPackId}
                    onChange={(e) => setSelectedPackId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  >
                    <option value="">Seleccioná un pack...</option>
                    {creditPacks
                      .filter((p) => !p.is_archived)
                      .map((pack) => (
                        <option key={pack.id} value={pack.id}>
                          {pack.name} ({pack.credits_count} clases - $
                          {pack.price.toLocaleString('es-AR')})
                        </option>
                      ))}
                  </select>
                  <div className="flex justify-end space-x-2">
                    <button
                      type="button"
                      onClick={() => setShowBuyPack(false)}
                      className="px-3 py-1.5 text-xs text-[#A68D74] hover:text-[#44261B] font-bold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleAssignPack}
                      disabled={!selectedPackId}
                      className="px-4 py-1.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-xl text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      Confirmar Asignación
                    </button>
                  </div>
                </div>
              )}

              {/* Historial de Turnos y Clases */}
              <div className="pt-2 space-y-2.5">
                <h5 className="font-extrabold text-[#44261B] text-xs uppercase tracking-wider">
                  Historial de Turnos y Clases
                </h5>
                {studentBookings.length === 0 ? (
                  <p className="text-xs text-[#A68D74] py-3 text-center bg-[#FAF8F5] border border-[#E8D5B5]/70 rounded-xl">
                    Sin reservas registradas aún.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {studentBookings.slice(0, 5).map((b) => (
                      <div
                        key={b.id}
                        className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#44261B]">Clase Reservada</span>
                          <span className="text-[#A68D74] block text-[11px]">
                            {formatToDMY(b.booking_date)} • {b.start_time} hs
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                            b.status === 'confirmed'
                              ? 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                              : b.status === 'attended'
                              ? 'bg-[#F4E8D1] text-[#44261B] border-[#E8D5B5]'
                              : 'bg-[#B74E2A]/10 text-[#B74E2A] border-[#B74E2A]/30'
                          }`}
                        >
                          {getBookingStatusLabel(b.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Compras y Pagos Realizados (solo Administrador) */}
              {isAdmin && (
                <div className="pt-2 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h5 className="font-extrabold text-[#44261B] text-xs uppercase tracking-wider">
                      Compras y Pagos Realizados
                    </h5>
                    {onOpenPayment && (
                      <button
                        type="button"
                        onClick={() => onOpenPayment(currentStudent.id)}
                        className="text-xs font-bold text-[#5E612B] hover:text-[#44261B] flex items-center space-x-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nuevo Cobro</span>
                      </button>
                    )}
                  </div>

                  {studentPayments.length === 0 ? (
                    <p className="text-xs text-[#A68D74] py-3 text-center bg-[#FAF8F5] border border-[#E8D5B5]/70 rounded-xl">
                      No hay comprobantes de pago asociados a este alumno.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {studentPayments.map((pay) => (
                        <div
                          key={pay.id}
                          className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E8D5B5]/70 flex items-center justify-between gap-3 text-xs hover:bg-[#F4E8D1]/35 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#44261B]">{pay.concept}</span>
                              {pay.reference_code && (
                                <span className="font-mono text-[9px] text-[#A68D74] bg-white px-1.5 py-0.5 rounded border border-[#E8D5B5]">
                                  {pay.reference_code}
                                </span>
                              )}
                            </div>
                            <span className="text-[#A68D74] block text-[11px] mt-0.5">
                              {formatJoinDate(pay.created_at)} •{' '}
                              {formatPaymentMethod(pay.payment_method)}
                              {pay.category ? ` • ${pay.category}` : ''}
                            </span>
                          </div>
                          <span className="font-black text-[#5E612B] text-sm shrink-0">
                            +${Number(pay.amount || 0).toLocaleString('es-AR')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
