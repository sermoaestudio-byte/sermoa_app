import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, CreditCard, Receipt, X } from 'lucide-react';
import { CreditPack, PaymentTransaction, Profile } from '../../types';
import {
  formatMovementDate,
  formatPaymentMethod,
  getInitials,
  getTxTimestamp,
  isEffectivelyPaid,
  isPackPurchaseTransaction,
  matchesMovementSearch,
  resolvePackDisplayNameFromMap,
} from '../../utils/paymentGrouping';

interface StudentPackHistoryModalProps {
  studentId: string | null;
  payments: PaymentTransaction[];
  profileById: Map<string, Profile>;
  packById: Map<string, CreditPack>;
  activeSearchQuery?: string;
  onClose: () => void;
}

export const StudentPackHistoryModal: React.FC<StudentPackHistoryModalProps> = ({
  studentId,
  payments,
  profileById,
  packById,
  activeSearchQuery = '',
  onClose,
}) => {
  const modalData = useMemo(() => {
    if (!studentId) return null;

    const studentPurchases = payments
      .filter(
        (tx) =>
          isPackPurchaseTransaction(tx) && tx.student_id?.trim() === studentId
      )
      .sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a));

    const profile = profileById.get(studentId);
    const fallbackName = studentPurchases[0]?.student_name || 'Alumno SERMOA';
    const studentName = profile
      ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || fallbackName
      : fallbackName;

    const paidPurchases = studentPurchases.filter(isEffectivelyPaid);
    const totalPaid = paidPurchases.reduce(
      (sum, tx) => sum + Number(tx.amount || 0),
      0
    );
    const nonPaidCount = studentPurchases.length - paidPurchases.length;

    return {
      studentId,
      studentName,
      purchases: studentPurchases,
      totalPurchasesCount: studentPurchases.length,
      totalPaid,
      nonPaidCount,
    };
  }, [studentId, payments, profileById]);

  if (!modalData) return null;

  const activeSearchLower = activeSearchQuery.trim().toLowerCase();

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#44261B]/60 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-[#E8D5B5] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="px-6 py-5 bg-[#44261B] text-[#F4E8D1] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center space-x-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#5E612B] border border-[#F4E8D1]/20 text-[#F4E8D1] font-extrabold text-sm flex items-center justify-center shrink-0">
              {getInitials(modalData.studentName)}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#E8D5B5] block">
                Historial de compras de packs
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#F4E8D1] truncate">
                {modalData.studentName}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[#FAF8F5]/10 hover:bg-[#FAF8F5]/20 text-[#F4E8D1] transition-colors cursor-pointer shrink-0"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Resumen superior del alumno */}
        <div className="px-6 py-4 bg-[#FAF8F5] border-b border-[#E8D5B5]/80 grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
          <div className="bg-white rounded-2xl border border-[#E8D5B5] p-3.5 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                Compras realizadas
              </span>
              <span className="text-xl font-extrabold text-[#44261B]">
                {modalData.totalPurchasesCount}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8D5B5] p-3.5 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#eaede7] border border-[#cadbcd] text-[#5E612B] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A68D74] block">
                Total abonado (efectivamente pagado)
              </span>
              <span className="text-xl font-extrabold text-[#5E612B]">
                ${modalData.totalPaid.toLocaleString('es-AR')}
              </span>
              {modalData.nonPaidCount > 0 && (
                <span className="text-[10px] text-[#A68D74] block">
                  Excluye {modalData.nonPaidCount}{' '}
                  {modalData.nonPaidCount === 1
                    ? 'movimiento no pagado'
                    : 'movimientos no pagados'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tabla de compras del alumno */}
        <div className="overflow-y-auto flex-1">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#A68D74] font-extrabold uppercase text-[10px] tracking-wider border-b border-[#E8D5B5]/80 sticky top-0 z-10">
                <tr>
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Concepto / Pack adquirido</th>
                  <th className="px-5 py-3">Método de pago</th>
                  <th className="px-5 py-3">Comprobante</th>
                  <th className="px-5 py-3 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D5B5]/50 font-medium text-[#44261B]">
                {modalData.purchases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-[#A68D74]">
                      No se registran compras de packs para este alumno.
                    </td>
                  </tr>
                ) : (
                  modalData.purchases.map((tx) => {
                    const packLabel = resolvePackDisplayNameFromMap(tx, packById);
                    const showConceptSubtitle =
                      tx.concept &&
                      tx.concept.trim().toLowerCase() !==
                        packLabel.trim().toLowerCase();
                    const paid = isEffectivelyPaid(tx);
                    const statusLower = (tx.status || 'completed').toLowerCase();
                    const isSearchMatch =
                      Boolean(activeSearchLower) &&
                      matchesMovementSearch(tx, activeSearchLower, profileById, packById);

                    return (
                      <tr
                        key={tx.id}
                        className={`transition-colors ${
                          isSearchMatch
                            ? 'bg-[#F4E8D1]/50 hover:bg-[#F4E8D1]/70'
                            : 'hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <td className="px-5 py-3.5 text-[#A68D74] font-semibold whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#A68D74]/80" />
                            {formatMovementDate(tx.created_at)}
                          </span>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#44261B]">
                              {packLabel}
                            </span>
                            {!paid && (
                              <span
                                className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase border ${
                                  statusLower === 'refunded'
                                    ? 'bg-[#B74E2A]/10 text-[#B74E2A] border-[#B74E2A]/30'
                                    : 'bg-[#F4E8D1] text-[#C18749] border-[#E8D5B5]'
                                }`}
                              >
                                {statusLower === 'refunded'
                                  ? 'Reembolsado'
                                  : 'Pendiente'}
                              </span>
                            )}
                          </div>
                          {showConceptSubtitle && (
                            <span className="text-[10px] text-[#A68D74] block mt-0.5">
                              {tx.concept}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="font-bold text-[#44261B] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#E8D5B5] text-[11px]">
                            {formatPaymentMethod(tx.payment_method)}
                          </span>
                        </td>

                        <td className="px-5 py-3.5 font-mono text-[11px] text-[#A68D74] whitespace-nowrap">
                          {tx.reference_code || 'SIN-REF'}
                        </td>

                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <span
                            className={`font-extrabold text-sm ${
                              paid
                                ? 'text-[#5E612B]'
                                : statusLower === 'refunded'
                                ? 'text-[#B74E2A] line-through'
                                : 'text-[#C18749]'
                            }`}
                          >
                            ${Number(tx.amount || 0).toLocaleString('es-AR')}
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

        {/* Footer Modal */}
        <div className="px-6 py-4 bg-[#FAF8F5] border-t border-[#E8D5B5]/80 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#A68D74] font-medium">
            Ordenado del movimiento más reciente al más antiguo
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
