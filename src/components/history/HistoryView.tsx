import React, { useMemo, useState } from 'react';
import { Wallet, Download, Search, ArrowLeft, History, X } from 'lucide-react';
import { useStudioStore } from '../../store/studioStore';
import { PaymentTransaction } from '../../types';
import { exportToCSV } from '../../utils/export';
import {
  buildGroupedMovementRows,
  formatMovementDate,
  formatPaymentMethod,
  getInitials,
  getTxTimestamp,
  isFixedPayment,
  matchesMovementSearch,
  resolvePackDisplayNameFromMap,
  resolveStudentNameFromMap,
} from '../../utils/paymentGrouping';
import { StudentPackHistoryModal } from './StudentPackHistoryModal';

interface HistoryViewProps {
  onNavigate?: (view: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onNavigate }) => {
  const { payments, profiles, creditPacks, currentRole } = useStudioStore();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'students' | 'fixed' | 'expenses'>('all');
  const [selectedStudentIdForModal, setSelectedStudentIdForModal] = useState<string | null>(null);

  const isAdminProfile = currentRole !== 'instructor';

  const profileById = useMemo(() => {
    const map = new Map<string, (typeof profiles)[number]>();
    for (const prof of profiles) {
      map.set(prof.id, prof);
    }
    return map;
  }, [profiles]);

  const packById = useMemo(() => {
    const map = new Map<string, (typeof creditPacks)[number]>();
    for (const pack of creditPacks) {
      map.set(pack.id, pack);
    }
    return map;
  }, [creditPacks]);

  // Orden cronológico real (más reciente a más antiguo) sin mutar el store
  const sortedPayments = useMemo(
    () => [...payments].sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a)),
    [payments]
  );

  // Contadores reales de movimientos individuales por categoría
  const movementCounts = useMemo(() => {
    let students = 0;
    let fixed = 0;
    let expenses = 0;

    for (const p of sortedPayments) {
      const resolvedName = resolveStudentNameFromMap(p, profileById);
      if (p.payment_type === 'income' && (p.student_id || resolvedName)) {
        students += 1;
      }
      if (isFixedPayment(p)) {
        fixed += 1;
      }
      if (p.payment_type === 'expense') {
        expenses += 1;
      }
    }

    return {
      all: sortedPayments.length,
      students,
      fixed,
      expenses,
    };
  }, [sortedPayments, profileById]);

  const passesTypeFilter = (p: PaymentTransaction): boolean => {
    const resolvedStudentName = resolveStudentNameFromMap(p, profileById);

    if (
      filterType === 'students' &&
      (p.payment_type !== 'income' || (!p.student_id && !resolvedStudentName))
    ) {
      return false;
    }
    if (filterType === 'fixed' && !isFixedPayment(p)) {
      return false;
    }
    if (filterType === 'expenses' && p.payment_type !== 'expense') {
      return false;
    }
    return true;
  };

  // Movimientos individuales originales que cumplen filtro de tipo y buscador (usado en CSV e Instructor)
  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedPayments.filter(
      (p) => passesTypeFilter(p) && matchesMovementSearch(p, q, profileById, packById)
    );
  }, [sortedPayments, filterType, search, profileById, packById]);

  // Agrupación visual compartida para vista Admin
  const adminViewData = useMemo(() => {
    const typeFiltered = sortedPayments.filter(passesTypeFilter);
    return buildGroupedMovementRows(typeFiltered, search, profileById, packById);
  }, [sortedPayments, filterType, search, profileById, packById]);

  const handleExportCSV = () => {
    exportToCSV('historial_movimientos_sermoa', filteredPayments);
  };

  // ============================================================================
  // VISTA ADMINISTRADOR (Reutiliza helpers compartidos y StudentPackHistoryModal)
  // ============================================================================
  if (isAdminProfile) {
    return (
      <div className="py-6 sm:py-8 animate-fade-in">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start space-x-3">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="p-2.5 bg-white border border-[#E8D5B5] hover:bg-[#F4E8D1] text-[#44261B] rounded-2xl shadow-xs transition-colors shrink-0 mt-0.5 cursor-pointer"
                  title="Volver al Inicio"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div>
                <div className="flex items-center space-x-2 text-[11px] font-bold uppercase tracking-wider text-[#5E612B] mb-1">
                  <Wallet className="w-3.5 h-3.5 text-[#5E612B]" />
                  <span>Auditoría &amp; Finanzas</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#44261B] tracking-tight">
                  Historial de Movimientos
                </h1>
                <p className="text-xs sm:text-sm text-[#A68D74] mt-0.5">
                  Compras de packs agrupadas por alumno y registro cronológico completo de movimientos del estudio.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center space-x-2 px-4 py-2.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-2xl text-xs font-extrabold shadow-xs transition-all self-start sm:self-center cursor-pointer"
              title="Descarga todos los movimientos individuales sin agrupar"
            >
              <Download className="w-4 h-4" />
              <span>Descargar CSV ({filteredPayments.length})</span>
            </button>
          </div>

          {/* Contenedor principal */}
          <div className="bg-white rounded-3xl border border-[#E8D5B5] shadow-soft overflow-hidden">
            {/* Buscador + Filtros */}
            <div className="p-4 sm:p-5 border-b border-[#E8D5B5]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FAF8F5]/60">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#A68D74] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por alumno, concepto o comprobante..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 bg-white border border-[#E8D5B5] rounded-2xl text-xs font-medium text-[#44261B] placeholder:text-[#A68D74] focus:outline-none focus:ring-2 focus:ring-[#5E612B]/40 focus:border-[#5E612B]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A68D74] hover:text-[#44261B] cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterType === 'all'
                      ? 'bg-[#44261B] text-[#F4E8D1] shadow-2xs'
                      : 'bg-white text-[#44261B] border border-[#E8D5B5] hover:bg-[#F4E8D1]/60'
                  }`}
                >
                  Todos ({movementCounts.all})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('students')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterType === 'students'
                      ? 'bg-[#5E612B] text-[#F4E8D1] shadow-2xs'
                      : 'bg-white text-[#5E612B] border border-[#E8D5B5] hover:bg-[#eaede7]'
                  }`}
                >
                  Cobros a Alumnos ({movementCounts.students})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('fixed')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterType === 'fixed'
                      ? 'bg-[#C18749] text-white shadow-2xs'
                      : 'bg-white text-[#44261B] border border-[#E8D5B5] hover:bg-[#F4E8D1]/70'
                  }`}
                >
                  Pagos Fijos ({movementCounts.fixed})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('expenses')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterType === 'expenses'
                      ? 'bg-[#B74E2A] text-white shadow-2xs'
                      : 'bg-white text-[#B74E2A] border border-[#E8D5B5] hover:bg-[#B74E2A]/10'
                  }`}
                >
                  Egresos ({movementCounts.expenses})
                </button>
              </div>
            </div>

            {/* Tabla principal */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#A68D74] font-extrabold uppercase text-[10px] tracking-wider border-b border-[#E8D5B5]/80">
                  <tr>
                    <th className="px-5 py-3.5">Alumno / Destinatario</th>
                    <th className="px-5 py-3.5">Último pack / Concepto</th>
                    <th className="px-5 py-3.5">Fecha</th>
                    <th className="px-5 py-3.5">Método de pago</th>
                    <th className="px-5 py-3.5 text-right">Monto</th>
                    <th className="px-5 py-3.5 text-right">Historial / Comprobante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8D5B5]/50 font-medium text-[#44261B]">
                  {adminViewData.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-[#A68D74]">
                        No se encontraron movimientos con el filtro o búsqueda actual.
                      </td>
                    </tr>
                  ) : (
                    adminViewData.rows.map((row) => {
                      if (row.kind === 'student_pack_group') {
                        const { latestPurchase, purchases, studentName, matchedPreviousPurchase } = row;
                        const packLabel = resolvePackDisplayNameFromMap(latestPurchase, packById);
                        const totalPurchases = purchases.length;

                        return (
                          <tr
                            key={row.key}
                            className="hover:bg-[#FAF8F5]/90 transition-colors"
                          >
                            <td className="px-5 py-4 whitespace-nowrap">
                              <div className="flex items-center space-x-3">
                                <div className="w-8 h-8 rounded-full bg-[#F4E8D1] border border-[#E8D5B5] text-[#44261B] text-[11px] font-extrabold flex items-center justify-center shrink-0">
                                  {getInitials(studentName)}
                                </div>
                                <div>
                                  <span className="font-extrabold text-[#44261B] block text-xs">
                                    {studentName}
                                  </span>
                                  <span className="text-[10px] text-[#5E612B] font-bold">
                                    {totalPurchases}{' '}
                                    {totalPurchases === 1 ? 'compra registrada' : 'compras registradas'}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-[#44261B]">
                                  {packLabel}
                                </span>
                                {matchedPreviousPurchase && (
                                  <span className="bg-[#F4E8D1] text-[#44261B] text-[9px] font-extrabold px-2 py-0.5 rounded-full border border-[#E8D5B5]">
                                    Coincidencia en compra anterior
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-[#A68D74] block mt-0.5">
                                Última compra de pack
                              </span>
                            </td>

                            <td className="px-5 py-4 text-[#A68D74] font-semibold whitespace-nowrap">
                              {formatMovementDate(latestPurchase.created_at)}
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap">
                              <span className="font-bold text-[#44261B] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#E8D5B5] text-[11px]">
                                {formatPaymentMethod(latestPurchase.payment_method)}
                              </span>
                            </td>

                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              <span className="font-extrabold text-sm text-[#5E612B]">
                                +${Number(latestPurchase.amount || 0).toLocaleString('es-AR')}
                              </span>
                            </td>

                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedStudentIdForModal(row.studentId)}
                                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#5E612B] text-[#44261B] hover:text-[#F4E8D1] border border-[#E8D5B5] hover:border-[#5E612B] text-[11px] font-extrabold transition-all cursor-pointer shadow-2xs"
                              >
                                <History className="w-3.5 h-3.5" />
                                <span>Ver historial</span>
                              </button>
                            </td>
                          </tr>
                        );
                      }

                      const { tx, studentName, isFixed } = row;
                      const isIncome = tx.payment_type === 'income';

                      return (
                        <tr
                          key={row.key}
                          className="hover:bg-[#FAF8F5]/90 transition-colors"
                        >
                          <td className="px-5 py-4 whitespace-nowrap">
                            {studentName ? (
                              <div className="flex items-center space-x-3">
                                <div className="w-8 h-8 rounded-full bg-[#FAF8F5] border border-[#E8D5B5] text-[#44261B] text-[11px] font-bold flex items-center justify-center shrink-0">
                                  {getInitials(studentName)}
                                </div>
                                <div>
                                  <span className="font-bold text-[#44261B] block text-xs">
                                    {studentName}
                                  </span>
                                  <span className="text-[10px] text-[#A68D74] font-semibold">
                                    Movimiento individual
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <span className="font-bold text-[#44261B] block text-xs">
                                  {isFixed ? 'Estudio SERMOA' : 'General'}
                                </span>
                                <span className="text-[10px] text-[#A68D74] font-semibold">
                                  {isFixed
                                    ? 'Pago fijo'
                                    : isIncome
                                    ? 'Ingreso general'
                                    : 'Egreso'}
                                </span>
                              </div>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#44261B]">{tx.concept}</span>
                              {isFixed && (
                                <span className="bg-[#F4E8D1] text-[#C18749] text-[9px] font-extrabold px-2 py-0.5 rounded-full border border-[#E8D5B5] uppercase shrink-0">
                                  Fijo
                                </span>
                              )}
                            </div>
                            {tx.category && (
                              <span className="text-[10px] text-[#A68D74] block mt-0.5">
                                {tx.category}
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-[#A68D74] font-semibold whitespace-nowrap">
                            {formatMovementDate(tx.created_at)}
                          </td>

                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="font-bold text-[#44261B] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#E8D5B5] text-[11px]">
                              {formatPaymentMethod(tx.payment_method)}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <span
                              className={`font-extrabold text-sm ${
                                isIncome ? 'text-[#5E612B]' : 'text-[#B74E2A]'
                              }`}
                            >
                              {isIncome ? '+' : '-'}$
                              {Number(tx.amount || 0).toLocaleString('es-AR')}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <span className="font-mono text-[11px] text-[#A68D74] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#E8D5B5]/80">
                              {tx.reference_code || 'SIN-REF'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <StudentPackHistoryModal
          studentId={selectedStudentIdForModal}
          payments={payments}
          profileById={profileById}
          packById={packById}
          activeSearchQuery={search}
          onClose={() => setSelectedStudentIdForModal(null)}
        />
      </div>
    );
  }

  // ============================================================================
  // VISTA PROFESOR (Conservada intacta sin modificaciones)
  // ============================================================================
  return (
    <div className="py-6 sm:py-8 animate-fade-in">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            {onNavigate && (
              <button
                onClick={() => onNavigate('dashboard')}
                className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-2xl shadow-xs transition-colors shrink-0 mt-0.5 cursor-pointer"
                title="Volver al Inicio"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Auditoría & Finanzas</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Historial de Movimientos
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Registro cronológico completo de cobros de packs, ingresos y egresos del estudio.
              </p>
            </div>
          </div>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center space-x-2 px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-extrabold shadow-sm transition-all self-start sm:self-center cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Descargar CSV</span>
          </button>
        </div>

        {/* Search, Filters and Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft overflow-hidden space-y-4">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por alumno, concepto o comprobante..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E612B]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  filterType === 'all'
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Todos ({payments.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterType('students')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                  filterType === 'students'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-emerald-800 hover:bg-emerald-50'
                }`}
              >
                <span>Cobros a Alumnos</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterType('fixed')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                  filterType === 'fixed'
                    ? 'bg-[#5E612B] text-white shadow-2xs'
                    : 'text-[#5E612B] hover:bg-[#FAF8F5]'
                }`}
              >
                <span>Pagos Fijos</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterType('expenses')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                  filterType === 'expenses'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                <span>Egresos</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Fecha</th>
                  <th className="px-6 py-3.5">Concepto</th>
                  <th className="px-6 py-3.5">Alumno / Destinatario</th>
                  <th className="px-6 py-3.5">Método de Pago</th>
                  <th className="px-6 py-3.5">Comprobante</th>
                  <th className="px-6 py-3.5 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                      No se encontraron transacciones con el filtro actual.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((tx) => {
                    const student = profiles.find((prof) => prof.id === tx.student_id);
                    const studentName =
                      tx.student_name ||
                      (student ? `${student.first_name} ${student.last_name}` : null);
                    const isFixed =
                      tx.notes?.includes('[PAGO FIJO]') ||
                      tx.category?.toLowerCase().includes('fijo');

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-4 text-slate-500 font-medium whitespace-nowrap">
                          {new Date(tx.created_at).toLocaleDateString('es-AR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-slate-900">{tx.concept}</span>
                            {isFixed && (
                              <span className="bg-[#5E612B]/15 text-[#5E612B] text-[9px] font-extrabold px-1.5 py-0.5 rounded-md border border-[#5E612B]/30 uppercase shrink-0">
                                Fijo
                              </span>
                            )}
                          </div>
                          {tx.category && (
                            <span className="text-[10px] text-stone-400 block mt-0.5">
                              {tx.category}
                            </span>
                          )}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          {studentName ? (
                            <div className="flex items-center space-x-2">
                              <div className="w-6 h-6 rounded-full bg-[#E8D5B5] text-[#44261B] text-[10px] font-black flex items-center justify-center shrink-0">
                                {studentName.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-extrabold text-[#1F2933] block">
                                  {studentName}
                                </span>
                                <span className="text-[9px] text-emerald-700 font-bold">
                                  Alumno SERMOA
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">
                              {isFixed ? 'Estudio SERMOA' : 'General'}
                            </span>
                          )}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="capitalize font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/60">
                            {tx.payment_method === 'mercadopago'
                              ? 'Mercado Pago'
                              : tx.payment_method}
                          </span>
                        </td>

                        <td className="px-6 py-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {tx.reference_code || 'SIN-REF'}
                        </td>

                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <span
                            className={`font-black text-sm ${
                              tx.payment_type === 'income'
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                            }`}
                          >
                            {tx.payment_type === 'income' ? '+' : '-'}$
                            {tx.amount.toLocaleString('es-AR')}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
