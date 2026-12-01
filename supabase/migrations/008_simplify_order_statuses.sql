-- Simplify the order lifecycle to Pending -> Confirmed -> Cancelled.
UPDATE public.orders
SET status = 'Confirmed',
    updated_at = NOW()
WHERE status IN ('Served', 'Completed');

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN ('Pending', 'Confirmed', 'Cancelled'));

UPDATE public.order_status_history
SET new_status = 'Confirmed'
WHERE new_status IN ('Served', 'Completed');

UPDATE public.order_status_history
SET previous_status = 'Confirmed'
WHERE previous_status IN ('Served', 'Completed');
