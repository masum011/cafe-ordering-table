import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { formatCurrency } from '@cafe/shared/utils/format.js';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

export function AdminAddonsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [groupModal, setGroupModal] = useState(false);
  const [groupForm, setGroupForm] = useState({
    id: null,
    name: '',
    selection_type: 'multiple',
    is_required: false,
    is_active: true,
  });

  const [addonModal, setAddonModal] = useState(false);
  const [addonForm, setAddonForm] = useState({
    id: null,
    addon_group_id: '',
    name: '',
    price: '0',
    is_available: true,
  });

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: groups = [], isLoading } = useQuery({
    queryKey: ['admin-addon-groups'],
    queryFn: api.getAdminAddonGroups,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-addon-groups'] });
    queryClient.invalidateQueries({ queryKey: ['catalog'] });
  };

  const saveGroupMut = useMutation({
    mutationFn: (p) => (p.id ? api.updateAddonGroup(p.id, p) : api.createAddonGroup(p)),
    onSuccess: () => {
      invalidate();
      setGroupModal(false);
      showToast('Add-on group saved');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const deleteGroupMut = useMutation({
    mutationFn: (id) => api.deleteAddonGroup(id),
    onSuccess: () => {
      invalidate();
      showToast('Add-on group deleted');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const saveAddonMut = useMutation({
    mutationFn: (p) => (p.id ? api.updateAddon(p.id, p) : api.createAddon(p)),
    onSuccess: () => {
      invalidate();
      setAddonModal(false);
      showToast('Add-on saved');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const deleteAddonMut = useMutation({
    mutationFn: (id) => api.deleteAddon(id),
    onSuccess: () => {
      invalidate();
      showToast('Add-on removed');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const currency = outlet?.currency_symbol || '₹';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Add-ons</h1>
          <p className="text-xs text-[#6B6661] mt-0.5">
            Create add-on groups (Extra Sugar, Oat Milk, Ice Cream Scoop) and link them to products
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setGroupForm({ id: null, name: '', selection_type: 'multiple', is_required: false, is_active: true });
            setGroupModal(true);
          }}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>New Group</span>
        </button>
      </div>

      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((g) => (
            <section key={g.id} className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#1C1917]">{g.name}</h2>
                  <p className="text-xs text-[#6B6661]">
                    {g.selection_type === 'single' ? 'Single choice' : 'Multi-select'} · {g.is_required ? 'Required' : 'Optional'} · {g.is_active ? 'Active' : 'Disabled'}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setGroupForm({
                        id: g.id,
                        name: g.name,
                        selection_type: g.selection_type,
                        is_required: g.is_required,
                        is_active: g.is_active,
                      });
                      setGroupModal(true);
                    }}
                    className="p-2 rounded-lg text-[#6B6661] hover:bg-[#F3F2EE]"
                    aria-label="Edit group"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={deleteGroupMut.isPending}
                    onClick={() => deleteGroupMut.mutate(g.id)}
                    aria-busy={deleteGroupMut.isPending && deleteGroupMut.variables === g.id}
                    className="p-2 rounded-lg text-[#6B6661] hover:text-[#B91C1C] hover:bg-red-50 disabled:opacity-60"
                    aria-label="Delete group"
                  >
                    {deleteGroupMut.isPending && deleteGroupMut.variables === g.id
                      ? <LoadingSpinner className="w-3.5 h-3.5" />
                      : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#F3F2EE] border-t border-[#E7E5E0]">
                {(g.addons || []).map((ad) => (
                  <div key={ad.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <span className={`font-medium ${ad.is_available ? 'text-[#1C1917]' : 'text-[#6B6661] line-through'}`}>
                        {ad.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs tabular-nums text-[#6B6661]">
                        +{formatCurrency(ad.price, currency)}
                      </span>
                      <button
                        type="button"
                        disabled={saveAddonMut.isPending}
                        onClick={() => saveAddonMut.mutate({ id: ad.id, is_available: !ad.is_available })}
                        aria-busy={saveAddonMut.isPending && saveAddonMut.variables?.id === ad.id}
                        className="text-[11px] px-2 py-0.5 rounded border border-[#E7E5E0] disabled:opacity-60"
                      >
                        {saveAddonMut.isPending && saveAddonMut.variables?.id === ad.id
                          ? <span className="inline-flex items-center gap-1"><LoadingSpinner className="w-3 h-3" /> Saving...</span>
                          : ad.is_available ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddonForm({
                            id: ad.id,
                            addon_group_id: g.id,
                            name: ad.name,
                            price: String(ad.price),
                            is_available: ad.is_available,
                          });
                          setAddonModal(true);
                        }}
                        className="p-1 text-[#6B6661] hover:text-[#1C1917]"
                        aria-label="Edit add-on"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deleteAddonMut.isPending}
                        onClick={() => deleteAddonMut.mutate(ad.id)}
                        aria-busy={deleteAddonMut.isPending && deleteAddonMut.variables === ad.id}
                        className="p-1 text-[#6B6661] hover:text-[#B91C1C] disabled:opacity-60"
                        aria-label="Delete add-on"
                      >
                        {deleteAddonMut.isPending && deleteAddonMut.variables === ad.id
                          ? <LoadingSpinner className="w-3.5 h-3.5" />
                          : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setAddonForm({ id: null, addon_group_id: g.id, name: '', price: '0', is_available: true });
                  setAddonModal(true);
                }}
                className="w-full min-h-[38px] rounded-xl border border-dashed border-[#D6D3CD] text-xs font-semibold text-[#1B4D3E] hover:bg-[#FAFAF8] inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Option to {g.name}</span>
              </button>
            </section>
          ))}
        </div>
      )}

      {/* Group Modal */}
      <ModalSheet
        open={groupModal}
        onClose={() => setGroupModal(false)}
        title={groupForm.id ? 'Edit Add-on Group' : 'New Add-on Group'}
        footer={
          <button
            type="button"
            disabled={!groupForm.name.trim() || saveGroupMut.isPending}
            aria-busy={saveGroupMut.isPending}
            onClick={() => saveGroupMut.mutate(groupForm)}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold"
          >
            {saveGroupMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Saving...</span>
              : 'Save Group'}
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Group Name *</label>
            <input
              type="text"
              value={groupForm.name}
              onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
              placeholder="e.g. Coffee Add-ons"
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Selection Type</label>
            <select
              value={groupForm.selection_type}
              onChange={(e) => setGroupForm({ ...groupForm, selection_type: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] bg-white text-sm"
            >
              <option value="multiple">Multiple Selections</option>
              <option value="single">Single Selection</option>
            </select>
          </div>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={groupForm.is_required}
                onChange={(e) => setGroupForm({ ...groupForm, is_required: e.target.checked })}
                className="w-4 h-4 accent-[#1B4D3E]"
              />
              <span>Required</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={groupForm.is_active}
                onChange={(e) => setGroupForm({ ...groupForm, is_active: e.target.checked })}
                className="w-4 h-4 accent-[#1B4D3E]"
              />
              <span>Active</span>
            </label>
          </div>
        </div>
      </ModalSheet>

      {/* Addon Modal */}
      <ModalSheet
        open={addonModal}
        onClose={() => setAddonModal(false)}
        title={addonForm.id ? 'Edit Add-on' : 'New Add-on'}
        footer={
          <button
            type="button"
            disabled={!addonForm.name.trim() || saveAddonMut.isPending}
            aria-busy={saveAddonMut.isPending}
            onClick={() => saveAddonMut.mutate({ ...addonForm, price: Number(addonForm.price || 0) })}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold"
          >
            {saveAddonMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Saving...</span>
              : 'Save Add-on'}
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Add-on Name *</label>
            <input
              type="text"
              value={addonForm.name}
              onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })}
              placeholder="e.g. Extra Espresso Shot"
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Additional Price ({currency})</label>
            <input
              type="number"
              min="0"
              step="1"
              value={addonForm.price}
              onChange={(e) => setAddonForm({ ...addonForm, price: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
            />
          </div>
        </div>
      </ModalSheet>
    </div>
  );
}
