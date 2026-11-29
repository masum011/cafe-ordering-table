import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ConfirmDialog } from '@cafe/shared/components/ui/ConfirmDialog.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ id: null, name: '', display_order: 1, is_active: true });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: api.getAdminCategories,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    queryClient.invalidateQueries({ queryKey: ['catalog'] });
  };

  const saveMut = useMutation({
    mutationFn: (payload) =>
      payload.id ? api.updateCategory(payload.id, payload) : api.createCategory(payload),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      showToast(form.id ? 'Category updated' : 'Category created');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id) => api.deleteCategory(id),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      showToast('Category deleted');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const moveOrder = (cat, delta) => {
    saveMut.mutate({ id: cat.id, display_order: Math.max(0, (cat.display_order || 0) + delta) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Categories</h1>
          <p className="text-xs text-[#6B6661] mt-0.5">
            Changes sync immediately to the customer horizontal category bar
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({ id: null, name: '', display_order: categories.length + 1, is_active: true });
            setModalOpen(true);
          }}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      {isLoading ? (
        <ListSkeleton rows={5} />
      ) : (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl divide-y divide-[#E7E5E0]">
          {categories.map((cat) => (
            <div key={cat.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#6B6661]">#{cat.display_order}</span>
                  <h3 className="text-sm font-semibold text-[#1C1917] truncate">{cat.name}</h3>
                </div>
                <span className={`text-[11px] font-medium ${cat.is_active ? 'text-[#1B4D3E]' : 'text-[#6B6661]'}`}>
                  {cat.is_active ? 'Visible on menu' : 'Disabled'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={saveMut.isPending}
                  onClick={() => moveOrder(cat, -1)}
                  aria-busy={saveMut.isPending && saveMut.variables?.id === cat.id && 'display_order' in saveMut.variables}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-[#E7E5E0] flex items-center justify-center hover:bg-[#F3F2EE] disabled:opacity-60"
                  aria-label="Move order up"
                >
                  {saveMut.isPending && saveMut.variables?.id === cat.id && 'display_order' in saveMut.variables
                    ? <LoadingSpinner className="w-3.5 h-3.5" />
                    : <ArrowUp className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  disabled={saveMut.isPending}
                  onClick={() => moveOrder(cat, 1)}
                  aria-busy={saveMut.isPending && saveMut.variables?.id === cat.id && 'display_order' in saveMut.variables}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-[#E7E5E0] flex items-center justify-center hover:bg-[#F3F2EE] disabled:opacity-60"
                  aria-label="Move order down"
                >
                  {saveMut.isPending && saveMut.variables?.id === cat.id && 'display_order' in saveMut.variables
                    ? <LoadingSpinner className="w-3.5 h-3.5" />
                    : <ArrowDown className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  disabled={saveMut.isPending}
                  onClick={() => saveMut.mutate({ id: cat.id, is_active: !cat.is_active })}
                  aria-busy={saveMut.isPending && saveMut.variables?.id === cat.id && 'is_active' in saveMut.variables}
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium border disabled:opacity-60 ${
                    cat.is_active ? 'border-[#1B4D3E]/30 text-[#1B4D3E] bg-[#1B4D3E]/5' : 'border-[#E7E5E0] text-[#6B6661]'
                  }`}
                >
                  {saveMut.isPending && saveMut.variables?.id === cat.id && 'is_active' in saveMut.variables
                    ? <span className="inline-flex items-center gap-1"><LoadingSpinner className="w-3 h-3" /> Saving...</span>
                    : cat.is_active ? 'Active' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({
                      id: cat.id,
                      name: cat.name,
                      display_order: cat.display_order,
                      is_active: cat.is_active,
                    });
                    setModalOpen(true);
                  }}
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6B6661] hover:bg-[#F3F2EE]"
                  aria-label={`Edit ${cat.name}`}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(cat)}
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6B6661] hover:text-[#B91C1C] hover:bg-red-50"
                  aria-label={`Delete ${cat.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Category' : 'New Category'}
        footer={
          <button
            type="button"
            disabled={!form.name.trim() || saveMut.isPending}
            aria-busy={saveMut.isPending}
            onClick={() => saveMut.mutate(form)}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold disabled:opacity-50"
          >
            {saveMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Saving...</span>
              : 'Save Category'}
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Category Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Tea & Coffee"
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Display Order</label>
            <input
              type="number"
              value={form.display_order}
              onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="w-4 h-4 accent-[#1B4D3E]"
            />
            <span>Active on customer menu</span>
          </label>
        </div>
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMut.mutate(deleteTarget.id)}
        loading={deleteMut.isPending}
        title={`Delete ${deleteTarget?.name || 'Category'}?`}
        description="Categories can only be deleted once no products are assigned to them."
        confirmLabel="Delete Category"
        destructive
      />
    </div>
  );
}
