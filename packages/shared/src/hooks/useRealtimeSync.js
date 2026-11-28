import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

export function useRealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const invalidateCatalog = () => {
        queryClient.invalidateQueries({ queryKey: ['catalog'] });
        queryClient.invalidateQueries({ queryKey: ['admin-products'] });
        queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
        queryClient.invalidateQueries({ queryKey: ['admin-addon-groups'] });
    };

    const invalidateOrders = () => {
      queryClient.invalidateQueries({ queryKey: ['current-session'] });
      queryClient.invalidateQueries({ queryKey: ['session-history'] });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-tables'] });
      queryClient.invalidateQueries({ queryKey: ['admin-table-detail'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    };

    const invalidateSettings = () => {
        queryClient.invalidateQueries({ queryKey: ['outlet'] });
    };

    let supaChannel = null;
    if (isSupabaseConfigured && supabase) {
      supaChannel = supabase
        .channel('cafe-live-sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, invalidateCatalog)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, invalidateCatalog)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'addon_groups' }, invalidateCatalog)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'addons' }, invalidateCatalog)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'product_addon_groups' }, invalidateCatalog)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'outlet_settings' }, invalidateSettings)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurant_tables' }, invalidateOrders)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'table_sessions' }, invalidateOrders)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, invalidateOrders)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, invalidateOrders)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, invalidateOrders)
        .subscribe();
    }

    return () => {
      if (supaChannel && supabase) {
        supabase.removeChannel(supaChannel);
      }
    };
  }, [queryClient]);
}
