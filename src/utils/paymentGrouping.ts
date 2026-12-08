import { CreditPack, PaymentTransaction, Profile } from '../types';

export interface StudentPackGroupRow {
  kind: 'student_pack_group';
  key: string;
  studentId: string;
  studentName: string;
  latestPurchase: PaymentTransaction;
  purchases: PaymentTransaction[];
  matchedPreviousPurchase: boolean;
  sortTimestamp: number;
}

export interface IndividualMovementRow {
  kind: 'individual';
  key: string;
  tx: PaymentTransaction;
  studentName: string | null;
  isFixed: boolean;
  sortTimestamp: number;
}

export type GroupedMovementRow = StudentPackGroupRow | IndividualMovementRow;

export const isFixedPayment = (p: PaymentTransaction): boolean =>
  Boolean(
    p.notes?.includes('[PAGO FIJO]') ||
      p.category?.toLowerCase().includes('fijo') ||
      p.category?.toLowerCase().includes('alquiler') ||
      p.category?.toLowerCase().includes('sueldo')
  );

export const isPackPurchaseTransaction = (p: PaymentTransaction): boolean => {
  // Si no tiene ID de alumno, conservar el movimiento individualmente
  if (!p.student_id || !p.student_id.trim()) return false;
  if (p.payment_type !== 'income') return false;
  if (isFixedPayment(p)) return false;

  // Identificación directa por pack_id (Mercado Pago, compra directa o ingreso manual con pack)
  if (p.pack_id) return true;

  // Identificación por categoría de venta de packs / membresías
  const category = (p.category || '').toLowerCase();
  if (
    category.includes('pack') ||
    category.includes('membresía') ||
    category.includes('membresia')
  ) {
    return true;
  }

  // Fallback para registros históricos sin pack_id ni categoría normalizada
  const concept = (p.concept || '').toLowerCase();
  const isDebtSettlement =
    concept.includes('cancelación de deuda') ||
    concept.includes('cancelacion de deuda') ||
    concept.includes('saldo pendiente');
  if (isDebtSettlement) return false;

  return (
    concept.includes('pack') ||
    concept.includes('pase libre') ||
    concept.includes('clase suelta') ||
    concept.includes('membresía') ||
    concept.includes('membresia')
  );
};

export const isEffectivelyPaid = (tx: PaymentTransaction): boolean => {
  const status = (tx.status || 'completed').toLowerCase();
  return status === 'completed' || status === 'paid' || status === 'approved';
};

export const getTxTimestamp = (tx: PaymentTransaction): number => {
  const ts = Date.parse(tx.created_at);
  return Number.isNaN(ts) ? 0 : ts;
};

export const formatMovementDate = (isoDate: string): string => {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  });
};

export const formatPaymentMethod = (method?: string): string => {
  switch ((method || '').trim().toLowerCase()) {
    case 'mercadopago':
    case 'mercado pago':
      return 'Mercado Pago';
    case 'cash':
    case 'efectivo':
      return 'Efectivo';
    case 'transfer':
    case 'transferencia':
      return 'Transferencia';
    case 'card':
    case 'tarjeta':
    case 'tarjetas':
      return 'Tarjeta';
    case 'chytapay':
      return 'ChytaPay';
    case 'other':
    case 'otro':
    case 'otros':
      return 'Otros';
    default:
      return method || 'Sin especificar';
  }
};

export const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'AL';
};

export const resolveStudentNameFromMap = (
  tx: PaymentTransaction,
  profileById: Map<string, Profile>
): string => {
  if (tx.student_id) {
    const profile = profileById.get(tx.student_id);
    if (profile) {
      const fullName = `${profile.first_name || ''} ${profile.last_name || ''}`.trim();
      if (fullName) return fullName;
    }
  }
  return tx.student_name || '';
};

export const resolvePackDisplayNameFromMap = (
  tx: PaymentTransaction,
  packById: Map<string, CreditPack>
): string => {
  if (tx.pack_id) {
    const pack = packById.get(tx.pack_id);
    if (pack?.name) return pack.name;
  }
  return tx.concept || 'Compra de pack';
};

export const matchesMovementSearch = (
  tx: PaymentTransaction,
  queryLower: string,
  profileById: Map<string, Profile>,
  packById: Map<string, CreditPack>
): boolean => {
  if (!queryLower) return true;
  const resolvedName = resolveStudentNameFromMap(tx, profileById).toLowerCase();
  const packName = resolvePackDisplayNameFromMap(tx, packById).toLowerCase();
  const methodLabel = formatPaymentMethod(tx.payment_method).toLowerCase();

  return (
    (tx.concept || '').toLowerCase().includes(queryLower) ||
    packName.includes(queryLower) ||
    resolvedName.includes(queryLower) ||
    (tx.reference_code || '').toLowerCase().includes(queryLower) ||
    (tx.payment_method || '').toLowerCase().includes(queryLower) ||
    methodLabel.includes(queryLower) ||
    (tx.category || '').toLowerCase().includes(queryLower)
  );
};

export const buildGroupedMovementRows = (
  baseTransactions: PaymentTransaction[],
  searchQuery: string,
  profileById: Map<string, Profile>,
  packById: Map<string, CreditPack>
): {
  rows: GroupedMovementRow[];
  groupedStudentsCount: number;
  groupedPurchasesCount: number;
  individualRowsCount: number;
} => {
  const q = searchQuery.trim().toLowerCase();
  const sortedDesc = [...baseTransactions].sort(
    (a, b) => getTxTimestamp(b) - getTxTimestamp(a)
  );

  const groupedByStudentId = new Map<string, PaymentTransaction[]>();
  const individualTxs: PaymentTransaction[] = [];

  for (const tx of sortedDesc) {
    if (isPackPurchaseTransaction(tx)) {
      const studentKey = tx.student_id!.trim();
      const existing = groupedByStudentId.get(studentKey);
      if (existing) {
        existing.push(tx);
      } else {
        groupedByStudentId.set(studentKey, [tx]);
      }
    } else {
      individualTxs.push(tx);
    }
  }

  const rows: GroupedMovementRow[] = [];
  let groupedStudentsCount = 0;
  let groupedPurchasesCount = 0;
  let individualRowsCount = 0;

  groupedByStudentId.forEach((studentPurchases, studentId) => {
    const orderedPurchases = [...studentPurchases].sort(
      (a, b) => getTxTimestamp(b) - getTxTimestamp(a)
    );
    const latestPurchase = orderedPurchases[0];
    const studentName =
      resolveStudentNameFromMap(latestPurchase, profileById) || 'Alumno sin nombre';

    if (q) {
      const nameMatches = studentName.toLowerCase().includes(q);
      const latestMatches = matchesMovementSearch(
        latestPurchase,
        q,
        profileById,
        packById
      );
      const anyPreviousMatches = orderedPurchases
        .slice(1)
        .some((purchase) =>
          matchesMovementSearch(purchase, q, profileById, packById)
        );

      if (!nameMatches && !latestMatches && !anyPreviousMatches) {
        return;
      }

      groupedStudentsCount += 1;
      groupedPurchasesCount += orderedPurchases.length;
      rows.push({
        kind: 'student_pack_group',
        key: `student-pack-${studentId}`,
        studentId,
        studentName,
        latestPurchase,
        purchases: orderedPurchases,
        matchedPreviousPurchase: !nameMatches && !latestMatches && anyPreviousMatches,
        sortTimestamp: getTxTimestamp(latestPurchase),
      });
    } else {
      groupedStudentsCount += 1;
      groupedPurchasesCount += orderedPurchases.length;
      rows.push({
        kind: 'student_pack_group',
        key: `student-pack-${studentId}`,
        studentId,
        studentName,
        latestPurchase,
        purchases: orderedPurchases,
        matchedPreviousPurchase: false,
        sortTimestamp: getTxTimestamp(latestPurchase),
      });
    }
  });

  for (const tx of individualTxs) {
    if (q && !matchesMovementSearch(tx, q, profileById, packById)) continue;
    individualRowsCount += 1;
    rows.push({
      kind: 'individual',
      key: `tx-${tx.id}`,
      tx,
      studentName: resolveStudentNameFromMap(tx, profileById) || null,
      isFixed: isFixedPayment(tx),
      sortTimestamp: getTxTimestamp(tx),
    });
  }

  rows.sort((a, b) => b.sortTimestamp - a.sortTimestamp);

  return {
    rows,
    groupedStudentsCount,
    groupedPurchasesCount,
    individualRowsCount,
  };
};
