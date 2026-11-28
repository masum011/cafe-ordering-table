import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useSessionStore = create(
  persist(
    (set, get) => ({
      orderPreference: 'at_outlet',
      tableNumber: null,
      customerPhone: '',
      deliveryInfo: { name: '', phone: '', address: '' },
      deliverySessionToken: '',
      sessionTokensByTable: {},
      historyTokens: [],
      ageVerified: false,
      adminToken: null,
      adminStaff: null,

      setOrderPreference: (pref) => {
        set({ orderPreference: pref === 'local_delivery' ? 'local_delivery' : 'at_outlet' });
      },

      setCustomerPhone: (phone) => {
        set((state) => ({
          customerPhone: phone,
          deliveryInfo: {
            ...state.deliveryInfo,
            phone,
          },
        }));
      },

      setDeliveryInfo: (info) => {
        set((state) => ({
          customerPhone: info?.phone !== undefined ? info.phone : state.customerPhone,
          deliveryInfo: {
            ...state.deliveryInfo,
            ...(info || {}),
          },
        }));
      },

      setDeliverySessionToken: (token) => {
        if (!token) return;
        const history = get().historyTokens || [];
        const nextHistory = history.includes(token) ? history : [token, ...history].slice(0, 30);
        set({
          deliverySessionToken: token,
          historyTokens: nextHistory,
        });
      },

      setTableNumber: (num) => {
        const parsed = num ? Number(num) : null;
        set({ tableNumber: parsed });
      },

      setTableSessionToken: (tableNumber, token) => {
        if (!tableNumber || !token) return;
        const currentTokens = get().sessionTokensByTable || {};
        const history = get().historyTokens || [];
        const nextHistory = history.includes(token) ? history : [token, ...history].slice(0, 30);
        set({
          sessionTokensByTable: { ...currentTokens, [String(tableNumber)]: token },
          historyTokens: nextHistory,
        });
      },

      getCurrentSessionToken: () => {
        const { orderPreference, deliverySessionToken, tableNumber, sessionTokensByTable } = get();
        if (orderPreference === 'local_delivery') {
          return deliverySessionToken || '';
        }
        if (!tableNumber) return '';
        return sessionTokensByTable?.[String(tableNumber)] || '';
      },

      clearTableSessionToken: (tableNumber) => {
        const currentTokens = { ...(get().sessionTokensByTable || {}) };
        delete currentTokens[String(tableNumber)];
        set({ sessionTokensByTable: currentTokens });
      },

      setAgeVerified: (val) => set({ ageVerified: Boolean(val) }),

      setAdminAuth: (token, staff) => set({ adminToken: token, adminStaff: staff }),

      clearAdminAuth: () => set({ adminToken: null, adminStaff: null }),
    }),
    {
      name: 'alder-bean-session-v1',
    }
  )
);
