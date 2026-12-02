-- Production cleanup: permanently removes all order and table-session history.
-- Catalog, staff profiles, outlet settings, and restaurant tables are retained.
-- Review these counts and take a database backup before enabling the cleanup.
SELECT 'order_item_addons' AS table_name, COUNT(*) AS row_count FROM public.order_item_addons
UNION ALL
SELECT 'order_items', COUNT(*) FROM public.order_items
UNION ALL
SELECT 'order_status_history', COUNT(*) FROM public.order_status_history
UNION ALL
SELECT 'orders', COUNT(*) FROM public.orders
UNION ALL
SELECT 'payments', COUNT(*) FROM public.payments
UNION ALL
SELECT 'table_sessions', COUNT(*) FROM public.table_sessions
ORDER BY table_name;

SELECT COUNT(*) AS payments_to_delete,
       COALESCE(SUM(amount), 0) AS payment_amount_to_delete
FROM public.payments;

SELECT table_number, status, active_session_id
FROM public.restaurant_tables
WHERE status <> 'Available' OR active_session_id IS NOT NULL
ORDER BY table_number;

BEGIN;

DO $cleanup$
DECLARE
  v_confirmation TEXT := '';
BEGIN
  -- Change this value only after reviewing the preview and confirming the backup.
  IF v_confirmation IS DISTINCT FROM 'DELETE_ALL_ORDER_HISTORY' THEN
    RAISE NOTICE 'Cleanup skipped. Set v_confirmation to DELETE_ALL_ORDER_HISTORY to proceed.';
    RETURN;
  END IF;

  DELETE FROM public.order_item_addons;
  DELETE FROM public.order_items;
  DELETE FROM public.order_status_history;
  DELETE FROM public.orders;
  DELETE FROM public.payments;
  DELETE FROM public.table_sessions;

  UPDATE public.restaurant_tables
  SET status = 'Available',
      active_session_id = NULL,
      updated_at = NOW();

  RAISE NOTICE 'Order, payment, and table-session history removed; tables reset to Available.';
END
$cleanup$;

COMMIT;
