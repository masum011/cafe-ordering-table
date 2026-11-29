import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Plus,
  Minus,
  Trash2,
  Printer,
  CreditCard,
  CheckCircle2,
  Clock,
  Pencil,
} from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ConfirmDialog } from '@cafe/shared/components/ui/ConfirmDialog.jsx';
import { PrintableReceipt } from '@cafe/shared/components/ui/PrintableReceipt.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import {
  ALL_ORDER_STATUSES,
  TABLE_STATUS_LIST,
  formatCurrency,
  formatDateTime,
  formatDuration,
} from '@cafe/shared/utils/format.js';

export function AdminTableDetailPage() {
  const { tableNumber } = useParams();
  const num = Number(tableNumber);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [addItemModal, setAddItemModal] = useState({ open: false, targetOrderId: null });
  const [selectedProdId, setSelectedProdId] = useState('');
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedQty, setSelectedQty] = useState(1);
  const [selectedInstructions, setSelectedInstructions] = useState('');

  const [editInstrItem, setEditInstrItem] = useState(null);
  const [editInstrText, setEditInstrText] = useState('');

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [payMethod, setPayMethod] = useState('UPI');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: catalog } = useQuery({ queryKey: ['catalog'], queryFn: api.getCatalog });
  const { data, isLoading } = useQuery({
    queryKey: ['admin-table-detail', num],
    queryFn: () => api.getAdminTableDetail(num),
    enabled: Boolean(num),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-table-detail', num] });
    queryClient.invalidateQueries({ queryKey: ['admin-tables'] });
    queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
  };

  const tableStatusMut = useMutation({
    mutationFn: (status) => api.updateTableStatus(num, status),
    onSuccess: () => {
      invalidate();
      showToast('Table status updated');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const orderStatusMut = useMutation({
    mutationFn: ({ orderId, status }) => api.updateOrderStatus(orderId, status),
    onSuccess: () => {
      invalidate();
      showToast('Order status updated');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const updateItemMut = useMutation({
    mutationFn: ({ itemId, payload }) => api.updateOrderItem(itemId, payload),
    onSuccess: () => {
      invalidate();
      setEditInstrItem(null);
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const removeItemMut = useMutation({
    mutationFn: (itemId) => api.removeOrderItem(itemId),
    onSuccess: () => {
      invalidate();
      showToast('Item removed from order');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const addProductMut = useMutation({
    mutationFn: () => {
      if (addItemModal.targetOrderId) {
        return api.addOrderItem(addItemModal.targetOrderId, {
          product_id: selectedProdId,
          variant_name: selectedVariant,
          quantity: selectedQty,
          special_instructions: selectedInstructions,
        });
      }
      return api.addAdminTableOrder(num, {
        items: [
          {
            product_id: selectedProdId,
            variant_name: selectedVariant,
            quantity: selectedQty,
            special_instructions: selectedInstructions,
          },
        ],
      });
    },
    onSuccess: () => {
      invalidate();
      setAddItemModal({ open: false, targetOrderId: null });
      setSelectedQty(1);
      setSelectedInstructions('');
      showToast('Product added to table');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const recordPaymentMut = useMutation({
    mutationFn: (sessionId) =>
      api.recordPayment(sessionId, {
        amount: Number(payAmount),
        method: payMethod,
        reference_note: payRef,
      }),
    onSuccess: () => {
      invalidate();
      setPaymentModalOpen(false);
      setPayRef('');
      showToast('Payment recorded');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const closeSessionMut = useMutation({
    mutationFn: () => api.closeTableSession(num),
    onSuccess: () => {
      invalidate();
      setCloseConfirmOpen(false);
      showToast(`Table ${String(num).padStart(2, '0')} settled and freed`);
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  if (isLoading) return <ListSkeleton rows={4} />;

  const currency = outlet?.currency_symbol || '₹';
  const table = data?.table;
  const session = data?.session;
  const products = catalog?.products || [];
  const selectedProd = products.find((p) => p.id === selectedProdId);

  const balance = session
    ? Math.max(0, Number(session.total_amount || 0) - Number(session.paid_amount || 0))
    : 0;

  const openAddModal = (targetOrderId = null) => {
    const first = products[0];
    setSelectedProdId(first?.id || '');
    setSelectedVariant(first?.variants?.[0]?.name || '');
    setSelectedQty(1);
    setSelectedInstructions('');
    setAddItemModal({ open: true, targetOrderId });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/tables"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#E7E5E0] bg-white flex items-center justify-center text-[#1C1917] hover:bg-[#F3F2EE]"
            aria-label="Back to tables"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#1C1917]">
                Table {String(num).padStart(2, '0')}
              </h1>
              {table && <StatusBadge status={table.status} type="table" compact />}
            </div>
            <p className="text-xs text-[#6B6661]">
              {session
                ? `Started ${formatDateTime(session.started_at)} · ${formatDuration(session.started_at)}`
                : 'No active dining session'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={table?.status || 'Available'}
            onChange={(e) => tableStatusMut.mutate(e.target.value)}
            disabled={tableStatusMut.isPending}
            aria-busy={tableStatusMut.isPending}
            aria-label="Change table status"
            className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs font-medium text-[#1C1917]"
          >
            {TABLE_STATUS_LIST.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {tableStatusMut.isPending && <LoadingSpinner />}

          <button
            type="button"
            onClick={() => openAddModal(null)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{session ? 'New Round' : 'Start Order'}</span>
          </button>
        </div>
      </div>

      {!session ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[#1C1917]">Table is currently available</p>
          <p className="text-xs text-[#6B6661]">
            Start an order on behalf of walk-in guests or wait for a customer QR order.
          </p>
          <button
            type="button"
            onClick={() => openAddModal(null)}
            className="min-h-[44px] px-5 rounded-xl bg-[#1B4D3E] text-white text-sm font-medium inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Order Round</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Order Rounds */}
          <div className="lg:col-span-8 space-y-3">
            {(session.orders || []).map((ord) => (
              <section
                key={ord.id}
                className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#F3F2EE]">
                      Round {ord.round_number}
                    </span>
                    <span className="font-mono text-xs text-[#6B6661]">{ord.order_number}</span>
                    <span className="text-xs text-[#6B6661] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(ord.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={ord.status}
                      onChange={(e) => orderStatusMut.mutate({ orderId: ord.id, status: e.target.value })}
                      disabled={orderStatusMut.isPending}
                      aria-busy={orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id}
                      className="h-9 px-2.5 rounded-lg border border-[#E7E5E0] bg-[#FAFAF8] text-xs font-semibold text-[#1C1917]"
                    >
                      {ALL_ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    {orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id && <LoadingSpinner className="w-3.5 h-3.5" />}
                    {ord.status !== 'Served' && ord.status !== 'Cancelled' && (
                      <button
                        type="button"
                        disabled={orderStatusMut.isPending}
                        onClick={() => orderStatusMut.mutate({ orderId: ord.id, status: 'Served' })}
                        aria-busy={orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id}
                        className="min-h-[36px] px-2.5 rounded-lg bg-[#1B4D3E]/10 text-[#1B4D3E] text-xs font-semibold hover:bg-[#1B4D3E] hover:text-white transition-colors whitespace-nowrap disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        {orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id
                          ? <><LoadingSpinner className="w-3.5 h-3.5" /> Updating...</>
                          : 'Mark Served'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="divide-y divide-[#F3F2EE]">
                  {(ord.items || []).map((item) => (
                    <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1C1917]">
                          {item.product_name}
                          {item.variant_name ? <span className="text-xs text-[#6B6661]"> ({item.variant_name})</span> : null}
                        </div>
                        {item.addons?.length > 0 && (
                          <div className="text-xs text-[#6B6661]">
                            + {item.addons.map((a) => a.addon_name).join(', ')}
                          </div>
                        )}
                        {item.special_instructions && (
                          <div className="text-xs text-amber-800">Note: {item.special_instructions}</div>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="flex items-center border border-[#E7E5E0] rounded-lg bg-[#FAFAF8] h-8">
                          <button
                            type="button"
                            disabled={updateItemMut.isPending || removeItemMut.isPending}
                            onClick={() => updateItemMut.mutate({ itemId: item.id, payload: { quantity: item.quantity - 1 } })}
                            aria-busy={updateItemMut.isPending && updateItemMut.variables?.itemId === item.id && updateItemMut.variables.payload.quantity === item.quantity - 1}
                            className="w-8 h-8 flex items-center justify-center hover:bg-white rounded-l-lg disabled:opacity-50"
                            aria-label="Decrease item quantity"
                          >
                            {updateItemMut.isPending && updateItemMut.variables?.itemId === item.id && updateItemMut.variables.payload.quantity === item.quantity - 1
                              ? <LoadingSpinner className="w-3 h-3" />
                              : <Minus className="w-3 h-3" />}
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={updateItemMut.isPending || removeItemMut.isPending}
                            onClick={() => updateItemMut.mutate({ itemId: item.id, payload: { quantity: item.quantity + 1 } })}
                            aria-busy={updateItemMut.isPending && updateItemMut.variables?.itemId === item.id && updateItemMut.variables.payload.quantity === item.quantity + 1}
                            className="w-8 h-8 flex items-center justify-center hover:bg-white rounded-r-lg disabled:opacity-50"
                            aria-label="Increase item quantity"
                          >
                            {updateItemMut.isPending && updateItemMut.variables?.itemId === item.id && updateItemMut.variables.payload.quantity === item.quantity + 1
                              ? <LoadingSpinner className="w-3 h-3" />
                              : <Plus className="w-3 h-3" />}
                          </button>
                        </div>

                        <span className="font-mono text-xs font-semibold tabular-nums w-16 text-right">
                          {formatCurrency(item.line_total, currency)}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            setEditInstrItem(item);
                            setEditInstrText(item.special_instructions || '');
                          }}
                          className="p-1.5 text-[#6B6661] hover:text-[#1C1917] rounded-lg"
                          aria-label="Edit instructions"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={removeItemMut.isPending || updateItemMut.isPending}
                          onClick={() => removeItemMut.mutate(item.id)}
                          aria-busy={removeItemMut.isPending && removeItemMut.variables === item.id}
                          className="p-1.5 text-[#6B6661] hover:text-[#B91C1C] rounded-lg disabled:opacity-50"
                          aria-label="Remove item"
                        >
                          {removeItemMut.isPending && removeItemMut.variables === item.id
                            ? <LoadingSpinner className="w-3.5 h-3.5" />
                            : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E7E5E0]">
                  <button
                    type="button"
                    onClick={() => openAddModal(ord.id)}
                    className="text-xs font-semibold text-[#1B4D3E] hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item to Round {ord.round_number}</span>
                  </button>
                  <span className="font-mono text-xs font-bold tabular-nums">
                    Round Total: {formatCurrency(ord.total_amount, currency)}
                  </span>
                </div>
              </section>
            ))}
          </div>

          {/* Right: Billing & Settlement Panel */}
          <div className="lg:col-span-4 space-y-3">
            <section className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1C1917]">Billing &amp; Settlement</h2>
                <StatusBadge status={session.payment_status} type="payment" compact />
              </div>

              <div className="space-y-2 text-sm pt-1">
                <div className="flex justify-between text-[#6B6661]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#1C1917]">
                    {formatCurrency(session.subtotal_amount, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B6661]">
                  <span>Tax</span>
                  <span className="font-mono tabular-nums text-[#1C1917]">
                    {formatCurrency(session.tax_amount, currency)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-base pt-2 border-t border-[#E7E5E0]">
                  <span>Total Bill</span>
                  <span className="font-mono tabular-nums text-[#1C1917]">
                    {formatCurrency(session.total_amount, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#1B4D3E] font-medium">
                  <span>Paid Amount</span>
                  <span className="font-mono tabular-nums">{formatCurrency(session.paid_amount, currency)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#B91C1C]">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">{formatCurrency(balance, currency)}</span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPayAmount(balance > 0 ? String(balance) : String(session.total_amount || 0));
                    setPaymentModalOpen(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] hover:bg-[#143A2E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Record Payment</span>
                </button>

                <button
                  type="button"
                  onClick={() => setReceiptOpen(true)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7E5E0] bg-white hover:bg-[#F3F2EE] text-[#1C1917] text-sm font-medium inline-flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt / Bill</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCloseConfirmOpen(true)}
                  className="w-full min-h-[44px] rounded-xl border border-[#1B4D3E]/30 bg-[#1B4D3E]/5 hover:bg-[#1B4D3E]/10 text-[#1B4D3E] text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Close &amp; Free Table</span>
                </button>
              </div>

              {(session.payments || []).length > 0 && (
                <div className="pt-3 border-t border-[#E7E5E0] space-y-1.5">
                  <h3 className="text-xs font-semibold text-[#6B6661]">Recorded Payments</h3>
                  {session.payments.map((p) => (
                    <div key={p.id} className="flex justify-between text-xs text-[#44403C]">
                      <span>{p.method}{p.reference_note ? ` (${p.reference_note})` : ''}</span>
                      <span className="font-mono tabular-nums font-medium">{formatCurrency(p.amount, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      <ModalSheet
        open={addItemModal.open}
        onClose={() => setAddItemModal({ open: false, targetOrderId: null })}
        title={addItemModal.targetOrderId ? 'Add Item to Round' : `New Round for Table ${String(num).padStart(2, '0')}`}
        footer={
          <button
            type="button"
            disabled={!selectedProdId || addProductMut.isPending}
            onClick={() => addProductMut.mutate()}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold disabled:opacity-50"
          >
            {addProductMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Adding...</span>
              : 'Add to Table Order'}
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1C1917] mb-1">Product</label>
            <select
              value={selectedProdId}
              onChange={(e) => {
                const next = products.find((p) => p.id === e.target.value);
                setSelectedProdId(e.target.value);
                setSelectedVariant(next?.variants?.[0]?.name || '');
              }}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] bg-white text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id} disabled={p.is_sold_out}>
                  {p.name} — {formatCurrency(p.price, currency)} {p.is_sold_out ? '(Sold Out)' : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedProd?.variants?.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-[#1C1917] mb-1">Variant</label>
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] bg-white text-sm"
              >
                {selectedProd.variants.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} {v.priceDelta > 0 ? `(+${formatCurrency(v.priceDelta, currency)})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1C1917] mb-1">Quantity</label>
            <input
              type="number"
              min={1}
              max={50}
              value={selectedQty}
              onChange={(e) => setSelectedQty(Math.max(1, Number(e.target.value)))}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] bg-white text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C1917] mb-1">Special Instructions</label>
            <input
              type="text"
              value={selectedInstructions}
              onChange={(e) => setSelectedInstructions(e.target.value)}
              placeholder="Optional preparation note..."
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] bg-white text-sm"
            />
          </div>
        </div>
      </ModalSheet>

      {/* Edit Item Instruction Modal */}
      <ModalSheet
        open={Boolean(editInstrItem)}
        onClose={() => setEditInstrItem(null)}
        title={`Edit Note · ${editInstrItem?.product_name || ''}`}
        footer={
          <button
            type="button"
            disabled={updateItemMut.isPending}
            aria-busy={updateItemMut.isPending && 'special_instructions' in (updateItemMut.variables?.payload || {})}
            onClick={() =>
              updateItemMut.mutate({
                itemId: editInstrItem.id,
                payload: { special_instructions: editInstrText },
              })
            }
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold disabled:opacity-60"
          >
            {updateItemMut.isPending && 'special_instructions' in (updateItemMut.variables?.payload || {})
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Saving...</span>
              : 'Save Note'}
          </button>
        }
      >
        <textarea
          rows={3}
          value={editInstrText}
          onChange={(e) => setEditInstrText(e.target.value)}
          placeholder="Special instructions..."
          className="w-full rounded-xl border border-[#E7E5E0] p-3 text-sm"
        />
      </ModalSheet>

      {/* Record Payment Modal */}
      <ModalSheet
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Record Table Payment"
        subtitle={`Balance due: ${formatCurrency(balance, currency)}`}
        footer={
          <button
            type="button"
            disabled={recordPaymentMut.isPending || !Number(payAmount)}
            aria-busy={recordPaymentMut.isPending}
            onClick={() => recordPaymentMut.mutate(session.id)}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold disabled:opacity-50"
          >
            {recordPaymentMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Recording...</span>
              : `Save Payment (${formatCurrency(payAmount || 0, currency)})`}
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">Payment Method</label>
            <div className="grid grid-cols-4 gap-2">
              {['Cash', 'UPI', 'Card', 'Other'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                    payMethod === m
                      ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white'
                      : 'bg-white border-[#E7E5E0] text-[#1C1917]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C1917] mb-1">Amount ({currency})</label>
            <input
              type="number"
              step="0.01"
              min="1"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C1917] mb-1">Reference Note (Optional)</label>
            <input
              type="text"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="UPI Ref / Last 4 digits..."
              className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
            />
          </div>
        </div>
      </ModalSheet>

      {/* Printable Receipt Modal */}
      <ModalSheet
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        title="Printable Bill"
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => window.print()}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Print Bill</span>
          </button>
        }
      >
        <PrintableReceipt outlet={outlet} session={session} />
      </ModalSheet>

      {/* Close Session Confirm */}
      <ConfirmDialog
        open={closeConfirmOpen}
        onClose={() => setCloseConfirmOpen(false)}
        onConfirm={() => closeSessionMut.mutate()}
        loading={closeSessionMut.isPending}
        title={`Close Table ${String(num).padStart(2, '0')} Session?`}
        description={
          balance > 0.01
            ? `There is still an unpaid balance of ${formatCurrency(balance, currency)}. Are you sure you want to close and free this table?`
            : 'All rounds will be marked Completed and the table will become Available for new guests.'
        }
        confirmLabel="Close & Free Table"
        destructive={balance > 0.01}
      />
    </div>
  );
}
