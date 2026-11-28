import { create } from 'zustand';
import { persist } from 'zustand/middleware';

function makeCartKey(productId, variantName, addons) {
  const addonIds = (addons || []).map((a) => a.id).sort().join(',');
  return `${productId}::${variantName || ''}::${addonIds}`;
}

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      orderNotes: '',

      addItem: ({ product, variantName = '', variantPriceDelta = 0, addons = [], quantity = 1, specialInstructions = '' }) => {
        const unitPrice = Number(product.price) + Number(variantPriceDelta || 0);
        const addonsTotal = addons.reduce((acc, a) => acc + Number(a.price || 0), 0);
        const cartKey = makeCartKey(product.id, variantName, addons);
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
                addons: addons.map((a) => ({ id: a.id, name: a.name, price: Number(a.price || 0) })),
                addonsTotal,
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
    }
  )
);
