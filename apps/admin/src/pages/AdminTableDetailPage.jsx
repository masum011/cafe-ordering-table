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
  Pencil,
  Search,
} from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ConfirmDialog } from '@cafe/shared/components/ui/ConfirmDialog.jsx';
import { PrintableReceipt } from '@cafe/shared/components/ui/PrintableReceipt.jsx';
import { ProductMedia } from '@cafe/shared/components/ui/ProductMedia.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import {
  ALL_ORDER_STATUSES,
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
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null);
  const [selectedProdId, setSelectedProdId] = useState('');
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedQty, setSelectedQty] = useState(1);
  const [selectedInstructions, setSelectedInstructions] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [productSearch, setProductSearch] = useState('');
  const [draftItems, setDraftItems] = useState([]);
  const [isRefreshingAfterOrder, setIsRefreshingAfterOrder] = useState(false);

  const [editInstrItem, setEditInstrItem] = useState(null);
  const [editInstrText, setEditInstrText] = useState('');

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [payMethod, setPayMethod] = useState('UPI');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [paymentComplete, setPaymentComplete] = useState(false);

  const [receiptOpen, setReceiptOpen] = useState(false);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: catalog } = useQuery({ queryKey: ['catalog'], queryFn: api.getCatalog });
  const { data, isLoading } = useQuery({
    queryKey: ['admin-table-detail', num],
    queryFn: () => api.getAdminTableDetail(num),
    enabled: Boolean(num),
  });

  const invalidate = () => {
    const tableRefresh = queryClient.invalidateQueries({ queryKey: ['admin-table-detail', num] });
    queryClient.invalidateQueries({ queryKey: ['admin-tables'] });
    queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    return tableRefresh;
  };

  const orderStatusMut = useMutation({
    mutationFn: ({ orderId, status }) => api.updateOrderStatus(orderId, status),
    onSuccess: (_result, variables) => {
      invalidate();
      if (variables.status === 'Cancelled') {
        setCancelOrderTarget(null);
        showToast('Order cancelled');
      } else {
        showToast('Order status updated');
      }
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
        items: draftItems.map(({ product_id, variant_name, quantity, special_instructions }) => ({
          product_id,
          variant_name,
          quantity,
          special_instructions,
        })),
      });
    },
    onSuccess: async () => {
      setIsRefreshingAfterOrder(true);
      setAddItemModal({ open: false, targetOrderId: null });
      setDraftItems([]);
      setSelectedQty(1);
      setSelectedInstructions('');
      try {
        await invalidate();
        showToast(addItemModal.targetOrderId ? 'Item added to round' : 'New round placed');
      } catch (error) {
        showToast(`Order saved, but table data could not refresh: ${error.message}`, 'error');
      } finally {
        setIsRefreshingAfterOrder(false);
      }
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
      setPaymentComplete(false);
      setPayRef('');
      showToast(paymentComplete ? `Payment complete — Table ${String(num).padStart(2, '0')} freed` : 'Partial payment recorded');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  if (isLoading) return <ListSkeleton rows={4} />;

  const currency = outlet?.currency_symbol || '₹';
  const table = data?.table;
  const session = data?.session;
  const products = catalog?.products || [];
  const categories = catalog?.categories || [];
  const availableProducts = products.filter((product) => !product.is_sold_out);
  const selectedProd = availableProducts.find((p) => p.id === selectedProdId);
  const searchTerm = productSearch.trim().toLowerCase();
  const productGroups = categories
    .filter((category) => selectedCategory === 'all' || category.id === selectedCategory)
    .map((category) => ({
      category,
      products: availableProducts.filter((product) => {
        if (product.category_id !== category.id) return false;
        if (!searchTerm) return true;
        return (
          product.name.toLowerCase().includes(searchTerm) ||
          (product.description || '').toLowerCase().includes(searchTerm)
        );
      }),
    }))
    .filter((group) => group.products.length > 0);
  const selectedVariantOption = selectedProd?.variants?.find((variant) => variant.name === selectedVariant);
  const selectedUnitPrice =
    Number(selectedProd?.price || 0) + Number(selectedVariantOption?.priceDelta || 0);
  const draftQuantity = draftItems.reduce((sum, item) => sum + item.quantity, 0);
  const draftTotal = draftItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  const balance = session
    ? Math.max(0, Number(session.total_amount || 0) - Number(session.paid_amount || 0))
    : 0;

  const openAddModal = (targetOrderId = null) => {
    const first = availableProducts[0];
    setSelectedProdId(first?.id || '');
    setSelectedVariant(first?.variants?.[0]?.name || '');
    setSelectedQty(1);
    setSelectedInstructions('');
    setDraftItems([]);
    setSelectedCategory('all');
    setProductSearch('');
    setAddItemModal({ open: true, targetOrderId });
  };

  const handleProductSelection = (product) => {
    if (addItemModal.targetOrderId) {
      setSelectedProdId(product.id);
      setSelectedVariant(product.variants?.[0]?.name || '');
      setSelectedQty(1);
      setSelectedInstructions('');
      return;
    }

    const variantName = product.variants?.[0]?.name || '';
    const variant = product.variants?.find((item) => item.name === variantName);
    const unitPrice = Number(product.price || 0) + Number(variant?.priceDelta || 0);
    setSelectedProdId(product.id);
    setDraftItems((current) => {
      const existingIndex = current.findIndex(
        (item) =>
          item.product_id === product.id &&
          item.variant_name === variantName &&
          !item.special_instructions
      );
      if (existingIndex < 0) {
        return [
          ...current,
          {
            id: `${product.id}-${variantName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            product_id: product.id,
            product_name: product.name,
            variant_name: variantName,
            unitPrice,
            quantity: 1,
            special_instructions: '',
          },
        ];
      }
      return current.map((item, index) =>
        index === existingIndex
          ? { ...item, quantity: Math.min(50, item.quantity + 1) }
          : item
      );
    });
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
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ord.status === 'Cancelled' ? (
                      <StatusBadge status={ord.status} type="order" compact />
                    ) : (
                      <select
                        value={ord.status}
                        onChange={(e) => orderStatusMut.mutate({ orderId: ord.id, status: e.target.value })}
                        disabled={orderStatusMut.isPending}
                        aria-busy={orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id}
                        className="h-9 px-2.5 rounded-lg border border-[#E7E5E0] bg-[#FAFAF8] text-xs font-semibold text-[#1C1917]"
                      >
                        {ALL_ORDER_STATUSES.filter((status) => status !== 'Cancelled').map((status) => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                    )}
                    {orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id && <LoadingSpinner className="w-3.5 h-3.5" />}
                    {ord.status !== 'Confirmed' && ord.status !== 'Cancelled' && (
                      <button
                        type="button"
                        disabled={orderStatusMut.isPending}
                        onClick={() => orderStatusMut.mutate({ orderId: ord.id, status: 'Confirmed' })}
                        aria-busy={orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id}
                        className="min-h-[36px] px-2.5 rounded-lg bg-[#1B4D3E]/10 text-[#1B4D3E] text-xs font-semibold hover:bg-[#1B4D3E] hover:text-white transition-colors whitespace-nowrap disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        {orderStatusMut.isPending && orderStatusMut.variables?.orderId === ord.id
                          ? <><LoadingSpinner className="w-3.5 h-3.5" /> Updating...</>
                          : 'Mark Confirmed'}
                      </button>
                    )}
                    {ord.status !== 'Cancelled' && (
                      <button
                        type="button"
                        disabled={orderStatusMut.isPending}
                        onClick={() => setCancelOrderTarget(ord)}
                        aria-label={`Cancel order ${ord.order_number}`}
                        className="min-h-[36px] px-2.5 rounded-lg border border-red-200 bg-red-50 text-[#B91C1C] text-xs font-semibold hover:bg-[#B91C1C] hover:text-white transition-colors whitespace-nowrap disabled:opacity-60"
                      >
                        Cancel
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
                    setPaymentComplete(false);
                    setPayAmount(balance > 0 ? String(balance) : String(session.total_amount || 0));
                    setPaymentModalOpen(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] hover:bg-[#143A2E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Record Partial Payment</span>
                </button>

                {balance > 0.01 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentComplete(true);
                      setPayAmount(String(balance));
                      setPaymentModalOpen(true);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-[#1B4D3E] bg-white text-[#1B4D3E] text-sm font-bold inline-flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Payment Complete</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setReceiptOpen(true)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7E5E0] bg-white hover:bg-[#F3F2EE] text-[#1C1917] text-sm font-medium inline-flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt / Bill</span>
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
            disabled={
              (addItemModal.targetOrderId ? !selectedProd : draftItems.length === 0) ||
              addProductMut.isPending
            }
            onClick={() => addProductMut.mutate()}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold disabled:opacity-50"
          >
            {addProductMut.isPending
              ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Adding...</span>
              : addItemModal.targetOrderId
                ? `Add Item · ${formatCurrency(selectedUnitPrice * selectedQty, currency)}`
                : `Place Round · ${draftQuantity} ${draftQuantity === 1 ? 'item' : 'items'} · ${formatCurrency(draftTotal, currency)}`}
          </button>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#1C1917]">Choose a category</p>
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[36px] shrink-0 rounded-full border px-3 text-xs font-semibold ${
                  selectedCategory === 'all'
                    ? 'border-[#1B4D3E] bg-[#1B4D3E] text-white'
                    : 'border-[#E7E5E0] bg-white text-[#44403C]'
                }`}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`min-h-[36px] shrink-0 rounded-full border px-3 text-xs font-semibold ${
                    selectedCategory === category.id
                      ? 'border-[#1B4D3E] bg-[#1B4D3E] text-white'
                      : 'border-[#E7E5E0] bg-white text-[#44403C]'
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6661]" />
            <input
              type="search"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-white pl-9 pr-3 text-sm focus:border-[#1B4D3E] focus:outline-none"
            />
          </div>

          {!addItemModal.targetOrderId && draftItems.length > 0 && (
            <section className="space-y-2 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#1C1917]">Round items</h3>
                <span className="text-xs text-[#6B6661]">
                  {draftQuantity} {draftQuantity === 1 ? 'item' : 'items'}
                </span>
              </div>
              <div className="max-h-48 divide-y divide-[#E7E5E0] overflow-y-auto overscroll-contain pr-1">
                {draftItems.map((item) => {
                  const product = availableProducts.find((entry) => entry.id === item.product_id);
                  return (
                    <div key={item.id} className="space-y-2 py-2 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#1C1917]">{item.product_name}</p>
                          <p className="truncate text-[11px] text-[#6B6661]">
                            {formatCurrency(item.unitPrice * item.quantity, currency)}
                          </p>
                        </div>
                        <div className="flex h-8 shrink-0 items-center rounded-lg border border-[#E7E5E0] bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((current) =>
                                current.map((draftItem) =>
                                  draftItem.id === item.id
                                    ? { ...draftItem, quantity: Math.max(1, draftItem.quantity - 1) }
                                    : draftItem
                                )
                              )
                            }
                            className="flex h-8 w-7 items-center justify-center rounded-l-lg hover:bg-[#F3F2EE]"
                            aria-label={`Decrease ${item.product_name} quantity`}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center font-mono text-xs font-semibold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((current) =>
                                current.map((draftItem) =>
                                  draftItem.id === item.id
                                    ? { ...draftItem, quantity: Math.min(50, draftItem.quantity + 1) }
                                    : draftItem
                                )
                              )
                            }
                            className="flex h-8 w-7 items-center justify-center rounded-r-lg hover:bg-[#F3F2EE]"
                            aria-label={`Increase ${item.product_name} quantity`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDraftItems((current) => current.filter((draftItem) => draftItem.id !== item.id))}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B6661] hover:bg-red-50 hover:text-[#B91C1C]"
                          aria-label={`Remove ${item.product_name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {product?.variants?.length > 0 && (
                        <select
                          value={item.variant_name}
                          onChange={(e) => {
                            const variantName = e.target.value;
                            const variant = product.variants.find((entry) => entry.name === variantName);
                            const unitPrice = Number(product.price || 0) + Number(variant?.priceDelta || 0);
                            setDraftItems((current) =>
                              current.map((draftItem) =>
                                draftItem.id === item.id
                                  ? { ...draftItem, variant_name: variantName, unitPrice }
                                  : draftItem
                              )
                            );
                          }}
                          aria-label={`Variant for ${item.product_name}`}
                          className="h-9 w-full rounded-lg border border-[#E7E5E0] bg-white px-2 text-xs"
                        >
                          {product.variants.map((variant) => (
                            <option key={variant.name} value={variant.name}>
                              {variant.name}
                              {Number(variant.priceDelta) > 0
                                ? ` (+${formatCurrency(variant.priceDelta, currency)})`
                                : ''}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {!catalog ? (
            <div className="rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] p-4 text-center text-sm text-[#6B6661]">
              Loading products...
            </div>
          ) : productGroups.length > 0 ? (
            <div className="max-h-64 space-y-4 overflow-y-auto pr-1">
              {productGroups.map(({ category, products: categoryProducts }) => (
                <section key={category.id} className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B6661]">
                    {category.name}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {categoryProducts.map((product) => {
                      const addedQuantity = draftItems
                        .filter((item) => item.product_id === product.id)
                        .reduce((sum, item) => sum + item.quantity, 0);
                      const isSelected = addItemModal.targetOrderId
                        ? selectedProdId === product.id
                        : addedQuantity > 0;
                      return (
                        <button
                          key={product.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleProductSelection(product)}
                          className={`flex min-w-0 items-center gap-2.5 rounded-xl border p-2 text-left transition-colors ${
                            isSelected
                              ? 'border-[#1B4D3E] bg-[#1B4D3E]/5 ring-1 ring-[#1B4D3E]/20'
                              : 'border-[#E7E5E0] bg-white hover:bg-[#FAFAF8]'
                          }`}
                        >
                          <ProductMedia
                            src={product.image_url}
                            name={product.name}
                            requiresAge={product.requires_age_verification}
                            aspectClass="h-12 w-12 shrink-0"
                            className="rounded-lg"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block line-clamp-2 text-sm font-semibold text-[#1C1917]">
                              {product.name}
                            </span>
                            <span className="mt-0.5 block text-xs text-[#6B6661]">
                              {formatCurrency(product.price, currency)}
                              {product.variants?.length > 0 && ` · ${product.variants.length} sizes`}
                            </span>
                          </span>
                          {addedQuantity > 0 && !addItemModal.targetOrderId ? (
                            <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[#1B4D3E] px-1.5 text-[10px] font-bold text-white">
                              {addedQuantity}
                            </span>
                          ) : isSelected ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B4D3E]" />
                          ) : (
                            <Plus className="h-4 w-4 shrink-0 text-[#6B6661]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] p-4 text-center text-sm text-[#6B6661]">
              No available products in this category.
            </div>
          )}

          {selectedProd && addItemModal.targetOrderId && (
            <div className="space-y-3 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#6B6661]">Selected Product</p>
                  <p className="truncate text-sm font-bold text-[#1C1917]">{selectedProd.name}</p>
                </div>
                <p className="shrink-0 font-mono text-sm font-bold text-[#1C1917]">
                  {formatCurrency(selectedUnitPrice, currency)}
                </p>
              </div>

              {selectedProd.variants?.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1C1917]">Variant</label>
                  <select
                    value={selectedVariant}
                    onChange={(e) => setSelectedVariant(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-white px-3 text-sm"
                  >
                    {selectedProd.variants.map((variant) => (
                      <option key={variant.name} value={variant.name}>
                        {variant.name}
                        {Number(variant.priceDelta) > 0
                          ? ` (+${formatCurrency(variant.priceDelta, currency)})`
                          : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1C1917]">Quantity</label>
                  <div className="flex h-10 items-center rounded-xl border border-[#E7E5E0] bg-white">
                    <button
                      type="button"
                      onClick={() => setSelectedQty((quantity) => Math.max(1, quantity - 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-l-xl text-[#1C1917] hover:bg-[#F3F2EE]"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={selectedQty}
                      onChange={(e) => setSelectedQty(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                      className="h-10 min-w-0 flex-1 border-x border-[#E7E5E0] text-center text-sm font-mono"
                      aria-label="Quantity"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedQty((quantity) => Math.min(50, quantity + 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-r-xl text-[#1C1917] hover:bg-[#F3F2EE]"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1C1917]">
                    Special Instructions
                  </label>
                  <input
                    type="text"
                    value={selectedInstructions}
                    onChange={(e) => setSelectedInstructions(e.target.value)}
                    placeholder="Optional preparation note..."
                    className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-white px-3 text-sm"
                  />
                </div>
              </div>
            </div>
          )}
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
        title={paymentComplete ? 'Complete Table Payment' : 'Record Partial Payment'}
        subtitle={paymentComplete
          ? `Full payment ${formatCurrency(balance, currency)} — table will be freed automatically`
          : `Balance due: ${formatCurrency(balance, currency)}`}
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
              : paymentComplete
                ? `Complete Payment (${formatCurrency(payAmount || 0, currency)})`
                : `Save Partial Payment (${formatCurrency(payAmount || 0, currency)})`}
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

      <ConfirmDialog
        open={Boolean(cancelOrderTarget)}
        onClose={() => {
          if (!orderStatusMut.isPending) setCancelOrderTarget(null);
        }}
        onConfirm={() =>
          orderStatusMut.mutate({ orderId: cancelOrderTarget.id, status: 'Cancelled' })
        }
        loading={orderStatusMut.isPending}
        title={`Cancel Round ${cancelOrderTarget?.round_number || ''}?`}
        description={`Cancel order ${cancelOrderTarget?.order_number || ''}? If this is the last active round, the table will become available automatically.`}
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        destructive
      />

      {isRefreshingAfterOrder && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1C1917]/35 px-4 backdrop-blur-[2px]"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-[#E7E5E0] bg-white px-5 py-4 shadow-2xl">
            <LoadingSpinner className="h-6 w-6 text-[#1B4D3E]" />
            <div>
              <p className="text-sm font-bold text-[#1C1917]">Refreshing table data</p>
              <p className="mt-0.5 text-xs text-[#6B6661]">Loading the latest order and table status...</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
