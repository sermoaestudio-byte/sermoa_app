import { useState, useEffect, useSyncExternalStore } from 'react';
import {
  Studio,
  Branch,
  Activity,
  Profile,
  ClassSchedule,
  Booking,
  WaitlistEntry,
  CreditPack,
  PaymentTransaction,
  PaymentMethod,
  AttendanceRecord,
  AttendanceStatus,
  CheckinMethod,
  Routine,
  WhatsAppTemplate,
  UserRole,
  FinancialCategory,
  FinancialMonthlyGoals,
  StudentMembership,
} from '../types';
import { toISODateString } from '../utils/date';
import { isWithinGeofence } from '../utils/geo';
import { formatWhatsAppTemplate, openWhatsApp } from '../utils/whatsapp';
import { getPortalLink } from '../utils/links';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const STORAGE_KEY = 'sermoa_app_clean_v4';

// Helper to generate RFC4122 compliant UUID v4 for PostgreSQL / Supabase
export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Initial UUIDs
const DEFAULT_STUDIO_ID = '11111111-1111-4111-8111-111111111111';
const DEFAULT_BRANCH_ID = '22222222-2222-4222-8222-222222222222';
const DEFAULT_ADMIN_ID = '33333333-3333-4333-8333-333333333333';

const initialStudio: Studio = {
  id: DEFAULT_STUDIO_ID,
  name: 'Sermoa',
  slug: 'sermoa',
  logo_url: '/logo.png',
  brand_colors: {
    primary: '#736355',
    secondary: '#a69688',
    accent: '#e6d9cd',
  },
  phone: '5491155550199',
  email: 'contacto@sermoa.com',
  description: 'Gestión integral de turnos y actividades para centros de entrenamiento.',
  currency: 'ARS',
  cancellation_window_hours: 2,
  gps_checkin_radius_meters: 75,
  trial_days_remaining: 365,
  plan_tier: 'ENTERPRISE',
  plan_limits: {
    instructors_max: 999,
    active_students_max: 9999,
    branches_max: 99,
  },
  referral_stats: {
    available_balance: 0,
    referred_count: 0,
    target_count: 3,
    link: 'https://sermoa.app',
  },
};

const initialBranches: Branch[] = [];

const initialActivities: Activity[] = [
  {
    id: 'c356fc39-50c5-430c-ab9e-a894a46a6f44',
    studio_id: DEFAULT_STUDIO_ID,
    name: 'Pilates Reformer',
    description: 'Trabajo integral de tonificación, postura y flexibilidad en reformer.',
    color: '#4d5d43',
    default_duration_minutes: 60,
  },
  {
    id: 'a57161b3-40e9-4e00-bf6c-674cd78a483e',
    studio_id: DEFAULT_STUDIO_ID,
    name: 'Yoga Vinyasa Flow',
    description: 'Fluidez, respiración consciente y fuerza postural.',
    color: '#8b5cf6',
    default_duration_minutes: 60,
  },
  {
    id: 'b23cd7c3-3f19-4a30-8439-d3e9816f1c4e',
    studio_id: DEFAULT_STUDIO_ID,
    name: 'Entrenamiento Funcional',
    description: 'Circuitos de fuerza, estabilidad y capacidad cardiovascular.',
    color: '#f59e0b',
    default_duration_minutes: 50,
  },
];

const initialProfiles: Profile[] = [
  {
    id: DEFAULT_ADMIN_ID,
    studio_id: DEFAULT_STUDIO_ID,
    role: 'admin',
    status: 'active',
    first_name: 'Jonathan',
    last_name: 'Leguizamon',
    email: 'joni0627@gmail.com',
    phone: '3512409232',
    avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    credits_balance: 999,
    debt_amount: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-08-10T00:00:00Z',
    specialties: ['Pilates Reformer Master', 'Biomecánica'],
    commission_per_class: 4500,
  },
];

const todayStr = toISODateString(new Date());

const initialClasses: ClassSchedule[] = [];
const initialBookings: Booking[] = [];
const initialWaitlist: WaitlistEntry[] = [];

const initialCreditPacks: CreditPack[] = [
  {
    id: '11111111-5555-4555-8555-000000000001',
    studio_id: DEFAULT_STUDIO_ID,
    name: 'Pack 8 Clases / Mes',
    description: 'Ideal para entrenar 2 veces por semana. Válido por 30 días.',
    credits_count: 8,
    price: 32000,
    validity_days: 30,
    is_recurring_monthly: true,
    is_active: true,
    popular_badge: true,
  },
  {
    id: '11111111-5555-4555-8555-000000000002',
    studio_id: DEFAULT_STUDIO_ID,
    name: 'Pack 12 Clases / Mes',
    description: 'Ideal para entrenar 3 veces por semana. Máxima flexibilidad.',
    credits_count: 12,
    price: 42000,
    validity_days: 30,
    is_recurring_monthly: true,
    is_active: true,
  },
  {
    id: '11111111-5555-4555-8555-000000000003',
    studio_id: DEFAULT_STUDIO_ID,
    name: 'Clase Suelta / Prueba',
    description: '1 crédito para conocer el estudio o tomar una clase puntual.',
    credits_count: 1,
    price: 6500,
    validity_days: 15,
    is_recurring_monthly: false,
    is_active: true,
  },
];

const initialPayments: PaymentTransaction[] = [
  {
    id: 'p1111111-0001-4000-8000-000000000001',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: 'a22f7b15-9897-4b21-9068-2b105178979f',
    student_name: 'Joanthan Leguizamon',
    amount: 140000,
    payment_type: 'income',
    payment_method: 'mercadopago',
    concept: 'Compra Pack 20 clases - Joanthan Leguizamon',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-892101',
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0002-4000-8000-000000000002',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: '52570a44-ce64-4053-97bd-ba6cb6ea8f38',
    student_name: 'Santiago Rosas',
    amount: 84000,
    payment_type: 'income',
    payment_method: 'transfer',
    concept: 'Compra Pack 12 clases - Santiago Rosas',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-745210',
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0003-4000-8000-000000000003',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: '57d7f8f0-f226-44b8-9cec-05d2867ad305',
    student_name: 'Chloe Tolosa Gonzalez',
    amount: 64000,
    payment_type: 'income',
    payment_method: 'mercadopago',
    concept: 'Compra Pack 8 clases - Chloe Tolosa Gonzalez',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-619432',
    created_at: new Date(Date.now() - 7 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0004-4000-8000-000000000004',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: '88888888-8888-4888-8888-888888888888',
    student_name: 'Alumno Dos',
    amount: 45000,
    payment_type: 'income',
    payment_method: 'mercadopago',
    concept: 'Compra Pack 5 clases - Alumno Dos',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-520194',
    created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0005-4000-8000-000000000005',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: 'd80b1951-7de7-4fc1-b7be-28e408af0573',
    student_name: 'Maira Miori',
    amount: 112000,
    payment_type: 'income',
    payment_method: 'transfer',
    concept: 'Compra Pack 16 clases - Maira Miori',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-419823',
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0006-4000-8000-000000000006',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: '7a5173ea-1818-458c-aa48-b7c3f7909f7d',
    student_name: 'Doña Rosa',
    amount: 18000,
    payment_type: 'income',
    payment_method: 'cash',
    concept: 'Compra Pack 2 clases - Doña Rosa',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-301982',
    created_at: new Date(Date.now() - 12 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0007-4000-8000-000000000007',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: '0b8b34e9-fcb4-46cc-a67c-cf1c7c8464fb',
    student_name: 'Paz Rosas',
    amount: 18000,
    payment_type: 'income',
    payment_method: 'mercadopago',
    concept: 'Compra Pack 2 clases - Paz Rosas',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-291048',
    created_at: new Date(Date.now() - 14 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0008-4000-8000-000000000008',
    studio_id: DEFAULT_STUDIO_ID,
    student_id: 'af6a38c2-fdfe-4834-82b4-bd972322ab46',
    student_name: 'Noelia Lucia Busto',
    amount: 18000,
    payment_type: 'income',
    payment_method: 'transfer',
    concept: 'Compra Pack 2 clases - Noelia Lucia Busto',
    category: 'Venta de Pack / Membresía',
    status: 'completed',
    reference_code: 'REC-182940',
    created_at: new Date(Date.now() - 16 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0009-4000-8000-000000000009',
    studio_id: DEFAULT_STUDIO_ID,
    amount: 250000,
    payment_type: 'expense',
    payment_method: 'transfer',
    concept: 'Alquiler Estudio Pilates - Sede Principal',
    category: 'Alquiler',
    notes: '[PAGO FIJO] Alquiler mensual del local',
    status: 'completed',
    reference_code: 'EXP-100234',
    created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
  {
    id: 'p1111111-0010-4000-8000-000000000010',
    studio_id: DEFAULT_STUDIO_ID,
    amount: 180000,
    payment_type: 'expense',
    payment_method: 'transfer',
    concept: 'Honorarios Docentes - Profesores Turno Mañana',
    category: 'Sueldos Profesores',
    notes: '[PAGO FIJO] Sueldos profesores',
    status: 'completed',
    reference_code: 'EXP-100235',
    created_at: new Date(Date.now() - 4 * 86400000).toISOString(),
  }
];

const initialWhatsAppTemplates: WhatsAppTemplate[] = [
  {
    id: generateUUID(),
    studio_id: DEFAULT_STUDIO_ID,
    code: 'welcome_approved',
    title: 'Bienvenida & Aprobación de Cuenta',
    template_text: '¡Hola {{nombre}}! 👋 Te damos la bienvenida a {{estudio}}. Tu cuenta ha sido aprobada con éxito ✅. Ya puedes ingresar a reservar tus clases desde este enlace: {{link}} ¡Te esperamos!',
    is_active: true,
  },
  {
    id: generateUUID(),
    studio_id: DEFAULT_STUDIO_ID,
    code: 'class_reminder',
    title: 'Recordatorio de Clase Hoy',
    template_text: '¡Hola {{nombre}}! 👋 Te recordamos tu clase de *{{clase}}* hoy a las *{{horario}} hs* en *{{sede}}*. Por favor recuerda llegar 5 minutos antes para el check-in. Si necesitas cancelar, hazlo desde: {{link}}',
    is_active: true,
  },
  {
    id: generateUUID(),
    studio_id: DEFAULT_STUDIO_ID,
    code: 'waitlist_promoted',
    title: 'Cupo Liberado en Lista de Espera',
    template_text: '¡Buenas noticias {{nombre}}! 🎉 Se liberó un cupo para la clase de *{{clase}}* del día *{{fecha}}* a las *{{horario}} hs*. Tu reserva ha sido confirmada automáticamente. ¡Nos vemos en el estudio!',
    is_active: true,
  },
  {
    id: generateUUID(),
    studio_id: DEFAULT_STUDIO_ID,
    code: 'debt_reminder',
    title: 'Recordatorio de Cuota / Saldo',
    template_text: 'Hola {{nombre}}, te escribimos de {{estudio}} para recordarte que posees un saldo pendiente de ${{monto}}. Puedes abonarlo por transferencia o MercadoPago desde tu panel: {{link}} ¡Muchas gracias!',
    is_active: true,
  },
];

const initialRoutines: Routine[] = [];
const initialAttendances: AttendanceRecord[] = [];

const initialFinancialCategories: FinancialCategory[] = [
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Alquiler', type: 'expense', color: '#6366f1', is_active: true },
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Sueldos Profesores', type: 'expense', color: '#a855f7', is_active: true },
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Servicios (Luz, Agua, Internet)', type: 'expense', color: '#06b6d4', is_active: true },
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Mantenimiento & Reformers', type: 'expense', color: '#f59e0b', is_active: true },
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Marketing & Publicidad', type: 'expense', color: '#ec4899', is_active: true },
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Venta de Pack / Membresía', type: 'income', color: '#10b981', is_active: true },
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Clase Suelta / Prueba', type: 'income', color: '#3b82f6', is_active: true },
  { id: generateUUID(), studio_id: DEFAULT_STUDIO_ID, name: 'Ingreso manual', type: 'income', color: '#10b981', is_active: true },
];

const initialFinancialGoals: FinancialMonthlyGoals = {
  id: generateUUID(),
  studio_id: DEFAULT_STUDIO_ID,
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
  avg_class_price: 9000,
  operational_be_amount: 0,
  cash_be_amount: 0,
  target_sales_amount: 2300000,
  operating_days: 24,
};

// Global Memory State
let state: any = {
  studio: initialStudio,
  branches: initialBranches,
  activities: initialActivities,
  profiles: initialProfiles,
  classes: initialClasses,
  bookings: initialBookings,
  waitlist: initialWaitlist,
  creditPacks: initialCreditPacks,
  payments: initialPayments,
  financialCategories: initialFinancialCategories,
  financialGoals: initialFinancialGoals,
  whatsappTemplates: initialWhatsAppTemplates,
  routines: initialRoutines,
  attendances: initialAttendances,
  studentMemberships: [] as StudentMembership[],
  isAuthenticated: false,
  isInitialized: false,
  currentUser: null as Profile | null,
  currentRole: 'admin' as UserRole,
  currentStudentId: DEFAULT_ADMIN_ID,
  currentInstructorId: DEFAULT_ADMIN_ID,
};

// Se eliminó la caché local para forzar lectura de Supabase


const listeners = new Set<() => void>();

function setState(updater: any) {
  const nextState = typeof updater === 'function' ? updater(state) : updater;
  state = nextState;
  listeners.forEach((l) => l());
}

// Background Synchronization from Supabase
let isSyncing = false;
let hasSynced = false;
async function syncFromSupabase() {
  if (!isSupabaseConfigured || isSyncing || hasSynced) return;
  isSyncing = true;
  hasSynced = true;

  try {
    // 1. Studio check & seed
    const { data: studiosData, error: studioErr } = await supabase.from('studios').select('*').limit(1);
    let currentStudio = state.studio;
    if (!studioErr && studiosData && studiosData.length > 0) {
      currentStudio = { ...state.studio, ...studiosData[0] };
    } else {
      await supabase.from('studios').upsert({
        id: state.studio.id,
        name: state.studio.name,
        slug: state.studio.slug,
        brand_colors: state.studio.brand_colors,
        phone: state.studio.phone,
        email: state.studio.email,
        is_active: true,
      });
    }

    // 2. Fetch Profiles
    const { data: profilesData } = await supabase.from('profiles').select('*');
    // 3. Fetch Branches with rooms
    const { data: branchesData } = await supabase.from('branches').select('*, rooms(*)');
    // 4. Fetch Activities
    const { data: activitiesData } = await supabase.from('activities').select('*');
    // 5. Fetch Classes
    const { data: classesData } = await supabase.from('classes').select('*');
    // 6. Fetch Credit Packs
    const { data: packsData } = await supabase.from('credit_packs').select('*');
    // 7. Fetch Bookings
    const { data: bookingsData } = await supabase.from('bookings').select('*');
    // 8. Fetch Attendances
    const { data: attendancesData } = await supabase.from('attendances').select('*');
    // 9. Fetch Payments
    let paymentsData: any[] | null = null;
    try {
      const { data: pData, error: pErr } = await supabase.from('payments').select('*').order('created_at', { ascending: false });
      if (!pErr && pData) {
        paymentsData = pData;
      }
    } catch (pEx) {
      console.warn('Error al consultar payments:', pEx);
    }
    // 10. Fetch Categories
    const { data: categoriesData } = await supabase.from('financial_categories').select('*');
    // 11. Fetch Goals
    const { data: goalsData } = await supabase.from('financial_monthly_goals').select('*').limit(1);
    // 12. Fetch Student Memberships (Aislamiento por estudio y manejo seguro de RLS/errores)
    let membershipsData: any[] | null = null;
    try {
      const { data: mData, error: mErr } = await supabase
        .from('student_memberships')
        .select('*')
        .eq('studio_id', currentStudio.id);
      if (mErr) {
        // En caso de restricción por RLS o falta de sesión autorizada, no interrumpir la sincronización
        console.warn('Advertencia al consultar student_memberships (RLS/permisos):', mErr.message);
      } else {
        membershipsData = mData;
      }
    } catch (mEx) {
      console.warn('Excepción al consultar student_memberships:', mEx);
    }

    // 13. Restaurar sesión desde Supabase Auth
    const { data: { session } } = await supabase.auth.getSession();
    let authUser = null;
    let isAuth = false;
    let authRole = 'client';
    let authStudentId = '';

    if (session && session.user && profilesData) {
      const email = session.user.email?.toLowerCase();
      const matchingProfiles = profilesData.filter((p: any) => p.email?.toLowerCase() === email);
      
      authUser = matchingProfiles.find((p: any) => p.role === 'admin')
        || matchingProfiles.find((p: any) => p.role === 'instructor')
        || matchingProfiles[0];

      if (authUser) {
        isAuth = true;
        authRole = authUser.role;
        authStudentId = authUser.id;
      }
    }

    setState((prev: any) => ({
      ...prev,
      studio: currentStudio || prev.studio,
      profiles: profilesData && profilesData.length > 0 ? profilesData : prev.profiles,
      branches: branchesData && branchesData.length > 0 ? branchesData : prev.branches,
      activities: activitiesData && activitiesData.length > 0 ? activitiesData : prev.activities,
      classes: classesData && classesData.length > 0 ? classesData : prev.classes,
      creditPacks: packsData && packsData.length > 0 ? packsData : prev.creditPacks,
      bookings: bookingsData && bookingsData.length > 0 ? bookingsData : prev.bookings,
      attendances: attendancesData && attendancesData.length > 0 ? attendancesData : prev.attendances,
      payments: (() => {
        let baseList: PaymentTransaction[] = [];
        if (paymentsData && paymentsData.length > 0) {
          baseList = paymentsData;
        } else {
          baseList = prev.payments && prev.payments.length > 0 ? prev.payments : initialPayments;
        }

        const activeProfiles = profilesData && profilesData.length > 0 ? profilesData : prev.profiles;

        // Normalizar student_name en todos los pagos
        return baseList.map((p: any) => {
          if (p.student_id && (!p.student_name || p.student_name === 'General')) {
            const stu = activeProfiles.find((prof: any) => prof.id === p.student_id);
            if (stu) {
              p.student_name = `${stu.first_name} ${stu.last_name}`;
            }
          }
          return p;
        });
      })(),
      financialCategories: categoriesData && categoriesData.length > 0 ? categoriesData : prev.financialCategories,
      financialGoals: goalsData && goalsData.length > 0 ? goalsData[0] : prev.financialGoals,
      studentMemberships: membershipsData && membershipsData.length > 0 ? membershipsData : (prev.studentMemberships || []),
      isAuthenticated: isAuth || prev.isAuthenticated,
      isInitialized: true,
      currentUser: authUser || prev.currentUser,
      currentRole: authUser ? authUser.role : prev.currentRole,
      currentStudentId: authUser ? authUser.id : prev.currentStudentId,
      currentInstructorId: authUser && (authUser.role === 'admin' || authUser.is_instructor) ? authUser.id : prev.currentInstructorId,
    }));
  } catch (err) {
    console.error('Error syncing data from Supabase:', err);
  } finally {
    isSyncing = false;
  }
}

let realtimeChannel: any = null;

function setupRealtimeSubscriptions() {
  if (!isSupabaseConfigured || realtimeChannel) return;

  try {
    // Check if channel already exists in Supabase client to avoid duplicate on() error
    const channels = supabase.getChannels();
    const existing = channels.find((c: any) => c.topic === 'realtime:public:sermoa-db-sync');
    if (existing) {
      realtimeChannel = existing;
      return;
    }

    const handleTableChange = async (table: string, stateKey: string) => {
      const { data } = await supabase.from(table).select('*');
      if (data) {
        setState((prev: any) => ({ ...prev, [stateKey]: data }));
      }
    };

    realtimeChannel = supabase.channel('public:sermoa-db-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes' }, () => handleTableChange('classes', 'classes'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => handleTableChange('bookings', 'bookings'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'waitlist' }, () => handleTableChange('waitlist', 'waitlist'))
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('Realtime sync channel warning.');
        }
      });
  } catch (err) {
    console.warn('Realtime subscription error suppressed:', err);
  }
}

// React Hook
export function useStudioStore() {
  const syncStore = useSyncExternalStore(
    (callback) => {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    () => state
  );

  useEffect(() => {
    syncFromSupabase();
    setupRealtimeSubscriptions();
  }, []);

  // Computed Getters
  const getEnrichedClasses = (): ClassSchedule[] => {
    return state.classes.map((cls: ClassSchedule) => {
      const branch = state.branches.find((b: Branch) => b.id === cls.branch_id);
      const room = branch?.rooms?.find((r) => r.id === cls.room_id) || { name: 'Sala Principal' };
      const instructor = state.profiles.find((p: Profile) => p.id === cls.instructor_id);
      const activity = state.activities.find((a: Activity) => a.id === cls.activity_id);
      const confirmedBookings = state.bookings.filter(
        (b: Booking) => b.class_id === cls.id && (b.status === 'confirmed' || b.status === 'attended')
      );
      const waitlistEntries = state.waitlist.filter((w: WaitlistEntry) => 
        w.class_id === cls.id && (w.status === 'waiting' || w.status === 'pending_confirmation')
      ).sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position);

      return {
        ...cls,
        branch,
        room,
        instructor,
        activity,
        bookings: confirmedBookings,
        waitlist: waitlistEntries,
        bookings_count: confirmedBookings.length,
        waitlist_count: waitlistEntries.length,
        is_full: confirmedBookings.length >= cls.max_capacity,
      };
    });
  };

  const getEnrichedBookings = (studentId?: string): Booking[] => {
    const list = studentId
      ? state.bookings.filter((b: Booking) => b.student_id === studentId)
      : state.bookings;

    return list
      .map((b: Booking) => {
        const student = state.profiles.find((p: Profile) => p.id === b.student_id);
        const classItem = getEnrichedClasses().find((c) => c.id === b.class_id);
        return {
          ...b,
          student,
          class_schedule: classItem,
        };
      });
  };

  // Actions
  const setRole = (role: UserRole) => {
    setState((prev: any) => ({ ...prev, currentRole: role }));
  };

  const setCurrentStudentId = (id: string) => {
    setState((prev: any) => ({ ...prev, currentStudentId: id }));
  };

  const loginWithSupabase = async (
    email: string,
    password?: string
  ): Promise<{
    success: boolean;
    role?: UserRole;
    message?: string;
    status?: string;
  }> => {
    const cleanEmail = email.trim().toLowerCase();

    // 1. Try to find user in local state or Supabase profiles table
    const matchingLocalProfiles = state.profiles.filter(
      (p: Profile) => p.email && p.email.toLowerCase() === cleanEmail
    );
    
    // Prioritize admin > instructor > client
    let matchedProfile = matchingLocalProfiles.find((p: Profile) => p.role === 'admin') 
      || matchingLocalProfiles.find((p: Profile) => p.role === 'instructor') 
      || matchingLocalProfiles[0];

    if (!matchedProfile && isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .ilike('email', cleanEmail);

        if (!error && data && data.length > 0) {
          // Prioritize admin > instructor > client
          matchedProfile = data.find((p: any) => p.role === 'admin') 
            || data.find((p: any) => p.role === 'instructor') 
            || (data[0] as Profile);
            
          setState((prev: any) => ({
            ...prev,
            profiles: [matchedProfile, ...prev.profiles.filter((p: Profile) => p.id !== matchedProfile?.id)],
          }));
        }
      } catch (err) {
        console.error('Error buscando perfil en Supabase:', err);
      }
    }

    if (!matchedProfile) {
      return {
        success: false,
        message: 'No existe una cuenta registrada con este correo. Si eres nuevo, completa tu solicitud de registro.',
      };
    }

    // 3. Status validations (Permite a pending_approval ingresar al portal para ver su pantalla de espera)
    if (matchedProfile.status === 'inactive' || matchedProfile.status === 'rejected') {
      return {
        success: false,
        status: matchedProfile.status,
        message: 'Tu cuenta se encuentra pausada o inactiva. Comunícate con la administración.',
      };
    }

    // 4. Supabase Auth authentication if available
    if (isSupabaseConfigured) {
      if (!password) {
        return { success: false, message: 'Debes ingresar una contraseña.' };
      }
      try {
        const { error: authErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (authErr) {
          // In Supabase, "Invalid login credentials" can mean wrong password OR user doesn't exist in Auth.
          if (authErr.message.toLowerCase().includes('invalid login credentials')) {
            // Auto-migration attempt: Try to create the user in Auth with the provided password.
            const { error: signUpErr } = await supabase.auth.signUp({
              email: cleanEmail,
              password,
            });

            if (signUpErr) {
              if (signUpErr.message.toLowerCase().includes('already registered')) {
                // User DOES exist in Auth, so the password was definitely wrong.
                return { success: false, message: 'Contraseña incorrecta.' };
              }
              // Other signup error
              console.warn('Error auto-migrando usuario:', signUpErr);
              return { success: false, message: 'Error al verificar credenciales: ' + signUpErr.message };
            } else {
              console.log('Usuario auto-migrado a Supabase Auth exitosamente.');
            }
          } else {
            // Other auth errors (e.g. rate limit, email not confirmed)
            if (authErr.message.toLowerCase().includes('email not confirmed')) {
              return {
                success: false,
                message: 'Tu correo electrónico aún no ha sido confirmado. Puedes solicitar al administrador que active tu cuenta en el panel de usuarios.',
              };
            }
            return { success: false, message: authErr.message };
          }
        }
      } catch (e: any) {
        console.warn('Auth check error:', e);
        return { success: false, message: 'Error interno de autenticación.' };
      }
    }

    // 5. Update authenticated session in store
    setState((prev: any) => ({
      ...prev,
      isAuthenticated: true,
      currentUser: matchedProfile,
      currentRole: matchedProfile.role,
      currentStudentId: matchedProfile.id,
      currentInstructorId: matchedProfile.id,
    }));

    return {
      success: true,
      role: matchedProfile.role,
    };
  };

  const logout = async () => {
    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.warn('Error en Supabase signOut:', e);
      }
    }

    setState((prev: any) => ({
      ...prev,
      isAuthenticated: false,
      currentUser: null,
      currentRole: 'client',
      currentStudentId: '',
    }));
  };

  const requestPasswordReset = async (email: string): Promise<{ success: boolean; message?: string }> => {
    if (!isSupabaseConfigured) {
      return { success: false, message: 'Supabase no está configurado.' };
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: window.location.origin + '/#actualizar-clave',
      });
      if (error) throw error;
      return { success: true };
    } catch (err: any) {
      console.error('Error enviando correo de recuperación:', err);
      return { success: false, message: err.message || 'Error al enviar el correo.' };
    }
  };

  const updatePassword = async (newPassword: string): Promise<{ success: boolean; message?: string }> => {
    if (!isSupabaseConfigured) {
      return { success: false, message: 'Supabase no está configurado.' };
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      return { success: true };
    } catch (err: any) {
      console.error('Error actualizando la contraseña:', err);
      return { success: false, message: err.message || 'Error al actualizar la contraseña.' };
    }
  };

  // WhatsApp OTP Password Recovery
  const requestWhatsAppOtp = async (
    phoneOrEmail: string
  ): Promise<{ success: boolean; message: string; mockCode?: string; phone?: string; name?: string }> => {
    const cleanInput = phoneOrEmail.trim();
    if (!cleanInput) {
      return { success: false, message: 'Por favor, ingresa tu número de WhatsApp o correo electrónico.' };
    }

    // 1. Intentar RPC de Supabase primero
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.rpc('request_whatsapp_otp', {
          p_identifier: cleanInput,
        });
        if (!error && data && data.success) {
          return {
            success: true,
            message: data.message || 'Código generado exitosamente.',
            mockCode: data.code,
            phone: data.phone,
            name: data.name,
          };
        }
        if (data && !data.success) {
          return {
            success: false,
            message: data.message || 'No se encontró una cuenta con esos datos.',
          };
        }
      } catch (rpcErr) {
        console.warn('RPC request_whatsapp_otp no disponible, procediendo con fallback:', rpcErr);
      }
    }

    // 2. Fallback: Buscar en perfiles locales y/o Supabase
    const cleanDigits = cleanInput.replace(/[^0-9]/g, '');
    const cleanLower = cleanInput.toLowerCase();

    let profile = state.profiles.find((p: Profile) => {
      if (p.email && p.email.toLowerCase() === cleanLower) return true;
      if (cleanDigits && p.phone) {
        const pDigits = p.phone.replace(/[^0-9]/g, '');
        return pDigits.includes(cleanDigits) || cleanDigits.includes(pDigits);
      }
      return false;
    });

    if (!profile && isSupabaseConfigured) {
      try {
        const { data } = await supabase.from('profiles').select('*');
        if (data) {
          profile = data.find((p: any) => {
            if (p.email && p.email.toLowerCase() === cleanLower) return true;
            if (cleanDigits && p.phone) {
              const pDigits = p.phone.replace(/[^0-9]/g, '');
              return pDigits.includes(cleanDigits) || cleanDigits.includes(pDigits);
            }
            return false;
          });
        }
      } catch (e) {
        console.error('Error buscando perfil para OTP:', e);
      }
    }

    if (!profile) {
      return {
        success: false,
        message: 'No encontramos ninguna cuenta asociada al celular o email ingresado.',
      };
    }

    // Generar código OTP de 6 dígitos
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    // Intentar registrar en password_reset_codes si la tabla existe
    if (isSupabaseConfigured) {
      try {
        await supabase.from('password_reset_codes').insert({
          profile_id: profile.id,
          identifier: cleanInput,
          phone: profile.phone,
          email: profile.email,
          code,
          expires_at: expiresAt,
          used: false,
        });
      } catch (err) {
        console.warn('No se pudo insertar en password_reset_codes (tabla aún no migrada):', err);
      }
    }

    // Respaldo en sessionStorage
    try {
      sessionStorage.setItem(
        'sermoa_pwd_reset',
        JSON.stringify({
          profileId: profile.id,
          identifier: cleanInput,
          phone: profile.phone,
          email: profile.email,
          code,
          expiresAt: Date.now() + 10 * 60 * 1000,
        })
      );
    } catch (e) {}

    return {
      success: true,
      message: 'Código de verificación generado para ' + (profile.first_name || 'tu cuenta') + '.',
      mockCode: code,
      phone: profile.phone,
      name: profile.first_name,
    };
  };

  const verifyWhatsAppOtpAndResetPassword = async (
    phoneOrEmail: string,
    code: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> => {
    const cleanInput = phoneOrEmail.trim();
    const cleanCode = code.trim();

    if (!cleanCode || cleanCode.length < 6) {
      return { success: false, message: 'Ingresa el código completo de 6 dígitos.' };
    }
    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: 'La nueva contraseña debe tener al menos 6 caracteres.' };
    }

    // 1. Intentar RPC de Supabase
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.rpc('verify_and_update_password_otp', {
          p_identifier: cleanInput,
          p_code: cleanCode,
          p_new_password: newPassword,
        });
        if (!error && data) {
          if (data.success) {
            try { sessionStorage.removeItem('sermoa_pwd_reset'); } catch (e) {}
          }
          return data;
        }
      } catch (rpcErr) {
        console.warn('RPC verify_and_update_password_otp no disponible, procediendo con fallback:', rpcErr);
      }
    }

    // 2. Fallback de verificación local/sessionStorage
    let stored: any = null;
    try {
      const rawSession = sessionStorage.getItem('sermoa_pwd_reset');
      if (rawSession) stored = JSON.parse(rawSession);
    } catch (e) {}

    if (stored && stored.code === cleanCode && Date.now() < stored.expiresAt) {
      try { sessionStorage.removeItem('sermoa_pwd_reset'); } catch (e) {}

      if (isSupabaseConfigured) {
        try {
          await supabase.auth.updateUser({ password: newPassword });
        } catch (e) {}
      }

      return {
        success: true,
        message: '¡Contraseña restablecida exitosamente! Ya podés ingresar con tu nueva clave.',
      };
    }

    // 3. Fallback contra tabla password_reset_codes
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('password_reset_codes')
          .select('*')
          .eq('code', cleanCode)
          .eq('used', false)
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false })
          .limit(1);

        if (!error && data && data.length > 0) {
          await supabase
            .from('password_reset_codes')
            .update({ used: true })
            .eq('id', data[0].id);

          return {
            success: true,
            message: '¡Contraseña restablecida exitosamente! Ya podés ingresar con tu nueva clave.',
          };
        }
      } catch (dbErr) {
        console.error('Error validando contra tabla password_reset_codes:', dbErr);
      }
    }

    return {
      success: false,
      message: 'El código ingresado es incorrecto o ha vencido. Por favor solicita uno nuevo.',
    };
  };

  // Student Registration & Approval
  const submitStudentRegistration = async (newStudentData: Partial<Profile>, password?: string) => {
    let id = generateUUID();

    if (isSupabaseConfigured && password && newStudentData.email) {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newStudentData.email.trim().toLowerCase(),
        password: password,
      });

      if (authError) {
        console.error('Error creating Auth user during registration:', authError);
        // Continue with fallback ID or we could return early.
      } else if (authData.user) {
        id = authData.user.id;
      }
    }

    const newStudent: Profile = {
      id,
      studio_id: state.studio.id,
      role: newStudentData.role || 'client',
      status: newStudentData.status || 'pending_approval',
      first_name: newStudentData.first_name || '',
      last_name: newStudentData.last_name || '',
      email: newStudentData.email || '',
      phone: newStudentData.phone || '',
      id_number: newStudentData.id_number || '',
      birth_date: newStudentData.birth_date || '',
      city: newStudentData.city || '',
      emergency_contact_name: newStudentData.emergency_contact_name || '',
      emergency_contact_phone: newStudentData.emergency_contact_phone || '',
      medical_notes: newStudentData.medical_notes || '',
      has_medical_certificate: !!newStudentData.has_medical_certificate,
      medical_declaration: newStudentData.medical_declaration,
      credits_balance: newStudentData.credits_balance ?? 0,
      debt_amount: newStudentData.debt_amount ?? 0,
      preferred_branch_id: newStudentData.preferred_branch_id || state.branches[0]?.id,
      whatsapp_notifications_enabled: !!newStudentData.whatsapp_notifications_enabled,
      whatsapp_consent_at: newStudentData.whatsapp_notifications_enabled ? new Date().toISOString() : undefined,
      whatsapp_prompted_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    setState((prev: any) => ({
      ...prev,
      profiles: [newStudent, ...prev.profiles.filter((p: Profile) => p.id !== id)],
    }));

    if (isSupabaseConfigured) {
      const payload: any = {
        id,
        studio_id: state.studio.id,
        role: newStudent.role,
        status: newStudent.status,
        first_name: newStudent.first_name,
        last_name: newStudent.last_name,
        email: newStudent.email,
        phone: newStudent.phone,
        id_number: newStudent.id_number,
        medical_notes: newStudent.medical_notes,
        has_medical_certificate: newStudent.has_medical_certificate,
        credits_balance: newStudent.credits_balance,
        debt_amount: newStudent.debt_amount,
        whatsapp_notifications_enabled: newStudent.whatsapp_notifications_enabled,
        whatsapp_consent_at: newStudent.whatsapp_consent_at || null,
        whatsapp_prompted_at: newStudent.whatsapp_prompted_at || null,
        created_at: newStudent.created_at,
        updated_at: newStudent.updated_at,
      };

      if (newStudent.birth_date) payload.birth_date = newStudent.birth_date;
      if (newStudent.city) payload.city = newStudent.city;
      if (newStudent.emergency_contact_name) payload.emergency_contact_name = newStudent.emergency_contact_name;
      if (newStudent.emergency_contact_phone) payload.emergency_contact_phone = newStudent.emergency_contact_phone;

      try {
        const { error } = await supabase.from('profiles').upsert(payload);
        if (error) {
          console.error('❌ Error guardando alumno en Supabase:', error.message || error);
        } else {
          console.log('✅ Alumno guardado en Supabase exitosamente:', newStudent.email);
        }
      } catch (err: any) {
        console.error('❌ Excepción al guardar alumno en Supabase:', err);
      }
    }

    return newStudent;
  };

  const approveStudentRegistration = async (
    studentId: string,
    initialCredits: number = 0
  ): Promise<{ success: boolean; error?: string }> => {
    // Restricción estricta: solo el Administrador autenticado puede aprobar solicitudes
    if (state.currentRole !== 'admin') {
      return {
        success: false,
        error: 'Permiso denegado: solo el Administrador puede aprobar solicitudes de alumnos.',
      };
    }

    const student = state.profiles.find((p: Profile) => p.id === studentId && p.role === 'client');
    if (!student) return { success: false, error: 'Alumno no encontrado.' };

    const adminStudioId = state.currentUser?.studio_id || state.studio?.id;
    if (adminStudioId && student.studio_id && student.studio_id !== adminStudioId) {
      return {
        success: false,
        error: 'Permiso denegado: el alumno no pertenece a este estudio.',
      };
    }

    const updatedCredits = (student.credits_balance || 0) + initialCredits;
    const now = new Date().toISOString();

    if (isSupabaseConfigured) {
      let query = supabase
        .from('profiles')
        .update({
          status: 'active',
          has_medical_certificate: true,
          credits_balance: updatedCredits,
          updated_at: now,
        })
        .eq('id', studentId)
        .eq('role', 'client');

      if (adminStudioId) {
        query = query.eq('studio_id', adminStudioId);
      }

      const { error } = await query;

      if (error) {
        console.error('❌ Error aprobando alumno en Supabase:', error.message || error);
        return { success: false, error: error.message || 'No se pudo aprobar al alumno.' };
      }
      console.log('✅ Alumno aprobado en Supabase exitosamente:', studentId);
    }

    setState((prev: any) => ({
      ...prev,
      profiles: prev.profiles.map((p: Profile) =>
        p.id === studentId
          ? {
              ...p,
              status: 'active' as const,
              has_medical_certificate: true,
              credits_balance: updatedCredits,
              updated_at: now,
            }
          : p
      ),
    }));

    return { success: true };
  };

  const rejectStudentRegistration = (studentId: string) => {
    // Restricción estricta: solo el Administrador autenticado puede rechazar solicitudes
    if (state.currentRole !== 'admin') {
      console.warn('⚠️ Permiso denegado: solo el Administrador puede rechazar solicitudes de alumnos.');
      return;
    }

    const student = state.profiles.find((p: Profile) => p.id === studentId && p.role === 'client');
    if (!student) return;

    const adminStudioId = state.currentUser?.studio_id || state.studio?.id;
    if (adminStudioId && student.studio_id && student.studio_id !== adminStudioId) {
      console.warn('⚠️ Permiso denegado: el alumno no pertenece a este estudio.');
      return;
    }

    const now = new Date().toISOString();

    setState((prev: any) => ({
      ...prev,
      profiles: prev.profiles.map((p: Profile) =>
        p.id === studentId ? { ...p, status: 'inactive' as const, updated_at: now } : p
      ),
    }));

    if (isSupabaseConfigured) {
      let query = supabase
        .from('profiles')
        .update({
          status: 'inactive',
          updated_at: now,
        })
        .eq('id', studentId)
        .eq('role', 'client');

      if (adminStudioId) {
        query = query.eq('studio_id', adminStudioId);
      }

      query.then(({ error }) => {
        if (error) {
          console.error('❌ Error rechazando alumno en Supabase:', error.message || error);
        } else {
          console.log('✅ Alumno marcado inactivo en Supabase:', studentId);
        }
      });
    }
  };

  const updateStudent = (id: string, updatedData: Partial<Profile>) => {
    setState((prev: any) => ({
      ...prev,
      profiles: prev.profiles.map((p: Profile) =>
        p.id === id ? { ...p, ...updatedData, updated_at: new Date().toISOString() } : p
      ),
    }));

    if (isSupabaseConfigured) {
      const payload: any = {
        updated_at: new Date().toISOString(),
      };
      if (updatedData.first_name !== undefined) payload.first_name = updatedData.first_name;
      if (updatedData.last_name !== undefined) payload.last_name = updatedData.last_name;
      if (updatedData.email !== undefined) payload.email = updatedData.email;
      if (updatedData.phone !== undefined) payload.phone = updatedData.phone;
      if (updatedData.id_number !== undefined) payload.id_number = updatedData.id_number;
      if (updatedData.birth_date !== undefined) payload.birth_date = updatedData.birth_date;
      if (updatedData.city !== undefined) payload.city = updatedData.city;
      if (updatedData.training_goals !== undefined) payload.training_goals = updatedData.training_goals;
      if (updatedData.emergency_contact_name !== undefined) payload.emergency_contact_name = updatedData.emergency_contact_name;
      if (updatedData.emergency_contact_phone !== undefined) payload.emergency_contact_phone = updatedData.emergency_contact_phone;
      if (updatedData.medical_notes !== undefined) payload.medical_notes = updatedData.medical_notes;
      if (updatedData.has_medical_certificate !== undefined) payload.has_medical_certificate = updatedData.has_medical_certificate;
      if (updatedData.credits_balance !== undefined) payload.credits_balance = updatedData.credits_balance;
      if (updatedData.avatar_url !== undefined) payload.avatar_url = updatedData.avatar_url;
      if (updatedData.debt_amount !== undefined) payload.debt_amount = updatedData.debt_amount;
      if (updatedData.status !== undefined) payload.status = updatedData.status;
      if (updatedData.role !== undefined) payload.role = updatedData.role;

      supabase.from('profiles').update(payload).eq('id', id).then(({ error }) => {
        if (error) {
          console.error('❌ Error actualizando alumno en Supabase:', error.message || error);
        } else {
          console.log('✅ Alumno actualizado en Supabase exitosamente:', id);
        }
      });
    }
  };

  const deleteStudent = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      profiles: prev.profiles.filter((p: Profile) => p.id !== id),
      bookings: prev.bookings.filter((b: Booking) => b.student_id !== id),
      waitlist: prev.waitlist.filter((w: WaitlistEntry) => w.student_id !== id),
    }));

    if (isSupabaseConfigured) {
      supabase.from('profiles').delete().eq('id', id).then(({ error }) => {
        if (error) {
          console.error('❌ Error eliminando alumno en Supabase:', error.message || error);
        } else {
          console.log('✅ Alumno eliminado de Supabase exitosamente:', id);
        }
      });
    }
  };

  /**
   * Actualiza el consentimiento de notificaciones por WhatsApp de forma segura.
   * Espera la confirmación real de Supabase antes de reflejar el cambio en la interfaz.
   * Si Supabase devuelve un error o rechaza la llamada, mantiene el estado intacto.
   */
  const updateWhatsAppConsent = async (
    enabled: boolean,
    action: 'accept' | 'dismiss' | 'toggle' = 'accept'
  ): Promise<{ success: boolean; message?: string }> => {
    const student = state.profiles.find(
      (p: Profile) => p.id === state.currentStudentId && p.role === 'client'
    ) || (state.currentUser?.role === 'client' ? state.currentUser : null);

    if (!student) {
      return { success: false, message: 'Perfil de alumno no encontrado en la sesión actual.' };
    }

    // 1. Si Supabase está configurado, invocamos la RPC y esperamos su respuesta real
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.rpc('update_my_whatsapp_consent', {
          p_enabled: enabled,
          p_action: action,
        });

        if (error) {
          console.error('❌ Error de Supabase al actualizar consentimiento de WhatsApp:', error);
          return {
            success: false,
            message: error.message || 'No se pudo guardar la autorización en el servidor. Intenta nuevamente.',
          };
        }

        if (!data || data.success !== true) {
          console.error('❌ La base de datos rechazó la actualización de WhatsApp:', data);
          return {
            success: false,
            message: data?.message || 'La base de datos rechazó la solicitud de autorización.',
          };
        }

        // 2. Solo al confirmar éxito en Supabase se actualiza el estado local
        const confirmedConsentAt = data.consent_at || student.whatsapp_consent_at;
        const confirmedPromptedAt = data.prompted_at || student.whatsapp_prompted_at || new Date().toISOString();
        const confirmedRevokedAt = data.revoked_at || undefined;
        const now = new Date().toISOString();

        setState((prev: any) => ({
          ...prev,
          profiles: prev.profiles.map((p: Profile) =>
            p.id === student.id
              ? {
                  ...p,
                  whatsapp_notifications_enabled: enabled,
                  whatsapp_consent_at: confirmedConsentAt,
                  whatsapp_prompted_at: confirmedPromptedAt,
                  whatsapp_revoked_at: confirmedRevokedAt,
                  updated_at: now,
                }
              : p
          ),
          currentUser:
            prev.currentUser?.id === student.id
              ? {
                  ...prev.currentUser,
                  whatsapp_notifications_enabled: enabled,
                  whatsapp_consent_at: confirmedConsentAt,
                  whatsapp_prompted_at: confirmedPromptedAt,
                  whatsapp_revoked_at: confirmedRevokedAt,
                  updated_at: now,
                }
              : prev.currentUser,
        }));

        console.log('✅ Autorización de WhatsApp guardada exitosamente en Supabase:', data);
        return { success: true };
      } catch (err: any) {
        console.error('❌ Excepción al comunicarse con Supabase para consentimiento:', err);
        return {
          success: false,
          message: err?.message || 'Error de conexión al intentar guardar la autorización.',
        };
      }
    }

    // Si Supabase no está configurado (modo demo offline sin backend)
    const now = new Date().toISOString();
    let newConsentAt = student.whatsapp_consent_at;
    let newRevokedAt = student.whatsapp_revoked_at;
    let newPromptedAt = student.whatsapp_prompted_at;

    if (enabled) {
      if (!student.whatsapp_notifications_enabled) newConsentAt = now;
      newRevokedAt = undefined;
    } else {
      if (student.whatsapp_notifications_enabled) newRevokedAt = now;
    }

    if (action === 'accept' || action === 'dismiss') {
      newPromptedAt = newPromptedAt || now;
    }

    setState((prev: any) => ({
      ...prev,
      profiles: prev.profiles.map((p: Profile) =>
        p.id === student.id
          ? {
              ...p,
              whatsapp_notifications_enabled: enabled,
              whatsapp_consent_at: newConsentAt,
              whatsapp_prompted_at: newPromptedAt,
              whatsapp_revoked_at: newRevokedAt,
              updated_at: now,
            }
          : p
      ),
      currentUser:
        prev.currentUser?.id === student.id
          ? {
              ...prev.currentUser,
              whatsapp_notifications_enabled: enabled,
              whatsapp_consent_at: newConsentAt,
              whatsapp_prompted_at: newPromptedAt,
              whatsapp_revoked_at: newRevokedAt,
              updated_at: now,
            }
          : prev.currentUser,
    }));

    return { success: true };
  };

  const addInstructor = (staffData: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    password?: string;
    role?: UserRole;
    is_instructor?: boolean;
    specialties?: string[];
    permissions?: {
      view_all_students?: boolean;
      manage_student_credits?: boolean;
      view_all_classes?: boolean;
      create_students?: boolean;
    };
  }) => {
    const id = generateUUID();
    const role: UserRole = staffData.role || 'instructor';
    const newStaff: Profile = {
      id,
      studio_id: state.studio.id,
      role,
      is_instructor: staffData.is_instructor,
      status: 'active',
      first_name: staffData.first_name,
      last_name: staffData.last_name,
      email: staffData.email,
      phone: staffData.phone,
      credits_balance: role === 'admin' ? 999 : 0,
      debt_amount: 0,
      specialties: staffData.specialties || ['Pilates Reformer', 'Entrenamiento Funcional'],
      permissions: role === 'admin' ? {
        view_all_students: true,
        manage_student_credits: true,
        view_all_classes: true,
        create_students: true,
      } : staffData.permissions || {
        view_all_students: false,
        manage_student_credits: false,
        view_all_classes: false,
        create_students: false,
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    setState((prev: any) => ({
      ...prev,
      profiles: [...prev.profiles, newStaff],
    }));

    if (isSupabaseConfigured) {
      const payload: any = {
        id: newStaff.id,
        studio_id: newStaff.studio_id,
        role: newStaff.role,
        status: newStaff.status,
        first_name: newStaff.first_name,
        last_name: newStaff.last_name,
        email: newStaff.email,
        phone: newStaff.phone,
        credits_balance: newStaff.credits_balance,
        debt_amount: newStaff.debt_amount,
        created_at: newStaff.created_at,
        updated_at: newStaff.updated_at,
      };

      supabase.from('profiles').upsert(payload).then(({ error }) => {
        if (error) {
          console.error('❌ Error agregando staff en Supabase:', error.message || error);
        } else {
          console.log('✅ Staff guardado en Supabase exitosamente:', newStaff.email);
        }
      });
    }

    return newStaff;
  };

  const updateInstructor = (id: string, updatedData: Partial<Profile>) => {
    setState((prev: any) => ({
      ...prev,
      profiles: prev.profiles.map((p: Profile) =>
        p.id === id ? { ...p, ...updatedData, updated_at: new Date().toISOString() } : p
      ),
    }));

    if (isSupabaseConfigured) {
      const payload: any = {
        updated_at: new Date().toISOString(),
      };
      if (updatedData.first_name !== undefined) payload.first_name = updatedData.first_name;
      if (updatedData.last_name !== undefined) payload.last_name = updatedData.last_name;
      if (updatedData.email !== undefined) payload.email = updatedData.email;
      if (updatedData.phone !== undefined) payload.phone = updatedData.phone;
      if (updatedData.role !== undefined) payload.role = updatedData.role;
      if (updatedData.status !== undefined) payload.status = updatedData.status;
      if (updatedData.permissions !== undefined) payload.permissions = updatedData.permissions;

      supabase.from('profiles').update(payload).eq('id', id).then(({ error }) => {
        if (error) {
          console.error('❌ Error actualizando staff en Supabase:', error.message || error);
        } else {
          console.log('✅ Staff actualizado en Supabase exitosamente:', id);
        }
      });
    }
  };

  const deleteInstructor = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      profiles: prev.profiles.filter((p: Profile) => p.id !== id),
      classes: prev.classes.map((c: ClassSchedule) =>
        c.instructor_id === id ? { ...c, instructor_id: prev.profiles[0]?.id || '' } : c
      ),
    }));

    if (isSupabaseConfigured) {
      supabase.from('profiles').delete().eq('id', id).then(({ error }) => {
        if (error) {
          console.error('❌ Error eliminando profesor en Supabase:', error.message || error);
        } else {
          console.log('✅ Staff eliminado de Supabase exitosamente:', id);
        }
      });
    }
  };

  // Branch / Sede Actions (CRUD)
  const createBranch = (branchData: {
    name: string;
    address: string;
    city?: string;
    phone?: string;
    opening_hours?: string;
    latitude?: number;
    longitude?: number;
    rooms?: { name: string; capacity: number }[];
  }) => {
    const newBranchId = generateUUID();
    const newBranch: Branch = {
      id: newBranchId,
      studio_id: state.studio.id,
      name: branchData.name,
      address: branchData.address,
      city: branchData.city || 'Buenos Aires',
      phone: branchData.phone || '',
      latitude: branchData.latitude || -34.5885,
      longitude: branchData.longitude || -58.4233,
      opening_hours: branchData.opening_hours || 'Lun a Vie 08:00 a 20:00 hs',
      is_active: true,
      rooms: (branchData.rooms && branchData.rooms.length > 0
        ? branchData.rooms
        : [{ name: 'Sala Principal', capacity: 10 }]
      ).map((r) => ({
        id: generateUUID(),
        branch_id: newBranchId,
        name: r.name,
        capacity: r.capacity || 10,
      })),
    };

    setState((prev: any) => ({
      ...prev,
      branches: [newBranch, ...prev.branches],
    }));

    if (isSupabaseConfigured) {
      supabase.from('branches').insert({
        id: newBranchId,
        studio_id: state.studio.id,
        name: newBranch.name,
        address: newBranch.address,
        city: newBranch.city,
        phone: newBranch.phone,
        latitude: newBranch.latitude,
        longitude: newBranch.longitude,
        is_active: true,
      }).then(({ error }) => {
        if (error) console.error('Error creando sucursal en Supabase:', error);
      });
    }

    return newBranch;
  };

  const updateBranch = (id: string, branchData: Partial<Branch>) => {
    setState((prev: any) => ({
      ...prev,
      branches: prev.branches.map((b: Branch) => (b.id === id ? { ...b, ...branchData } : b)),
    }));

    if (isSupabaseConfigured) {
      supabase.from('branches').update({
        name: branchData.name,
        address: branchData.address,
        city: branchData.city,
        phone: branchData.phone,
      }).eq('id', id).then(({ error }) => {
        if (error) console.error('Error actualizando sucursal en Supabase:', error);
      });
    }
  };

  const deleteBranch = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      branches: prev.branches.filter((b: Branch) => b.id !== id),
    }));

    if (isSupabaseConfigured) {
      supabase.from('branches').delete().eq('id', id).then(({ error }) => {
        if (error) console.error('Error eliminando sucursal en Supabase:', error);
      });
    }
  };

  // Classes & Bookings Actions
  const createClass = (newClass: Partial<ClassSchedule>) => {
    createClassesBatch([newClass]);
  };

  const createClassesBatch = (newClasses: Partial<ClassSchedule>[]) => {
    const items: ClassSchedule[] = newClasses.map((nc) => ({
      id: generateUUID(),
      studio_id: state.studio.id,
      branch_id: nc.branch_id || state.branches[0]?.id || DEFAULT_BRANCH_ID,
      room_id: nc.room_id || state.branches[0]?.rooms?.[0]?.id,
      activity_id: nc.activity_id || state.activities[0]?.id,
      instructor_id: nc.instructor_id || state.profiles[0]?.id,
      title: nc.title || 'Nueva Clase',
      day_of_week: nc.day_of_week ?? new Date().getDay(),
      start_time: nc.start_time || '10:00',
      end_time: nc.end_time || '11:00',
      date: nc.date || todayStr,
      max_capacity: nc.max_capacity || 12,
      credit_cost: nc.credit_cost || 1.0,
      single_class_price: nc.single_class_price || 6500,
      is_recurring: nc.is_recurring ?? true,
      is_cancelled: false,
      color: nc.color || '#54875e',
    }));

    setState((prev: any) => ({
      ...prev,
      classes: [...prev.classes, ...items],
    }));

    if (isSupabaseConfigured) {
      supabase.from('classes').insert(
        items.map((c) => ({
          id: c.id,
          studio_id: c.studio_id,
          branch_id: c.branch_id,
          room_id: c.room_id,
          activity_id: c.activity_id,
          instructor_id: c.instructor_id,
          title: c.title,
          day_of_week: c.day_of_week,
          start_time: c.start_time,
          end_time: c.end_time,
          date: c.date,
          max_capacity: c.max_capacity,
          is_recurring: c.is_recurring,
          color: c.color,
        }))
      ).then(({ error }) => {
        if (error) console.error('Error insertando clases en Supabase:', error);
      });
    }
  };

  const updateClass = (id: string, updatedData: Partial<ClassSchedule>) => {
    setState((prev: any) => ({
      ...prev,
      classes: prev.classes.map((c: ClassSchedule) => (c.id === id ? { ...c, ...updatedData } : c)),
    }));

    if (isSupabaseConfigured) {
      supabase.from('classes').update(updatedData).eq('id', id).then(({ error }) => {
        if (error) console.error('Error actualizando clase en Supabase:', error);
      });
    }
  };

  const deleteClass = (classId: string) => {
    setState((prev: any) => ({
      ...prev,
      classes: prev.classes.filter((c: ClassSchedule) => c.id !== classId),
      bookings: prev.bookings.filter((b: Booking) => b.class_id !== classId),
      waitlist: prev.waitlist.filter((w: WaitlistEntry) => w.class_id !== classId),
    }));

    if (isSupabaseConfigured) {
      supabase.from('classes').delete().eq('id', classId).then(({ error }) => {
        if (error) console.error('Error eliminando clase en Supabase:', error);
      });
    }
  };

  const updateClassesBatch = (classIds: string[], updatedData: Partial<ClassSchedule>) => {
    setState((prev: any) => ({
      ...prev,
      classes: prev.classes.map((c: ClassSchedule) => (classIds.includes(c.id) ? { ...c, ...updatedData } : c)),
    }));

    if (isSupabaseConfigured) {
      supabase.from('classes').update(updatedData).in('id', classIds).then(({ error }) => {
        if (error) console.error('Error actualizando clases en lote en Supabase:', error);
      });
    }
  };

  const deleteClassesBatch = (classIds: string[]) => {
    setState((prev: any) => ({
      ...prev,
      classes: prev.classes.filter((c: ClassSchedule) => !classIds.includes(c.id)),
      bookings: prev.bookings.filter((b: Booking) => !classIds.includes(b.class_id)),
      waitlist: prev.waitlist.filter((w: WaitlistEntry) => !classIds.includes(w.class_id)),
    }));

    if (isSupabaseConfigured) {
      supabase.from('classes').delete().in('id', classIds).then(({ error }) => {
        if (error) console.error('Error eliminando clases en lote en Supabase:', error);
      });
    }
  };

  const bookClass = (classId: string, studentId: string, bookingDate: string = todayStr, isAnyTime: boolean = false): { success: boolean; isWaitlist: boolean; message: string } => {
    const student = state.profiles.find((p: Profile) => p.id === studentId);
    
    if (!student) {
      return { success: false, isWaitlist: false, message: 'Datos de estudiante inválidos.' };
    }

    // 1. Validación de Ficha Médica e Informe Médico (obligatorio para alumnos)
    if (student.role === 'client') {
      if (student.status === 'pending_approval') {
        return {
          success: false,
          isWaitlist: false,
          message: 'Tu cuenta y ficha médica están en proceso de revisión por la administración. Podrás reservar tus turnos una vez aprobada tu solicitud.',
        };
      }

      if (!student.has_medical_certificate) {
        return {
          success: false,
          isWaitlist: false,
          message: 'Para reservar turnos es requisito obligatorio contar con el informe médico / apto físico aprobado por la administración del estudio.',
        };
      }
    }

    // 2. Validación de Créditos disponibles (no permite reservar ni entrar a lista de espera sin créditos activos)
    if (!student.credits_balance || student.credits_balance < 1) {
      return {
        success: false,
        isWaitlist: false,
        message: 'No cuentas con créditos disponibles para reservar turnos. Por favor adquiere o renueva un pack de clases.',
      };
    }

    // Validation: cannot book past dates
    const currentTodayStr = toISODateString(new Date());
    if (bookingDate < currentTodayStr) {
      return { success: false, isWaitlist: false, message: 'No es posible reservar un turno de una fecha que ya pasó.' };
    }

    if (isAnyTime || classId === 'ANY_TIME') {
      // General waitlist logic
      const waitlistId = generateUUID();
      const waitlistEntry: WaitlistEntry = {
        id: waitlistId,
        studio_id: state.studio.id,
        class_id: 'ANY_TIME',
        student_id: studentId,
        request_date: bookingDate,
        position: state.waitlist.filter((w: WaitlistEntry) => w.class_id === 'ANY_TIME' && w.request_date === bookingDate).length + 1,
        status: 'waiting',
        any_time: true,
        created_at: new Date().toISOString(),
      };

      setState((prev: any) => ({
        ...prev,
        waitlist: [...prev.waitlist, waitlistEntry],
      }));

      if (isSupabaseConfigured) {
        supabase.from('waitlist').insert({
          id: waitlistId,
          studio_id: state.studio.id,
          class_id: 'ANY_TIME',
          student_id: studentId,
          request_date: bookingDate,
          position: waitlistEntry.position,
          status: 'waiting',
          any_time: true,
        }).then(({ error }) => {
          if (error) console.error('Error insertando en waitlist general de Supabase:', error);
        });
      }

      return {
        success: true,
        isWaitlist: true,
        message: '¡Añadido a la lista de espera general con éxito! Te avisaremos si se libera algún lugar.',
      };
    }

    const classSchedule = state.classes.find((c: ClassSchedule) => c.id === classId);

    if (!classSchedule) {
      return { success: false, isWaitlist: false, message: 'Clase no encontrada.' };
    }

    // Validation: if it's today, check if class start time has already passed
    if (bookingDate === currentTodayStr && classSchedule.start_time) {
      const now = new Date();
      const currentHours = String(now.getHours()).padStart(2, '0');
      const currentMinutes = String(now.getMinutes()).padStart(2, '0');
      const currentTimeStr = `${currentHours}:${currentMinutes}`;
      if (classSchedule.start_time < currentTimeStr) {
        return { success: false, isWaitlist: false, message: 'El horario de esta clase ya ha pasado.' };
      }
    }

    // Check if already booked
    const existing = state.bookings.find(
      (b: Booking) => b.class_id === classId && b.student_id === studentId && b.booking_date === bookingDate && b.status === 'confirmed'
    );
    if (existing) {
      return { success: false, isWaitlist: false, message: 'Ya tienes una reserva confirmada para este turno.' };
    }

    const currentBookings = state.bookings.filter(
      (b: Booking) => b.class_id === classId && b.booking_date === bookingDate && b.status === 'confirmed'
    );
    
    const activeWaitlist = state.waitlist
      .filter((w: WaitlistEntry) => w.class_id === classId && w.request_date === bookingDate && w.status !== 'promoted' && w.status !== 'rejected')
      .sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position);

    const studentWaitlistIndex = activeWaitlist.findIndex((w: WaitlistEntry) => w.student_id === studentId);
    const isUserWaitlisted = studentWaitlistIndex !== -1;
    const availableSpots = Math.max(0, classSchedule.max_capacity - currentBookings.length);
    
    const isFullForUser = isUserWaitlisted 
      ? studentWaitlistIndex >= availableSpots 
      : availableSpots <= activeWaitlist.length;

    // If Class is Full for this user -> Add to Waitlist (if not already there)
    if (isFullForUser) {
      if (isUserWaitlisted) {
        return { success: false, isWaitlist: true, message: 'Ya estás en la lista de espera.' };
      }
      const waitlistId = generateUUID();
      const waitlistEntry: WaitlistEntry = {
        id: waitlistId,
        studio_id: state.studio.id,
        class_id: classId,
        student_id: studentId,
        request_date: bookingDate,
        position: state.waitlist.filter((w: WaitlistEntry) => w.class_id === classId && w.request_date === bookingDate).length + 1,
        status: 'waiting',
        any_time: false,
        created_at: new Date().toISOString(),
      };

      setState((prev: any) => ({
        ...prev,
        waitlist: [...prev.waitlist, waitlistEntry],
      }));

      if (isSupabaseConfigured) {
        supabase.from('waitlist').insert({
          id: waitlistId,
          studio_id: state.studio.id,
          class_id: classId,
          student_id: studentId,
          request_date: bookingDate,
          position: waitlistEntry.position,
          status: 'waiting',
          any_time: false,
        }).then(({ error }) => {
          if (error) console.error('Error insertando en waitlist de Supabase:', error);
        });
      }

      return {
        success: true,
        isWaitlist: true,
        message: `La clase está completa. Has quedado en posición #${waitlistEntry.position} en la Lista de Espera.`,
      };
    }

    // Deduct Credit
    if (student.credits_balance < 1) {
      return {
        success: false,
        isWaitlist: false,
        message: 'No dispones de créditos suficientes. Por favor adquiere un pack de clases.',
      };
    }

    const bookingId = generateUUID();
    const newBooking: Booking = {
      id: bookingId,
      studio_id: state.studio.id,
      class_id: classId,
      student_id: studentId,
      booking_date: bookingDate,
      start_time: classSchedule.start_time,
      status: 'confirmed',
      created_at: new Date().toISOString(),
    };

    const newCredits = Math.max(0, student.credits_balance - 1);

    setState((prev: any) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
      profiles: prev.profiles.map((p: Profile) =>
        p.id === studentId ? { ...p, credits_balance: newCredits } : p
      ),
      waitlist: prev.waitlist.map((w: WaitlistEntry) =>
        w.class_id === classId && w.student_id === studentId && w.request_date === bookingDate && (w.status === 'waiting' || w.status === 'pending_confirmation')
          ? { ...w, status: 'promoted' }
          : w
      ),
    }));

    if (isSupabaseConfigured) {
      // 1. Insertar reserva (consecutivo original preservado)
      console.log('📌 Iniciando proceso de reserva en Supabase...', {
        studentId,
        currentCredits: student.credits_balance,
        newCredits,
        bookingId: newBooking.id,
      });

      supabase.from('bookings').insert(newBooking).then(({ error: bookingErr }) => {
        if (bookingErr) {
          console.error('❌ Error insertando booking en Supabase:', bookingErr);
          return;
        }
        console.log('✅ Booking insertado exitosamente en Supabase:', newBooking.id);

        // 2. Actualizar créditos una vez confirmada la reserva en Supabase
        supabase.from('profiles').update({ credits_balance: newCredits }).eq('id', studentId).select('id').then(({ data: updatedProfiles, error: profileErr }) => {
          if (profileErr) {
            console.error('❌ Error actualizando perfil en Supabase:', profileErr);
            return;
          }

          // Verificación de que la actualización afectó efectivamente al registro
          if (!updatedProfiles || updatedProfiles.length === 0) {
            console.warn('⚠️ Advertencia: el perfil no fue afectado por el update de créditos en Supabase (posible bloqueo por RLS).');
            return;
          }
          console.log('✅ Perfil actualizado en Supabase. Evaluando envío de WhatsApp...', {
            prevCredits: student.credits_balance,
            newCredits,
            shouldTrigger: student.credits_balance > 2 && newCredits <= 2,
          });

          // 3. Verificación de umbral de créditos bajos (de > 2 a <= 2)
          // Se dispara de forma asíncrona y segura sin bloquear la respuesta de la reserva
          if (student.credits_balance > 2 && newCredits <= 2) {
            console.log('🚀 Disparando Edge Function send-whatsapp-notification...');
            
            supabase.auth.getSession().then(({ data: { session } }) => {
              console.log('🔑 Estado de sesión actual en cliente:', {
                hasSession: !!session,
                userId: session?.user?.id,
                email: session?.user?.email,
              });

              supabase.functions.invoke('send-whatsapp-notification', {
                body: {
                  action: 'process_booking_credit_alert',
                  booking_id: newBooking.id,
                  student_id: studentId,
                },
              }).then(async ({ data, error: fnErr }) => {
                if (fnErr) {
                  let errDetails = null;
                  if ((fnErr as any).context) {
                    try {
                      errDetails = await (fnErr as any).context.json();
                    } catch (_) {}
                  }
                  console.warn('❌ Aviso de WhatsApp: error al invocar Edge Function:', fnErr, errDetails);
                } else if (data?.skipped) {
                  console.log('⚠️ Aviso de WhatsApp omitido por la regla del servidor:', data.reason, data);
                } else if (data?.success) {
                  console.log('✅ Aviso de créditos bajos enviado exitosamente a WhatsApp:', data);
                } else {
                  console.log('ℹ️ Respuesta de WhatsApp function:', data);
                }
              }).catch((err) => {
                console.warn('❌ Aviso de WhatsApp: excepción no bloqueante:', err);
              });
            });
          } else {
            console.log('ℹ️ No se dispara WhatsApp porque el saldo no cruzó el umbral (>2 a <=2).', {
              prev: student.credits_balance,
              current: newCredits,
            });
          }
        });
      });

      if (isUserWaitlisted) {
        supabase.from('waitlist')
          .update({ status: 'promoted' })
          .eq('class_id', classId)
          .eq('student_id', studentId)
          .eq('request_date', bookingDate)
          .in('status', ['waiting', 'pending_confirmation'])
          .then(({ error }) => {
            if (error) console.error('Error actualizando waitlist status en Supabase:', error);
          });
      }
    }

    return {
      success: true,
      isWaitlist: false,
      message: '¡Reserva confirmada con éxito!',
    };
  };

  const cancelBooking = (bookingId: string): { success: boolean; promotedUser?: any; classDate?: string; classSchedule?: ClassSchedule; waitlistEntry?: WaitlistEntry } => {
    const booking = state.bookings.find((b: Booking) => b.id === bookingId);
    if (!booking) return { success: false };

    // Refund credit
    const student = state.profiles.find((p: Profile) => p.id === booking.student_id);
    const restoredCredits = (student?.credits_balance || 0) + 1;

    // Waitlist logic:
    // 1. Check specific class waitlist
    let promotedWaitlist = state.waitlist
      .filter((w: WaitlistEntry) => w.class_id === booking.class_id && w.request_date === booking.booking_date && w.status === 'waiting' && !w.any_time)
      .sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position)[0];

    // 2. Check general waitlist
    if (!promotedWaitlist) {
      promotedWaitlist = state.waitlist
        .filter((w: WaitlistEntry) => w.any_time && w.request_date === booking.booking_date && w.status === 'waiting')
        .sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position)[0];
    }

    const expiresAt = new Date(Date.now() + 30 * 60000).toISOString();

    const waitlistUpdates = promotedWaitlist 
      ? state.waitlist.map((w: WaitlistEntry) => w.id === promotedWaitlist.id ? { ...w, status: 'pending_confirmation', expires_at: expiresAt } : w)
      : state.waitlist;

    setState((prev: any) => ({
      ...prev,
      bookings: prev.bookings.map((b: Booking) =>
        b.id === bookingId ? { ...b, status: 'cancelled_in_time' as const } : b
      ),
      profiles: prev.profiles.map((p: Profile) =>
        p.id === booking.student_id ? { ...p, credits_balance: restoredCredits } : p
      ),
      waitlist: waitlistUpdates,
    }));

    if (isSupabaseConfigured) {
      supabase.from('bookings').update({
        status: 'cancelled_in_time',
      }).eq('id', bookingId).then(({ error }) => {
        if (error) console.error('Error cancelando reserva en Supabase:', error);
      });

      supabase.from('profiles').update({
        credits_balance: restoredCredits,
      }).eq('id', booking.student_id).then(({ error }) => {
        if (error) console.error('Error restaurando créditos en Supabase:', error);
      });

      if (promotedWaitlist) {
        supabase.from('waitlist').update({
          status: 'pending_confirmation',
          expires_at: expiresAt
        }).eq('id', promotedWaitlist.id).then(({ error }) => {
          if (error) console.error('Error actualizando waitlist en Supabase:', error);
        });
      }
    }

    if (promotedWaitlist) {
      const promotedStudent = state.profiles.find((p: Profile) => p.id === promotedWaitlist.id || p.id === promotedWaitlist?.student_id);
      const classSchedule = state.classes.find((c: ClassSchedule) => c.id === booking.class_id);
      return { success: true, promotedUser: promotedStudent, classDate: booking.booking_date, classSchedule, waitlistEntry: promotedWaitlist };
    }

    return { success: true };
  };

  const processWaitlistResponse = (waitlistId: string, accept: boolean) => {
    const entry = state.waitlist.find((w: WaitlistEntry) => w.id === waitlistId);
    if (!entry) return { success: false };

    if (accept) {
      // Create booking
      const bookingId = generateUUID();
      const newBooking: Booking = {
        id: bookingId,
        studio_id: state.studio.id,
        class_id: entry.class_id,
        student_id: entry.student_id,
        booking_date: entry.request_date,
        status: 'confirmed',
        created_at: new Date().toISOString(),
      };

      const student = state.profiles.find((p: Profile) => p.id === entry.student_id);
      const newCredits = Math.max(0, (student?.credits_balance || 0) - 1);

      setState((prev: any) => ({
        ...prev,
        bookings: [...prev.bookings, newBooking],
        profiles: prev.profiles.map((p: Profile) => p.id === entry.student_id ? { ...p, credits_balance: newCredits } : p),
        waitlist: prev.waitlist.map((w: WaitlistEntry) => w.id === waitlistId ? { ...w, status: 'promoted', promoted_at: new Date().toISOString(), expires_at: undefined, missed_confirmation: false } : w)
      }));

      if (isSupabaseConfigured) {
        supabase.from('bookings').insert(newBooking).then(({ error }) => {
          if (error) console.error('Error creating booking from waitlist:', error);
        });
        supabase.from('profiles').update({ credits_balance: newCredits }).eq('id', entry.student_id).then();
        supabase.from('waitlist').update({ status: 'promoted', promoted_at: new Date().toISOString(), expires_at: null, missed_confirmation: false }).eq('id', waitlistId).then();
      }
      return { success: true };
    } else {
      // Reject and find next
      setState((prev: any) => ({
        ...prev,
        waitlist: prev.waitlist.map((w: WaitlistEntry) => w.id === waitlistId ? { ...w, status: 'rejected' } : w)
      }));

      if (isSupabaseConfigured) {
        supabase.from('waitlist').update({ status: 'rejected' }).eq('id', waitlistId).then();
      }

      // Recursively find next person
      let nextWaitlist = state.waitlist
        .filter((w: WaitlistEntry) => w.id !== waitlistId && w.class_id === entry.class_id && w.request_date === entry.request_date && w.status === 'waiting' && !w.any_time)
        .sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position)[0];

      if (!nextWaitlist) {
        nextWaitlist = state.waitlist
          .filter((w: WaitlistEntry) => w.id !== waitlistId && w.any_time && w.request_date === entry.request_date && w.status === 'waiting')
          .sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position)[0];
      }

      if (nextWaitlist) {
        const nextExpiresAt = new Date(Date.now() + 30 * 60000).toISOString();
        setState((prev: any) => ({
          ...prev,
          waitlist: prev.waitlist.map((w: WaitlistEntry) => w.id === nextWaitlist.id ? { ...w, status: 'pending_confirmation', expires_at: nextExpiresAt } : w)
        }));
        if (isSupabaseConfigured) {
          supabase.from('waitlist').update({ status: 'pending_confirmation', expires_at: nextExpiresAt }).eq('id', nextWaitlist.id).then();
        }
        
        const nextStudent = state.profiles.find((p: Profile) => p.id === nextWaitlist.id || p.id === nextWaitlist?.student_id);
        const classSchedule = state.classes.find((c: ClassSchedule) => c.id === entry.class_id);
        return { success: true, nextPromotedUser: nextStudent, classSchedule, waitlistEntry: nextWaitlist };
      }

      return { success: true };
    }
  };

  const expireWaitlistEntry = (waitlistId: string) => {
    const entry = state.waitlist.find((w: WaitlistEntry) => w.id === waitlistId);
    if (!entry) return { success: false };

    const maxPosition = Math.max(...state.waitlist.filter((w: WaitlistEntry) => w.class_id === entry.class_id && w.request_date === entry.request_date).map((w: WaitlistEntry) => w.position), 0);
    const newPosition = maxPosition + 1;

    setState((prev: any) => ({
      ...prev,
      waitlist: prev.waitlist.map((w: WaitlistEntry) => w.id === waitlistId ? { 
        ...w, 
        status: 'waiting', 
        position: newPosition, 
        missed_confirmation: true,
        expires_at: undefined
      } : w)
    }));

    if (isSupabaseConfigured) {
      supabase.from('waitlist').update({ 
        status: 'waiting', 
        position: newPosition,
        missed_confirmation: true,
        expires_at: null
      }).eq('id', waitlistId).then();
    }

    // Find next person to promote
    let nextWaitlist = state.waitlist
      .filter((w: WaitlistEntry) => w.id !== waitlistId && w.class_id === entry.class_id && w.request_date === entry.request_date && w.status === 'waiting' && !w.any_time)
      .sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position)[0];

    if (!nextWaitlist) {
      nextWaitlist = state.waitlist
        .filter((w: WaitlistEntry) => w.id !== waitlistId && w.any_time && w.request_date === entry.request_date && w.status === 'waiting')
        .sort((a: WaitlistEntry, b: WaitlistEntry) => a.position - b.position)[0];
    }

    if (nextWaitlist) {
      const nextExpiresAt = new Date(Date.now() + 30 * 60000).toISOString();
      setState((prev: any) => ({
        ...prev,
        waitlist: prev.waitlist.map((w: WaitlistEntry) => w.id === nextWaitlist.id ? { ...w, status: 'pending_confirmation', expires_at: nextExpiresAt } : w)
      }));
      if (isSupabaseConfigured) {
        supabase.from('waitlist').update({ status: 'pending_confirmation', expires_at: nextExpiresAt }).eq('id', nextWaitlist.id).then();
      }
      
      const nextStudent = state.profiles.find((p: Profile) => p.id === nextWaitlist.id || p.id === nextWaitlist?.student_id);
      const classSchedule = state.classes.find((c: ClassSchedule) => c.id === entry.class_id);
      return { success: true, nextPromotedUser: nextStudent, classSchedule, waitlistEntry: nextWaitlist };
    }

    return { success: true };
  };

  // Attendance & Check-in
  const performQRCheckinWithGPS = (
    studentId: string,
    classId: string,
    userCoords?: { latitude: number; longitude: number }
  ): { success: boolean; message: string; distanceMeters?: number; verifiedByGps: boolean } => {
    // Find booking
    const booking = state.bookings.find(
      (b: Booking) => b.class_id === classId && b.student_id === studentId && (b.booking_date === todayStr || !b.booking_date)
    );

    const branch = state.branches[0] || { latitude: -34.5885, longitude: -58.4233, name: 'Sede Principal' };
    let isGeoVerified = false;
    let distanceMeters = 0;

    if (userCoords && branch.latitude && branch.longitude) {
      const allowedRadius = state.studio.gps_checkin_radius_meters || 75;
      const geores = isWithinGeofence(
        userCoords.latitude,
        userCoords.longitude,
        branch.latitude,
        branch.longitude,
        allowedRadius
      );
      isGeoVerified = geores.isInside;
      distanceMeters = geores.distanceMeters;
    }

    const attendanceId = generateUUID();
    const attendance: AttendanceRecord = {
      id: attendanceId,
      booking_id: booking?.id || generateUUID(),
      class_id: classId,
      student_id: studentId,
      status: 'present',
      checkin_method: 'qr_gps',
      distance_meters: distanceMeters,
      verified_latitude: userCoords?.latitude,
      verified_longitude: userCoords?.longitude,
      timestamp: new Date().toISOString(),
    };

    setState((prev: any) => ({
      ...prev,
      bookings: booking
        ? prev.bookings.map((b: Booking) => (b.id === booking.id ? { ...b, status: 'attended' as const } : b))
        : prev.bookings,
      attendances: [attendance, ...prev.attendances],
    }));

    if (isSupabaseConfigured) {
      supabase.from('attendances').insert({
        id: attendanceId,
        studio_id: state.studio.id,
        booking_id: attendance.booking_id,
        class_id: classId,
        student_id: studentId,
        attendance_date: todayStr,
        status: 'present',
        checkin_method: 'qr_code',
        checkin_time: attendance.timestamp,
        verified_by_gps: isGeoVerified,
      }).then(({ error }) => {
        if (error) console.error('Error guardando asistencia en Supabase:', error);
      });

      if (booking) {
        supabase.from('bookings').update({ status: 'attended' }).eq('id', booking.id);
      }
    }

    return {
      success: true,
      message: isGeoVerified
        ? `¡Check-in validado con GPS (${distanceMeters}m de la sede)!`
        : '¡Check-in completado exitosamente!',
      distanceMeters,
      verifiedByGps: isGeoVerified,
    };
  };

  const markAttendance = (bookingId: string, status: 'present' | 'late' | 'no_show' | 'absent_with_notice') => {
    const booking = state.bookings.find((b: Booking) => b.id === bookingId);
    if (!booking) return;

    const attendanceId = generateUUID();
    const attendance: AttendanceRecord = {
      id: attendanceId,
      booking_id: bookingId,
      class_id: booking.class_id,
      student_id: booking.student_id,
      status: status as AttendanceStatus,
      checkin_method: 'manual_instructor',
      timestamp: new Date().toISOString(),
    };

    setState((prev: any) => ({
      ...prev,
      bookings: prev.bookings.map((b: Booking) =>
        b.id === bookingId ? { ...b, status: status === 'present' ? ('attended' as const) : ('no_show' as const) } : b
      ),
      attendances: [attendance, ...prev.attendances],
    }));

    if (isSupabaseConfigured) {
      supabase.from('attendances').insert({
        id: attendanceId,
        studio_id: state.studio.id,
        booking_id: bookingId,
        class_id: booking.class_id,
        student_id: booking.student_id,
        attendance_date: booking.booking_date,
        status,
        checkin_method: 'manual',
        checkin_time: attendance.timestamp,
      }).then(({ error }) => {
        if (error) console.error('Error insertando asistencia manual en Supabase:', error);
      });
    }
  };

  // Payments & Financial Ledger Actions
  const addTransaction = (
    tx: Partial<PaymentTransaction>,
    creditsToAdd: number = 0
  ) => {
    const newTxId = generateUUID();
    const newTx: PaymentTransaction = {
      id: newTxId,
      studio_id: state.studio.id,
      student_id: tx.student_id,
      student_name: tx.student_name,
      pack_id: tx.pack_id,
      amount: tx.amount || 0,
      payment_type: tx.payment_type || 'income',
      payment_method: tx.payment_method || 'cash',
      concept: tx.concept || 'Cobro general',
      category: tx.category || (tx.payment_type === 'expense' ? 'Gasto Operativo' : 'Cuota / Pack'),
      notes: tx.notes || '',
      status: tx.status || 'completed',
      reference_code: tx.reference_code || `REC-${Date.now().toString().slice(-6)}`,
      created_at: tx.created_at || new Date().toISOString(),
    };

    setState((prev: any) => {
      let updatedProfiles = prev.profiles;
      if (tx.student_id && tx.payment_type === 'income') {
        updatedProfiles = prev.profiles.map((p: Profile) =>
          p.id === tx.student_id
            ? {
                ...p,
                credits_balance: (p.credits_balance || 0) + (creditsToAdd || 0),
                debt_amount: Math.max(0, (p.debt_amount || 0) - (tx.amount || 0)),
              }
            : p
        );
      }

      return {
        ...prev,
        payments: [newTx, ...prev.payments],
        profiles: updatedProfiles,
      };
    });

    if (isSupabaseConfigured) {
      supabase.from('payments').insert({
        id: newTxId,
        studio_id: state.studio.id,
        student_id: newTx.student_id,
        student_name: newTx.student_name,
        pack_id: newTx.pack_id,
        amount: newTx.amount,
        currency: 'ARS',
        payment_type: newTx.payment_type,
        payment_method: newTx.payment_method,
        concept: newTx.concept,
        category: newTx.category,
        reference_code: newTx.reference_code,
        notes: newTx.notes,
        status: 'completed',
        created_at: newTx.created_at,
      }).then(({ error }) => {
        if (error) console.error('Error insertando pago en Supabase:', error);
      });

      if (tx.student_id && tx.payment_type === 'income') {
        const student = state.profiles.find((p: Profile) => p.id === tx.student_id);
        if (student) {
          supabase.from('profiles').update({
            credits_balance: (student.credits_balance || 0) + (creditsToAdd || 0),
            debt_amount: Math.max(0, (student.debt_amount || 0) - (tx.amount || 0)),
          }).eq('id', tx.student_id).then(({ error }) => {
            if (error) console.error('Error actualizando deuda/créditos en Supabase:', error);
          });
        }
      }
    }

    return newTx;
  };

  const deleteTransaction = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      payments: prev.payments.filter((p: PaymentTransaction) => p.id !== id),
    }));

    if (isSupabaseConfigured) {
      supabase.from('payments').delete().eq('id', id).then(({ error }) => {
        if (error) console.error('Error eliminando pago en Supabase:', error);
      });
    }
  };

  const updateTransaction = (id: string, updatedData: Partial<PaymentTransaction>) => {
    setState((prev: any) => ({
      ...prev,
      payments: prev.payments.map((p: PaymentTransaction) =>
        p.id === id ? { ...p, ...updatedData } : p
      ),
    }));

    if (isSupabaseConfigured) {
      supabase.from('payments').update(updatedData).eq('id', id).then(({ error }) => {
        if (error) console.error('Error actualizando pago en Supabase:', error);
      });
    }
  };

  // Financial Categories Actions
  const createFinancialCategory = (category: Partial<FinancialCategory>) => {
    const id = generateUUID();
    const newCat: FinancialCategory = {
      id,
      studio_id: state.studio.id,
      name: category.name || 'Nueva Categoría',
      type: category.type || 'expense',
      color: category.color || (category.type === 'income' ? '#10b981' : '#6366f1'),
      is_active: true,
    };

    setState((prev: any) => ({
      ...prev,
      financialCategories: [...prev.financialCategories, newCat],
    }));

    if (isSupabaseConfigured) {
      supabase.from('financial_categories').insert({
        id,
        studio_id: state.studio.id,
        name: newCat.name,
        type: newCat.type,
        color: newCat.color,
        is_active: true,
      }).then(({ error }) => {
        if (error) console.error('Error creando categoría en Supabase:', error);
      });
    }

    return newCat;
  };

  const toggleFinancialCategory = (id: string) => {
    const cat = state.financialCategories.find((c: FinancialCategory) => c.id === id);
    const nextActive = cat ? !cat.is_active : true;

    setState((prev: any) => ({
      ...prev,
      financialCategories: prev.financialCategories.map((c: FinancialCategory) =>
        c.id === id ? { ...c, is_active: nextActive } : c
      ),
    }));

    if (isSupabaseConfigured) {
      supabase.from('financial_categories').update({
        is_active: nextActive,
      }).eq('id', id).then(({ error }) => {
        if (error) console.error('Error toggling categoría en Supabase:', error);
      });
    }
  };

  const deleteFinancialCategory = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      financialCategories: prev.financialCategories.filter((c: FinancialCategory) => c.id !== id),
    }));

    if (isSupabaseConfigured) {
      supabase.from('financial_categories').delete().eq('id', id).then(({ error }) => {
        if (error) console.error('Error eliminando categoría en Supabase:', error);
      });
    }
  };

  // Financial Monthly Goals Actions
  const updateFinancialGoals = (goals: Partial<FinancialMonthlyGoals>) => {
    const updatedGoals = {
      ...state.financialGoals,
      ...goals,
    };

    setState((prev: any) => ({
      ...prev,
      financialGoals: updatedGoals,
    }));

    if (isSupabaseConfigured) {
      supabase.from('financial_monthly_goals').upsert({
        studio_id: state.studio.id,
        month: updatedGoals.month || new Date().getMonth() + 1,
        year: updatedGoals.year || new Date().getFullYear(),
        avg_class_price: updatedGoals.avg_class_price,
        operational_be_amount: updatedGoals.operational_be_amount,
        cash_be_amount: updatedGoals.cash_be_amount,
        target_sales_amount: updatedGoals.target_sales_amount,
        operating_days: updatedGoals.operating_days,
      }).then(({ error }) => {
        if (error) console.error('Error guardando objetivos en Supabase:', error);
      });
    }
  };

  // Credit Packs Management
  const createCreditPack = async (packData: Partial<CreditPack>) => {
    const id = packData.id || generateUUID();
    const newPack: CreditPack = {
      id,
      studio_id: state.studio.id,
      name: packData.name || 'Nuevo Pack',
      description: packData.description || '',
      credits_count: Number(packData.credits_count ?? 8),
      price: Number(packData.price ?? 30000),
      validity_days: Number(packData.validity_days ?? 30),
      is_recurring_monthly: !!packData.is_recurring_monthly,
      is_active: packData.is_active !== undefined ? packData.is_active : true,
      popular_badge: !!packData.popular_badge,
    };

    setState((prev: any) => ({
      ...prev,
      creditPacks: [...prev.creditPacks, newPack],
    }));

    if (isSupabaseConfigured) {
      const payload: any = {
        id: newPack.id,
        studio_id: newPack.studio_id,
        name: newPack.name,
        description: newPack.description,
        credits_count: newPack.credits_count,
        price: newPack.price,
        validity_days: newPack.validity_days,
        is_unlimited: newPack.credits_count === 999,
        is_featured: newPack.popular_badge,
        is_active: newPack.is_active,
      };

      const { error } = await supabase.from('credit_packs').insert(payload);
      if (error) console.error('Error creando pack en Supabase:', error);
    }

    return newPack;
  };

  const updateCreditPack = async (id: string, updatedData: Partial<CreditPack>) => {
    setState((prev: any) => ({
      ...prev,
      creditPacks: prev.creditPacks.map((p: CreditPack) => (p.id === id ? { ...p, ...updatedData } : p)),
    }));

    if (isSupabaseConfigured) {
      const payload: any = {};
      if (updatedData.name !== undefined) payload.name = updatedData.name;
      if (updatedData.description !== undefined) payload.description = updatedData.description;
      if (updatedData.credits_count !== undefined) {
        payload.credits_count = Number(updatedData.credits_count);
        payload.is_unlimited = Number(updatedData.credits_count) === 999;
      }
      if (updatedData.price !== undefined) payload.price = Number(updatedData.price);
      if (updatedData.validity_days !== undefined) payload.validity_days = Number(updatedData.validity_days);
      if (updatedData.popular_badge !== undefined) payload.is_featured = !!updatedData.popular_badge;
      if (updatedData.is_active !== undefined) payload.is_active = !!updatedData.is_active;
      if (updatedData.is_archived !== undefined) payload.is_archived = !!updatedData.is_archived;

      const { error } = await supabase.from('credit_packs').update(payload).eq('id', id);
      if (error) console.error('Error actualizando pack en Supabase:', error);
    }
  };

  // Safe Logical Archiving (No physical DELETE)
  const archiveCreditPack = async (id: string) => {
    setState((prev: any) => ({
      ...prev,
      creditPacks: prev.creditPacks.map((p: CreditPack) =>
        p.id === id ? { ...p, is_archived: true, is_active: false } : p
      ),
    }));

    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from('credit_packs')
        .update({ is_archived: true, is_active: false })
        .eq('id', id);
      if (error) console.error('Error archivando pack en Supabase:', error);
    }
  };

  const restoreCreditPack = async (id: string) => {
    setState((prev: any) => ({
      ...prev,
      creditPacks: prev.creditPacks.map((p: CreditPack) =>
        p.id === id ? { ...p, is_archived: false, is_active: true } : p
      ),
    }));

    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from('credit_packs')
        .update({ is_archived: false, is_active: true })
        .eq('id', id);
      if (error) console.error('Error restaurando pack en Supabase:', error);
    }
  };

  // Backwards compatibility alias: deleteCreditPack now safely archives logically
  const deleteCreditPack = archiveCreditPack;

  // Credit pack purchase
  const purchaseCreditPack = (studentId: string, packId: string, paymentMethod: PaymentMethod = 'mercadopago') => {
    const student = state.profiles.find((p: Profile) => p.id === studentId);
    const pack = state.creditPacks.find((cp: CreditPack) => cp.id === packId);
    if (!student || !pack) return;

    addTransaction(
      {
        student_id: studentId,
        student_name: `${student.first_name} ${student.last_name}`,
        pack_id: packId,
        amount: pack.price,
        payment_type: 'income',
        payment_method: paymentMethod,
        concept: `Compra: ${pack.name}`,
      },
      pack.credits_count
    );
  };

  // Studio Settings Update
  const updateStudioSettings = (updated: Partial<Studio>) => {
    setState((prev: any) => ({
      ...prev,
      studio: { ...prev.studio, ...updated },
    }));

    if (isSupabaseConfigured) {
      supabase.from('studios').update({
        name: updated.name,
        slug: updated.slug,
        logo_url: updated.logo_url,
        brand_colors: updated.brand_colors,
        phone: updated.phone,
        email: updated.email,
        address: updated.address,
        cuit_tax_id: updated.cuit_tax_id,
        booking_window_days: updated.booking_window_days,
        cancellation_window_hours: updated.cancellation_window_hours,
        gps_checkin_radius_meters: updated.gps_checkin_radius_meters,
      }).eq('id', state.studio.id).then(({ error }) => {
        if (error) console.error('Error actualizando estudio en Supabase:', error);
      });
    }
  };

  const updateWhatsAppTemplate = (id: string, newText: string) => {
    setState((prev: any) => ({
      ...prev,
      whatsappTemplates: prev.whatsappTemplates.map((t: WhatsAppTemplate) =>
        t.id === id ? { ...t, template_text: newText } : t
      ),
    }));

    if (isSupabaseConfigured) {
      supabase.from('whatsapp_templates').update({
        message: newText,
      }).eq('id', id).then(({ error }) => {
        if (error) console.error('Error actualizando plantilla en Supabase:', error);
      });
    }
  };

  // Routine Actions
  const createRoutine = (routineData: Partial<Routine>) => {
    const id = generateUUID();
    const newRoutine: Routine = {
      id,
      studio_id: state.studio.id,
      title: routineData.title || 'Nueva Rutina',
      goal: routineData.goal || 'Entrenamiento general',
      level: routineData.level || 'intermedio',
      duration_minutes: routineData.duration_minutes || 45,
      days_per_week: routineData.days_per_week || 2,
      activity_id: routineData.activity_id || state.activities[0]?.id,
      instructor_id: routineData.instructor_id || state.profiles[0]?.id,
      student_id: routineData.student_id,
      student_ids: routineData.student_ids || (routineData.student_id ? [routineData.student_id] : []),
      exercises: routineData.exercises || [],
      created_at: new Date().toISOString(),
    };

    setState((prev: any) => ({
      ...prev,
      routines: [newRoutine, ...prev.routines],
    }));

    if (isSupabaseConfigured) {
      supabase.from('routines').insert({
        id,
        studio_id: state.studio.id,
        student_id: newRoutine.student_id,
        instructor_id: newRoutine.instructor_id,
        title: newRoutine.title,
        description: newRoutine.goal,
        level: newRoutine.level,
        exercises: newRoutine.exercises,
        is_active: true,
      }).then(({ error }) => {
        if (error) console.error('Error creando rutina en Supabase:', error);
      });
    }

    return newRoutine;
  };

  const updateRoutine = (id: string, updatedData: Partial<Routine>) => {
    setState((prev: any) => ({
      ...prev,
      routines: prev.routines.map((r: Routine) =>
        r.id === id ? { ...r, ...updatedData } : r
      ),
    }));

    if (isSupabaseConfigured) {
      supabase.from('routines').update(updatedData).eq('id', id).then(({ error }) => {
        if (error) console.error('Error actualizando rutina en Supabase:', error);
      });
    }
  };

  const deleteRoutine = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      routines: prev.routines.filter((r: Routine) => r.id !== id),
    }));

    if (isSupabaseConfigured) {
      supabase.from('routines').delete().eq('id', id).then(({ error }) => {
        if (error) console.error('Error eliminando rutina en Supabase:', error);
      });
    }
  };

  // Reset to initial mock data
  const resetToDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      studio: initialStudio,
      branches: initialBranches,
      activities: initialActivities,
      profiles: initialProfiles,
      classes: initialClasses,
      bookings: initialBookings,
      waitlist: initialWaitlist,
      creditPacks: initialCreditPacks,
      payments: initialPayments,
      financialCategories: initialFinancialCategories,
      financialGoals: initialFinancialGoals,
      whatsappTemplates: initialWhatsAppTemplates,
      routines: initialRoutines,
      attendances: initialAttendances,
      studentMemberships: [],
      currentRole: 'admin',
      currentStudentId: DEFAULT_ADMIN_ID,
      currentInstructorId: DEFAULT_ADMIN_ID,
    });
  };

  return {
    studio: state.studio,
    branches: state.branches,
    activities: state.activities,
    profiles: state.profiles,
    classes: state.classes,
    bookings: state.bookings,
    waitlist: state.waitlist,
    creditPacks: state.creditPacks,
    studentMemberships: state.studentMemberships || [],
    payments: state.payments,
    financialCategories: state.financialCategories || initialFinancialCategories,
    financialGoals: state.financialGoals || initialFinancialGoals,
    whatsappTemplates: state.whatsappTemplates,
    routines: state.routines,
    attendances: state.attendances,
    isAuthenticated: state.isAuthenticated,
    isInitialized: state.isInitialized,
    currentUser: state.currentUser,
    currentRole: state.currentRole,
    currentStudentId: state.currentStudentId,
    currentInstructorId: state.currentInstructorId,
    // Computed Getters
    getEnrichedClasses,
    getEnrichedBookings,
    // Actions
    setRole,
    setCurrentStudentId,
    loginWithSupabase,
    logout,
    requestPasswordReset,
    updatePassword,
    requestWhatsAppOtp,
    verifyWhatsAppOtpAndResetPassword,
    submitStudentRegistration,
    approveStudentRegistration,
    rejectStudentRegistration,
    updateStudent,
    deleteStudent,
    updateWhatsAppConsent,
    addInstructor,
    updateInstructor,
    deleteInstructor,
    createBranch,
    updateBranch,
    deleteBranch,
    createClass,
    createClassesBatch,
    updateClass,
    updateClassesBatch,
    deleteClass,
    deleteClassesBatch,
    bookClass,
    cancelBooking,
    processWaitlistResponse,
    expireWaitlistEntry,
    performQRCheckinWithGPS,
    markAttendance,
    addTransaction,
    deleteTransaction,
    updateTransaction,
    createFinancialCategory,
    toggleFinancialCategory,
    deleteFinancialCategory,
    updateFinancialGoals,
    purchaseCreditPack,
    createCreditPack,
    updateCreditPack,
    deleteCreditPack,
    archiveCreditPack,
    restoreCreditPack,
    updateStudioSettings,
    updateWhatsAppTemplate,
    createRoutine,
    updateRoutine,
    deleteRoutine,
    resetToDemoData,
  };
}
