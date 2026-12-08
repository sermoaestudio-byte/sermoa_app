import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  UserCheck,
  Plus,
  Calendar,
  DollarSign,
  Phone,
  Mail,
  Award,
  ShieldCheck,
  CheckCircle2,
  Edit2,
  Trash2,
  HelpCircle,
  ArrowLeft,
  Power,
  PowerOff,
  UserX,
  Sparkles,
  Search,
  Filter,
  Eye,
  X,
  Clock
} from 'lucide-react';
import { useStudioStore } from '../../store/studioStore';
import { AddInstructorModal } from './AddInstructorModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ModuleHelpDrawer } from '../common/ModuleHelpDrawer';
import { DAYS_SPANISH, formatToDMY } from '../../utils/date';
import { Profile } from '../../types';

interface InstructorsViewProps {
  onNavigate?: (view: string) => void;
}

export const InstructorsView: React.FC<InstructorsViewProps> = ({ onNavigate }) => {
  const { profiles, classes, deleteInstructor, updateInstructor, currentRole } = useStudioStore();
  const isAdminProfile = currentRole !== 'instructor';
  
  // Staff members (instructors and admins)
  const staffMembers = profiles.filter((p) => p.role === 'instructor' || p.role === 'admin');

  const [activeTab, setActiveTab] = useState<'all' | 'admins' | 'instructors' | 'active' | 'inactive'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [instructorToEdit, setInstructorToEdit] = useState<Profile | null>(null);
  const [staffIdToInspect, setStaffIdToInspect] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const inspectedMember = staffIdToInspect
    ? staffMembers.find((m) => m.id === staffIdToInspect) || null
    : null;

  // Confirm Dialog State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    variant?: 'danger' | 'warning' | 'primary';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmText: '',
    variant: 'danger',
    onConfirm: () => {},
  });

  const adminsCount = staffMembers.filter((s) => s.role === 'admin').length;
  const instructorsCount = staffMembers.filter((s) => s.role === 'instructor' || s.is_instructor).length;
  const activeCount = staffMembers.filter((i) => i.status === 'active' || !i.status).length;
  const inactiveCount = staffMembers.filter((i) => i.status === 'inactive').length;

  const filteredStaff = staffMembers.filter((member) => {
    const isInactive = member.status === 'inactive';
    const matchesTab =
      activeTab === 'all' ||
      (activeTab === 'admins' && member.role === 'admin') ||
      (activeTab === 'instructors' && (member.role === 'instructor' || member.is_instructor)) ||
      (activeTab === 'active' && !isInactive) ||
      (activeTab === 'inactive' && isInactive);

    const fullName = `${member.first_name} ${member.last_name}`.toLowerCase();
    const matchesSearch =
      fullName.includes(searchQuery.toLowerCase()) ||
      member.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.phone.includes(searchQuery);

    return matchesTab && matchesSearch;
  });

  const handleToggleStatus = (staff: Profile) => {
    const isCurrentlyActive = staff.status === 'active' || !staff.status;
    const newStatus = isCurrentlyActive ? 'inactive' : 'active';

    setConfirmDialog({
      isOpen: true,
      title: isCurrentlyActive ? '¿Inactivar Usuario?' : '¿Activar Usuario?',
      message: isCurrentlyActive
        ? `Al inactivar a "${staff.first_name} ${staff.last_name}", no podrá acceder al sistema hasta que lo reactives.`
        : `Se reactivará la cuenta de "${staff.first_name} ${staff.last_name}" en el equipo.`,
      confirmText: isCurrentlyActive ? 'Inactivar' : 'Activar',
      variant: isCurrentlyActive ? 'warning' : 'primary',
      onConfirm: () => {
        updateInstructor(staff.id, { status: newStatus });
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const handleDelete = (staff: Profile) => {
    setConfirmDialog({
      isOpen: true,
      title: '¿Eliminar Usuario del Staff?',
      message: `¿Estás seguro de que deseas eliminar permanentemente a "${staff.first_name} ${staff.last_name}"? Esta acción no se puede deshacer y se borrará su acceso.`,
      confirmText: 'Eliminar Usuario',
      variant: 'danger',
      onConfirm: () => {
        deleteInstructor(staff.id);
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const getAssignedClasses = (memberId: string) =>
    classes.filter((c) => c.instructor_id === memberId && !c.is_cancelled && c.is_active !== false);

  if (isAdminProfile) {
    const inspectedClasses = inspectedMember ? getAssignedClasses(inspectedMember.id) : [];

    return (
      <div className="py-6 sm:py-8 animate-fade-in">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

          {/* CABECERA UNIFICADA ESTILO SERMOA (coherente con Gestión de Alumnos) */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E8D5B5] shadow-soft space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start space-x-3">
                {onNavigate && (
                  <button
                    onClick={() => onNavigate('dashboard')}
                    className="p-2.5 bg-[#FAF8F5] border border-[#E8D5B5] hover:bg-[#F4E8D1] text-[#44261B] rounded-2xl shadow-2xs transition-colors shrink-0 mt-0.5 cursor-pointer"
                    title="Volver al Inicio"
                  >
                    <ArrowLeft className="w-4 h-4 text-[#44261B]" />
                  </button>
                )}
                <div>
                  <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#A68D74] mb-0.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#5E612B]" />
                    <span>Operativa Diaria</span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-black text-[#44261B] tracking-tight">
                    Equipo & Staff (Administradores y Profesores)
                  </h1>
                  <p className="text-xs text-[#A68D74] mt-0.5">
                    Administra roles de Administrador (acceso a finanzas) y Profesores (clases y alumnos)
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2 self-start sm:self-center shrink-0 flex-wrap">
                <button
                  onClick={() => setShowHelp(true)}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-[#FAF8F5] hover:bg-[#F4E8D1] text-[#44261B] border border-[#E8D5B5] rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  title="Ver guía del Staff"
                >
                  <HelpCircle className="w-4 h-4 text-[#5E612B]" />
                  <span>Ayuda</span>
                </button>

                <button
                  onClick={() => {
                    setInstructorToEdit(null);
                    setShowAddModal(true);
                  }}
                  className="inline-flex items-center space-x-2 px-4 py-2.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo Staff / Usuario</span>
                </button>
              </div>
            </div>

            {/* Pestañas de filtrado */}
            {staffMembers.length > 0 && (
              <div className="pt-2 border-t border-[#E8D5B5]/60 flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'all'
                      ? 'bg-[#44261B] text-[#F4E8D1] shadow-xs'
                      : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                  }`}
                >
                  Todos ({staffMembers.length})
                </button>
                <button
                  onClick={() => setActiveTab('admins')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'admins'
                      ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
                      : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                  }`}
                >
                  Admins ({adminsCount})
                </button>
                <button
                  onClick={() => setActiveTab('instructors')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'instructors'
                      ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
                      : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                  }`}
                >
                  Profesores ({instructorsCount})
                </button>
                <button
                  onClick={() => setActiveTab('active')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'active'
                      ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
                      : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                  }`}
                >
                  Activos ({activeCount})
                </button>
                <button
                  onClick={() => setActiveTab('inactive')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'inactive'
                      ? 'bg-[#A68D74] text-white shadow-xs'
                      : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                  }`}
                >
                  Inactivos ({inactiveCount})
                </button>
              </div>
            )}
          </div>

          {/* Estado vacío cuando no hay staff */}
          {staffMembers.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-[#E8D5B5] shadow-soft space-y-4 my-8">
              <div className="w-16 h-16 rounded-3xl bg-[#F4E8D1] text-[#5E612B] flex items-center justify-center mx-auto shadow-xs border border-[#E8D5B5]">
                <UserCheck className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#44261B]">
                  Aún no has registrado miembros del staff
                </h3>
                <p className="text-xs text-[#A68D74] max-w-md mx-auto mt-1">
                  Registra a los administradores y profesores de tu equipo para asignarles roles y permisos.
                </p>
              </div>
              <button
                onClick={() => {
                  setInstructorToEdit(null);
                  setShowAddModal(true);
                }}
                className="px-6 py-3 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-2xl text-xs font-extrabold shadow-xs inline-flex items-center space-x-2 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Crear Primer Miembro</span>
              </button>
            </div>
          ) : (
            /* TABLA DE EQUIPO & STAFF (ESTÉTICA GESTIÓN DE ALUMNOS) */
            <div className="bg-white rounded-3xl border border-[#E8D5B5] shadow-soft overflow-hidden flex flex-col">
              {/* Barra de búsqueda y contador */}
              <div className="p-4 sm:p-5 border-b border-[#E8D5B5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF8F5]/40">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#A68D74] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Buscar por nombre, email o teléfono..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-9 py-2.5 bg-white border border-[#E8D5B5] rounded-xl text-xs font-medium text-[#44261B] placeholder-[#A68D74]/70 focus:outline-none focus:ring-2 focus:ring-[#5E612B] transition-all shadow-2xs"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A68D74] hover:text-[#44261B] p-0.5 cursor-pointer"
                      title="Limpiar búsqueda"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="text-xs text-[#A68D74]">
                  Mostrando <strong className="text-[#44261B]">{filteredStaff.length}</strong>{' '}
                  {filteredStaff.length === 1 ? 'integrante' : 'integrantes'}
                </div>
              </div>

              {/* Tabla scrolleable con cabecera fija */}
              <div className="overflow-x-auto overflow-y-auto max-h-[580px] relative scrollbar-thin">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#FAF8F5] text-[#A68D74] font-black uppercase text-[10px] tracking-wider border-b border-[#E8D5B5] shadow-xs">
                    <tr>
                      <th className="px-6 py-3.5 bg-[#FAF8F5]">Integrante</th>
                      <th className="px-6 py-3.5 bg-[#FAF8F5]">Rol</th>
                      <th className="px-6 py-3.5 bg-[#FAF8F5]">Estado</th>
                      <th className="px-6 py-3.5 bg-[#FAF8F5]">Clases asignadas</th>
                      <th className="px-6 py-3.5 bg-[#FAF8F5] text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8D5B5]/60 font-medium text-[#44261B]">
                    {filteredStaff.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-[#A68D74]">
                          No se encontraron integrantes con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      filteredStaff.map((member) => {
                        const assignedClasses = getAssignedClasses(member.id);
                        const isInactive = member.status === 'inactive';
                        const isAdmin = member.role === 'admin';

                        return (
                          <tr
                            key={member.id}
                            onClick={() => setStaffIdToInspect(member.id)}
                            className={`hover:bg-[#FAF8F5]/80 transition-colors cursor-pointer group ${
                              isInactive ? 'opacity-75' : ''
                            }`}
                          >
                            {/* Integrante */}
                            <td className="px-6 py-3.5">
                              <div className="flex items-center space-x-3">
                                <div
                                  className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center group-hover:scale-105 transition-transform overflow-hidden shrink-0 border ${
                                    isInactive
                                      ? 'bg-[#FAF8F5] text-[#A68D74] border-[#E8D5B5]'
                                      : isAdmin
                                      ? 'bg-[#44261B] text-[#F4E8D1] border-[#44261B]'
                                      : 'bg-[#F4E8D1] text-[#5E612B] border-[#E8D5B5]'
                                  }`}
                                >
                                  {member.avatar_url ? (
                                    <img src={member.avatar_url} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <span>
                                      {member.first_name?.[0]}
                                      {member.last_name?.[0]}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <span className="font-extrabold text-[#44261B] block group-hover:text-[#5E612B] transition-colors truncate">
                                    {member.first_name} {member.last_name}
                                  </span>
                                  <span className="text-[11px] text-[#A68D74] block truncate">
                                    {member.email}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Rol */}
                            <td className="px-6 py-3.5 whitespace-nowrap">
                              <span
                                className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                                  isAdmin
                                    ? 'bg-[#F4E8D1] text-[#44261B] border-[#E8D5B5]'
                                    : 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                                }`}
                              >
                                {isAdmin ? 'Administrador' : 'Profesor'}
                              </span>
                            </td>

                            {/* Estado */}
                            <td className="px-6 py-3.5 whitespace-nowrap">
                              <span
                                className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                                  isInactive
                                    ? 'bg-[#FAF8F5] text-[#A68D74] border-[#E8D5B5]'
                                    : 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                                }`}
                              >
                                {isInactive ? 'Inactivo' : 'Activo'}
                              </span>
                            </td>

                            {/* Clases asignadas */}
                            <td className="px-6 py-3.5 whitespace-nowrap">
                              <div className="flex items-center space-x-1.5">
                                <Calendar className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                                <span className="font-extrabold text-[#44261B]">
                                  {assignedClasses.length}{' '}
                                  {assignedClasses.length === 1 ? 'clase' : 'clases'}
                                </span>
                              </div>
                            </td>

                            {/* Acciones */}
                            <td className="px-6 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end space-x-1.5">
                                {/* Ver ficha */}
                                <button
                                  type="button"
                                  onClick={() => setStaffIdToInspect(member.id)}
                                  className="px-2.5 py-1.5 bg-[#FAF8F5] hover:bg-[#F4E8D1] text-[#44261B] border border-[#E8D5B5] font-bold text-[11px] rounded-xl transition-colors inline-flex items-center space-x-1 cursor-pointer"
                                  title="Ver ficha completa"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[#5E612B]" />
                                  <span>Ver ficha</span>
                                </button>

                                {/* Editar */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInstructorToEdit(member);
                                    setShowAddModal(true);
                                  }}
                                  className="p-1.5 text-[#A68D74] hover:text-[#44261B] hover:bg-[#F4E8D1] rounded-xl transition-colors border border-[#E8D5B5] cursor-pointer"
                                  title="Editar usuario"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                {/* Activar / Desactivar */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(member)}
                                  className={`p-1.5 rounded-xl transition-colors border cursor-pointer ${
                                    isInactive
                                      ? 'text-[#5E612B] bg-[#eaede7] hover:bg-[#F4E8D1] border-[#cadbcd]'
                                      : 'text-[#C18749] hover:bg-[#F4E8D1] border-[#E8D5B5]'
                                  }`}
                                  title={isInactive ? 'Activar usuario' : 'Desactivar usuario'}
                                >
                                  {isInactive ? (
                                    <Power className="w-3.5 h-3.5" />
                                  ) : (
                                    <PowerOff className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                {/* Eliminar */}
                                <button
                                  type="button"
                                  onClick={() => handleDelete(member)}
                                  className="p-1.5 text-[#A68D74] hover:text-[#B74E2A] hover:bg-[#B74E2A]/10 rounded-xl transition-colors border border-[#E8D5B5] cursor-pointer"
                                  title="Eliminar usuario"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Modal: Ver Ficha de Integrante del Staff */}
        {inspectedMember &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#44261B]/60 backdrop-blur-xs animate-fade-in"
              onClick={() => setStaffIdToInspect(null)}
            >
              <div
                className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-hidden shadow-2xl border border-[#E8D5B5] flex flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="p-5 sm:p-6 bg-[#FAF8F5] border-b border-[#E8D5B5] flex items-start justify-between gap-3">
                  <div className="flex items-center space-x-3.5 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-2xl font-black text-base flex items-center justify-center shadow-xs overflow-hidden shrink-0 border ${
                        inspectedMember.status === 'inactive'
                          ? 'bg-[#FAF8F5] text-[#A68D74] border-[#E8D5B5]'
                          : inspectedMember.role === 'admin'
                          ? 'bg-[#44261B] text-[#F4E8D1] border-[#44261B]'
                          : 'bg-[#F4E8D1] text-[#5E612B] border-[#E8D5B5]'
                      }`}
                    >
                      {inspectedMember.avatar_url ? (
                        <img src={inspectedMember.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span>
                          {inspectedMember.first_name?.[0]}
                          {inspectedMember.last_name?.[0]}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg font-black text-[#44261B] leading-tight truncate">
                        {inspectedMember.first_name} {inspectedMember.last_name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                            inspectedMember.role === 'admin'
                              ? 'bg-[#F4E8D1] text-[#44261B] border-[#E8D5B5]'
                              : 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                          }`}
                        >
                          {inspectedMember.role === 'admin' ? 'Administrador' : 'Profesor'}
                        </span>
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                            inspectedMember.status === 'inactive'
                              ? 'bg-[#FAF8F5] text-[#A68D74] border-[#E8D5B5]'
                              : 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                          }`}
                        >
                          {inspectedMember.status === 'inactive' ? 'Inactivo' : 'Activo'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStaffIdToInspect(null)}
                    className="p-2 text-[#A68D74] hover:text-[#44261B] hover:bg-[#F4E8D1] rounded-full transition-colors cursor-pointer shrink-0"
                    title="Cerrar"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 text-xs">
                  {/* Datos personales y de contacto */}
                  <div className="bg-[#FAF8F5] p-4 rounded-2xl border border-[#E8D5B5] space-y-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#A68D74] block">
                      Datos personales y contacto
                    </span>
                    <div className="space-y-1.5 text-[#44261B] font-semibold">
                      <div className="flex items-center space-x-2">
                        <Phone className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                        <span>{inspectedMember.phone || 'Sin teléfono registrado'}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Mail className="w-3.5 h-3.5 text-[#5E612B] shrink-0" />
                        <span className="truncate">{inspectedMember.email || 'Sin correo registrado'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Especialidades */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#A68D74] flex items-center space-x-1.5">
                      <Award className="w-3.5 h-3.5 text-[#5E612B]" />
                      <span>Especialidades</span>
                    </span>
                    {inspectedMember.specialties && inspectedMember.specialties.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {inspectedMember.specialties.map((spec, i) => (
                          <span
                            key={i}
                            className="text-[11px] font-bold text-[#44261B] bg-[#F4E8D1] border border-[#E8D5B5] px-2.5 py-1 rounded-xl flex items-center space-x-1"
                          >
                            <Award className="w-3 h-3 text-[#5E612B]" />
                            <span>{spec}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#A68D74] italic">Sin especialidades registradas.</p>
                    )}
                  </div>

                  {/* Permisos asignados */}
                  <div className="border-t border-[#E8D5B5]/60 pt-4 space-y-2.5">
                    <div className="flex items-center space-x-1.5 text-[10px] font-black uppercase tracking-wider text-[#A68D74]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#5E612B]" />
                      <span>Permisos Asignados</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-[#44261B] font-semibold">
                      <div className="flex items-center space-x-1.5 bg-[#FAF8F5] border border-[#E8D5B5]/70 px-3 py-2 rounded-xl">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            inspectedMember.permissions?.view_all_students
                              ? 'text-[#5E612B]'
                              : 'text-[#E8D5B5]'
                          }`}
                        />
                        <span>Ver alumnos</span>
                      </div>
                      <div className="flex items-center space-x-1.5 bg-[#FAF8F5] border border-[#E8D5B5]/70 px-3 py-2 rounded-xl">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            inspectedMember.permissions?.manage_student_credits
                              ? 'text-[#5E612B]'
                              : 'text-[#E8D5B5]'
                          }`}
                        />
                        <span>Modificar créditos</span>
                      </div>
                      <div className="flex items-center space-x-1.5 bg-[#FAF8F5] border border-[#E8D5B5]/70 px-3 py-2 rounded-xl">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            inspectedMember.permissions?.view_all_classes
                              ? 'text-[#5E612B]'
                              : 'text-[#E8D5B5]'
                          }`}
                        />
                        <span>Todas las clases</span>
                      </div>
                      <div className="flex items-center space-x-1.5 bg-[#FAF8F5] border border-[#E8D5B5]/70 px-3 py-2 rounded-xl">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            inspectedMember.permissions?.create_students
                              ? 'text-[#5E612B]'
                              : 'text-[#E8D5B5]'
                          }`}
                        />
                        <span>Crear alumnos</span>
                      </div>
                    </div>
                  </div>

                  {/* Clases asignadas */}
                  <div className="border-t border-[#E8D5B5]/60 pt-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#A68D74] flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#5E612B]" />
                        <span>Clases Asignadas</span>
                      </span>
                      <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#F4E8D1] text-[#5E612B] border border-[#E8D5B5]">
                        {inspectedClasses.length} {inspectedClasses.length === 1 ? 'clase' : 'clases'}
                      </span>
                    </div>

                    {inspectedClasses.length === 0 ? (
                      <p className="text-xs text-[#A68D74] bg-[#FAF8F5] border border-dashed border-[#E8D5B5] rounded-2xl py-3 px-4 text-center">
                        No tiene clases asignadas actualmente.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {inspectedClasses
                          .slice()
                          .sort(
                            (a, b) =>
                              (a.day_of_week ?? 0) - (b.day_of_week ?? 0) ||
                              (a.start_time || '').localeCompare(b.start_time || '')
                          )
                          .map((cls) => (
                            <div
                              key={cls.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FAF8F5] border border-[#E8D5B5]/80 rounded-xl"
                            >
                              <div className="min-w-0">
                                <span className="font-extrabold text-[#44261B] block truncate">
                                  {cls.title}
                                </span>
                                <span className="text-[10px] text-[#A68D74] font-semibold">
                                  {cls.is_recurring
                                    ? DAYS_SPANISH[cls.day_of_week] || 'Recurrente'
                                    : cls.date
                                    ? formatToDMY(cls.date)
                                    : 'Fecha específica'}
                                </span>
                              </div>
                              <span className="text-[11px] font-black text-[#5E612B] bg-white border border-[#E8D5B5] px-2 py-0.5 rounded-lg flex items-center space-x-1 shrink-0">
                                <Clock className="w-3 h-3" />
                                <span>
                                  {cls.start_time}–{cls.end_time}
                                </span>
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="p-4 sm:p-5 border-t border-[#E8D5B5] bg-[#FAF8F5] flex items-center justify-end space-x-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectedMember;
                      setStaffIdToInspect(null);
                      setInstructorToEdit(target);
                      setShowAddModal(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-[#F4E8D1] text-[#44261B] border border-[#E8D5B5] text-xs font-bold transition-colors inline-flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#5E612B]" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStaffIdToInspect(null)}
                    className="px-5 py-2 rounded-xl bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* Add / Edit Instructor Modal */}
        {showAddModal && (
          <AddInstructorModal
            instructorToEdit={instructorToEdit}
            onClose={() => {
              setShowAddModal(false);
              setInstructorToEdit(null);
            }}
          />
        )}

        {/* Global Confirm Dialog */}
        <ConfirmDialog
          isOpen={confirmDialog.isOpen}
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmText={confirmDialog.confirmText}
          variant={confirmDialog.variant}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
        />

        {/* Help Drawer */}
        <ModuleHelpDrawer
          isOpen={showHelp}
          onClose={() => setShowHelp(false)}
          moduleId="instructors"
        />
      </div>
    );
  }

  return (
    <div className="py-6 sm:py-8 animate-fade-in">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        
        {/* Header with Title & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            {onNavigate && (
              <button
                onClick={() => onNavigate('dashboard')}
                className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-2xl shadow-xs transition-colors shrink-0 mt-0.5"
                title="Volver al Inicio"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                <span>Operativa Diaria</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Equipo & Staff (Administradores y Profesores)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Administra roles de Administrador (acceso a finanzas) y Profesores (clases y alumnos)
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 self-start sm:self-auto flex-wrap">
            <button
              onClick={() => setShowHelp(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-xs transition-all"
              title="Ver guía del Staff"
            >
              <HelpCircle className="w-4 h-4 text-purple-600" />
              <span>Ayuda</span>
            </button>

            <button
              onClick={() => {
                setInstructorToEdit(null);
                setShowAddModal(true);
              }}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-extrabold shadow-md shadow-purple-700/20 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Staff / Usuario</span>
            </button>
          </div>
        </div>

        {/* Tab & Search Filters */}
        {staffMembers.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center space-x-1 overflow-x-auto pb-1 sm:pb-0">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
                  activeTab === 'all'
                    ? 'bg-purple-100 text-purple-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Todos ({staffMembers.length})
              </button>
              <button
                onClick={() => setActiveTab('admins')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 flex items-center space-x-1 ${
                  activeTab === 'admins'
                    ? 'bg-blue-100 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>🛡️ Admins ({adminsCount})</span>
              </button>
              <button
                onClick={() => setActiveTab('instructors')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 flex items-center space-x-1 ${
                  activeTab === 'instructors'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>🧘 Profesores ({instructorsCount})</span>
              </button>
              <button
                onClick={() => setActiveTab('active')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
                  activeTab === 'active'
                    ? 'bg-slate-200 text-slate-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Activos ({activeCount})
              </button>
              <button
                onClick={() => setActiveTab('inactive')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
                  activeTab === 'inactive'
                    ? 'bg-slate-200 text-slate-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Inactivos ({inactiveCount})
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por nombre, email o tel..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none w-full sm:w-64"
              />
            </div>
          </div>
        )}

        {/* Empty State when no staff */}
        {staffMembers.length === 0 && (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-soft space-y-4 my-8">
            <div className="w-16 h-16 rounded-3xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto shadow-xs border border-purple-100">
              <UserCheck className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">
                Aún no has registrado miembros del staff
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                Registra a los administradores y profesores de tu equipo para asignarles roles y permisos.
              </p>
            </div>
            <button
              onClick={() => {
                setInstructorToEdit(null);
                setShowAddModal(true);
              }}
              className="px-6 py-3 bg-purple-700 hover:bg-purple-800 text-white rounded-2xl text-xs font-extrabold shadow-md shadow-purple-700/20 inline-flex items-center space-x-2 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Primer Miembro</span>
            </button>
          </div>
        )}

        {/* Staff Grid */}
        {staffMembers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredStaff.map((instructor) => {
              const assignedClasses = classes.filter((c) => c.instructor_id === instructor.id);
              const isInactive = instructor.status === 'inactive';
              const isAdmin = instructor.role === 'admin';

              return (
                <div
                  key={instructor.id}
                  className={`bg-white rounded-3xl p-6 border transition-all flex flex-col justify-between group relative ${
                    isInactive
                      ? 'border-[#E8D5B5]/60 opacity-75 bg-[#FAF8F5]/40'
                      : isAdmin
                      ? 'border-[#E8D5B5] shadow-soft hover:shadow-soft-lg bg-gradient-to-b from-white to-[#F4E8D1]/25'
                      : 'border-[#E8D5B5] shadow-soft hover:shadow-soft-lg'
                  }`}
                >
                  <div>
                    {/* Top info with Action Buttons */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-3.5">
                        <div
                          className={`w-12 h-12 rounded-2xl font-black text-base flex items-center justify-center shadow-xs overflow-hidden ${
                            isInactive
                              ? 'bg-[#FAF8F5] text-[#A68D74] border border-[#E8D5B5]'
                              : isAdmin
                              ? 'bg-[#44261B] text-[#F4E8D1] shadow-2xs'
                              : 'bg-[#F4E8D1] text-[#5E612B] border border-[#E8D5B5]'
                          }`}
                        >
                          {instructor.avatar_url ? (
                            <img src={instructor.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span>{instructor.first_name[0]}{instructor.last_name[0]}</span>
                          )}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-[#44261B] text-base leading-snug">
                            {instructor.first_name} {instructor.last_name}
                          </h4>
                          <div className="flex items-center space-x-1.5 mt-0.5">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                isInactive
                                  ? 'bg-[#FAF8F5] text-[#A68D74] border-[#E8D5B5]'
                                  : 'bg-[#eaede7] text-[#5E612B] border-[#cadbcd]'
                              }`}
                            >
                              {isInactive ? 'Inactivo' : 'Activo'}
                            </span>
                            {isAdmin ? (
                              <span className="text-[10px] font-extrabold text-[#44261B] bg-[#F4E8D1] px-2 py-0.5 rounded-full border border-[#E8D5B5] flex items-center space-x-0.5">
                                <span>🛡️ Admin (Finanzas)</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-[#5E612B] bg-[#eaede7] px-2 py-0.5 rounded-full border border-[#cadbcd]">
                                🧘 Profesor
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons: Edit, Toggle Status, Delete */}
                      <div className="flex items-center space-x-1">
                        {/* Edit Button */}
                        <button
                          onClick={() => {
                            setInstructorToEdit(instructor);
                            setShowAddModal(true);
                          }}
                          className="p-2 text-[#A68D74] hover:text-[#5E612B] hover:bg-[#F4E8D1] rounded-xl transition-colors cursor-pointer"
                          title="Editar usuario"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Inactivate / Activate Button */}
                        <button
                          onClick={() => handleToggleStatus(instructor)}
                          className={`p-2 rounded-xl transition-colors cursor-pointer ${
                            isInactive
                              ? 'text-[#5E612B] hover:bg-[#eaede7]'
                              : 'text-[#C18749] hover:bg-[#F4E8D1]'
                          }`}
                          title={isInactive ? 'Reactivar usuario' : 'Inactivar usuario'}
                        >
                          {isInactive ? (
                            <Power className="w-3.5 h-3.5" />
                          ) : (
                            <PowerOff className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => handleDelete(instructor)}
                          className="p-2 text-[#A68D74] hover:text-[#B74E2A] hover:bg-[#B74E2A]/10 rounded-xl transition-colors cursor-pointer"
                          title="Eliminar usuario"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Specialties */}
                    {instructor.specialties && instructor.specialties.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {instructor.specialties.map((spec, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md flex items-center space-x-1"
                          >
                            <Award className="w-3 h-3 text-slate-400" />
                            <span>{spec}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Contact details */}
                    <div className="space-y-1.5 text-xs text-slate-500 bg-slate-50 p-3 rounded-2xl mb-4 font-medium">
                      {instructor.phone && (
                        <div className="flex items-center space-x-2">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{instructor.phone}</span>
                        </div>
                      )}
                      {instructor.email && (
                        <div className="flex items-center space-x-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate">{instructor.email}</span>
                        </div>
                      )}
                    </div>

                    {/* Permissions list summary */}
                    <div className="border-t border-slate-100 pt-3 mb-4">
                      <div className="flex items-center space-x-1 text-[11px] font-bold text-slate-400 mb-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
                        <span>Permisos Asignados</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-600">
                        <div className="flex items-center space-x-1">
                          <CheckCircle2
                            className={`w-3 h-3 ${
                              instructor.permissions?.view_all_students
                                ? 'text-emerald-500'
                                : 'text-slate-300'
                            }`}
                          />
                          <span>Ver alumnos</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <CheckCircle2
                            className={`w-3 h-3 ${
                              instructor.permissions?.manage_student_credits
                                ? 'text-emerald-500'
                                : 'text-slate-300'
                            }`}
                          />
                          <span>Modificar créditos</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <CheckCircle2
                            className={`w-3 h-3 ${
                              instructor.permissions?.view_all_classes
                                ? 'text-emerald-500'
                                : 'text-slate-300'
                            }`}
                          />
                          <span>Todas las clases</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <CheckCircle2
                            className={`w-3 h-3 ${
                              instructor.permissions?.create_students
                                ? 'text-emerald-500'
                                : 'text-slate-300'
                            }`}
                          />
                          <span>Crear alumnos</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Assigned Classes info */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center space-x-1.5">
                      <Calendar className="w-3.5 h-3.5 text-purple-600" />
                      <span className="font-semibold">{assignedClasses.length} clases asignadas</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* Add / Edit Instructor Modal */}
      {showAddModal && (
        <AddInstructorModal
          instructorToEdit={instructorToEdit}
          onClose={() => {
            setShowAddModal(false);
            setInstructorToEdit(null);
          }}
        />
      )}

      {/* Global Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Help Drawer */}
      <ModuleHelpDrawer
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        moduleId="instructors"
      />

    </div>
  );
};
