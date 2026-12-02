BEGIN;

ALTER TABLE public.restaurant_tables
  DROP CONSTRAINT IF EXISTS restaurant_tables_table_number_check;

ALTER TABLE public.restaurant_tables
  ADD CONSTRAINT restaurant_tables_table_number_check
  CHECK (table_number BETWEEN 1 AND 18);

INSERT INTO public.restaurant_tables (table_number, label, capacity, status)
SELECT
  n,
  'Table ' || LPAD(n::TEXT, 2, '0'),
  CASE WHEN n <= 4 THEN 2 WHEN n <= 10 THEN 4 ELSE 6 END,
  'Available'
FROM generate_series(13, 18) AS n
ON CONFLICT (table_number) DO NOTHING;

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
  IF p_table_number < 1 OR p_table_number > 18 THEN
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

COMMIT;
