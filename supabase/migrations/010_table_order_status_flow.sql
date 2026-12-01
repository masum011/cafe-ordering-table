ALTER TABLE public.restaurant_tables
  DROP CONSTRAINT IF EXISTS restaurant_tables_status_check;

ALTER TABLE public.restaurant_tables
  ADD CONSTRAINT restaurant_tables_status_check
  CHECK (status IN ('Available', 'Pending', 'Occupied', 'Order Ready', 'Payment Pending'));

CREATE OR REPLACE FUNCTION public.recalculate_session_totals(p_session_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_subtotal NUMERIC(10, 2);
  v_tax NUMERIC(10, 2);
  v_total NUMERIC(10, 2);
  v_paid NUMERIC(10, 2);
  v_payment_status TEXT;
  v_next_table_status TEXT;
  v_order_count BIGINT;
  v_has_pending BOOLEAN;
  v_all_confirmed BOOLEAN;
BEGIN
  SELECT * INTO v_session
  FROM public.table_sessions
  WHERE id = p_session_id
  FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT
    COALESCE(SUM(subtotal), 0),
    COALESCE(SUM(tax_amount), 0),
    COALESCE(SUM(total_amount), 0)
  INTO v_subtotal, v_tax, v_total
  FROM public.orders
  WHERE session_id = p_session_id AND status != 'Cancelled';

  SELECT COALESCE(SUM(amount), 0)
  INTO v_paid
  FROM public.payments
  WHERE session_id = p_session_id;

  v_payment_status := CASE
    WHEN v_total > 0 AND v_paid >= v_total - 0.01 THEN 'Paid'
    WHEN v_paid > 0 THEN 'Partial'
    ELSE 'Unpaid'
  END;

  UPDATE public.table_sessions
  SET subtotal_amount = v_subtotal,
      tax_amount = v_tax,
      total_amount = v_total,
      paid_amount = v_paid,
      payment_status = v_payment_status,
      updated_at = NOW()
  WHERE id = p_session_id;

  IF v_session.table_id IS NOT NULL AND v_session.status != 'Closed' THEN
    SELECT
      COUNT(*),
      COALESCE(BOOL_OR(status = 'Pending'), FALSE),
      COALESCE(BOOL_AND(status = 'Confirmed'), FALSE)
    INTO v_order_count, v_has_pending, v_all_confirmed
    FROM public.orders
    WHERE session_id = p_session_id AND status != 'Cancelled';

    v_next_table_status := CASE
      WHEN v_order_count = 0 THEN 'Occupied'
      WHEN v_has_pending THEN 'Pending'
      WHEN v_all_confirmed AND v_payment_status != 'Paid' THEN 'Payment Pending'
      ELSE 'Occupied'
    END;

    UPDATE public.restaurant_tables
    SET status = v_next_table_status,
        updated_at = NOW()
    WHERE id = v_session.table_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_table_status_after_order_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.recalculate_session_totals(NEW.session_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_table_status_after_order_insert ON public.orders;
CREATE TRIGGER trg_sync_table_status_after_order_insert
AFTER INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.sync_table_status_after_order_insert();

UPDATE public.restaurant_tables AS table_row
SET status = CASE
  WHEN EXISTS (
    SELECT 1
    FROM public.orders AS order_row
    WHERE order_row.session_id = table_row.active_session_id
      AND order_row.status = 'Pending'
  ) THEN 'Pending'
  WHEN EXISTS (
    SELECT 1
    FROM public.orders AS order_row
    WHERE order_row.session_id = table_row.active_session_id
      AND order_row.status != 'Cancelled'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.orders AS order_row
    WHERE order_row.session_id = table_row.active_session_id
      AND order_row.status NOT IN ('Confirmed', 'Cancelled')
  )
  AND EXISTS (
    SELECT 1
    FROM public.table_sessions AS session_row
    WHERE session_row.id = table_row.active_session_id
      AND session_row.payment_status != 'Paid'
  ) THEN 'Payment Pending'
  ELSE table_row.status
END
WHERE table_row.active_session_id IS NOT NULL;
