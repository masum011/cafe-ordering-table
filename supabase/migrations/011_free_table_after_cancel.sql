CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id UUID,
  p_status TEXT,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'Staff authentication required'; END IF;
  IF p_status NOT IN ('Pending', 'Confirmed', 'Cancelled') THEN
    RAISE EXCEPTION 'Invalid order status';
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  UPDATE public.orders SET status = p_status, updated_at = NOW() WHERE id = p_order_id;
  INSERT INTO public.order_status_history (order_id, previous_status, new_status, changed_by, note)
  VALUES (p_order_id, v_order.status, p_status, auth.uid(), COALESCE(p_note, ''));

  PERFORM public.recalculate_session_totals(v_order.session_id);
  IF p_status = 'Cancelled'
     AND NOT EXISTS (
       SELECT 1 FROM public.orders
       WHERE session_id = v_order.session_id
         AND status != 'Cancelled'
     ) THEN
    UPDATE public.table_sessions
    SET status = 'Closed',
        closed_at = COALESCE(closed_at, NOW()),
        updated_at = NOW()
    WHERE id = v_order.session_id
      AND status != 'Closed';

    UPDATE public.restaurant_tables
    SET status = 'Available',
        active_session_id = NULL,
        updated_at = NOW()
    WHERE active_session_id = v_order.session_id;
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_order_status(UUID, TEXT, TEXT) TO authenticated;
