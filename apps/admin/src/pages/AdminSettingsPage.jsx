import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: outlet, isLoading } = useQuery({
    queryKey: ['outlet'],
    queryFn: api.getOutlet,
  });

  const [form, setForm] = useState({
    name: '',
    tagline: '',
    currency_symbol: '₹',
    tax_rate: '5',
    address: '',
    phone: '',
  });

  useEffect(() => {
    if (!outlet) return;
    setForm({
      name: outlet.name || '',
      tagline: outlet.tagline || '',
      currency_symbol: outlet.currency_symbol || '₹',
      tax_rate: String(Math.round(Number(outlet.tax_rate || 0) * 100)),
      address: outlet.address || '',
      phone: outlet.phone || '',
    });
  }, [outlet]);

  const saveMut = useMutation({
    mutationFn: () =>
      api.updateSettings({
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        currency_symbol: form.currency_symbol.trim() || '₹',
        tax_rate: Math.max(0, Number(form.tax_rate || 0) / 100),
        address: form.address.trim(),
        phone: form.phone.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['outlet'] });
      showToast('Outlet settings saved');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  if (isLoading) return <div className="h-48 rounded-2xl bg-white border border-[#E7E5E0] animate-pulse" />;

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Outlet Settings</h1>
        <p className="text-xs text-[#6B6661] mt-0.5">Configure outlet profile, currency, and tax rate</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate();
        }}
        className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Outlet Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Currency Symbol</label>
            <input
              type="text"
              value={form.currency_symbol}
              onChange={(e) => setForm({ ...form, currency_symbol: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tax Rate (%)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="40"
              value={form.tax_rate}
              onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Outlet Address (Printed on Receipts)</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Phone Number</label>
          <input
            type="text"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saveMut.isPending}
          aria-busy={saveMut.isPending}
          className="min-h-[44px] px-5 rounded-xl bg-[#1B4D3E] hover:bg-[#143A2E] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
        >
          {saveMut.isPending ? <LoadingSpinner /> : <Save className="w-4 h-4" />}
          <span>{saveMut.isPending ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </form>
    </div>
  );
}
