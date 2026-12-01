import { create } from 'zustand';
import { persist } from 'zustand/middleware';

function makeCartKey(productId, variantName) {
  return `${productId}::${variantName || ''}`;
}

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      orderNotes: '',

      addItem: ({ product, variantName = '', variantPriceDelta = 0, quantity = 1, specialInstructions = '' }) => {
        const unitPrice = Number(product.price) + Number(variantPriceDelta || 0);
        const cartKey = makeCartKey(product.id, variantName);
        const current = get().items;

        // Merge identical items only if specialInstructions match
        const existingIdx = current.findIndex(
          (it) => it.cartKey === cartKey && (it.specialInstructions || '') === (specialInstructions || '')
        );

        if (existingIdx >= 0) {
          const updated = [...current];
          const nextQty = updated[existingIdx].quantity + quantity;
          updated[existingIdx] = {
            ...updated[existingIdx],
            quantity: nextQty,
          };
          set({ items: updated });
        } else {
          set({
            items: [
              ...current,
              {
                id: `${cartKey}::${Date.now()}::${Math.random().toString(36).slice(2, 6)}`,
                cartKey,
                productId: product.id,
                productName: product.name,
                imageUrl: product.image_url || '',
                requiresAgeVerification: Boolean(product.requires_age_verification),
                variantName,
                unitPrice,
                quantity,
                specialInstructions: specialInstructions || '',
              },
            ],
          });
        }
      },

      updateQuantity: (itemId, delta) => {
        const current = get().items;
        const updated = current
          .map((it) => (it.id === itemId ? { ...it, quantity: it.quantity + delta } : it))
          .filter((it) => it.quantity > 0);
        set({ items: updated });
      },

      updateInstructions: (itemId, text) => {
        set({
          items: get().items.map((it) => (it.id === itemId ? { ...it, specialInstructions: text } : it)),
        });
      },

      removeItem: (itemId) => {
        set({ items: get().items.filter((it) => it.id !== itemId) });
      },

      setOrderNotes: (notes) => set({ orderNotes: notes }),

      clearCart: () => set({ items: [], orderNotes: '' }),
    }),
    {
      name: 'alder-bean-cart-v1',
      version: 2,
      migrate: (persistedState) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        return {
          ...persistedState,
          items: Array.isArray(persistedState.items)
            ? persistedState.items.map(({ addons, addonsTotal, ...item }) => ({
                ...item,
                cartKey: makeCartKey(item.productId, item.variantName),
              }))
            : [],
        };
      },
    }
  )
);
