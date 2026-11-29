import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Upload, Search } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ConfirmDialog } from '@cafe/shared/components/ui/ConfirmDialog.jsx';
import { ProductMedia } from '@cafe/shared/components/ui/ProductMedia.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { formatCurrency } from '@cafe/shared/utils/format.js';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

const EMPTY_FORM = {
  id: null,
  name: '',
  category_id: '',
  description: '',
  price: '',
  image_url: '',
  is_available: true,
  is_sold_out: false,
  requires_age_verification: false,
  display_order: 0,
  variants: [],
  addon_group_ids: [],
};

export function AdminProductsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [uploading, setUploading] = useState(false);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: categories = [] } = useQuery({ queryKey: ['admin-categories'], queryFn: api.getAdminCategories });
  const { data: addonGroups = [] } = useQuery({ queryKey: ['admin-addon-groups'], queryFn: api.getAdminAddonGroups });
  const { data: products = [], isLoading } = useQuery({ queryKey: ['admin-products'], queryFn: api.getAdminProducts });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    queryClient.invalidateQueries({ queryKey: ['catalog'] });
  };

  const saveMut = useMutation({
    mutationFn: (payload) =>
      payload.id ? api.updateProduct(payload.id, payload) : api.createProduct(payload),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      showToast(form.id ? 'Product updated' : 'Product created');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const toggleSoldOutMut = useMutation({
    mutationFn: ({ id, is_sold_out }) => api.updateProduct(id, { is_sold_out }),
    onSuccess: () => invalidate(),
    onError: (err) => showToast(err.message, 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id) => api.deleteProduct(id),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      showToast('Product deleted');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const currency = outlet?.currency_symbol || '₹';
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const filtered = products.filter((p) => {
    if (catFilter !== 'all' && p.category_id !== catFilter) return false;
    if (search.trim() && !p.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setForm({
      id: p.id,
      name: p.name,
      category_id: p.category_id,
      description: p.description || '',
      price: String(p.price),
      image_url: p.image_url || '',
      is_available: Boolean(p.is_available),
      is_sold_out: Boolean(p.is_sold_out),
      requires_age_verification: Boolean(p.requires_age_verification),
      display_order: p.display_order || 0,
      variants: p.variants || [],
      addon_group_ids: p.addon_group_ids || [],
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await api.uploadImage(file.name, dataUrl);
      setForm((prev) => ({ ...prev, image_url: res.url }));
      showToast('Image uploaded');
    } catch (err) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const addVariantRow = () => {
    setForm((prev) => ({
      ...prev,
      variants: [...prev.variants, { name: '', priceDelta: 0 }],
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Products</h1>
          <p className="text-xs text-[#6B6661] mt-0.5">Manage menu items, prices, stock availability, variants, and add-ons</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6B6661] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full h-10 pl-10 pr-3 rounded-xl border border-[#E7E5E0] bg-white text-sm"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs font-medium"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <ListSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-[#E7E5E0] rounded-2xl p-3.5 flex gap-3 items-start"
            >
              <ProductMedia
                src={p.image_url}
                name={p.name}
                requiresAge={p.requires_age_verification}
                aspectClass="w-20 h-20 shrink-0"
                className="rounded-xl border border-[#E7E5E0]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#1C1917] truncate">{p.name}</h3>
                    <p className="text-xs text-[#6B6661] truncate">{catMap.get(p.category_id) || 'Uncategorized'}</p>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#1C1917] tabular-nums shrink-0">
                    {formatCurrency(p.price, currency)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-3">
                  <button
                    type="button"
                    disabled={toggleSoldOutMut.isPending}
                    onClick={() => toggleSoldOutMut.mutate({ id: p.id, is_sold_out: !p.is_sold_out })}
                    aria-busy={toggleSoldOutMut.isPending && toggleSoldOutMut.variables?.id === p.id}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors disabled:opacity-60 ${
                      p.is_sold_out
                        ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {toggleSoldOutMut.isPending && toggleSoldOutMut.variables?.id === p.id
                      ? <span className="inline-flex items-center gap-1"><LoadingSpinner className="w-3 h-3" /> Saving...</span>
                      : p.is_sold_out ? 'Sold Out' : 'In Stock'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6B6661] hover:text-[#1C1917] hover:bg-[#F3F2EE]"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6B6661] hover:text-[#B91C1C] hover:bg-red-50"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product Form Modal */}
      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit ${form.name}` : 'New Product'}
        maxWidth="max-w-xl"
        footer={
          <button
            type="button"
            disabled={saveMut.isPending || !form.name.trim() || !form.category_id}
            aria-busy={saveMut.isPending}
            onClick={() =>
              saveMut.mutate({
                ...form,
                price: Number(form.price || 0),
                variants: form.variants.filter((v) => v.name.trim()),
              })
            }
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold disabled:opacity-50"
          >
            {saveMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Saving...</span>
              : 'Save Product'}
          </button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Product Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E7E5E0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category *</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Base Price ({currency}) *</label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Display Order</label>
              <input
                type="number"
                value={form.display_order}
                onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-[#E7E5E0] p-2.5 text-sm"
            />
          </div>

          {/* Image Upload / URL */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold">Product Image</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Image URL or upload file..."
                className="flex-1 h-10 px-3 rounded-xl border border-[#E7E5E0] text-xs"
              />
              <label className={`min-h-[40px] px-3 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] hover:bg-[#F3F2EE] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${uploading ? 'cursor-wait opacity-60' : 'cursor-pointer'}`}>
                {uploading ? <LoadingSpinner className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} disabled={uploading} className="hidden" />
              </label>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_available}
                onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
                className="w-4 h-4 accent-[#1B4D3E]"
              />
              <span>Visible on Menu</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_sold_out}
                onChange={(e) => setForm({ ...form, is_sold_out: e.target.checked })}
                className="w-4 h-4 accent-[#1B4D3E]"
              />
              <span>Sold Out</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.requires_age_verification}
                onChange={(e) => setForm({ ...form, requires_age_verification: e.target.checked })}
                className="w-4 h-4 accent-[#1B4D3E]"
              />
              <span>18+ Age Verification</span>
            </label>
          </div>

          {/* Variants */}
          <div className="space-y-2 pt-2 border-t border-[#E7E5E0]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Variants / Sizes (Optional)</span>
              <button type="button" onClick={addVariantRow} className="text-xs font-semibold text-[#1B4D3E]">
                + Add Variant
              </button>
            </div>
            {form.variants.map((v, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="e.g. Large"
                  value={v.name}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setForm({ ...form, variants: next });
                  }}
                  className="flex-1 h-9 px-2.5 rounded-lg border border-[#E7E5E0] text-xs"
                />
                <input
                  type="number"
                  placeholder="+Price"
                  value={v.priceDelta}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[idx] = { ...next[idx], priceDelta: Number(e.target.value) };
                    setForm({ ...form, variants: next });
                  }}
                  className="w-24 h-9 px-2.5 rounded-lg border border-[#E7E5E0] font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, variants: form.variants.filter((_, i) => i !== idx) })
                  }
                  className="text-xs text-[#B91C1C] px-2"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          {/* Connected Add-on Groups */}
          <div className="space-y-2 pt-2 border-t border-[#E7E5E0]">
            <span className="block text-xs font-semibold">Connected Add-on Groups</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {addonGroups.map((g) => {
                const checked = form.addon_group_ids.includes(g.id);
                return (
                  <label
                    key={g.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                      checked ? 'border-[#1B4D3E] bg-[#1B4D3E]/5 font-medium' : 'border-[#E7E5E0]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...form.addon_group_ids, g.id]
                          : form.addon_group_ids.filter((id) => id !== g.id);
                        setForm({ ...form, addon_group_ids: next });
                      }}
                      className="w-4 h-4 accent-[#1B4D3E]"
                    />
                    <span className="truncate">{g.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMut.mutate(deleteTarget.id)}
        loading={deleteMut.isPending}
        title={`Delete ${deleteTarget?.name || 'Product'}?`}
        description="If this product exists in historical orders, it will be archived from the menu instead."
        confirmLabel="Delete Product"
        destructive
      />
    </div>
  );
}
