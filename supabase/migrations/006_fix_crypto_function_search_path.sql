-- Supabase commonly installs pgcrypto in the extensions schema.
-- These SECURITY DEFINER order RPCs need that schema on their search path.
ALTER FUNCTION public.place_table_order(INTEGER, TEXT, JSONB, TEXT, NUMERIC)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.place_delivery_order(TEXT, JSONB, TEXT, NUMERIC, TEXT, TEXT, TEXT)
  SET search_path = public, extensions, pg_temp;
