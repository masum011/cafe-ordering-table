# ApnaTea Café Ordering

Single-outlet ordering for customers and café staff. The customer and admin apps are separate Vite entrypoints sharing React components, Zustand state, TanStack Query, and Supabase.

## Configure Supabase

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the Supabase project's API settings.
3. In the Supabase SQL Editor, run the files in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_functions.sql`
   - `supabase/migrations/003_seed_data.sql`
   - `supabase/migrations/004_supabase_runtime.sql`
   - `supabase/migrations/005_seed_catalog.sql`
   - `supabase/migrations/006_fix_crypto_function_search_path.sql`
   - `supabase/migrations/008_simplify_order_statuses.sql`
   - `supabase/migrations/009_auto_free_paid_table.sql`
   - `supabase/migrations/010_table_order_status_flow.sql`
   - `supabase/migrations/011_free_table_after_cancel.sql`
   - `supabase/migrations/012_add_six_restaurant_tables.sql`
   - `supabase/migrations/013_business_investments.sql`
4. Create each staff account in Supabase Authentication. Add its matching `profiles` row with the Auth user's UUID, email, full name, `role` (`admin` or `staff`), and `is_active = TRUE`. Public sign-up is not enabled.
5. Restart the dev server after changing environment values.

The browser app uses the publishable key with Row Level Security. Never put a database connection string or service-role key in `.env.local` or any `VITE_` variable. The direct database connection string is not needed by this app.

The catalog seed adds the current 37 products. Existing SQLite order/session history is not copied automatically; keep the local database intact until a deliberate data transfer is planned.

## Run locally

```sh
pnpm install
pnpm dev
```

- Customer app: `http://localhost:3000/`
- Admin app: `http://localhost:3000/admin`

To run the apps as separate Vite dev servers, start `pnpm --filter @cafe/user dev` and `pnpm --filter @cafe/admin dev` in separate terminals. They use ports `5173` and `5174`, respectively; the User app's Staff Desk link opens the Admin app.

## App URLs

App URL overrides can be set in `.env.local` using `VITE_LOCAL_USER_APP_URL`, `VITE_LOCAL_ADMIN_APP_URL`, `VITE_PRODUCTION_USER_APP_URL`, and `VITE_PRODUCTION_ADMIN_APP_URL`. These are public URLs, not secrets. `.env.local` is ignored by Git, so deployed builds use the defaults in the shared URL module unless the same variables are configured in the hosting provider.

## Build and serve

```sh
pnpm build
pnpm start
```

The build contains both app entrypoints. The included JavaScript server serves the customer app at `/` and `/table/...`, and the admin app at `/admin/...`.

## Deploy to Vercel

The root `vercel.json` rewrites client-side routes to the app, so direct visits and browser refreshes load the SPA instead of returning Vercel's 404 page. If each Vercel project uses an app folder as its Root Directory, that folder also contains its own `vercel.json` rewrite.

For the customer site, set the build command to `pnpm --filter @cafe/user build` and publish `apps/user/dist` from the repository root (or `dist` when the Root Directory is `apps/user`). For a separate admin site, set the build command to `pnpm --filter @cafe/admin build` and publish `apps/admin/dist` from the repository root (or `dist` when the Root Directory is `apps/admin`).
