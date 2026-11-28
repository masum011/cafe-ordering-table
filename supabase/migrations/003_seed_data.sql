-- Migration 003: Seed 12 Tables, 6 Categories, Add-on Groups, Add-ons, and Initial Café Products

INSERT INTO public.restaurant_tables (table_number, label, capacity, status)
SELECT n, 'Table ' || LPAD(n::TEXT, 2, '0'), CASE WHEN n <= 4 THEN 2 WHEN n <= 10 THEN 4 ELSE 6 END, 'Available'
FROM generate_series(1, 12) AS n
ON CONFLICT (table_number) DO NOTHING;

INSERT INTO public.categories (name, slug, display_order, is_active) VALUES
  ('Tea & Coffee', 'tea-coffee', 1, TRUE),
  ('Soft Drinks', 'soft-drinks', 2, TRUE),
  ('Drinking Water', 'drinking-water', 3, TRUE),
  ('Energy Drinks', 'energy-drinks', 4, TRUE),
  ('Shakes', 'shakes', 5, TRUE),
  ('Smoking Products', 'smoking-products', 6, TRUE)
ON CONFLICT (slug) DO NOTHING;
