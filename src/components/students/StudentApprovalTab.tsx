import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HeartPulse,
  Phone,
  User,
  UserCheck,
  CreditCard
} from 'lucide-react';
import { Profile } from '../../types';
import { useStudioStore } from '../../store/studioStore';
import { useConfirm } from '../../contexts/ConfirmContext';

interface StudentApprovalTabProps {
  pendingStudents: Profile[];
  onSelectStudent: (student: Profile) => void;
}

export const StudentApprovalTab: React.FC<StudentApprovalTabProps> = ({
  pendingStudents,
  onSelectStudent,
}) => {
  const { approveStudentRegistration, rejectStudentRegistration, currentRole } = useStudioStore();
  const { confirm } = useConfirm();
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Gestión de solicitudes exclusiva del perfil Administrador
  if (currentRole !== 'admin') return null;

  const handleApprove = async (student: Profile) => {
    if (currentRole !== 'admin') return;
    setApprovingId(student.id);
    setErrorMessage(null);
    try {
      const res = await approveStudentRegistration(student.id, 0); // 0 créditos iniciales: el alumno ingresa y adquiere su pack
      if (res.success) {
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 3500);
      } else {
        setErrorMessage(res.error || 'No se pudo aprobar al alumno. Intenta nuevamente.');
      }
    } finally {
      setApprovingId(null);
    }
  };

  const handleReject = async (student: Profile) => {
    if (currentRole !== 'admin') return;
    const isConfirmed = await confirm(`¿Rechazar la solicitud de ${student.first_name} ${student.last_name}?`, {
      title: 'Rechazar Solicitud',
      type: 'danger',
      confirmText: 'Sí, Rechazar'
    });
    if (isConfirmed) {
      rejectStudentRegistration(student.id);
    }
  };

  return (
    <>
      {showSuccessToast && (
        <div className="fixed top-5 right-5 z-50 bg-[#5E612B] text-[#F4E8D1] px-4 py-3 rounded-2xl shadow-lg flex items-center space-x-2 text-xs font-bold animate-fade-in border border-[#E8D5B5]">
          <CheckCircle2 className="w-4 h-4 text-[#F4E8D1] shrink-0" />
          <span>Alumno aprobado correctamente</span>
        </div>
      )}

      {pendingStudents.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-soft">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h4 className="text-base font-extrabold text-slate-800">
            ¡No hay solicitudes pendientes de aprobación!
          </h4>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Cuando nuevos alumnos completen el formulario de registro público, aparecerán aquí para que revises su ficha médica y habilites su acceso con 1 click.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {errorMessage && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 text-xs font-semibold text-rose-700 flex items-center space-x-2">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center space-x-3 text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <p className="text-xs font-semibold">
                Tienes <strong>{pendingStudents.length} {pendingStudents.length === 1 ? 'solicitud' : 'solicitudes'}</strong> esperando tu aprobación. Revisa la declaración médica antes de autorizar el ingreso.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {pendingStudents.map((student) => {
              const med = student.medical_declaration;

              return (
                <div
                  key={student.id}
                  className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft hover:shadow-soft-lg transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Header info */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center">
                          {student.first_name[0]}{student.last_name[0]}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-slate-900 text-base">
                            {student.first_name} {student.last_name}
                          </h4>
                          <div className="flex items-center space-x-2 text-xs text-slate-400 mt-0.5">
                            <span>DNI: {student.id_number || 'N/A'}</span>
                            <span>•</span>
                            <span>{student.email}</span>
                          </div>
                        </div>
                      </div>

                      <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase">
                        Pendiente
                      </span>
                    </div>

                    {/* Contact row */}
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 rounded-2xl p-3 mb-4">
                      <div className="flex items-center space-x-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{student.phone}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate">Emergencia: {student.emergency_contact_name || 'N/A'}</span>
                      </div>
                    </div>

                    {/* Pack y Estado de Pago */}
                    <div className="flex items-center justify-between text-xs bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3 mb-4">
                      <div className="flex items-center space-x-2 text-emerald-900 font-bold">
                        <CreditCard className="w-4 h-4 text-emerald-600" />
                        <span>Inscripción con Pack:</span>
                      </div>
                      <span className="font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full text-[10px] uppercase">
                        {student.credits_balance > 0
                          ? `${student.credits_balance === 999 ? 'Pase Libre' : `${student.credits_balance} clases`} (Acreditado vía MP)`
                          : 'Pack Pagado al Registrarse'}
                      </span>
                    </div>

                    {/* Medical Declaration Checklist */}
                    <div className="bg-rose-50/50 border border-rose-100 rounded-2xl p-4 mb-4">
                      <div className="flex items-center space-x-2 text-xs font-bold text-rose-900 mb-2">
                        <HeartPulse className="w-4 h-4 text-rose-600" />
                        <span>Ficha Médica / Declaración Jurada</span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-700">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">¿Posee lesiones o dolores?</span>
                          <span className={`font-bold ${med?.has_injuries ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {med?.has_injuries ? `Sí: ${med.injuries_detail}` : 'No'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">¿Embarazo?</span>
                          <span className={`font-bold ${med?.is_pregnant ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {med?.is_pregnant ? 'Sí (Pilates prenatal)' : 'No'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">¿Apto Físico / Certificado?</span>
                          <span className={`font-bold ${student.has_medical_certificate ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {student.has_medical_certificate ? '✓ Presentado' : 'Pendiente de entrega'}
                          </span>
                        </div>

                        {student.medical_notes && (
                          <div className="mt-2 pt-2 border-t border-rose-100/80 text-[11px] text-slate-600 italic">
                            "{student.medical_notes}"
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleReject(student)}
                      disabled={approvingId === student.id}
                      className="px-4 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Rechazar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApprove(student)}
                      disabled={approvingId === student.id}
                      className="px-5 py-2.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-xl text-xs font-extrabold shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>{approvingId === student.id ? 'Aprobando...' : 'Aprobar alumno'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
