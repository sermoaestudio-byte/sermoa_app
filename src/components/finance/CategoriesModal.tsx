import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Tag, Plus, Trash2, Check } from 'lucide-react';
import { useStudioStore } from '../../store/studioStore';
import { FinancialCategory, PaymentType } from '../../types';

interface CategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PALETTE_COLORS = [
  '#6366f1', // Indigo
  '#a855f7', // Purple
  '#06b6d4', // Cyan
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#ec4899', // Pink
  '#ef4444', // Red
  '#3b82f6', // Blue
  '#64748b', // Slate
  '#475569', // Dark Slate
];

export const CategoriesModal: React.FC<CategoriesModalProps> = ({ isOpen, onClose }) => {
  const { financialCategories, createFinancialCategory, toggleFinancialCategory, deleteFinancialCategory } =
    useStudioStore();

  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState<PaymentType>('expense');
  const [selectedColor, setSelectedColor] = useState(PALETTE_COLORS[0]);

  if (!isOpen) return null;

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    createFinancialCategory({
      name: newCatName.trim(),
      type: newCatType,
      color: selectedColor,
      is_active: true,
    });

    setNewCatName('');
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-[#44261B]/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full max-h-[88vh] shadow-2xl border border-[#E8D5B5] flex flex-col my-auto overflow-hidden text-left">
        
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#E8D5B5] flex items-center justify-between bg-[#FAF8F5] shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F4E8D1] border border-[#E8D5B5] text-[#5E612B] flex items-center justify-center">
              <Tag className="w-4 h-4" />
            </div>
            <h3 className="text-base font-black text-[#44261B] leading-tight">
              Categorías
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#A68D74] hover:text-[#44261B] rounded-full hover:bg-[#F4E8D1] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1 min-h-0 text-xs">
          
          <p className="text-[#A68D74] text-[11px] leading-relaxed">
            Organiza ingresos y gastos por categoría. Puedes crear categorías propias y archivar las que no uses.
          </p>

          {/* Create Category Form */}
          <form onSubmit={handleAddCategory} className="space-y-3 bg-[#FAF8F5] p-3.5 rounded-2xl border border-[#E8D5B5]">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Nueva categoría..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-semibold text-[#44261B] placeholder-[#A68D74]/70 focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
              />
              <select
                value={newCatType}
                onChange={(e) => setNewCatType(e.target.value as PaymentType)}
                className="px-3 py-2 bg-white border border-[#E8D5B5] rounded-xl text-xs font-bold text-[#44261B] focus:outline-none focus:ring-2 focus:ring-[#5E612B]"
              >
                <option value="expense">Gasto</option>
                <option value="income">Ingreso</option>
              </select>
              <button
                type="submit"
                disabled={!newCatName.trim()}
                className="px-4 py-2 bg-[#5E612B] hover:bg-[#44261B] disabled:opacity-50 text-[#F4E8D1] font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-1 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar</span>
              </button>
            </div>

            {/* Color Palette Selector */}
            <div className="flex items-center space-x-1.5 pt-1">
              <span className="text-[10px] text-[#A68D74] font-bold mr-1">Color:</span>
              {PALETTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColor(c)}
                  className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                    selectedColor === c ? 'scale-125 ring-2 ring-[#44261B] ring-offset-1' : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </form>

          {/* List of Created Categories */}
          <div>
            <h4 className="font-extrabold text-[#44261B] text-xs mb-3">
              Categorías creadas:
            </h4>

            <div className="divide-y divide-[#E8D5B5]/60">
              {financialCategories.map((cat: FinancialCategory) => (
                <div
                  key={cat.id}
                  className={`py-3 flex items-center justify-between group transition-opacity ${
                    cat.is_active ? 'opacity-100' : 'opacity-40'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color || '#5E612B' }}
                    />
                    <span className="font-extrabold text-[#44261B] text-xs">
                      {cat.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        cat.type === 'income'
                          ? 'bg-[#eaede7] text-[#5E612B] border border-[#cadbcd]'
                          : 'bg-[#F4E8D1] text-[#C18749] border border-[#E8D5B5]'
                      }`}
                    >
                      {cat.type === 'income' ? 'Ingreso' : 'Gasto'}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Toggle Switch */}
                    <button
                      type="button"
                      onClick={() => toggleFinancialCategory(cat.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        cat.is_active ? 'bg-[#5E612B]' : 'bg-[#E8D5B5]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                          cat.is_active ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>

                    {/* Delete Custom Category Button */}
                    <button
                      type="button"
                      onClick={() => deleteFinancialCategory(cat.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#A68D74] hover:text-[#B74E2A] rounded-md transition-opacity cursor-pointer"
                      title="Eliminar categoría"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Pinned Footer */}
        <div className="p-4 border-t border-[#E8D5B5] bg-[#FAF8F5] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#5E612B] hover:bg-[#44261B] text-[#F4E8D1] text-xs font-extrabold shadow-xs transition-all cursor-pointer"
          >
            Listo
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
};
