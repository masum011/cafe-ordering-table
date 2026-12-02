CREATE TABLE public.business_investments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  investment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_business_investments_date
  ON public.business_investments (investment_date DESC);
CREATE INDEX idx_business_investments_category_date
  ON public.business_investments (category_id, investment_date DESC);

CREATE TRIGGER set_business_investments_updated_at
  BEFORE UPDATE ON public.business_investments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.business_investments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff manage business investments"
  ON public.business_investments
  FOR ALL
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_investments TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'business_investments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.business_investments;
  END IF;
END;
$$;
