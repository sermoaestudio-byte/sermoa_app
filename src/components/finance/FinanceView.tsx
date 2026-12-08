import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Wallet,
  Scale,
  PieChart,
  ArrowLeft,
  Search,
  Filter,
  Trash2,
  Calendar,
  CreditCard,
  Building,
  User,
  Share2,
  FileSpreadsheet,
  Receipt,
  CheckCircle2,
  Clock,
  History,
  AlertCircle,
  Tag,
  ExternalLink,
  Target,
  ChevronRight,
  Info,
  Sparkles,
  Download,
  Save,
  Check,
  ShieldAlert
} from 'lucide-react';
import { useStudioStore } from '../../store/studioStore';
import { PaymentMethod, PaymentTransaction, PaymentType, Profile } from '../../types';
import { NewTransactionModal } from './NewTransactionModal';
import { CategoriesModal } from './CategoriesModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { StudentPackHistoryModal } from '../history/StudentPackHistoryModal';
import { exportToXLSX, XLSXColumn } from '../../utils/export';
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

interface FinanceViewProps {
  onNavigate?: (view: string) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({ onNavigate }) => {
  const {
    payments,
    profiles,
    creditPacks,
    classes,
    attendances,
    studio,
    financialCategories,
    financialGoals,
    currentRole,
    deleteTransaction,
    updateFinancialGoals,
  } = useStudioStore();

  if (currentRole !== 'admin') {
    return (
      <div className="py-16 px-4 max-w-xl mx-auto text-center animate-fade-in">
        <div className="bg-white p-8 sm:p-12 rounded-3xl border border-[#E8D5B5] shadow-soft space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-[#B74E2A]/10 text-[#B74E2A] flex items-center justify-center mx-auto shadow-xs border border-[#B74E2A]/30">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-[#44261B]">
            Módulo Exclusivo para Administradores
          </h2>
          <p className="text-xs text-[#A68D74] max-w-md mx-auto leading-relaxed">
            El control financiero, la caja, el registro de egresos y las métricas de facturación están restringidos únicamente a usuarios con perfil de <strong className="text-[#44261B]">Administrador</strong>.
          </p>
          <div className="pt-3">
            {onNavigate && (
              <button
                onClick={() => onNavigate('dashboard')}
                className="px-6 py-2.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold rounded-xl transition-all shadow-xs cursor-pointer"
              >
                Volver al Panel Principal
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const students = profiles.filter((p: Profile) => p.role === 'client');

  // Modals state
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<PaymentType>('income');
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState<PaymentTransaction | null>(null);
  const [selectedStudentHistoryId, setSelectedStudentHistoryId] = useState<string | null>(null);

  // Search & Filter state for movements
  const [financeSubTab, setFinanceSubTab] = useState<'movements' | 'students' | 'fixed_expenses'>('movements');
  const [isFixedModal, setIsFixedModal] = useState(false);
  const [selectedStudentForModal, setSelectedStudentForModal] = useState<string | undefined>(undefined);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [studentPage, setStudentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Monthly Goals Form State
  const [avgClassPrice, setAvgClassPrice] = useState<number>(financialGoals?.avg_class_price || 9000);
  const [operationalBE, setOperationalBE] = useState<number>(financialGoals?.operational_be_amount || 0);
  const [cashBE, setCashBE] = useState<number>(financialGoals?.cash_be_amount || 0);
  const [targetSales, setTargetSales] = useState<number>(financialGoals?.target_sales_amount || 2300000);
  const [operatingDays, setOperatingDays] = useState<number>(financialGoals?.operating_days || 24);
  const [goalsSavedSuccess, setGoalsSavedSuccess] = useState(false);

  // Current Month String
  const currentDate = new Date();
  const currentMonthName = currentDate.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

  // Financial Calculations
  const totalIncome = payments
    .filter((p) => p.payment_type === 'income')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalExpenses = payments
    .filter((p) => p.payment_type === 'expense')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const netBalance = totalIncome - totalExpenses;

  // Student Debt & Collection States
  const activeStudentsWithCredits = students.filter(
    (s) => (s.credits_balance || 0) > 2 && (s.debt_amount || 0) === 0
  );
  const expiringSoonStudents = students.filter(
    (s) => (s.credits_balance || 0) > 0 && (s.credits_balance || 0) <= 2 && (s.debt_amount || 0) === 0
  );
  const activeDebtors = students.filter(
    (s) => (s.debt_amount || 0) > 0 && (s.debt_amount || 0) < 50000
  );
  const historicDebtors = students.filter((s) => (s.debt_amount || 0) >= 50000);

  // Monthly Goals Computations
  const safeAvgPrice = avgClassPrice > 0 ? avgClassPrice : 1;
  const classesNeededForOpBE = operationalBE > 0 ? Math.ceil(operationalBE / safeAvgPrice) : 0;
  const classesNeededForCashBE = cashBE > 0 ? Math.ceil(cashBE / safeAvgPrice) : 0;

  // Attendance & Classes counts
  const totalAttendedClasses = attendances.filter((a) => a.status === 'present').length;
  const totalOfferedSpots = classes.reduce((sum, c) => sum + (c.max_capacity || 10), 0);
  const realOccupancy =
    totalOfferedSpots > 0 ? Math.round((totalAttendedClasses / totalOfferedSpots) * 100) : 0;

  // Categories Breakdown Data
  const expensesByCategory = financialCategories
    .filter((c) => c.type === 'expense')
    .map((cat) => {
      const amount = payments
        .filter((p) => p.payment_type === 'expense' && (p.category === cat.name || p.category_id === cat.id))
        .reduce((sum, p) => sum + p.amount, 0);
      return {
        ...cat,
        amount,
        percentage: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
      };
    })
    .filter((c) => c.amount > 0);

  const incomeByCategory = financialCategories
    .filter((c) => c.type === 'income')
    .map((cat) => {
      const amount = payments
        .filter((p) => p.payment_type === 'income' && (p.category === cat.name || p.category_id === cat.id))
        .reduce((sum, p) => sum + p.amount, 0);
      return {
        ...cat,
        amount,
        percentage: totalIncome > 0 ? Math.round((amount / totalIncome) * 100) : 0,
      };
    })
    .filter((c) => c.amount > 0);

  // Fixed Expenses & Student Incomes
  const fixedExpensePayments = payments.filter(
    (p) => p.payment_type === 'expense' && (p.notes?.includes('[PAGO FIJO]') || p.notes?.toLowerCase().includes('fijo') || p.category?.toLowerCase().includes('fijo') || p.category?.toLowerCase().includes('alquiler') || p.category?.toLowerCase().includes('sueldo'))
  );
  const totalFixedExpenses = fixedExpensePayments.reduce((acc, curr) => acc + curr.amount, 0);

  const studentIncomePayments = payments.filter(
    (p) => p.payment_type === 'income' && (p.student_id || p.student_name)
  );
  const totalStudentIncome = studentIncomePayments.reduce((acc, curr) => acc + curr.amount, 0);

  const profileById = useMemo(() => {
    const map = new Map<string, Profile>();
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

  useEffect(() => {
    setCurrentPage(1);
  }, [filterType, filterCategory, searchQuery]);

  useEffect(() => {
    setStudentPage(1);
  }, [studentSearchQuery]);

  const filteredStudentsForBilling = useMemo(() => {
    const q = studentSearchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (stu) =>
        stu.first_name.toLowerCase().includes(q) ||
        stu.last_name.toLowerCase().includes(q) ||
        `${stu.first_name} ${stu.last_name}`.toLowerCase().includes(q) ||
        stu.email.toLowerCase().includes(q) ||
        (stu.phone && stu.phone.includes(q))
    );
  }, [students, studentSearchQuery]);

  const totalStudentPages = Math.max(
    1,
    Math.ceil(filteredStudentsForBilling.length / ITEMS_PER_PAGE)
  );
  const safeStudentPage = Math.min(studentPage, totalStudentPages);
  const paginatedStudentsForBilling = filteredStudentsForBilling.slice(
    (safeStudentPage - 1) * ITEMS_PER_PAGE,
    safeStudentPage * ITEMS_PER_PAGE
  );

  // Movimientos filtrados por categoría (sin agrupar; Libro Diario muestra siempre todos los tipos)
  const typeAndCategoryFilteredPayments = useMemo(() => {
    return payments.filter(
      (tx) => filterCategory === 'all' || tx.category === filterCategory
    );
  }, [payments, filterCategory]);

  // Movimientos individuales originales filtrados (para exportación CSV y conteo real)
  const filteredPayments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return typeAndCategoryFilteredPayments
      .filter((tx) => matchesMovementSearch(tx, query, profileById, packById))
      .sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a));
  }, [typeAndCategoryFilteredPayments, searchQuery, profileById, packById]);

  // Filas visuales del Libro Diario de Caja (compras de packs agrupadas por student_id + resto individual)
  const groupedBookData = useMemo(
    () =>
      buildGroupedMovementRows(
        typeAndCategoryFilteredPayments,
        searchQuery,
        profileById,
        packById
      ),
    [typeAndCategoryFilteredPayments, searchQuery, profileById, packById]
  );

  const totalPages = Math.max(1, Math.ceil(groupedBookData.rows.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedRows = groupedBookData.rows.slice(
    (safeCurrentPage - 1) * ITEMS_PER_PAGE,
    safeCurrentPage * ITEMS_PER_PAGE
  );


  const handleOpenIncomeModal = (studentId?: string) => {
    setModalDefaultType('income');
    setIsFixedModal(false);
    setSelectedStudentForModal(studentId);
    setShowTransactionModal(true);
  };

  const handleOpenExpenseModal = () => {
    setModalDefaultType('expense');
    setIsFixedModal(false);
    setSelectedStudentForModal(undefined);
    setShowTransactionModal(true);
  };

  const handleOpenFixedExpenseModal = () => {
    setModalDefaultType('expense');
    setIsFixedModal(true);
    setSelectedStudentForModal(undefined);
    setShowTransactionModal(true);
  };

  const handleConfirmDelete = () => {
    if (transactionToDelete) {
      deleteTransaction(transactionToDelete.id);
      setTransactionToDelete(null);
    }
  };

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    updateFinancialGoals({
      avg_class_price: Number(avgClassPrice),
      operational_be_amount: Number(operationalBE),
      cash_be_amount: Number(cashBE),
      target_sales_amount: Number(targetSales),
      operating_days: Number(operatingDays),
    });
    setGoalsSavedSuccess(true);
    setTimeout(() => setGoalsSavedSuccess(false), 2500);
  };

  const handleExportExcel = () => {
    // Determinar los movimientos individuales originales según la pestaña y filtros activos (sin agrupar ni duplicar)
    let sourceTransactions: PaymentTransaction[] = [];

    if (financeSubTab === 'students') {
      const allowedStudentIds = new Set(filteredStudentsForBilling.map((s) => s.id));
      const allowedStudentNames = new Set(
        filteredStudentsForBilling.map((s) => `${s.first_name} ${s.last_name}`.toLowerCase())
      );
      sourceTransactions = payments
        .filter(
          (p) =>
            p.payment_type === 'income' &&
            ((p.student_id && allowedStudentIds.has(p.student_id)) ||
              (p.student_name && allowedStudentNames.has(p.student_name.toLowerCase())))
        )
        .sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a));
    } else if (financeSubTab === 'fixed_expenses') {
      sourceTransactions = [...fixedExpensePayments].sort(
        (a, b) => getTxTimestamp(b) - getTxTimestamp(a)
      );
    } else {
      sourceTransactions = filteredPayments;
    }

    // Deduplicar defensivamente por ID único de movimiento
    const seenIds = new Set<string>();
    const uniqueTransactions = sourceTransactions.filter((tx) => {
      if (seenIds.has(tx.id)) return false;
      seenIds.add(tx.id);
      return true;
    });

    if (uniqueTransactions.length === 0) {
      alert('No hay movimientos para exportar con los filtros actuales.');
      return;
    }

    const formatStatusLabel = (status?: string) => {
      switch ((status || 'completed').toLowerCase()) {
        case 'completed':
        case 'paid':
        case 'approved':
          return 'Pagado';
        case 'pending':
          return 'Pendiente';
        case 'refunded':
          return 'Reembolsado';
        default:
          return status || 'Pagado';
      }
    };

    const columns: XLSXColumn[] = [
      { header: 'Fecha', key: 'fecha', type: 'string', minWidth: 12 },
      { header: 'Comprobante', key: 'comprobante', type: 'string', minWidth: 14 },
      { header: 'Tipo', key: 'tipo', type: 'string', minWidth: 10 },
      { header: 'Alumno / Destinatario', key: 'alumno', type: 'string', minWidth: 22 },
      { header: 'Concepto', key: 'concepto', type: 'string', minWidth: 28 },
      { header: 'Pack', key: 'pack', type: 'string', minWidth: 18 },
      { header: 'Categoría', key: 'categoria', type: 'string', minWidth: 20 },
      { header: 'Método de pago', key: 'metodo', type: 'string', minWidth: 16 },
      { header: 'Estado', key: 'estado', type: 'string', minWidth: 12 },
      { header: 'Monto (ARS)', key: 'monto', type: 'number', minWidth: 14 },
      { header: 'Observaciones', key: 'observaciones', type: 'string', minWidth: 24 },
    ];

    const rows = uniqueTransactions.map((tx) => {
      const resolvedStudent = resolveStudentNameFromMap(tx, profileById);
      const isFixed = isFixedPayment(tx);
      const packName = tx.pack_id ? packById.get(tx.pack_id)?.name || '' : '';
      const dateStr = (() => {
        const parsed = new Date(tx.created_at);
        if (Number.isNaN(parsed.getTime())) return '';
        return parsed.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          timeZone: 'America/Argentina/Buenos_Aires',
        });
      })();

      return {
        fecha: dateStr,
        comprobante: tx.reference_code || 'SIN-REF',
        tipo: tx.payment_type === 'income' ? 'Ingreso' : 'Egreso',
        alumno: resolvedStudent || (isFixed ? 'Estudio SERMOA' : 'General'),
        concepto: tx.concept || '',
        pack: packName,
        categoria: tx.category || (tx.payment_type === 'income' ? 'Ingreso' : 'Gasto'),
        metodo: formatPaymentMethod(tx.payment_method),
        estado: formatStatusLabel(tx.status),
        monto: Number(tx.amount || 0),
        observaciones: tx.notes || '',
      };
    });

    exportToXLSX('movimientos_financieros_sermoa', 'Movimientos', columns, rows);
  };

  return (
    <div className="py-6 sm:py-8 animate-fade-in">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

        {/* TOP KPI CARDS (Image 1 Header) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">

          {/* 1. Facturación del mes */}
          <div className="bg-white rounded-3xl p-5 border-l-4 border-l-[#5E612B] border border-[#E8D5B5] shadow-soft flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#A68D74] block mb-1">
                Facturación del mes
              </span>
              <div className="text-2xl font-black text-[#44261B] leading-tight">
                {totalIncome.toLocaleString('es-AR')} ARS
              </div>
              <span className="text-[11px] font-bold text-[#A68D74] mt-1 flex items-center space-x-1">
                <span>↘ 0.0%</span>
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#eaede7] border border-[#cadbcd] text-[#5E612B] flex items-center justify-center font-bold text-base shadow-xs">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          {/* 2. Gastos del mes */}
          <div className="bg-white rounded-3xl p-5 border-l-4 border-l-[#C18749] border border-[#E8D5B5] shadow-soft flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#A68D74] block mb-1">
                Gastos del mes
              </span>
              <div className="text-2xl font-black text-[#44261B] leading-tight">
                {totalExpenses.toLocaleString('es-AR')} ARS
              </div>
              <span className="text-[11px] font-bold text-[#A68D74] mt-1 flex items-center space-x-1">
                <span>↗ 0.0%</span>
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#C18749] flex items-center justify-center font-bold text-base shadow-xs">
              <Wallet className="w-5 h-5" />
            </div>
          </div>

          {/* 3. Ganancia estimada */}
          <div className="bg-white rounded-3xl p-5 border-l-4 border-l-[#5E612B] border border-[#E8D5B5] shadow-soft flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#A68D74] block mb-1">
                Ganancia estimada
              </span>
              <div
                className={`text-2xl font-black leading-tight ${netBalance >= 0 ? 'text-[#5E612B]' : 'text-[#B74E2A]'
                  }`}
              >
                {netBalance.toLocaleString('es-AR')} ARS
              </div>
              <span className="text-[11px] font-bold text-[#A68D74] mt-1 flex items-center space-x-1">
                <span>↘ 0.0%</span>
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#eaede7] border border-[#cadbcd] text-[#5E612B] flex items-center justify-center font-bold text-base shadow-xs">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>

          {/* 4. Meta Mensual en Porcentaje (Totalizador) */}
          <div className="bg-white rounded-3xl p-5 border-l-4 border-l-[#5E612B] border border-[#E8D5B5] shadow-soft flex items-center justify-between">
            <div className="flex-1 min-w-0 pr-2">
              <span className="text-xs font-bold text-[#A68D74] block mb-1">
                Meta mensual
              </span>
              <div className="flex items-baseline space-x-1.5">
                <span className="text-2xl font-black text-[#44261B] leading-tight">
                  {targetSales > 0 ? `${Math.round((totalIncome / targetSales) * 100)}%` : '0%'}
                </span>
                <span className="text-[10px] font-extrabold text-[#5E612B] bg-[#eaede7] border border-[#cadbcd] px-1.5 py-0.5 rounded-md uppercase">
                  logrado
                </span>
              </div>

              {/* Barra de progreso de la meta */}
              <div className="w-full bg-[#E8D5B5]/50 rounded-full h-1.5 mt-2.5 overflow-hidden">
                <div
                  className="bg-[#5E612B] h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(targetSales > 0 ? (totalIncome / targetSales) * 100 : 0, 100)}%` }}
                />
              </div>

              <span className="text-[10px] font-bold text-[#A68D74] mt-1.5 block truncate">
                ${totalIncome.toLocaleString('es-AR')} de ${targetSales.toLocaleString('es-AR')}
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] flex items-center justify-center font-bold text-base shadow-xs shrink-0">
              <Target className="w-5 h-5" />
            </div>
          </div>

          {/* 5. PE Caja */}
          <div className="bg-white rounded-3xl p-5 border-l-4 border-l-[#44261B] border border-[#E8D5B5] shadow-soft flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#A68D74] block mb-1">
                PE caja
              </span>
              <div className="text-xl font-black text-[#44261B] leading-tight">
                {cashBE > 0 ? `$${cashBE.toLocaleString('es-AR')}` : 'Sin configurar'}
              </div>
              <span className="text-[11px] font-bold text-[#A68D74] mt-1 block">
                {cashBE > 0 ? `${classesNeededForCashBE} clases necesarias` : 'Sin configurar'}
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#44261B] flex items-center justify-center font-bold text-base shadow-xs">
              <Scale className="w-5 h-5" />
            </div>
          </div>

        </div>

        {/* ESTADO DE COBROS (Image 1 Section) */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E8D5B5] shadow-soft space-y-4">

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#eaede7] border border-[#cadbcd] text-[#5E612B] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#44261B] leading-none">
                  Estado de cobros
                </h3>
                <p className="text-xs text-[#A68D74] mt-1">
                  Resumen actual de alumnos al día y con pago pendiente.
                </p>
              </div>
            </div>

            {onNavigate && (
              <button
                onClick={() => onNavigate('students')}
                className="text-xs font-extrabold text-[#5E612B] hover:text-[#44261B] flex items-center space-x-1 group cursor-pointer"
              >
                <span>Ver listado de alumnos</span>
                <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            )}
          </div>

          {/* 4 Status Blocks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">

            {/* Alumnos al día */}
            <div className="p-4 rounded-2xl bg-[#eaede7]/70 border border-[#cadbcd] space-y-1">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-[#44261B]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#5E612B]" />
                <span>Alumnos al día</span>
              </div>
              <div className="text-2xl font-black text-[#5E612B]">
                {activeStudentsWithCredits.length}
              </div>
            </div>

            {/* Vencen pronto */}
            <div className="p-4 rounded-2xl bg-[#F4E8D1]/75 border border-[#E8D5B5] space-y-1">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-[#44261B]">
                <Calendar className="w-3.5 h-3.5 text-[#C18749]" />
                <span>Vencen pronto</span>
              </div>
              <div className="text-2xl font-black text-[#44261B]">
                {expiringSoonStudents.length}
              </div>
              <p className="text-[10px] text-[#A68D74] font-medium">
                Siguen al día · vencen en los próximos 7 días
              </p>
            </div>

            {/* Deudores activos */}
            <div className="p-4 rounded-2xl bg-[#C18749]/10 border border-[#C18749]/35 space-y-1">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-[#44261B]">
                <Clock className="w-3.5 h-3.5 text-[#C18749]" />
                <span>Deudores activos</span>
              </div>
              <div className="text-2xl font-black text-[#C18749]">
                {activeDebtors.length}
              </div>
              <p className="text-[10px] text-[#A68D74] font-medium">
                Atraso de hasta 30 días
              </p>
            </div>

            {/* Deudores históricos */}
            <div className="p-4 rounded-2xl bg-[#B74E2A]/10 border border-[#B74E2A]/30 space-y-1">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-[#44261B]">
                <History className="w-3.5 h-3.5 text-[#B74E2A]" />
                <span>Deudores históricos</span>
              </div>
              <div className="text-2xl font-black text-[#B74E2A]">
                {historicDebtors.length}
              </div>
              <p className="text-[10px] text-[#B74E2A]/85 font-medium">
                Atraso de más de 30 días
              </p>
            </div>

          </div>

          <div className="pt-2 text-xs text-[#A68D74] font-medium">
            {activeDebtors.length === 0 && historicDebtors.length === 0 ? (
              <span className="text-[#A68D74]">No hay alumnos con pago pendiente.</span>
            ) : (
              <span className="text-[#C18749] font-bold">
                Hay {activeDebtors.length + historicDebtors.length} alumnos con saldos por regularizar.
              </span>
            )}
          </div>

        </div>



        {/* MOVIMIENTOS DEL MES, COBROS POR ALUMNO & CONTROL DE PAGOS FIJOS */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E8D5B5] shadow-soft space-y-5">

          {/* Header with Subtabs & Actions */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#A68D74] mb-1">
                <Receipt className="w-4 h-4 text-[#5E612B]" />
                <span>Control de Caja & Finanzas</span>
              </div>

              <p className="text-xs text-[#A68D74] mt-0.5">
                Seguimiento de cobros a alumnos, gastos corrientes y pagos fijos del estudio.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Exportar Excel (.xlsx con movimientos individuales filtrados) */}
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-2 bg-[#FAF8F5] hover:bg-[#F4E8D1] border border-[#E8D5B5] text-[#44261B] text-xs font-bold rounded-xl transition-colors flex items-center space-x-1.5 shadow-2xs cursor-pointer"
                title="Exportar movimientos individuales en formato Excel (.xlsx)"
              >
                <Download className="w-3.5 h-3.5 text-[#5E612B]" />
                <span>Exportar Excel</span>
              </button>

              {/* Categorías */}
              <button
                onClick={() => setShowCategoriesModal(true)}
                className="px-3 py-2 bg-[#FAF8F5] hover:bg-[#F4E8D1] border border-[#E8D5B5] text-[#44261B] text-xs font-bold rounded-xl transition-colors flex items-center space-x-1.5 shadow-2xs cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-[#5E612B]" />
                <span>Categorías</span>
              </button>

              {/* + Ingreso (Cobro a Alumno o General) */}
              <button
                onClick={() => handleOpenIncomeModal()}
                className="px-3.5 py-2 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold rounded-xl shadow-xs transition-all flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Ingreso</span>
              </button>

              {/* + Pago Fijo */}
              <button
                onClick={handleOpenFixedExpenseModal}
                className="px-3.5 py-2 bg-[#C18749] hover:bg-[#44261B] text-white text-xs font-extrabold rounded-xl shadow-xs transition-all flex items-center space-x-1 cursor-pointer"
                title="Registrar alquiler, sueldos, servicios o gastos fijos recurrentes"
              >
                <Building className="w-3.5 h-3.5" />
                <span>+ Pago Fijo</span>
              </button>

              {/* + Egreso */}
              <button
                onClick={handleOpenExpenseModal}
                className="px-3.5 py-2 bg-[#B74E2A] hover:bg-[#44261B] text-white text-xs font-extrabold rounded-xl shadow-xs transition-all flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Egreso</span>
              </button>
            </div>
          </div>

          {/* Navigation Sub-Tabs */}
          <div className="flex space-x-2 border-b border-[#E8D5B5]/60 pb-2 overflow-x-auto">
            <button
              onClick={() => setFinanceSubTab('movements')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${financeSubTab === 'movements'
                ? 'bg-[#44261B] text-[#F4E8D1] shadow-xs'
                : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Libro Diario de Caja</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${financeSubTab === 'movements'
                ? 'bg-[#F4E8D1]/20 text-[#F4E8D1]'
                : 'bg-[#F4E8D1] text-[#44261B]'
                }`}>
                {payments.length}
              </span>
            </button>

            <button
              onClick={() => setFinanceSubTab('students')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${financeSubTab === 'students'
                ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
                : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Cobros por Alumno</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${financeSubTab === 'students'
                ? 'bg-[#F4E8D1]/20 text-[#F4E8D1]'
                : 'bg-[#eaede7] text-[#5E612B]'
                }`}>
                {students.length}
              </span>
            </button>

            <button
              onClick={() => setFinanceSubTab('fixed_expenses')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${financeSubTab === 'fixed_expenses'
                ? 'bg-[#C18749] text-white shadow-xs'
                : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                }`}
            >
              <Building className="w-3.5 h-3.5" />
              <span>Control de Pagos Fijos</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${financeSubTab === 'fixed_expenses'
                ? 'bg-white/20 text-white'
                : 'bg-[#F4E8D1] text-[#C18749]'
                }`}>
                {fixedExpensePayments.length}
              </span>
            </button>
          </div>

          {/* TAB 1: LIBRO DIARIO DE CAJA */}
          {financeSubTab === 'movements' && (
            <div className="space-y-4">
              {/* Filters Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                {/* Type Filters */}
                <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setFilterType('all')}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer bg-[#44261B] text-[#F4E8D1] shadow-2xs"
                  >
                    Todos ({payments.length})
                  </button>
                </div>

                {/* Category and Search */}
                <div className="flex items-center space-x-2 w-full sm:w-auto">
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="px-3 py-1.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B] cursor-pointer"
                  >
                    <option value="all">Todas las Categorías</option>
                    {financialCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({c.type === 'income' ? 'Ingreso' : 'Gasto'})
                      </option>
                    ))}
                  </select>

                  <div className="relative flex-1 sm:w-60">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#A68D74]" />
                    <input
                      type="text"
                      placeholder="Buscar por alumno, concepto o comprobante..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] placeholder-[#A68D74]/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                    />
                  </div>
                </div>
              </div>

              {/* Movements Table (Compras de packs agrupadas por alumno + resto individual) */}
              {groupedBookData.rows.length === 0 ? (
                <div className="py-12 text-center text-[#A68D74] bg-[#FAF8F5]/50 border border-dashed border-[#E8D5B5] rounded-2xl">
                  <Receipt className="w-8 h-8 mx-auto text-[#A68D74]/60 mb-2" />
                  <p className="text-xs font-bold text-[#44261B]">No hay movimientos registrados</p>
                  <p className="text-[11px] text-[#A68D74] mt-0.5">
                    Usa los botones superiores para asentar cobros de alumnos o gastos fijos.
                  </p>
                </div>
              ) : (
                <div className="border border-[#E8D5B5] rounded-2xl overflow-hidden shadow-2xs">
                  {/* Contenedor scrolleable con altura máxima y cabecera fija */}
                  <div className="overflow-x-auto overflow-y-auto max-h-[420px]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF8F5] text-[#A68D74] font-extrabold uppercase text-[10px] tracking-wider border-b border-[#E8D5B5] sticky top-0 z-20 shadow-xs">
                        <tr>
                          <th className="py-3 px-4 bg-[#FAF8F5]">Alumno / Destinatario</th>
                          <th className="py-3 px-4 bg-[#FAF8F5]">Último pack / Concepto</th>
                          <th className="py-3 px-4 bg-[#FAF8F5]">Fecha</th>
                          <th className="py-3 px-4 bg-[#FAF8F5]">Método de pago</th>
                          <th className="py-3 px-4 text-right bg-[#FAF8F5]">Monto</th>
                          <th className="py-3 px-4 text-right bg-[#FAF8F5]">Historial / Comprobante</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8D5B5]/60 font-medium text-[#44261B] bg-white">
                        {paginatedRows.map((row) => {
                          if (row.kind === 'student_pack_group') {
                            const { latestPurchase, purchases, studentName, matchedPreviousPurchase } = row;
                            const packLabel = resolvePackDisplayNameFromMap(latestPurchase, packById);
                            const totalPurchases = purchases.length;

                            return (
                              <tr key={row.key} className="hover:bg-[#FAF8F5]/80 transition-colors">
                                {/* Alumno */}
                                <td className="py-3.5 px-4 whitespace-nowrap">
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
                                        {totalPurchases === 1
                                          ? 'compra registrada'
                                          : 'compras registradas'}
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                {/* Último pack comprado */}
                                <td className="py-3.5 px-4">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-[#44261B] text-xs">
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

                                {/* Fecha */}
                                <td className="py-3.5 px-4 text-[#A68D74] font-semibold whitespace-nowrap">
                                  {formatMovementDate(latestPurchase.created_at)}
                                </td>

                                {/* Método de pago */}
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className="font-bold text-[#44261B] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#E8D5B5] text-[11px]">
                                    {formatPaymentMethod(latestPurchase.payment_method)}
                                  </span>
                                </td>

                                {/* Monto */}
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <span className="text-sm font-extrabold text-[#5E612B]">
                                    +${Number(latestPurchase.amount || 0).toLocaleString('es-AR')}
                                  </span>
                                </td>

                                {/* Botón Ver historial */}
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedStudentHistoryId(row.studentId)}
                                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#5E612B] text-[#44261B] hover:text-[#F4E8D1] border border-[#E8D5B5] hover:border-[#5E612B] text-[11px] font-extrabold transition-all cursor-pointer shadow-2xs"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                    <span>Ver historial</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          }

                          // Movimiento individual (pagos fijos, egresos, ingresos generales o sin student_id)
                          const { tx, studentName, isFixed } = row;
                          const isIncome = tx.payment_type === 'income';

                          return (
                            <tr key={row.key} className="hover:bg-[#FAF8F5]/80 transition-colors">
                              {/* Destinatario / Alumno */}
                              <td className="py-3.5 px-4 whitespace-nowrap">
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
                                  <div className="flex items-center space-x-2.5">
                                    <div
                                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 ${isIncome ? 'bg-[#5E612B]' : isFixed ? 'bg-[#C18749]' : 'bg-[#B74E2A]'
                                        }`}
                                    >
                                      {isIncome ? (
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                      ) : (
                                        <ArrowDownLeft className="w-3.5 h-3.5" />
                                      )}
                                    </div>
                                    <div>
                                      <span className="font-bold text-[#44261B] block text-xs">
                                        {isFixed ? 'Estudio SERMOA' : 'General'}
                                      </span>
                                      <span className="text-[10px] text-[#A68D74] font-semibold">
                                        {isFixed ? 'Pago fijo' : isIncome ? 'Ingreso general' : 'Egreso'}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </td>

                              {/* Concepto / Detalle */}
                              <td className="py-3.5 px-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-[#44261B] text-xs">
                                    {tx.concept}
                                  </span>
                                  {isFixed && (
                                    <span className="bg-[#F4E8D1] text-[#C18749] text-[9px] font-extrabold px-1.5 py-0.5 rounded-md border border-[#E8D5B5] uppercase shrink-0">
                                      Pago Fijo
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  {tx.category && (
                                    <span className="text-[10px] text-[#A68D74]">
                                      {tx.category}
                                    </span>
                                  )}
                                  {tx.notes && !isFixed && (
                                    <span className="text-[10px] text-[#A68D74] truncate max-w-xs">
                                      · {tx.notes}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Fecha */}
                              <td className="py-3.5 px-4 text-[#A68D74] font-semibold whitespace-nowrap">
                                {formatMovementDate(tx.created_at)}
                              </td>

                              {/* Método de pago */}
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="font-bold text-[#44261B] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#E8D5B5] text-[11px]">
                                  {formatPaymentMethod(tx.payment_method)}
                                </span>
                              </td>

                              {/* Monto */}
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <span
                                  className={`text-sm font-extrabold ${isIncome ? 'text-[#5E612B]' : isFixed ? 'text-[#C18749]' : 'text-[#B74E2A]'
                                    }`}
                                >
                                  {isIncome ? '+' : '-'}${Number(tx.amount || 0).toLocaleString('es-AR')}
                                </span>
                              </td>

                              {/* Comprobante (eliminación oculta en interfaz) */}
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <span className="font-mono text-[10px] text-[#A68D74] bg-[#FAF8F5] px-2 py-1 rounded-lg border border-[#E8D5B5]/80">
                                  {tx.reference_code || 'SIN-REF'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Barra de Paginación al pie (Hasta 10 registros por página) */}
                  <div className="px-4 py-3 bg-[#FAF8F5]/80 border-t border-[#E8D5B5] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <span className="text-[#A68D74] font-medium text-[11px]">
                      Mostrando{' '}
                      <strong className="text-[#44261B] font-bold">
                        {groupedBookData.rows.length === 0
                          ? 0
                          : (safeCurrentPage - 1) * ITEMS_PER_PAGE + 1}
                      </strong>{' '}
                      a{' '}
                      <strong className="text-[#44261B] font-bold">
                        {Math.min(safeCurrentPage * ITEMS_PER_PAGE, groupedBookData.rows.length)}
                      </strong>{' '}
                      de{' '}
                      <strong className="text-[#44261B] font-bold">
                        {groupedBookData.rows.length}
                      </strong>{' '}
                      filas ({filteredPayments.length} movimientos individuales)
                    </span>

                    {totalPages > 1 && (
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={safeCurrentPage === 1}
                          className="px-2.5 py-1 rounded-xl bg-white border border-[#E8D5B5] text-[#44261B] font-bold text-xs hover:bg-[#F4E8D1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          Anterior
                        </button>

                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                          <button
                            key={pg}
                            type="button"
                            onClick={() => setCurrentPage(pg)}
                            className={`w-7 h-7 rounded-xl font-extrabold text-xs transition-colors cursor-pointer ${safeCurrentPage === pg
                              ? 'bg-[#5E612B] text-[#F4E8D1] shadow-2xs'
                              : 'bg-white text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                              }`}
                          >
                            {pg}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                          disabled={safeCurrentPage === totalPages}
                          className="px-2.5 py-1 rounded-xl bg-white border border-[#E8D5B5] text-[#44261B] font-bold text-xs hover:bg-[#F4E8D1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          Siguiente
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: COBROS POR ALUMNO (DESGLOSE INDIVIDUAL) */}
          {financeSubTab === 'students' && (
            <div className="space-y-4">
              {/* Filter and summary banner */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#FAF8F5] p-4 rounded-2xl border border-[#E8D5B5]">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-[#eaede7] border border-[#cadbcd] text-[#5E612B] flex items-center justify-center font-bold">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-[#44261B] text-sm">
                      Total Cobrado a Alumnos: ${totalStudentIncome.toLocaleString('es-AR')} ARS
                    </h4>
                    <p className="text-xs text-[#A68D74]">
                      Gestiona los pagos realizados, saldos y comprobantes de cada alumno.
                    </p>
                  </div>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#A68D74]" />
                  <input
                    type="text"
                    placeholder="Buscar alumno por nombre o email..."
                    value={studentSearchQuery}
                    onChange={(e) => setStudentSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] placeholder-[#A68D74]/70 focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>
              </div>

              {/* Student Table */}
              <div className="border border-[#E8D5B5] rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto overflow-y-auto max-h-[420px]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F5] text-[#A68D74] font-extrabold uppercase text-[10px] tracking-wider border-b border-[#E8D5B5] sticky top-0 z-20 shadow-xs">
                      <tr>
                        <th className="py-3 px-4 bg-[#FAF8F5]">Alumno</th>
                        <th className="py-3 px-4 bg-[#FAF8F5]">Clases Activas</th>
                        <th className="py-3 px-4 bg-[#FAF8F5]">Total Pagado</th>
                        <th className="py-3 px-4 bg-[#FAF8F5]">Pagos Hechos</th>
                        <th className="py-3 px-4 bg-[#FAF8F5]">Último Pago</th>
                        <th className="py-3 px-4 text-center bg-[#FAF8F5]">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8D5B5]/60 font-medium text-[#44261B] bg-white">
                      {paginatedStudentsForBilling.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 px-4 text-center text-[#A68D74]">
                            No se encontraron alumnos con la búsqueda actual.
                          </td>
                        </tr>
                      ) : (
                        paginatedStudentsForBilling.map((stu) => {
                          const studentPayments = payments.filter(
                            (p) =>
                              (p.student_id === stu.id ||
                                p.student_name?.toLowerCase() === `${stu.first_name} ${stu.last_name}`.toLowerCase()) &&
                              p.payment_type === 'income'
                          );
                          const totalPaid = studentPayments.reduce((sum, p) => sum + p.amount, 0);
                          const lastPayment = studentPayments.sort(
                            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                          )[0];
                          const isExpanded = expandedStudentId === stu.id;

                          return (
                            <React.Fragment key={stu.id}>
                              <tr className="hover:bg-[#FAF8F5]/80 transition-colors">
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center space-x-3">
                                    <div className="w-8 h-8 rounded-full bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] font-black text-xs flex items-center justify-center shrink-0">
                                      {stu.first_name.charAt(0)}{stu.last_name.charAt(0)}
                                    </div>
                                    <div>
                                      <span className="font-extrabold text-[#44261B] block text-xs">
                                        {stu.first_name} {stu.last_name}
                                      </span>
                                      <span className="text-[10px] text-[#A68D74] block">
                                        {stu.email} {stu.phone ? `· ${stu.phone}` : ''}
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <div className="flex items-center space-x-1.5">
                                    <span className="font-extrabold text-[#44261B]">
                                      {stu.credits_balance || 0} clases
                                    </span>
                                    {stu.debt_amount > 0 ? (
                                      <span className="text-[10px] font-extrabold text-[#B74E2A] bg-[#B74E2A]/10 px-1.5 py-0.5 rounded-full border border-[#B74E2A]/30">
                                        Debe ${stu.debt_amount.toLocaleString('es-AR')}
                                      </span>
                                    ) : (stu.credits_balance || 0) > 0 ? (
                                      <span className="text-[10px] font-extrabold text-[#5E612B] bg-[#eaede7] px-1.5 py-0.5 rounded-full border border-[#cadbcd]">
                                        Al día
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold text-[#A68D74] bg-[#FAF8F5] border border-[#E8D5B5] px-1.5 py-0.5 rounded-full">
                                        Sin saldo
                                      </span>
                                    )}
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className="font-black text-[#5E612B] text-sm">
                                    ${totalPaid.toLocaleString('es-AR')}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => setExpandedStudentId(isExpanded ? null : stu.id)}
                                    className="text-xs font-bold text-[#5E612B] hover:text-[#44261B] underline flex items-center space-x-1 cursor-pointer"
                                  >
                                    <span>{studentPayments.length} pago{studentPayments.length === 1 ? '' : 's'}</span>
                                    <ChevronRight className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                                  </button>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {lastPayment ? (
                                    <div>
                                      <span className="font-bold text-[#44261B] block text-[11px]">
                                        ${lastPayment.amount.toLocaleString('es-AR')} ({formatPaymentMethod(lastPayment.payment_method)})
                                      </span>
                                      <span className="text-[10px] text-[#A68D74]">
                                        {new Date(lastPayment.created_at).toLocaleDateString('es-AR', {
                                          day: '2-digit',
                                          month: 'short',
                                          year: 'numeric',
                                        })}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-[#A68D74] italic text-[11px]">Sin pagos aún</span>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenIncomeModal(stu.id)}
                                    className="px-3 py-1.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] rounded-xl text-xs font-extrabold shadow-2xs transition-all flex items-center space-x-1 mx-auto cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Cobrar</span>
                                  </button>
                                </td>
                              </tr>

                              {/* Expanded Payments History for this student */}
                              {isExpanded && (
                                <tr className="bg-[#FAF8F5]">
                                  <td colSpan={6} className="p-4">
                                    <div className="bg-white rounded-2xl p-4 border border-[#E8D5B5] space-y-3">
                                      <div className="flex items-center justify-between pb-2 border-b border-[#E8D5B5]/60">
                                        <h5 className="font-extrabold text-xs text-[#44261B]">
                                          Historial de Pagos de {stu.first_name} {stu.last_name}
                                        </h5>
                                        <span className="text-[10px] text-[#A68D74]">
                                          {studentPayments.length} movimientos registrados
                                        </span>
                                      </div>

                                      {studentPayments.length === 0 ? (
                                        <p className="text-xs text-[#A68D74] py-3 text-center">
                                          No hay pagos ingresados para este alumno.
                                        </p>
                                      ) : (
                                        <div className="overflow-x-auto">
                                          <table className="w-full text-xs">
                                            <thead className="text-[9px] uppercase font-extrabold text-[#A68D74] border-b border-[#E8D5B5]/60">
                                              <tr>
                                                <th className="py-1 px-2 text-left">Fecha</th>
                                                <th className="py-1 px-2 text-left">Concepto</th>
                                                <th className="py-1 px-2 text-left">Comprobante</th>
                                                <th className="py-1 px-2 text-left">Método de pago</th>
                                                <th className="py-1 px-2 text-right">Monto</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#E8D5B5]/40">
                                              {studentPayments.map((p) => (
                                                <tr key={p.id}>
                                                  <td className="py-1.5 px-2 text-[#44261B]/80">
                                                    {new Date(p.created_at).toLocaleDateString('es-AR')}
                                                  </td>
                                                  <td className="py-1.5 px-2 font-bold text-[#44261B]">
                                                    {p.concept}
                                                  </td>
                                                  <td className="py-1.5 px-2 font-mono text-[10px] text-[#A68D74]">
                                                    {p.reference_code || 'SIN-REF'}
                                                  </td>
                                                  <td className="py-1.5 px-2 text-[#A68D74]">
                                                    {formatPaymentMethod(p.payment_method)}
                                                  </td>
                                                  <td className="py-1.5 px-2 text-right font-extrabold text-[#5E612B]">
                                                    +${p.amount.toLocaleString('es-AR')}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Barra de Paginación al pie (Hasta 10 alumnos por página) */}
                <div className="px-4 py-3 bg-[#FAF8F5]/80 border-t border-[#E8D5B5] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <span className="text-[#A68D74] font-medium text-[11px]">
                    Mostrando{' '}
                    <strong className="text-[#44261B] font-bold">
                      {filteredStudentsForBilling.length === 0
                        ? 0
                        : (safeStudentPage - 1) * ITEMS_PER_PAGE + 1}
                    </strong>{' '}
                    a{' '}
                    <strong className="text-[#44261B] font-bold">
                      {Math.min(
                        safeStudentPage * ITEMS_PER_PAGE,
                        filteredStudentsForBilling.length
                      )}
                    </strong>{' '}
                    de{' '}
                    <strong className="text-[#44261B] font-bold">
                      {filteredStudentsForBilling.length}
                    </strong>{' '}
                    alumnos
                  </span>

                  {totalStudentPages > 1 && (
                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                        disabled={safeStudentPage === 1}
                        className="px-2.5 py-1 rounded-xl bg-white border border-[#E8D5B5] text-[#44261B] font-bold text-xs hover:bg-[#F4E8D1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        Anterior
                      </button>

                      {Array.from({ length: totalStudentPages }, (_, i) => i + 1).map((pg) => (
                        <button
                          key={pg}
                          type="button"
                          onClick={() => setStudentPage(pg)}
                          className={`w-7 h-7 rounded-xl font-extrabold text-xs transition-colors cursor-pointer ${safeStudentPage === pg
                            ? 'bg-[#5E612B] text-[#F4E8D1] shadow-2xs'
                            : 'bg-white text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
                            }`}
                        >
                          {pg}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          setStudentPage((p) => Math.min(totalStudentPages, p + 1))
                        }
                        disabled={safeStudentPage === totalStudentPages}
                        className="px-2.5 py-1 rounded-xl bg-white border border-[#E8D5B5] text-[#44261B] font-bold text-xs hover:bg-[#F4E8D1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        Siguiente
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONTROL DE PAGOS FIJOS */}
          {financeSubTab === 'fixed_expenses' && (
            <div className="space-y-4">
              {/* Summary and Quick Add banner */}
              <div className="bg-[#FAF8F5] p-5 rounded-3xl border border-[#E8D5B5] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#C18749] flex items-center justify-center font-bold">
                      <Building className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#44261B] text-base">
                        Pagos Fijos Registrados: ${totalFixedExpenses.toLocaleString('es-AR')} ARS
                      </h4>
                      <p className="text-xs text-[#A68D74] mt-0.5">
                        Alquiler, sueldos de profesores, servicios públicos y costos operativos obligatorios.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Fixed Expenses Table */}
              {fixedExpensePayments.length === 0 ? (
                <div className="py-12 text-center text-[#A68D74] bg-[#FAF8F5]/50 border border-dashed border-[#E8D5B5] rounded-2xl">
                  <Building className="w-8 h-8 mx-auto text-[#A68D74]/60 mb-2" />
                  <p className="text-xs font-bold text-[#44261B]">No hay pagos fijos registrados este mes</p>
                  <p className="text-[11px] text-[#A68D74] mt-0.5">
                    Haz clic en <strong className="text-[#44261B]">+ Pago Fijo</strong> para asentar los gastos mensuales del estudio.
                  </p>
                </div>
              ) : (
                <div className="border border-[#E8D5B5] rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F5] text-[#A68D74] font-extrabold uppercase text-[10px] tracking-wider border-b border-[#E8D5B5]">
                      <tr>
                        <th className="py-3 px-4">Fecha</th>
                        <th className="py-3 px-4">Concepto del Pago Fijo</th>
                        <th className="py-3 px-4">Categoría</th>
                        <th className="py-3 px-4">Método de pago</th>
                        <th className="py-3 px-4 text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8D5B5]/60 font-medium text-[#44261B]">
                      {fixedExpensePayments.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap font-bold text-[#44261B]">
                            {new Date(p.created_at).toLocaleDateString('es-AR')}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center space-x-2">
                              <span className="font-extrabold text-[#44261B] text-xs">{p.concept}</span>
                              <span className="bg-[#F4E8D1] text-[#C18749] text-[9px] font-extrabold px-1.5 py-0.5 rounded-md border border-[#E8D5B5] uppercase">
                                Fijo
                              </span>
                            </div>
                            {p.notes && (
                              <span className="text-[10px] text-[#A68D74] block mt-0.5">
                                {p.notes.replace('[PAGO FIJO]', '').trim()}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="bg-[#FAF8F5] text-[#44261B] px-2 py-0.5 rounded-md text-[10px] font-bold border border-[#E8D5B5]">
                              {p.category || 'Gasto Fijo'}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-bold text-[#44261B] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#E8D5B5] text-[11px]">
                              {formatPaymentMethod(p.payment_method)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap font-black text-[#C18749] text-sm">
                            -${p.amount.toLocaleString('es-AR')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </div>

        {/* GRAFICOS DE CATEGORIAS (Image 3 Section) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Gastos por categoría */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E8D5B5] shadow-soft space-y-4">
            <h3 className="text-base font-black text-[#44261B] tracking-tight">
              Gastos por categoría
            </h3>

            {expensesByCategory.length === 0 ? (
              <div className="h-44 border border-dashed border-[#E8D5B5] bg-[#FAF8F5]/50 rounded-2xl flex items-center justify-center text-xs text-[#A68D74]">
                <span>Sin datos este mes</span>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {expensesByCategory.map((cat) => (
                  <div key={cat.id}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="flex items-center space-x-2 text-[#44261B]">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span>{cat.name}</span>
                      </span>
                      <span className="text-[#44261B]">${cat.amount.toLocaleString('es-AR')} ({cat.percentage}%)</span>
                    </div>
                    <div className="w-full bg-[#FAF8F5] border border-[#E8D5B5]/50 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full"
                        style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ingresos por categoría */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E8D5B5] shadow-soft space-y-4">
            <h3 className="text-base font-black text-[#44261B] tracking-tight">
              Ingresos por categoría
            </h3>

            {incomeByCategory.length === 0 ? (
              <div className="h-44 border border-dashed border-[#E8D5B5] bg-[#FAF8F5]/50 rounded-2xl flex items-center justify-center text-xs text-[#A68D74]">
                <span>Sin ingresos este mes</span>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {incomeByCategory.map((cat) => (
                  <div key={cat.id}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="flex items-center space-x-2 text-[#44261B]">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span>{cat.name}</span>
                      </span>
                      <span className="text-[#44261B]">${cat.amount.toLocaleString('es-AR')} ({cat.percentage}%)</span>
                    </div>
                    <div className="w-full bg-[#FAF8F5] border border-[#E8D5B5]/50 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full"
                        style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* PLAN Y PROGRESO DEL MES (Image 4 Section) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E8D5B5] shadow-soft space-y-6">

          <div>
            <h2 className="text-xl font-black text-[#44261B] tracking-tight">
              Plan y progreso del mes
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* COLUMNA 1: OBJETIVOS */}
            <div className="space-y-4 bg-[#FAF8F5] p-5 rounded-2xl border border-[#E8D5B5]">
              <div>
                <h4 className="font-extrabold text-[#44261B] text-sm">Objetivos</h4>
                <p className="text-[11px] text-[#A68D74] mt-0.5">
                  Valores para <strong className="text-[#44261B]">{currentMonthName}</strong>. Puedes definir metas distintas cada mes.
                </p>
              </div>

              <form onSubmit={handleSaveGoals} className="space-y-3.5 text-xs">
                {/* Precio promedio por clase */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#44261B]">Precio promedio por clase</label>
                    <button
                      type="button"
                      onClick={() => setAvgClassPrice(9000)}
                      className="text-[10px] font-bold text-[#5E612B] hover:text-[#44261B] hover:underline cursor-pointer"
                    >
                      Sugerir precio
                    </button>
                  </div>
                  <input
                    type="number"
                    placeholder="Ej. 9000"
                    value={avgClassPrice}
                    onChange={(e) => setAvgClassPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>

                {/* PE operativo ($) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#44261B]">PE operativo ($)</label>
                    <button
                      type="button"
                      onClick={() => setOperationalBE(totalExpenses)}
                      className="text-[10px] font-bold text-[#5E612B] hover:text-[#44261B] hover:underline cursor-pointer"
                    >
                      Usar gastos operativos
                    </button>
                  </div>
                  <input
                    type="number"
                    placeholder="0"
                    value={operationalBE}
                    onChange={(e) => setOperationalBE(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>

                {/* PE caja ($) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#44261B]">PE caja ($)</label>
                    <button
                      type="button"
                      onClick={() => setCashBE(totalExpenses)}
                      className="text-[10px] font-bold text-[#5E612B] hover:text-[#44261B] hover:underline cursor-pointer"
                    >
                      Usar gastos del mes
                    </button>
                  </div>
                  <input
                    type="number"
                    placeholder="Todo lo que sale de caja"
                    value={cashBE}
                    onChange={(e) => setCashBE(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>

                {/* Venta mensual objetivo */}
                <div>
                  <label className="block font-bold text-[#44261B] mb-1">
                    Venta mensual objetivo
                  </label>
                  <input
                    type="number"
                    placeholder="Ej. 23000000"
                    value={targetSales}
                    onChange={(e) => setTargetSales(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>

                {/* Días operativos */}
                <div>
                  <label className="block font-bold text-[#44261B] mb-1">
                    Días operativos (opcional)
                  </label>
                  <input
                    type="number"
                    placeholder="Ej. 24"
                    value={operatingDays}
                    onChange={(e) => setOperatingDays(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl font-semibold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{goalsSavedSuccess ? '¡Guardado!' : 'Guardar Objetivos'}</span>
                </button>
              </form>
            </div>

            {/* COLUMNA 2: TU NEGOCIO EN CLASES */}
            <div className="space-y-4 bg-[#FAF8F5] p-5 rounded-2xl border border-[#E8D5B5] flex flex-col justify-between">
              <div>
                <h4 className="font-extrabold text-[#44261B] text-sm mb-3">
                  Tu negocio en clases
                </h4>

                {avgClassPrice <= 0 ? (
                  <div className="p-3 bg-[#F4E8D1] border border-[#E8D5B5] text-[#44261B] rounded-xl text-xs font-semibold mb-3">
                    Configura el precio promedio por clase para ver cuántas clases necesitas vender.
                  </div>
                ) : null}

                {classes.length === 0 ? (
                  <div className="p-3 bg-white border border-[#E8D5B5] text-[#A68D74] rounded-xl text-xs mb-4">
                    No hay clases programadas este mes. Las métricas de ocupación aparecerán cuando tengas clases en el calendario.
                  </div>
                ) : null}

                <div className="space-y-3 text-xs">
                  <div className="flex justify-between items-center pb-2 border-b border-[#E8D5B5]">
                    <span className="font-bold text-[#A68D74] uppercase text-[10px]">Métrica</span>
                    <span className="font-bold text-[#A68D74] uppercase text-[10px]">Resultado Aproximado</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-[#44261B]/85">Precio promedio por clase</span>
                    <span className="font-black text-[#44261B]">
                      {avgClassPrice > 0 ? `$${avgClassPrice.toLocaleString('es-AR')}` : 'Sin configurar'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-[#44261B]/85">Punto de equilibrio operativo</span>
                    <span className="font-black text-[#44261B]">
                      {operationalBE > 0 && avgClassPrice > 0
                        ? `${classesNeededForOpBE} clases`
                        : 'Configura PE operativo y precio'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-[#44261B]/85">Punto de equilibrio de caja</span>
                    <span className="font-black text-[#44261B]">
                      {cashBE > 0 && avgClassPrice > 0
                        ? `${classesNeededForCashBE} clases`
                        : 'Configura PE caja'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-[#44261B]/85">Ocupación requerida para PE</span>
                    <span className="font-black text-[#44261B]">
                      {totalOfferedSpots > 0 && classesNeededForOpBE > 0
                        ? `${Math.round((classesNeededForOpBE / totalOfferedSpots) * 100)}%`
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8D5B5] text-[11px] text-[#A68D74]">
                * Estimación automática basada en tus turnos y costos mensuales.
              </div>
            </div>

            {/* COLUMNA 3: ¿CÓMO VAS? */}
            <div className="space-y-4 bg-[#FAF8F5] p-5 rounded-2xl border border-[#E8D5B5] flex flex-col justify-between">
              <div>
                <h4 className="font-extrabold text-[#44261B] text-sm mb-4">
                  ¿Cómo vas?
                </h4>

                <div className="space-y-4 text-xs">
                  <div>
                    <span className="text-[#A68D74] font-medium block text-[11px]">
                      Clases atendidas
                    </span>
                    <span className="text-2xl font-black text-[#44261B]">
                      {totalAttendedClasses}
                    </span>
                  </div>

                  <div>
                    <span className="text-[#A68D74] font-medium block text-[11px]">
                      Ocupación real
                    </span>
                    <span className="text-2xl font-black text-[#44261B]">
                      {totalOfferedSpots > 0 ? `${realOccupancy}%` : '—'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[#A68D74] font-medium block text-[11px]">
                      Facturación acumulada
                    </span>
                    <span className="text-2xl font-black text-[#5E612B]">
                      ${totalIncome.toLocaleString('es-AR')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8D5B5] text-[11px] text-[#A68D74]">
                {currentDate.getDate()} días transcurridos de {operatingDays} días hábiles (lun–sáb)
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* Categories Modal Drawer */}
      <CategoriesModal
        isOpen={showCategoriesModal}
        onClose={() => setShowCategoriesModal(false)}
      />

      {/* New Transaction Modal */}
      <NewTransactionModal
        isOpen={showTransactionModal}
        onClose={() => setShowTransactionModal(false)}
        defaultType={modalDefaultType}
      />

      {/* Student Pack History Modal (Historial individual por alumno) */}
      <StudentPackHistoryModal
        studentId={selectedStudentHistoryId}
        payments={payments}
        profileById={profileById}
        packById={packById}
        activeSearchQuery={searchQuery}
        onClose={() => setSelectedStudentHistoryId(null)}
      />

      {/* Delete Movement Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!transactionToDelete}
        title="¿Eliminar movimiento de caja?"
        message={`Se eliminará el registro "${transactionToDelete?.concept}" por un importe de $${transactionToDelete?.amount.toLocaleString('es-AR')}.`}
        confirmText="Sí, Eliminar"
        cancelText="Conservar"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setTransactionToDelete(null)}
      />

    </div>
  );
};
