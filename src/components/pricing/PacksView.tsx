import React, { useState } from 'react';
import {
  Ticket,
  Plus,
  Check,
  Zap,
  Sparkles,
  Clock,
  Edit2,
  Archive,
  ArchiveRestore,
  Eye,
  EyeOff,
  X,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useStudioStore } from '../../store/studioStore';
import { CreditPack } from '../../types';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const PacksView: React.FC = () => {
  const {
    creditPacks,
    createCreditPack,
    updateCreditPack,
    archiveCreditPack,
    restoreCreditPack,
  } = useStudioStore();

  const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPack, setEditingPack] = useState<CreditPack | null>(null);

  // Archive confirmation dialog state
  const [packToArchive, setPackToArchive] = useState<CreditPack | null>(null);
  const [packToRestore, setPackToRestore] = useState<CreditPack | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creditsCount, setCreditsCount] = useState<number>(8);
  const [price, setPrice] = useState<number | string>(32000);
  const [validityDays, setValidityDays] = useState<number>(30);
  const [isPopular, setIsPopular] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [isRecurring, setIsRecurring] = useState(false);
  const [saving, setSaving] = useState(false);

  const sortByCreditsAsc = (a: CreditPack, b: CreditPack) =>
    Number(a.credits_count ?? 0) - Number(b.credits_count ?? 0);

  const activePacks = creditPacks.filter((p) => !p.is_archived).sort(sortByCreditsAsc);
  const archivedPacks = creditPacks.filter((p) => !!p.is_archived).sort(sortByCreditsAsc);

  const openCreateModal = () => {
    setEditingPack(null);
    setName('');
    setDescription('');
    setCreditsCount(8);
    setPrice(32000);
    setValidityDays(30);
    setIsPopular(false);
    setIsActive(true);
    setIsRecurring(false);
    setIsModalOpen(true);
  };

  const openEditModal = (pack: CreditPack) => {
    setEditingPack(pack);
    setName(pack.name);
    setDescription(pack.description || '');
    setCreditsCount(pack.credits_count);
    setPrice(pack.price);
    setValidityDays(pack.validity_days);
    setIsPopular(!!pack.popular_badge);
    setIsActive(pack.is_active !== false);
    setIsRecurring(!!pack.is_recurring_monthly);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingPack) {
        await updateCreditPack(editingPack.id, {
          name,
          description,
          credits_count: Number(creditsCount),
          price: Number(price),
          validity_days: Number(validityDays),
          popular_badge: isPopular,
          is_active: isActive,
          is_recurring_monthly: isRecurring,
        });
      } else {
        await createCreditPack({
          name,
          description,
          credits_count: Number(creditsCount),
          price: Number(price),
          validity_days: Number(validityDays),
          popular_badge: isPopular,
          is_active: isActive,
          is_recurring_monthly: isRecurring,
          is_archived: false,
        });
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error guardando pack:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmArchive = async () => {
    if (packToArchive) {
      await archiveCreditPack(packToArchive.id);
      setPackToArchive(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (packToRestore) {
      await restoreCreditPack(packToRestore.id);
      setPackToRestore(null);
    }
  };

  const togglePackStatus = async (pack: CreditPack) => {
    await updateCreditPack(pack.id, {
      is_active: !pack.is_active,
    });
  };

  return (
    <div className="py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#44261B] tracking-tight">
              Packs de Créditos y tarifas
            </h1>
            <p className="text-xs sm:text-sm text-[#A68D74] mt-1 max-w-2xl">
              Crea y administra los paquetes que tus alumnos podrán adquirir al registrarse o desde su pase digital mediante Mercado Pago.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-2xl bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] font-extrabold text-xs shadow-xs transition-all cursor-pointer hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            <span>Crear Nuevo Pack</span>
          </button>
        </div>

        {/* Tabs: Activos vs Archivados */}
        <div className="flex items-center space-x-2 mb-6 border-b border-[#E8D5B5] pb-3">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center space-x-1.5 ${activeTab === 'active'
              ? 'bg-[#5E612B] text-[#F4E8D1] shadow-xs'
              : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
              }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Packs Vigentes ({activePacks.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('archived')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center space-x-1.5 ${activeTab === 'archived'
              ? 'bg-[#44261B] text-[#F4E8D1] shadow-xs'
              : 'bg-[#FAF8F5] text-[#44261B] hover:bg-[#F4E8D1] border border-[#E8D5B5]'
              }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Archivados ({archivedPacks.length})</span>
          </button>
        </div>

        {/* Empty state for archived packs */}
        {activeTab === 'archived' && archivedPacks.length === 0 && (
          <div className="text-center py-12 bg-white rounded-3xl border border-[#E8D5B5] p-8 shadow-soft">
            <Archive className="w-12 h-12 text-[#A68D74]/60 mx-auto mb-3" />
            <h3 className="font-extrabold text-[#44261B] text-base">No hay packs archivados</h3>
            <p className="text-xs text-[#A68D74] max-w-md mx-auto mt-1">
              Cuando archives un pack, se guardará aquí sin alterar el historial de compras ni los cobros anteriores.
            </p>
          </div>
        )}

        {/* Packs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(activeTab === 'active' ? activePacks : archivedPacks).map((pack) => {
            const isPackActive = pack.is_active !== false;
            const isArchived = !!pack.is_archived;

            return (
              <div
                key={pack.id}
                className={`bg-white rounded-3xl p-6 sm:p-7 border transition-all flex flex-col justify-between relative ${isArchived
                  ? 'opacity-75 border-dashed border-[#E8D5B5] bg-[#FAF8F5]/80'
                  : !isPackActive
                    ? 'opacity-70 border-[#E8D5B5] bg-[#FAF8F5]/60'
                    : pack.popular_badge
                      ? 'border-[#5E612B] shadow-soft-lg ring-2 ring-[#5E612B]/20'
                      : 'border-[#E8D5B5] shadow-soft hover:shadow-soft-lg hover:border-[#5E612B]/40'
                  }`}
              >
                {pack.popular_badge && isPackActive && !isArchived && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#5E612B] text-[#F4E8D1] font-extrabold text-[10px] uppercase tracking-wider px-3 py-1 rounded-full shadow-sm flex items-center space-x-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Más Recomendado</span>
                  </span>
                )}

                {isArchived && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#44261B] text-[#F4E8D1] font-extrabold text-[10px] uppercase tracking-wider px-3 py-1 rounded-full shadow-sm flex items-center space-x-1">
                    <Archive className="w-3 h-3" />
                    <span>Archivado (Fuera de venta)</span>
                  </span>
                )}

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-1.5">
                      <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${isArchived
                        ? 'text-[#A68D74] bg-[#FAF8F5] border-[#E8D5B5]'
                        : isPackActive
                          ? 'text-[#5E612B] bg-[#F4E8D1] border-[#E8D5B5]'
                          : 'text-[#A68D74] bg-[#FAF8F5] border-[#E8D5B5]'
                        }`}>
                        {pack.credits_count === 999 ? 'Pase Libre' : `${pack.credits_count} Clases`}
                      </span>
                      {!isPackActive && !isArchived && (
                        <span className="text-[10px] font-bold text-[#C18749] bg-[#F4E8D1] border border-[#E8D5B5] px-2 py-0.5 rounded-full">
                          Pausado
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-1 text-xs text-[#A68D74] font-medium">
                      <Clock className="w-3.5 h-3.5 text-[#A68D74]" />
                      <span>{pack.validity_days} días vigencia</span>
                    </div>
                  </div>

                  <h3 className="font-extrabold text-[#44261B] text-lg mb-1.5">{pack.name}</h3>
                  <p className="text-xs text-[#A68D74] mb-6 leading-relaxed min-h-[36px]">
                    {pack.description || 'Sin descripción ingresada.'}
                  </p>

                  {/* Price Display */}
                  <div className="mb-6 pb-6 border-b border-[#E8D5B5]/60">
                    <div className="flex items-baseline space-x-1">
                      <span className="text-3xl font-black text-[#44261B]">
                        ${Number(pack.price).toLocaleString('es-AR')}
                      </span>
                      <span className="text-xs text-[#A68D74] font-semibold uppercase">
                        ARS / {pack.credits_count === 999 ? 'mes ilimitado' : `${pack.credits_count} créditos`}
                      </span>
                    </div>
                  </div>

                  {/* Features */}
                  <ul className="space-y-2.5 text-xs text-[#44261B]/85 mb-6">
                    <li className="flex items-center space-x-2">
                      <Check className="w-4 h-4 text-[#5E612B] shrink-0" />
                      <span>{pack.credits_count === 999 ? 'Acceso libre a cualquier clase' : `${pack.credits_count} créditos acreditados automáticamente`}</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <Check className="w-4 h-4 text-[#5E612B] shrink-0" />
                      <span>Integrado con Checkout de Mercado Pago</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <Check className="w-4 h-4 text-[#5E612B] shrink-0" />
                      <span>Válido por {pack.validity_days} días a partir del pago</span>
                    </li>
                  </ul>
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-[#E8D5B5]/60 flex items-center space-x-2">
                  {!isArchived ? (
                    <>
                      <button
                        onClick={() => openEditModal(pack)}
                        className="flex-1 py-2.5 bg-[#FAF8F5] hover:bg-[#F4E8D1] text-[#44261B] font-bold text-xs rounded-xl border border-[#E8D5B5] transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-[#5E612B]" />
                        <span>Editar Tarifa</span>
                      </button>

                      <button
                        onClick={() => togglePackStatus(pack)}
                        title={isPackActive ? 'Pausar venta del pack' : 'Activar pack'}
                        className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${isPackActive
                          ? 'text-[#A68D74] hover:text-[#C18749] hover:bg-[#F4E8D1] border-[#E8D5B5]'
                          : 'text-[#5E612B] bg-[#eaede7] hover:bg-[#F4E8D1] border-[#cadbcd]'
                          }`}
                      >
                        {isPackActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>

                      <button
                        onClick={() => setPackToArchive(pack)}
                        title="Archivar pack (conserva historial)"
                        className="p-2.5 text-[#A68D74] hover:text-[#B74E2A] hover:bg-[#B74E2A]/10 rounded-xl border border-[#E8D5B5] transition-colors cursor-pointer"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setPackToRestore(pack)}
                      className="w-full py-2.5 bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] font-extrabold text-xs rounded-xl transition-all flex items-center justify-center space-x-2 cursor-pointer shadow-xs"
                    >
                      <ArchiveRestore className="w-4 h-4 text-[#F4E8D1]" />
                      <span>Restaurar Pack</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal: Crear / Editar Pack */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#44261B]/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-[#E8D5B5] overflow-hidden animate-scale-up">

              {/* Modal Header */}
              <div className="p-6 bg-[#44261B] text-[#F4E8D1] flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-[#5E612B] border border-[#F4E8D1]/20 flex items-center justify-center text-[#F4E8D1]">
                    <Ticket className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-[#F4E8D1]">
                      {editingPack ? 'Editar Pack de Clases' : 'Nuevo Pack de Clases'}
                    </h3>
                    <p className="text-[11px] text-[#F4E8D1]/75">
                      Configura el precio, créditos y vigencia para Mercado Pago
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-[#FAF8F5]/10 text-[#F4E8D1]/80 hover:text-white hover:bg-[#FAF8F5]/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="p-6 space-y-4">

                {/* Nombre */}
                <div>
                  <label className="block text-xs font-bold text-[#44261B] mb-1">
                    Nombre del Pack *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Pack 8 Clases / Mes"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-medium text-[#44261B] placeholder-[#A68D74]/70 focus:ring-2 focus:ring-[#5E612B] focus:outline-none"
                  />
                </div>

                {/* Descripción */}
                <div>
                  <label className="block text-xs font-bold text-[#44261B] mb-1">
                    Descripción
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Ideal para entrenar 2 veces por semana. Válido por 30 días."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-medium text-[#44261B] placeholder-[#A68D74]/70 focus:ring-2 focus:ring-[#5E612B] focus:outline-none"
                  />
                </div>

                {/* Créditos y Precio */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#44261B] mb-1">
                      Cantidad de Clases (Créditos) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={999}
                      value={creditsCount}
                      onChange={(e) => setCreditsCount(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-medium text-[#44261B] focus:ring-2 focus:ring-[#5E612B] focus:outline-none"
                    />
                    <span className="text-[10px] text-[#A68D74] mt-0.5 block">Usa 999 para pase ilimitado</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#44261B] mb-1">
                      Precio en ARS ($) *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      step="any"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-medium text-[#44261B] focus:ring-2 focus:ring-[#5E612B] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Vigencia */}
                <div>
                  <label className="block text-xs font-bold text-[#44261B] mb-1">
                    Vigencia en Días *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={validityDays}
                    onChange={(e) => setValidityDays(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E8D5B5] rounded-xl text-xs font-medium text-[#44261B] focus:ring-2 focus:ring-[#5E612B] focus:outline-none"
                  />
                  <span className="text-[10px] text-[#A68D74] mt-0.5 block">Común: 30 días para planes mensuales, 15 días para clases sueltas</span>
                </div>

                {/* Opciones */}
                <div className="pt-2 border-t border-[#E8D5B5]/60 space-y-2">
                  <label className="flex items-center space-x-2 text-xs font-medium text-[#44261B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPopular}
                      onChange={(e) => setIsPopular(e.target.checked)}
                      className="rounded accent-[#5E612B] w-4 h-4"
                    />
                    <span>Destacar como "Más Elegido / Recomendado"</span>
                  </label>

                  <label className="flex items-center space-x-2 text-xs font-medium text-[#44261B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded accent-[#5E612B] w-4 h-4"
                    />
                    <span>Pack activo y disponible para alumnos</span>
                  </label>
                </div>

                {/* Buttons */}
                <div className="pt-4 flex items-center justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8D5B5] text-xs font-bold text-[#44261B] hover:bg-[#F4E8D1] transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 rounded-xl bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'Guardando...' : editingPack ? 'Guardar Cambios' : 'Crear Pack'}
                  </button>
                </div>

              </form>

            </div>
          </div>
        )}

        {/* Diálogo de Confirmación: Archivar Pack */}
        <ConfirmDialog
          isOpen={!!packToArchive}
          title="¿Archivar este Pack o Membresía?"
          message={`El pack "${packToArchive?.name}" dejará de estar disponible para nuevas compras de alumnos. Las compras pasadas, pagos y créditos otorgados se mantendrán 100% intactos en el historial del centro.`}
          confirmText="Confirmar y Archivar"
          cancelText="Volver"
          variant="danger"
          onConfirm={handleConfirmArchive}
          onCancel={() => setPackToArchive(null)}
        />

        {/* Diálogo de Confirmación: Restaurar Pack */}
        <ConfirmDialog
          isOpen={!!packToRestore}
          title="¿Restaurar Pack Archivado?"
          message={`El pack "${packToRestore?.name}" volverá a aparecer en la lista de planes vigentes de la administración.`}
          confirmText="Restaurar Pack"
          cancelText="Volver"
          variant="primary"
          onConfirm={handleConfirmRestore}
          onCancel={() => setPackToRestore(null)}
        />

      </div>
    </div>
  );
};
