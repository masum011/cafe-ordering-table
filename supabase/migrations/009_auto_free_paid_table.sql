CREATE OR REPLACE FUNCTION public.admin_record_payment(
  p_session_id UUID,
  p_amount NUMERIC,
  p_method TEXT,
  p_reference_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_payment_id UUID;
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'Staff authentication required'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Amount must be greater than zero'; END IF;
  IF p_method NOT IN ('Cash', 'UPI', 'Card', 'Other') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;

  SELECT * INTO v_session FROM public.table_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;

  INSERT INTO public.payments (session_id, table_number, amount, method, reference_note, recorded_by)
  VALUES (p_session_id, v_session.table_number, p_amount, p_method, COALESCE(p_reference_note, ''), auth.uid())
  RETURNING id INTO v_payment_id;

  PERFORM public.recalculate_session_totals(p_session_id);

  SELECT * INTO v_session FROM public.table_sessions WHERE id = p_session_id;

  IF v_session.payment_status = 'Paid'
     AND v_session.table_id IS NOT NULL
     AND v_session.status != 'Closed' THEN
    UPDATE public.table_sessions
    SET status = 'Closed',
        closed_at = NOW(),
        updated_at = NOW()
    WHERE id = p_session_id;

    UPDATE public.restaurant_tables
    SET status = 'Available',
        active_session_id = NULL,
        updated_at = NOW()
    WHERE id = v_session.table_id;
  END IF;

  RETURN jsonb_build_object('ok', TRUE, 'payment_id', v_payment_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_record_payment(UUID, NUMERIC, TEXT, TEXT) TO authenticated;
