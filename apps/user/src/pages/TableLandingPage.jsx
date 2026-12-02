import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  QrCode,
  ArrowRight,
  ChevronRight,
  Check,
  ShieldCheck,
  Coffee,
  Store,
  Bike,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { TableGridSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { ADMIN_APP_URL } from '@cafe/shared/lib/appUrls.js';

export function TableEntryRedirect() {
  const { tableNumber } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { setOrderPreference, setTableNumber, setTableSessionToken } = useSessionStore();
  const [error, setError] = useState('');

  useEffect(() => {
    const num = Number(tableNumber);
    if (!num || num < 1 || num > 18) {
      setError('Invalid table QR code. Please select a table between 1 and 18.');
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
      <div className="customer-theme min-h-dvh flex items-center justify-center p-4">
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
    <div className="customer-theme min-h-dvh flex flex-col items-center justify-center p-6">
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
    if (orderPreference === 'at_outlet' && tableNumber && tableNumber >= 1 && tableNumber <= 18) {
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
    <div className="customer-theme min-h-dvh flex flex-col">
      <header className="border-b border-[#E7E5E0] bg-white/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-10 h-[72px] sm:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-amber-500 flex items-center justify-center shrink-0">
              <Coffee className="w-6 h-6 sm:w-7 sm:h-7 text-[#75451D]" strokeWidth={1.6} />
            </span>
            <span className="font-display font-bold text-xl sm:text-3xl tracking-tight text-[#1C1917]">
              {outlet?.name || 'ApnaTea'}
            </span>
          </div>
          <a
            href={`${ADMIN_APP_URL}/`}
            className="min-h-[36px] sm:min-h-12 px-3 sm:px-5 py-1.5 rounded-full border border-[#A8937E] text-sm sm:text-base font-medium text-[#4A3525] hover:bg-[#F3F2EE] flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 sm:w-[14px] sm:h-[14px] text-amber-700" />
            <span>Admin Login</span>
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-10 pt-5 pb-8 space-y-4 sm:space-y-5">
        <section className="relative isolate min-h-[245px] sm:min-h-[270px] flex items-center overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute right-[-4%] top-1/2 -translate-y-1/2 w-[55%] sm:w-[48%] h-[82%] rounded-full bg-[radial-gradient(ellipse,rgba(224,175,112,0.34)_0%,rgba(232,202,162,0.2)_42%,transparent_74%)] blur-xl"
          />
          <div className="relative z-10 max-w-[55%] sm:max-w-[62%] py-5">
            <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-amber-700 mb-2">
              <QrCode className="w-5 h-5" />
              <span>Order Preference</span>
            </div>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#38271B] tracking-tight leading-[1.12] text-balance">
              How would you like to order today?
            </h1>
            <p className="flex max-w-[190px] sm:max-w-[330px] items-start gap-2 text-[11px] sm:text-xs text-[#725D49] mt-3 font-medium leading-relaxed">
              <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{outlet?.address || 'Ashapur Road, Chanchal, Malda Division, West Bengal'}</span>
            </p>
          </div>
          <img
            src="/assets/aistudio/apnatea-hero-chai.png"
            alt=""
            aria-hidden="true"
            className="absolute z-0 right-[-8%] sm:right-0 top-0 w-[56%] sm:w-[48%] max-w-[390px] h-auto object-contain pointer-events-none drop-shadow-[0_18px_22px_rgba(80,48,21,0.2)]"
          />
        </section>

        {/* Order Preference Cards: At Outlet vs Local Delivery */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4" role="tablist" aria-label="Order Preference">
          <button
            type="button"
            role="tab"
            aria-selected={selectedPref === 'at_outlet'}
            onClick={() => setSelectedPref('at_outlet')}
            className={`text-left rounded-[22px] px-3 sm:px-4 py-2.5 sm:py-3 border-2 transition-all flex flex-col gap-1.5 sm:gap-2 min-h-[120px] sm:min-h-[148px] ${
              selectedPref === 'at_outlet'
                ? 'border-amber-500 bg-[#FFF0D7] shadow-[0_8px_24px_rgba(166,99,24,0.12)]'
                : 'border-[#DFCFBA] bg-[#FFFAF1]/85 backdrop-blur-sm hover:border-amber-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center ${
                  selectedPref === 'at_outlet' ? 'bg-amber-500 text-[#3A210F]' : 'bg-[#F1E4D1] text-[#75451D]'
                }`}
              >
                <Store className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
              </div>
              {selectedPref === 'at_outlet' && (
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-500 text-[#3A210F] flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={3} />
                </span>
              )}
            </div>
            <div>
              <div className="text-[15px] sm:text-lg font-bold text-[#352619]">At Outlet</div>
              <div className="text-xs sm:text-[13px] text-[#796958] leading-[1.25] mt-0.5">
                Sit at Tables 01–18 &amp; order
              </div>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={selectedPref === 'local_delivery'}
            onClick={() => setSelectedPref('local_delivery')}
            className={`text-left rounded-[22px] px-3 sm:px-4 py-2.5 sm:py-3 border-2 transition-all flex flex-col gap-1.5 sm:gap-2 min-h-[120px] sm:min-h-[148px] ${
              selectedPref === 'local_delivery'
                ? 'border-amber-500 bg-[#FFF0D7] shadow-[0_8px_24px_rgba(166,99,24,0.12)]'
                : 'border-[#DFCFBA] bg-[#FFFAF1]/85 backdrop-blur-sm hover:border-amber-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center ${
                  selectedPref === 'local_delivery' ? 'bg-amber-500 text-[#3A210F]' : 'bg-[#F1E4D1] text-[#75451D]'
                }`}
              >
                <Bike className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
              </div>
              {selectedPref === 'local_delivery' && (
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-500 text-[#3A210F] flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={3} />
                </span>
              )}
            </div>
            <div>
              <div className="text-[15px] sm:text-lg font-bold text-[#352619]">Local Delivery</div>
              <div className="text-xs sm:text-[13px] text-[#796958] leading-[1.25] mt-0.5">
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
              className="space-y-4 pt-1 sm:pt-2"
            >
              <div className="rounded-[24px] border border-[#E3D3BF] bg-[#FFFDF8] p-3 sm:p-5 shadow-[0_12px_28px_rgba(92,63,36,0.08)]">
                <div className="flex items-center justify-between mb-3 sm:mb-5">
                  <h2 className="text-xl sm:text-3xl font-bold text-[#352619]">Select Your Table</h2>
                  <span className="text-sm sm:text-lg text-[#796958]">{tables.length || 18} Tables</span>
                </div>

                {isLoading ? (
                  <TableGridSkeleton count={18} />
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
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
                    {tables.map((t) => {
                      const isBusy = t.status !== 'Available';
                      const selectedColor = isBusy ? '#C96A34' : '#A9713F';
                      return (
                        <motion.button
                          key={t.id}
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          disabled={joiningTable === t.table_number}
                          className={`group relative min-h-[96px] sm:min-h-[112px] rounded-[18px] border bg-[#FFFDF8] px-2 py-2.5 sm:px-3 sm:py-3 flex items-center justify-between gap-1 sm:gap-2 transition-all ${
                            isBusy
                              ? 'border-orange-400 shadow-[0_5px_16px_rgba(233,125,59,0.12)]'
                              : 'border-[#D8C6AF] shadow-[0_4px_12px_rgba(92,63,36,0.06)] hover:border-orange-300'
                          } hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(92,63,36,0.12)]`}
                          onClick={() => handleSelectTable(t.table_number)}
                        >
                          <div className="relative w-[68px] h-[68px] sm:w-[82px] sm:h-[82px] shrink-0">
                            <span className="absolute left-1/2 top-0 -translate-x-1/2 w-5 h-2.5 sm:w-7 sm:h-3 rounded-md bg-[#8A5F40] shadow-[inset_0_-2px_2px_rgba(71,45,27,0.15)]" />
                            <span className="absolute left-1/2 bottom-0 -translate-x-1/2 w-5 h-2.5 sm:w-7 sm:h-3 rounded-md bg-[#8A5F40] shadow-[inset_0_-2px_2px_rgba(71,45,27,0.15)]" />
                            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-2.5 h-6 sm:w-3 sm:h-7 rounded-md bg-[#AA8767] shadow-[inset_-2px_0_3px_rgba(71,45,27,0.12)]" />
                            <span className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-6 sm:w-3 sm:h-7 rounded-md bg-[#AA8767] shadow-[inset_-2px_0_3px_rgba(71,45,27,0.12)]" />
                            <span
                              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[48px] h-[48px] sm:w-[58px] sm:h-[58px] rounded-full border-[3px] border-white/70 flex items-center justify-center text-base sm:text-xl font-bold text-white shadow-[0_5px_10px_rgba(92,63,36,0.16)]"
                              style={{ backgroundColor: selectedColor }}
                            >
                              {String(t.table_number).padStart(2, '0')}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1 flex flex-col items-start justify-center text-left">
                            <div className="text-sm sm:text-xl font-bold text-[#352619] leading-tight whitespace-nowrap">
                              Table {String(t.table_number).padStart(2, '0')}
                            </div>
                            <span className={`mt-2 sm:mt-3 shrink-0 rounded-full px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-sm font-semibold leading-none text-white ${
                              isBusy ? 'bg-[#E66A18]' : 'bg-[#168B4A]'
                            }`}>
                              {isBusy ? 'Active' : 'Ready'}
                            </span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.section>
          ) : (
            <motion.section
              key="local_delivery"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl bg-transparent border border-[#E7E5E0] rounded-2xl p-4 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="text-sm font-bold text-[#1C1917]">Local Delivery Details</h2>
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

      <footer className="border-t border-[#624A39] bg-[#160E09]/80 mt-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#C8B7A6]">
          <p>
            <strong className="font-semibold text-amber-500">{outlet?.name || 'ApnaTea'}</strong> · Tea Shop &amp; Coffee Shop ·{' '}
            {outlet?.address || 'Ashapur Road, Chanchal, Malda Division, West Bengal'}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://masumdev.in"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#C8B7A6] hover:text-white hover:underline whitespace-nowrap"
            >
              Developer: masumdev.in
            </a>
            <Link
              to="/menu"
              className="font-medium text-[#D92626] hover:underline whitespace-nowrap"
            >
              Browse Full Menu
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
