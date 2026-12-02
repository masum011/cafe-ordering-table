import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  CalendarDays,
  Pencil,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { ConfirmDialog } from '@cafe/shared/components/ui/ConfirmDialog.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { formatCurrency } from '@cafe/shared/utils/format.js';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

function localDateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function newInvestmentForm(categoryId = '') {
  return {
    id: null,
    category_id: categoryId,
    product_id: '',
    amount: '',
    investment_date: localDateValue(new Date()),
    note: '',
  };
}

export function AdminInvestmentsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const today = localDateValue(new Date());
  const monthStart = localDateValue(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(() => newInvestmentForm());
  const [deleteTarget, setDeleteTarget] = useState(null);
  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: api.getAdminCategories,
  });
  const {
    data,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['admin-investments', startDate, endDate],
    queryFn: () =>
      api.getAdminInvestments({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      }),
    enabled: !invalidDateRange,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-investments'] });
  const saveMut = useMutation({
    mutationFn: api.saveAdminInvestment,
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      showToast(form.id ? 'Investment updated' : 'Investment recorded');
    },
    onError: (error) => showToast(error.message, 'error'),
  });
  const deleteMut = useMutation({
    mutationFn: api.deleteAdminInvestment,
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      showToast('Investment deleted');
    },
    onError: (error) => showToast(error.message, 'error'),
  });

  const currency = outlet?.currency_symbol || '₹';
  const investments = data?.investments || [];
  const totals = data?.totals || { investment: 0, sales: 0, profit_loss: 0 };

  const openNew = () => {
    setForm(newInvestmentForm(categories[0]?.id || ''));
    setModalOpen(true);
  };
  const openEdit = (entry) => {
    setForm({
      id: entry.id,
      category_id: entry.category_id,
      product_id: entry.product_id || '',
      amount: String(entry.amount),
      investment_date: entry.investment_date,
      note: entry.note || '',
    });
    setModalOpen(true);
  };
  const saveInvestment = () => {
    const amount = Number(form.amount);
    if (!form.category_id || !form.investment_date || !Number.isFinite(amount) || amount <= 0) return;
    saveMut.mutate({ ...form, amount, product_id: form.product_id || null });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1917]">Investments</h1>
          <p className="mt-0.5 text-xs text-[#6B6661]">
            Track category investments and sales from confirmed orders.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={categories.length === 0}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Add Investment
        </button>
      </div>

      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E7E5E0] bg-white p-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#44403C]">From date</span>
          <span className="relative block">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6661]" />
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
              aria-label="Start date"
              className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] pl-9 pr-3 text-sm"
            />
          </span>
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#44403C]">To date</span>
          <span className="relative block">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6661]" />
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
              aria-label="End date"
              className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] pl-9 pr-3 text-sm"
            />
          </span>
        </label>
        {invalidDateRange && (
          <p className="text-xs font-medium text-[#B91C1C] sm:col-span-2">
            The start date must be on or before the end date.
          </p>
        )}
      </section>

      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : isError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C]">
          Could not load investments and sales: {error.message}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B6661]">
                <Wallet className="h-4 w-4" />
                Total Investment
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#1C1917]">
                {formatCurrency(totals.investment, currency)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B6661]">
                <BarChart3 className="h-4 w-4" />
                Confirmed Sales
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#1B4D3E]">
                {formatCurrency(totals.sales, currency)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B6661]">
                {totals.profit_loss >= 0
                  ? <TrendingUp className="h-4 w-4" />
                  : <TrendingDown className="h-4 w-4" />}
                {totals.profit_loss >= 0 ? 'Profit' : 'Loss'}
              </div>
              <div className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                totals.profit_loss >= 0 ? 'text-[#1B4D3E]' : 'text-[#B91C1C]'
              }`}>
                {formatCurrency(Math.abs(totals.profit_loss), currency)}
              </div>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
            <div className="border-b border-[#E7E5E0] px-3 py-2">
              <h2 className="text-sm font-bold text-[#1C1917]">Category performance</h2>
            </div>
            {categories.length ? (
              <div className="divide-y divide-[#F3F2EE]">
                {categories.map((category) => {
                  const investment = investments
                    .filter((entry) => entry.category_id === category.id)
                    .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
                  const sales = Number(data?.sales_by_category?.[category.id] || 0);
                  const profitLoss = sales - investment;
                  return (
                    <div key={category.id} className="grid grid-cols-2 gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-4 sm:items-center">
                      <div className="col-span-2 flex min-w-0 items-center justify-between gap-2 sm:col-span-1 sm:block">
                        <p className="truncate text-xs font-semibold text-[#1C1917]">{category.name}</p>
                        <p className="shrink-0 text-[10px] text-[#6B6661]">{category.is_active ? 'Active' : 'Hidden'}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:block">
                        <p className="text-[10px] text-[#6B6661]">Investment</p>
                        <p className="font-mono text-[11px] font-semibold tabular-nums sm:text-xs">{formatCurrency(investment, currency)}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:block">
                        <p className="text-[10px] text-[#6B6661]">Sales</p>
                        <p className="font-mono text-[11px] font-semibold tabular-nums text-[#1B4D3E] sm:text-xs">{formatCurrency(sales, currency)}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:block">
                        <p className="text-[10px] text-[#6B6661]">{profitLoss >= 0 ? 'Profit' : 'Loss'}</p>
                        <p className={`font-mono text-[11px] font-semibold tabular-nums sm:text-xs ${
                          profitLoss >= 0 ? 'text-[#1B4D3E]' : 'text-[#B91C1C]'
                        }`}>
                          {formatCurrency(Math.abs(profitLoss), currency)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="p-4 text-sm text-[#6B6661]">Create a category before recording investments.</p>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
            <div className="border-b border-[#E7E5E0] px-4 py-3">
              <h2 className="text-sm font-bold text-[#1C1917]">Investment entries</h2>
              <p className="mt-0.5 text-[11px] text-[#6B6661]">
                {investments.length} entries in the selected date range
              </p>
            </div>
            {investments.length ? (
              <div className="divide-y divide-[#F3F2EE]">
                {investments.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1C1917]">
                        {entry.products?.name || entry.categories?.name || 'Investment'}
                        {entry.products?.name && (
                          <span className="font-normal text-[#6B6661]"> · {entry.categories?.name}</span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-[#6B6661]">
                        {entry.investment_date}{entry.note ? ` · ${entry.note}` : ''}
                        {!entry.product_id ? ' · Category-wide' : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-sm font-bold tabular-nums text-[#1C1917]">
                        {formatCurrency(entry.amount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEdit(entry)}
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#6B6661] hover:bg-[#F3F2EE]"
                        aria-label="Edit investment"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(entry)}
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#6B6661] hover:bg-red-50 hover:text-[#B91C1C]"
                        aria-label="Delete investment"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Wallet className="mx-auto h-7 w-7 text-[#6B6661]" />
                <p className="mt-2 text-sm font-medium text-[#1C1917]">No investments in this date range</p>
                <p className="mt-1 text-xs text-[#6B6661]">Add a category investment to get started.</p>
              </div>
            )}
          </section>
        </>
      )}

      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Investment' : 'Add Investment'}
        maxWidth="max-w-lg"
        footer={
          <button
            type="button"
            disabled={
              saveMut.isPending ||
              !form.category_id ||
              !form.investment_date ||
              !Number.isFinite(Number(form.amount)) ||
              Number(form.amount) <= 0
            }
            onClick={saveInvestment}
            className="min-h-[44px] w-full rounded-xl bg-[#1B4D3E] text-sm font-semibold text-white disabled:opacity-50"
          >
            {saveMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Saving...</span>
              : 'Save Investment'}
          </button>
        }
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold">Category *</span>
            <select
              value={form.category_id}
              onChange={(event) => {
                const categoryId = event.target.value;
                setForm({
                  ...form,
                  category_id: categoryId,
                  product_id: categoryId === form.category_id ? form.product_id : '',
                });
              }}
              className="h-11 w-full rounded-xl border border-[#E7E5E0] bg-white px-3 text-sm"
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold">Investment amount *</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
                className="h-11 w-full rounded-xl border border-[#E7E5E0] px-3 font-mono text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold">Date *</span>
              <input
                type="date"
                value={form.investment_date}
                onChange={(event) => setForm({ ...form, investment_date: event.target.value })}
                className="h-11 w-full rounded-xl border border-[#E7E5E0] px-3 text-sm"
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold">Note (optional)</span>
            <input
              type="text"
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
              maxLength={240}
              placeholder="e.g. milk stock purchase"
              className="h-11 w-full rounded-xl border border-[#E7E5E0] px-3 text-sm"
            />
          </label>
        </div>
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMut.mutate(deleteTarget.id)}
        loading={deleteMut.isPending}
        title="Delete investment?"
        description="This removes the investment entry from totals and reports."
        confirmLabel="Delete Investment"
        destructive
      />
    </div>
  );
}
