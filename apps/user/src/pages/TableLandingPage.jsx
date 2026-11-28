import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { QrCode, ArrowRight, ShieldCheck, Store, Bike, MapPin, Phone, User } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { TableGridSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';

export function TableEntryRedirect() {
  const { tableNumber } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { setOrderPreference, setTableNumber, setTableSessionToken } = useSessionStore();
  const [error, setError] = useState('');

  useEffect(() => {
    const num = Number(tableNumber);
    if (!num || num < 1 || num > 12) {
      setError('Invalid table QR code. Please select a table between 1 and 12.');
      return;
    }

    let cancelled = false;
    api
      .joinTableSession(num)
      .then((res) => {
        if (cancelled) return;
        setOrderPreference('at_outlet');
        setTableNumber(num);
        if (res.session?.session_token) {
          setTableSessionToken(num, res.session.session_token);
        }
        navigate('/menu', { replace: true });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Unable to connect to table');
        showToast(err.message || 'Unable to join table', 'error');
      });

    return () => {
      cancelled = true;
    };
  }, [tableNumber, navigate, setOrderPreference, setTableNumber, setTableSessionToken, showToast]);

  if (error) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-4 bg-[#FAFAF8]">
        <div className="max-w-sm w-full bg-white border border-[#E7E5E0] rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm text-[#B91C1C] font-medium">{error}</p>
          <Link
            to="/"
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D92626] text-white text-sm font-medium"
          >
            Choose Order Preference
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-[#FAFAF8]">
      <img
        src="/assets/aistudio/apna-tea-logo_dfdb7a1b.svg"
        alt="ApnaTea"
        className="w-12 h-12 rounded-full mb-3 animate-pulse object-contain"
      />
      <p className="text-sm font-medium text-[#1C1917]">Connecting to Table {String(tableNumber).padStart(2, '0')}...</p>
    </div>
  );
}

export function TableLandingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSwitching = searchParams.get('switch') === '1';
  const staffDeskUrl =
    import.meta.env.DEV
  ? `${window.location.protocol}//${window.location.hostname}:5174/admin/login`
  : 'https://adminapna.netlify.app/admin/login';

  const { showToast } = useToast();
  const {
    orderPreference,
    tableNumber,
    deliveryInfo,
    setOrderPreference,
    setTableNumber,
    setTableSessionToken,
    setDeliveryInfo,
  } = useSessionStore();

  const [selectedPref, setSelectedPref] = useState(
    orderPreference === 'local_delivery' ? 'local_delivery' : 'at_outlet'
  );
  const [joiningTable, setJoiningTable] = useState(null);
  const [name, setName] = useState(deliveryInfo?.name || '');
  const [phone, setPhone] = useState(deliveryInfo?.phone || '');
  const [address, setAddress] = useState(deliveryInfo?.address || '');

  const { data: outlet } = useQuery({
    queryKey: ['outlet'],
    queryFn: api.getOutlet,
  });

  const { data: tables = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['tables'],
    queryFn: api.getTables,
  });

  // Auto-enter menu only if returning cleanly without explicit ?switch=1
  useEffect(() => {
    if (isSwitching) return;
    if (orderPreference === 'local_delivery' && deliveryInfo?.address?.trim()) {
      navigate('/menu', { replace: true });
      return;
    }
    if (orderPreference === 'at_outlet' && tableNumber && tableNumber >= 1 && tableNumber <= 12) {
      navigate('/menu', { replace: true });
    }
  }, [isSwitching, orderPreference, tableNumber, deliveryInfo?.address, navigate]);

  const handleSelectTable = async (num) => {
    try {
      setJoiningTable(num);
      const res = await api.joinTableSession(num);
      setOrderPreference('at_outlet');
      setTableNumber(num);
      if (res.session?.session_token) {
        setTableSessionToken(num, res.session.session_token);
      }
      navigate('/menu');
    } catch (err) {
      showToast(err.message || 'Could not open table', 'error');
    } finally {
      setJoiningTable(null);
    }
  };

  const handleContinueDelivery = (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !address.trim()) {
      showToast('Please enter your name, phone number, and delivery address.', 'error');
      return;
    }
    setOrderPreference('local_delivery');
    setDeliveryInfo({
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
    });
    navigate('/menu');
  };

  return (
    <div className="min-h-dvh bg-[#FAFAF8] flex flex-col">
      <header className="border-b border-[#E7E5E0] bg-white">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/apna-tea-logo_dfdb7a1b.svg"
              alt="ApnaTea"
              className="w-9 h-9 rounded-full object-contain shrink-0 shadow-2xs"
            />
            <span className="font-display font-bold text-base tracking-tight text-[#1C1917]">
              {outlet?.name || 'ApnaTea'}
            </span>
          </div>
          <a
            href='https://adminapna.netlify.app/admin/login'
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E7E5E0] text-xs font-medium text-[#1C1917] hover:bg-[#F3F2EE] flex items-center gap-1.5 whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#D92626]" />
            <span>Staff Desk</span>
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 md:py-10 space-y-6">
        <div className="max-w-xl flex items-center justify-between gap-4 bg-white border border-[#E7E5E0] rounded-2xl p-4 shadow-2xs">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D92626] mb-1">
              <QrCode className="w-3.5 h-3.5" />
              <span>Order Preference</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#1C1917] tracking-tight leading-tight text-balance">
              How would you like to order today?
            </h1>
            <p className="text-xs text-[#6B6661] mt-1.5 font-medium leading-relaxed">
              {outlet?.address || 'Ashapur Road, Chanchal, Malda Division, West Bengal'}
            </p>
          </div>
          <div className="w-24 h-20 sm:w-32 sm:h-24 rounded-xl overflow-hidden border border-[#E7E5E0] bg-[#F3F2EE] shrink-0">
            <img
              src="/assets/aistudio/apna-tea-outlet-480w_63ada6d8.webp"
              alt={outlet?.name || 'ApnaTea Outlet'}
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>

        {/* Order Preference Cards: At Outlet vs Local Delivery */}
        <div className="grid grid-cols-2 gap-3 max-w-xl" role="tablist" aria-label="Order Preference">
          <button
            type="button"
            role="tab"
            aria-selected={selectedPref === 'at_outlet'}
            onClick={() => setSelectedPref('at_outlet')}
            className={`text-left rounded-2xl p-3.5 sm:p-4 border-2 transition-all flex flex-col gap-2 ${
              selectedPref === 'at_outlet'
                ? 'border-[#D92626] bg-[#FEF2F2]/60 shadow-xs'
                : 'border-[#E7E5E0] bg-white hover:border-[#D6D3CD]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  selectedPref === 'at_outlet' ? 'bg-[#D92626] text-white' : 'bg-[#F3F2EE] text-[#44403C]'
                }`}
              >
                <Store className="w-4.5 h-4.5" />
              </div>
              {selectedPref === 'at_outlet' && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#D92626]">Selected</span>
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-[#1C1917]">At Outlet</div>
              <div className="text-[11px] text-[#6B6661] leading-snug mt-0.5">
                Sit at Tables 01–12 &amp; order
              </div>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={selectedPref === 'local_delivery'}
            onClick={() => setSelectedPref('local_delivery')}
            className={`text-left rounded-2xl p-3.5 sm:p-4 border-2 transition-all flex flex-col gap-2 ${
              selectedPref === 'local_delivery'
                ? 'border-[#D92626] bg-[#FEF2F2]/60 shadow-xs'
                : 'border-[#E7E5E0] bg-white hover:border-[#D6D3CD]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  selectedPref === 'local_delivery' ? 'bg-[#D92626] text-white' : 'bg-[#F3F2EE] text-[#44403C]'
                }`}
              >
                <Bike className="w-4.5 h-4.5" />
              </div>
              {selectedPref === 'local_delivery' && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#D92626]">Selected</span>
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-[#1C1917]">Local Delivery</div>
              <div className="text-[11px] text-[#6B6661] leading-snug mt-0.5">
                Delivered locally around Chanchal
              </div>
            </div>
          </button>
        </div>

        {/* Conditional Body based on Order Preference */}
        <AnimatePresence mode="wait" initial={false}>
          {selectedPref === 'at_outlet' ? (
            <motion.section
              key="at_outlet"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1C1917]">Select Your Table</h2>
                <span className="text-xs text-[#6B6661]">12 Tables</span>
              </div>

              {isLoading ? (
                <TableGridSkeleton count={12} />
              ) : isError ? (
                <div className="bg-white border border-[#E7E5E0] rounded-2xl p-6 text-center space-y-3">
                  <p className="text-sm text-[#B91C1C]">
                    Unable to load tables. Check your connection and try again.
                  </p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="min-h-[40px] px-4 rounded-xl bg-[#D92626] text-white text-xs font-semibold"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {tables.map((t) => {
                    const isBusy = t.status !== 'Available';
                    return (
                      <motion.button
                        key={t.id}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        disabled={joiningTable === t.table_number}
                        onClick={() => handleSelectTable(t.table_number)}
                        className="group text-left bg-white hover:border-[#D92626] border border-[#E7E5E0] rounded-2xl p-4 transition-colors flex flex-col justify-between min-h-[104px]"
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="font-mono font-semibold text-base text-[#1C1917] tabular-nums">
                            Table {String(t.table_number).padStart(2, '0')}
                          </span>
                          <ArrowRight className="w-4 h-4 text-[#6B6661] group-hover:text-[#D92626] group-hover:translate-x-0.5 transition-transform" />
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#6B6661] mt-3">
                          <span>{t.capacity} seats</span>
                          <span className={isBusy ? 'text-amber-700 font-medium' : 'text-[#1B4D3E] font-medium'}>
                            {isBusy ? 'Active session' : 'Ready'}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </motion.section>
          ) : (
            <motion.section
              key="local_delivery"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-[#1C1917]">Local Delivery Details</h2>
                <p className="text-xs text-[#6B6661] mt-0.5">
                  Enter where we should deliver your order locally near {outlet?.address || 'Ashapur Road, Chanchal'}.
                </p>
              </div>

              <form onSubmit={handleContinueDelivery} className="space-y-3.5">
                <div>
                  <label htmlFor="delivery-name" className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Your Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#6B6661] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="delivery-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] text-sm text-[#1C1917] focus:outline-none focus:border-[#D92626] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="delivery-phone" className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#6B6661] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="delivery-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Enter 10-digit phone number"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] text-sm text-[#1C1917] focus:outline-none focus:border-[#D92626] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="delivery-address" className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Local Delivery Address / Landmark
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#6B6661] absolute left-3.5 top-3.5" />
                    <textarea
                      id="delivery-address"
                      rows={2}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House/shop name, street, landmark in Chanchal..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] text-sm text-[#1C1917] focus:outline-none focus:border-[#D92626] transition-colors"
                    />
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  className="w-full min-h-[46px] rounded-xl bg-[#D92626] hover:bg-[#B91C1C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Continue to Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </form>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-[#E7E5E0] bg-white/80 mt-8">
        <div className="max-w-4xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#6B6661]">
          <p>
            <strong className="font-semibold text-[#1C1917]">{outlet?.name || 'ApnaTea'}</strong> · Tea Shop &amp; Coffee Shop ·{' '}
            {outlet?.address || 'Ashapur Road, Chanchal, Malda Division, West Bengal'}
          </p>
          <Link
            to="/menu"
            className="font-medium text-[#D92626] hover:underline whitespace-nowrap"
          >
            Browse Full Menu
          </Link>
        </div>
      </footer>
    </div>
  );
}
