-- Migration 002: Row Level Security, Server-Side Total Calculation RPC, and Realtime

-- Helper to verify admin/staff role from profiles
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_active = TRUE AND role IN ('admin', 'staff')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Helper to extract customer session token passed via request header x-table-session
CREATE OR REPLACE FUNCTION public.current_session_token()
RETURNS TEXT AS $$
  SELECT COALESCE(
    current_setting('request.headers', true)::json->>'x-table-session',
    ''
  );
$$ LANGUAGE sql STABLE;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addon_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_addon_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies (active categories, products, add-ons)
CREATE POLICY "Public read active categories" ON public.categories FOR SELECT USING (is_active = TRUE OR public.is_staff());
CREATE POLICY "Staff manage categories" ON public.categories FOR ALL USING (public.is_staff());

CREATE POLICY "Public read products" ON public.products FOR SELECT USING (is_available = TRUE OR public.is_staff());
CREATE POLICY "Staff manage products" ON public.products FOR ALL USING (public.is_staff());

CREATE POLICY "Public read addon groups" ON public.addon_groups FOR SELECT USING (is_active = TRUE OR public.is_staff());
CREATE POLICY "Staff manage addon groups" ON public.addon_groups FOR ALL USING (public.is_staff());

CREATE POLICY "Public read addons" ON public.addons FOR SELECT USING (is_available = TRUE OR public.is_staff());
CREATE POLICY "Staff manage addons" ON public.addons FOR ALL USING (public.is_staff());

CREATE POLICY "Public read product addon links" ON public.product_addon_groups FOR SELECT USING (TRUE);
CREATE POLICY "Staff manage product addon links" ON public.product_addon_groups FOR ALL USING (public.is_staff());

-- Restaurant tables: public can check table metadata; staff has full access
CREATE POLICY "Public read tables" ON public.restaurant_tables FOR SELECT USING (TRUE);
CREATE POLICY "Staff manage tables" ON public.restaurant_tables FOR ALL USING (public.is_staff());

-- Table sessions: customers can only read their own session via x-table-session header
CREATE POLICY "Customer read own session" ON public.table_sessions
  FOR SELECT USING (session_token = public.current_session_token() OR public.is_staff());
CREATE POLICY "Staff manage sessions" ON public.table_sessions
  FOR ALL USING (public.is_staff());

-- Orders: scoped to customer session_token or staff
CREATE POLICY "Customer read own session orders" ON public.orders
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.table_sessions ts
      WHERE ts.id = orders.session_id AND ts.session_token = public.current_session_token()
    ) OR public.is_staff()
  );
CREATE POLICY "Staff manage orders" ON public.orders FOR ALL USING (public.is_staff());

CREATE POLICY "Customer read own order items" ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.table_sessions ts ON ts.id = o.session_id
      WHERE o.id = order_items.order_id AND ts.session_token = public.current_session_token()
    ) OR public.is_staff()
  );
CREATE POLICY "Staff manage order items" ON public.order_items FOR ALL USING (public.is_staff());

CREATE POLICY "Customer read own order item addons" ON public.order_item_addons
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      JOIN public.table_sessions ts ON ts.id = o.session_id
      WHERE oi.id = order_item_addons.order_item_id AND ts.session_token = public.current_session_token()
    ) OR public.is_staff()
  );
CREATE POLICY "Staff manage order item addons" ON public.order_item_addons FOR ALL USING (public.is_staff());

CREATE POLICY "Staff manage payments" ON public.payments FOR ALL USING (public.is_staff());
CREATE POLICY "Customer read own payments" ON public.payments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.table_sessions ts
      WHERE ts.id = payments.session_id AND ts.session_token = public.current_session_token()
    ) OR public.is_staff()
  );

CREATE POLICY "Customer read own order status history" ON public.order_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.table_sessions ts ON ts.id = o.session_id
      WHERE o.id = order_status_history.order_id AND ts.session_token = public.current_session_token()
    ) OR public.is_staff()
  );
CREATE POLICY "Staff manage order status history" ON public.order_status_history FOR ALL USING (public.is_staff());

CREATE POLICY "Staff read profiles" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_staff());

-- Server-side trusted RPC: validates all prices from catalog and creates an order round
CREATE OR REPLACE FUNCTION public.place_table_order(
  p_table_number INTEGER,
  p_session_token TEXT,
  p_items JSONB,
  p_notes TEXT DEFAULT '',
  p_tax_rate NUMERIC DEFAULT 0.05
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_table public.restaurant_tables%ROWTYPE;
  v_session public.table_sessions%ROWTYPE;
  v_round INTEGER;
  v_order_id UUID;
  v_order_number TEXT;
  v_subtotal NUMERIC(10, 2) := 0;
  v_tax NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_item JSONB;
  v_product public.products%ROWTYPE;
  v_variant_delta NUMERIC(10, 2);
  v_unit_price NUMERIC(10, 2);
  v_addons_total NUMERIC(10, 2);
  v_addon_id UUID;
  v_addon public.addons%ROWTYPE;
  v_order_item_id UUID;
  v_qty INTEGER;
  v_line_total NUMERIC(10, 2);
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  SELECT * INTO v_table FROM public.restaurant_tables WHERE table_number = p_table_number FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid table number %', p_table_number;
  END IF;

  -- Reuse active session or create a new one
  IF v_table.active_session_id IS NOT NULL THEN
    SELECT * INTO v_session FROM public.table_sessions WHERE id = v_table.active_session_id AND status != 'Closed' FOR UPDATE;
  END IF;

  IF v_session.id IS NULL THEN
    INSERT INTO public.table_sessions (table_id, table_number, session_token, status)
    VALUES (v_table.id, p_table_number, COALESCE(NULLIF(p_session_token, ''), encode(gen_random_bytes(16), 'hex')), 'Active')
    RETURNING * INTO v_session;

    UPDATE public.restaurant_tables
    SET active_session_id = v_session.id, status = 'Occupied'
    WHERE id = v_table.id;
  ELSE
    UPDATE public.restaurant_tables SET status = 'Occupied' WHERE id = v_table.id AND status = 'Available';
  END IF;

  SELECT COALESCE(MAX(round_number), 0) + 1 INTO v_round FROM public.orders WHERE session_id = v_session.id;
  v_order_number := 'ORD-' || LPAD(p_table_number::TEXT, 2, '0') || '-' || LPAD(v_round::TEXT, 2, '0') || '-' || UPPER(SUBSTRING(encode(gen_random_bytes(2), 'hex') FROM 1 FOR 4));

  INSERT INTO public.orders (order_number, session_id, table_id, table_number, round_number, status, notes)
  VALUES (v_order_number, v_session.id, v_table.id, p_table_number, v_round, 'Pending', COALESCE(p_notes, ''))
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'product_id')::UUID;
    IF NOT FOUND OR NOT v_product.is_available OR v_product.is_sold_out THEN
      RAISE EXCEPTION 'Product unavailable';
    END IF;

    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_variant_delta := COALESCE(
      (SELECT (el->>'priceDelta')::NUMERIC FROM jsonb_array_elements(v_product.variants) el WHERE el->>'name' = v_item->>'variant_name' LIMIT 1),
      0
    );
    v_unit_price := v_product.price + v_variant_delta;
    v_addons_total := 0;

    IF v_item ? 'addon_ids' AND jsonb_typeof(v_item->'addon_ids') = 'array' THEN
      FOR v_addon_id IN SELECT (value #>> '{}')::UUID FROM jsonb_array_elements(v_item->'addon_ids')
      LOOP
        SELECT * INTO v_addon FROM public.addons WHERE id = v_addon_id AND is_available = TRUE;
        IF FOUND THEN
          v_addons_total := v_addons_total + v_addon.price;
        END IF;
      END LOOP;
    END IF;

    v_line_total := (v_unit_price + v_addons_total) * v_qty;
    v_subtotal := v_subtotal + v_line_total;

    INSERT INTO public.order_items (order_id, product_id, product_name, variant_name, unit_price, quantity, addons_total, line_total, special_instructions)
    VALUES (v_order_id, v_product.id, v_product.name, COALESCE(v_item->>'variant_name', ''), v_unit_price, v_qty, v_addons_total, v_line_total, COALESCE(v_item->>'special_instructions', ''))
    RETURNING id INTO v_order_item_id;

    IF v_item ? 'addon_ids' AND jsonb_typeof(v_item->'addon_ids') = 'array' THEN
      FOR v_addon_id IN SELECT (value #>> '{}')::UUID FROM jsonb_array_elements(v_item->'addon_ids')
      LOOP
        SELECT * INTO v_addon FROM public.addons WHERE id = v_addon_id AND is_available = TRUE;
        IF FOUND THEN
          INSERT INTO public.order_item_addons (order_item_id, addon_id, addon_name, addon_price)
          VALUES (v_order_item_id, v_addon.id, v_addon.name, v_addon.price);
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  v_tax := ROUND(v_subtotal * p_tax_rate, 2);
  v_total := v_subtotal + v_tax;

  UPDATE public.orders SET subtotal = v_subtotal, tax_amount = v_tax, total_amount = v_total WHERE id = v_order_id;
  INSERT INTO public.order_status_history (order_id, previous_status, new_status, note) VALUES (v_order_id, NULL, 'Pending', 'Order submitted from table');

  UPDATE public.table_sessions
  SET
    subtotal_amount = (SELECT COALESCE(SUM(subtotal), 0) FROM public.orders WHERE session_id = v_session.id AND status != 'Cancelled'),
    tax_amount = (SELECT COALESCE(SUM(tax_amount), 0) FROM public.orders WHERE session_id = v_session.id AND status != 'Cancelled'),
    total_amount = (SELECT COALESCE(SUM(total_amount), 0) FROM public.orders WHERE session_id = v_session.id AND status != 'Cancelled')
  WHERE id = v_session.id;

  RETURN jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number, 'session_id', v_session.id, 'session_token', v_session.session_token, 'round_number', v_round, 'total_amount', v_total);
END;
$$;

-- Enable Realtime on live tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_tables;
ALTER PUBLICATION supabase_realtime ADD TABLE public.table_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
