-- Runtime support for the single-outlet Supabase application.

CREATE TABLE IF NOT EXISTS public.outlet_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL DEFAULT 'ApnaTea',
  tagline TEXT NOT NULL DEFAULT 'Specialty Coffee & Beverage Bar',
  currency_symbol TEXT NOT NULL DEFAULT '₹',
  tax_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.05 CHECK (tax_rate >= 0 AND tax_rate <= 1),
  address TEXT NOT NULL DEFAULT 'Ashapur Road, Chanchal, Malda Division, West Bengal',
  phone TEXT NOT NULL DEFAULT '+91 80 4123 8910',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.outlet_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.outlet_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read outlet settings" ON public.outlet_settings
  FOR SELECT USING (TRUE);
CREATE POLICY "Staff manage outlet settings" ON public.outlet_settings
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

INSERT INTO storage.buckets (id, name, public)
VALUES ('cafe-images', 'cafe-images', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read café images" ON storage.objects
  FOR SELECT USING (bucket_id = 'cafe-images');
CREATE POLICY "Staff upload café images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'cafe-images' AND public.is_staff());
CREATE POLICY "Staff update café images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'cafe-images' AND public.is_staff())
  WITH CHECK (bucket_id = 'cafe-images' AND public.is_staff());
CREATE POLICY "Staff delete café images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'cafe-images' AND public.is_staff());

CREATE OR REPLACE FUNCTION public.join_table_session(p_table_number INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_table public.restaurant_tables%ROWTYPE;
  v_session public.table_sessions%ROWTYPE;
BEGIN
  IF p_table_number < 1 OR p_table_number > 12 THEN
    RAISE EXCEPTION 'Invalid table number';
  END IF;

  SELECT * INTO v_table
  FROM public.restaurant_tables
  WHERE table_number = p_table_number;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Table not found';
  END IF;

  IF v_table.active_session_id IS NOT NULL THEN
    SELECT * INTO v_session
    FROM public.table_sessions
    WHERE id = v_table.active_session_id AND status != 'Closed';
  END IF;

  RETURN jsonb_build_object(
    'table', jsonb_build_object(
      'table_number', v_table.table_number,
      'label', v_table.label,
      'capacity', v_table.capacity,
      'status', v_table.status
    ),
    'session', CASE WHEN v_session.id IS NULL THEN NULL ELSE to_jsonb(v_session) END
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.join_table_session(INTEGER) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.place_table_order_with_contact(
  p_table_number INTEGER,
  p_session_token TEXT,
  p_items JSONB,
  p_notes TEXT DEFAULT '',
  p_tax_rate NUMERIC DEFAULT 0.05,
  p_customer_name TEXT DEFAULT '',
  p_customer_phone TEXT DEFAULT '',
  p_delivery_address TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
  v_session_id UUID;
  v_order_id UUID;
  v_tax_rate NUMERIC;
BEGIN
  IF length(regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g')) NOT BETWEEN 10 AND 15 THEN
    RAISE EXCEPTION 'A valid mobile number is required';
  END IF;
  SELECT tax_rate INTO v_tax_rate FROM public.outlet_settings WHERE id = 1;

  v_result := public.place_table_order(
    p_table_number,
    p_session_token,
    p_items,
    p_notes,
    COALESCE(v_tax_rate, 0.05)
  );
  v_session_id := (v_result->>'session_id')::UUID;
  v_order_id := (v_result->>'order_id')::UUID;

  UPDATE public.table_sessions
  SET customer_name = COALESCE(NULLIF(BTRIM(p_customer_name), ''), customer_name),
      customer_phone = COALESCE(NULLIF(BTRIM(p_customer_phone), ''), customer_phone),
      updated_at = NOW()
  WHERE id = v_session_id;

  UPDATE public.orders
  SET customer_name = COALESCE(NULLIF(BTRIM(p_customer_name), ''), customer_name),
      customer_phone = COALESCE(NULLIF(BTRIM(p_customer_phone), ''), customer_phone),
      updated_at = NOW()
  WHERE id = v_order_id;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_table_order_with_contact(
  INTEGER, TEXT, JSONB, TEXT, NUMERIC, TEXT, TEXT, TEXT
) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.place_table_order(
  INTEGER, TEXT, JSONB, TEXT, NUMERIC
) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.place_delivery_order(
  p_session_token TEXT,
  p_items JSONB,
  p_notes TEXT DEFAULT '',
  p_tax_rate NUMERIC DEFAULT 0.05,
  p_customer_name TEXT DEFAULT '',
  p_customer_phone TEXT DEFAULT '',
  p_delivery_address TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_order_id UUID;
  v_order_number TEXT;
  v_round INTEGER;
  v_subtotal NUMERIC(10, 2) := 0;
  v_tax NUMERIC(10, 2);
  v_total NUMERIC(10, 2);
  v_item JSONB;
  v_product public.products%ROWTYPE;
  v_variant_delta NUMERIC(10, 2);
  v_unit_price NUMERIC(10, 2);
  v_addons_total NUMERIC(10, 2);
  v_addon public.addons%ROWTYPE;
  v_addon_id UUID;
  v_item_id UUID;
  v_quantity INTEGER;
  v_line_total NUMERIC(10, 2);
  v_tax_rate NUMERIC;
BEGIN
  SELECT tax_rate INTO v_tax_rate FROM public.outlet_settings WHERE id = 1;
  IF jsonb_typeof(p_items) != 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;
  IF NULLIF(BTRIM(p_customer_name), '') IS NULL
     OR NULLIF(BTRIM(p_customer_phone), '') IS NULL
     OR NULLIF(BTRIM(p_delivery_address), '') IS NULL THEN
    RAISE EXCEPTION 'Name, phone, and delivery address are required';
  END IF;

  IF NULLIF(p_session_token, '') IS NOT NULL THEN
    SELECT * INTO v_session
    FROM public.table_sessions
    WHERE session_token = p_session_token
      AND order_type = 'local_delivery'
      AND status != 'Closed'
    FOR UPDATE;
  END IF;

  IF v_session.id IS NULL THEN
    INSERT INTO public.table_sessions (
      table_id, table_number, order_type, customer_name, customer_phone,
      delivery_address, session_token, status
    )
    VALUES (
      NULL, 0, 'local_delivery', BTRIM(p_customer_name), BTRIM(p_customer_phone),
      BTRIM(p_delivery_address), encode(gen_random_bytes(16), 'hex'), 'Active'
    )
    RETURNING * INTO v_session;
  ELSE
    UPDATE public.table_sessions
    SET customer_name = BTRIM(p_customer_name),
        customer_phone = BTRIM(p_customer_phone),
        delivery_address = BTRIM(p_delivery_address),
        updated_at = NOW()
    WHERE id = v_session.id
    RETURNING * INTO v_session;
  END IF;

  SELECT COALESCE(MAX(round_number), 0) + 1
  INTO v_round
  FROM public.orders
  WHERE session_id = v_session.id;

  v_order_number := 'DLV-' || LPAD(v_round::TEXT, 2, '0') || '-' ||
    UPPER(SUBSTRING(encode(gen_random_bytes(2), 'hex') FROM 1 FOR 4));

  INSERT INTO public.orders (
    order_number, session_id, table_number, order_type, customer_name,
    customer_phone, delivery_address, round_number, status, notes
  )
  VALUES (
    v_order_number, v_session.id, 0, 'local_delivery', BTRIM(p_customer_name),
    BTRIM(p_customer_phone), BTRIM(p_delivery_address), v_round, 'Pending',
    COALESCE(p_notes, '')
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
      AND is_available = TRUE
      AND is_sold_out = FALSE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product unavailable';
    END IF;

    v_quantity := GREATEST(1, LEAST(99, COALESCE((v_item->>'quantity')::INTEGER, 1)));
    v_variant_delta := COALESCE(
      (SELECT (variant->>'priceDelta')::NUMERIC
       FROM jsonb_array_elements(v_product.variants) AS variant
       WHERE variant->>'name' = v_item->>'variant_name'
       LIMIT 1),
      0
    );
    v_unit_price := v_product.price + v_variant_delta;
    v_addons_total := 0;

    IF jsonb_typeof(v_item->'addon_ids') = 'array' THEN
      FOR v_addon_id IN
        SELECT (value #>> '{}')::UUID
        FROM jsonb_array_elements(v_item->'addon_ids')
      LOOP
        SELECT * INTO v_addon
        FROM public.addons
        WHERE id = v_addon_id AND is_available = TRUE;
        IF FOUND THEN
          v_addons_total := v_addons_total + v_addon.price;
        END IF;
      END LOOP;
    END IF;

    v_line_total := (v_unit_price + v_addons_total) * v_quantity;
    v_subtotal := v_subtotal + v_line_total;
    INSERT INTO public.order_items (
      order_id, product_id, product_name, variant_name, unit_price,
      quantity, addons_total, line_total, special_instructions
    )
    VALUES (
      v_order_id, v_product.id, v_product.name, COALESCE(v_item->>'variant_name', ''),
      v_unit_price, v_quantity, v_addons_total, v_line_total,
      COALESCE(v_item->>'special_instructions', '')
    )
    RETURNING id INTO v_item_id;

    IF jsonb_typeof(v_item->'addon_ids') = 'array' THEN
      FOR v_addon_id IN
        SELECT (value #>> '{}')::UUID
        FROM jsonb_array_elements(v_item->'addon_ids')
      LOOP
        SELECT * INTO v_addon FROM public.addons WHERE id = v_addon_id AND is_available = TRUE;
        IF FOUND THEN
          INSERT INTO public.order_item_addons (order_item_id, addon_id, addon_name, addon_price)
          VALUES (v_item_id, v_addon.id, v_addon.name, v_addon.price);
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  v_tax := ROUND(v_subtotal * COALESCE(v_tax_rate, 0.05), 2);
  v_total := v_subtotal + v_tax;
  UPDATE public.orders
  SET subtotal = v_subtotal, tax_amount = v_tax, total_amount = v_total
  WHERE id = v_order_id;
  INSERT INTO public.order_status_history (order_id, previous_status, new_status, note)
  VALUES (v_order_id, NULL, 'Pending', 'Order submitted for local delivery');

  UPDATE public.table_sessions
  SET subtotal_amount = (
        SELECT COALESCE(SUM(subtotal), 0) FROM public.orders
        WHERE session_id = v_session.id AND status != 'Cancelled'
      ),
      tax_amount = (
        SELECT COALESCE(SUM(tax_amount), 0) FROM public.orders
        WHERE session_id = v_session.id AND status != 'Cancelled'
      ),
      total_amount = (
        SELECT COALESCE(SUM(total_amount), 0) FROM public.orders
        WHERE session_id = v_session.id AND status != 'Cancelled'
      ),
      updated_at = NOW()
  WHERE id = v_session.id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'session_id', v_session.id,
    'session_token', v_session.session_token,
    'round_number', v_round,
    'total_amount', v_total
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_delivery_order(
  TEXT, JSONB, TEXT, NUMERIC, TEXT, TEXT, TEXT
) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_place_table_order(
  p_table_number INTEGER,
  p_items JSONB,
  p_notes TEXT DEFAULT '',
  p_tax_rate NUMERIC DEFAULT 0.05
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tax_rate NUMERIC;
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'Staff authentication required'; END IF;
  SELECT tax_rate INTO v_tax_rate FROM public.outlet_settings WHERE id = 1;
  RETURN public.place_table_order(
    p_table_number, '', p_items, p_notes, COALESCE(v_tax_rate, 0.05)
  );
END;
$$;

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
BEGIN
  SELECT * INTO v_session FROM public.table_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(SUM(subtotal), 0), COALESCE(SUM(tax_amount), 0), COALESCE(SUM(total_amount), 0)
  INTO v_subtotal, v_tax, v_total
  FROM public.orders
  WHERE session_id = p_session_id AND status != 'Cancelled';

  SELECT COALESCE(SUM(amount), 0) INTO v_paid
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
    SELECT CASE
      WHEN COUNT(*) > 0
        AND BOOL_AND(status IN ('Served', 'Completed'))
        AND v_payment_status != 'Paid' THEN 'Payment Pending'
      ELSE 'Occupied'
    END
    INTO v_next_table_status
    FROM public.orders
    WHERE session_id = p_session_id AND status != 'Cancelled';
    UPDATE public.restaurant_tables
    SET status = COALESCE(v_next_table_status, 'Occupied'), updated_at = NOW()
    WHERE id = v_session.table_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.recalculate_order_totals(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_tax_rate NUMERIC;
  v_subtotal NUMERIC(10, 2);
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT tax_rate INTO v_tax_rate FROM public.outlet_settings WHERE id = 1;
  SELECT COALESCE(SUM(line_total), 0) INTO v_subtotal
  FROM public.order_items WHERE order_id = p_order_id;

  UPDATE public.orders
  SET subtotal = v_subtotal,
      tax_amount = ROUND(v_subtotal * COALESCE(v_tax_rate, 0.05), 2),
      total_amount = v_subtotal + ROUND(v_subtotal * COALESCE(v_tax_rate, 0.05), 2),
      updated_at = NOW()
  WHERE id = p_order_id;

  PERFORM public.recalculate_session_totals(v_order.session_id);
END;
$$;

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
  IF p_status NOT IN ('Pending', 'Confirmed', 'Served', 'Completed', 'Cancelled') THEN
    RAISE EXCEPTION 'Invalid order status';
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  UPDATE public.orders SET status = p_status, updated_at = NOW() WHERE id = p_order_id;
  INSERT INTO public.order_status_history (order_id, previous_status, new_status, changed_by, note)
  VALUES (p_order_id, v_order.status, p_status, auth.uid(), COALESCE(p_note, ''));

  PERFORM public.recalculate_session_totals(v_order.session_id);
  IF v_order.order_type = 'local_delivery' AND p_status IN ('Completed', 'Cancelled')
     AND NOT EXISTS (
       SELECT 1 FROM public.orders
       WHERE session_id = v_order.session_id
         AND status NOT IN ('Completed', 'Cancelled')
     ) THEN
    UPDATE public.table_sessions
    SET status = 'Closed', closed_at = NOW(), updated_at = NOW()
    WHERE id = v_order.session_id;
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_order_item(
  p_order_id UUID,
  p_product_id UUID,
  p_variant_name TEXT DEFAULT '',
  p_quantity INTEGER DEFAULT 1,
  p_addon_ids UUID[] DEFAULT '{}',
  p_special_instructions TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_variant_delta NUMERIC(10, 2);
  v_unit_price NUMERIC(10, 2);
  v_addons_total NUMERIC(10, 2) := 0;
  v_quantity INTEGER;
  v_addon public.addons%ROWTYPE;
  v_item_id UUID;
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'Staff authentication required'; END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  SELECT * INTO v_product FROM public.products WHERE id = p_product_id;
  IF NOT FOUND OR NOT v_product.is_available THEN RAISE EXCEPTION 'Product unavailable'; END IF;

  v_quantity := GREATEST(1, LEAST(99, COALESCE(p_quantity, 1)));
  v_variant_delta := COALESCE(
    (SELECT (variant->>'priceDelta')::NUMERIC
     FROM jsonb_array_elements(v_product.variants) AS variant
     WHERE variant->>'name' = COALESCE(p_variant_name, '')
     LIMIT 1),
    0
  );
  v_unit_price := v_product.price + v_variant_delta;
  SELECT COALESCE(SUM(price), 0) INTO v_addons_total
  FROM public.addons
  WHERE id = ANY(COALESCE(p_addon_ids, '{}')) AND is_available = TRUE;

  INSERT INTO public.order_items (
    order_id, product_id, product_name, variant_name, unit_price,
    quantity, addons_total, line_total, special_instructions
  )
  VALUES (
    p_order_id, v_product.id, v_product.name, COALESCE(p_variant_name, ''),
    v_unit_price, v_quantity, v_addons_total,
    (v_unit_price + v_addons_total) * v_quantity,
    COALESCE(p_special_instructions, '')
  )
  RETURNING id INTO v_item_id;

  FOR v_addon IN
    SELECT * FROM public.addons
    WHERE id = ANY(COALESCE(p_addon_ids, '{}')) AND is_available = TRUE
  LOOP
    INSERT INTO public.order_item_addons (order_item_id, addon_id, addon_name, addon_price)
    VALUES (v_item_id, v_addon.id, v_addon.name, v_addon.price);
  END LOOP;

  PERFORM public.recalculate_order_totals(p_order_id);
  RETURN jsonb_build_object('ok', TRUE, 'item_id', v_item_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_order_item(
  p_item_id UUID,
  p_quantity INTEGER DEFAULT NULL,
  p_special_instructions TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.order_items%ROWTYPE;
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'Staff authentication required'; END IF;
  SELECT * INTO v_item FROM public.order_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order item not found'; END IF;

  IF p_quantity IS NOT NULL AND p_quantity <= 0 THEN
    DELETE FROM public.order_items WHERE id = p_item_id;
  ELSE
    UPDATE public.order_items
    SET quantity = COALESCE(p_quantity, quantity),
        special_instructions = COALESCE(p_special_instructions, special_instructions),
        line_total = (unit_price + addons_total) * COALESCE(p_quantity, quantity),
        updated_at = NOW()
    WHERE id = p_item_id;
  END IF;

  PERFORM public.recalculate_order_totals(v_item.order_id);
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_remove_order_item(p_item_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order_id UUID;
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'Staff authentication required'; END IF;
  SELECT order_id INTO v_order_id FROM public.order_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order item not found'; END IF;
  DELETE FROM public.order_items WHERE id = p_item_id;
  PERFORM public.recalculate_order_totals(v_order_id);
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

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
  RETURN jsonb_build_object('ok', TRUE, 'payment_id', v_payment_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.close_table_session(p_table_number INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_table public.restaurant_tables%ROWTYPE;
  v_session_id UUID;
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'Staff authentication required'; END IF;
  SELECT * INTO v_table FROM public.restaurant_tables
  WHERE table_number = p_table_number FOR UPDATE;
  IF NOT FOUND OR v_table.active_session_id IS NULL THEN
    RAISE EXCEPTION 'No active session on this table';
  END IF;
  v_session_id := v_table.active_session_id;
  UPDATE public.orders
  SET status = 'Completed', updated_at = NOW()
  WHERE session_id = v_session_id AND status NOT IN ('Cancelled', 'Completed');
  UPDATE public.table_sessions
  SET status = 'Closed', closed_at = NOW(), updated_at = NOW()
  WHERE id = v_session_id;
  UPDATE public.restaurant_tables
  SET status = 'Available', active_session_id = NULL, updated_at = NOW()
  WHERE id = v_table.id;
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.recalculate_session_totals(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.recalculate_order_totals(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_order_status(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_add_order_item(UUID, UUID, TEXT, INTEGER, UUID[], TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_order_item(UUID, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_remove_order_item(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_record_payment(UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.close_table_session(INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_place_table_order(INTEGER, JSONB, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_add_order_item(UUID, UUID, TEXT, INTEGER, UUID[], TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_order_item(UUID, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_order_item(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_record_payment(UUID, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_table_session(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_place_table_order(INTEGER, JSONB, TEXT, NUMERIC) TO authenticated;

DO $$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'categories', 'products', 'addon_groups', 'addons', 'product_addon_groups',
    'outlet_settings', 'restaurant_tables', 'table_sessions', 'orders',
    'order_items', 'payments'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END;
$$;
