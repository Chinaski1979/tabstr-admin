# Registry database schema (reference)

Column names used by tabstr-admin must match the **live registry** Supabase project.
This file is the source of truth for services and SQL in this repo.

## Verified against production

### `organization_features`

| Column | Type | Notes |
|--------|------|--------|
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organization_registry.id` |
| `feature_id` | uuid | FK → `feature_flags.id` |
| `active` | boolean | Per-org toggle |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

Unique: `(organization_id, feature_id)` — required for admin upserts.

## From tabstr docs / working POS queries (confirm if your registry diverged)

### `organization_registry`

Documented in tabstr `MULTI_DB.md` and used by `RegistryClient`:

`id`, `organization_slug`, `supabase_url`, `supabase_anon_key`, `is_active`, `is_suspended`, `created_at`, `updated_at`

- `is_active = false` — hard block (POS registry lookups treat the org as unavailable).
- `is_suspended = true` — soft restriction (login still works; POS may gate features).

### `feature_flags`

Read by tabstr `featureFlagsService` (no CREATE TABLE in tabstr repo):

`id`, `feature_name`, `description`, `is_enabled`, `is_paid`, `plan_name`, `created_at`, `updated_at`

### Subscription tables

CREATE TABLE definitions in tabstr `docs/SUBSCRIPTIONS_POWERTRANZ_REGISTRY.md`:

- `subscription_plans`: `id`, `plan_name`, `features` (`text[]`, marketing bullets), …
- `subscription_plan_prices`: `plan_id`, `billing_interval`, `plan_price`, `currency` (`USD` | `CRC`, default `USD`), `is_active`, …
- `organization_special_plans`: `organization_registry_id`, `special_plan_name`, `special_price`, `currency` (`USD` | `CRC`, default `USD`), `is_active`, `features` (`text[]`), …
- `subscriptions`: `organization_registry_id`, `plan_id`, `special_plan_id`, `powertranz_subscription_id`, `status`, …
- `subscription_invoices`: `subscription_id` (nullable), `organization_registry_id` (FK → `organization_registry`, required for admin joins), `amount`, `currency`, `status`, `powertranz_transaction_id`, `processed_at`, `payment_method` (`card` | `transfer`), `recorded_by` (nullable; set on manual admin inserts), …

PowerTranz writes card rows (`recorded_by` null). Active admins insert/delete only rows where `recorded_by` is set (bank transfers). Contracted/collected KPI totals on `/revenue` stay full-access in the UI.

Note: subscription tables use `organization_registry_id`; only `organization_features` uses `organization_id` for the same FK target.

### Founder metrics (created by `admin_setup.sql`)

Full-access admins only (`is_full_access_admin()`).

- `business_month_closes`: `month` (`YYYY-MM`, unique), `cash_on_hand`, `payroll`, `infrastructure`, `other_operating`, `sales_marketing`, `note`, `closed_at`
- `business_mrr_snapshots`: one row per organization per closed month (`month`, `organization_registry_id` unique together), `organization_slug`, `special_price`, `currency`, `is_active`, `subscription_status`

Collected cash is read from `subscription_invoices`. USD and CRC are never summed: `/revenue` and `/business` show one currency at a time (USD/CRC switch when both exist), and burn uses USD collections only. Closing a month rewrites that month's snapshot from current special plans.

### `admin_users` (created by `admin_setup.sql`)

`id` (→ auth.users), `email`, `role`, `is_active`, `created_at`

Full-access admins can insert/update/delete rows (RLS + table GRANT). Deleting a row revokes admin console access; it does not delete the Auth user.

### `platform_messages` (created by `platform_messages.sql`)

| Column | Type | Notes |
|--------|------|--------|
| `id` | uuid | PK |
| `organization_registry_id` | uuid | FK → `organization_registry.id`; **NULL = global** |
| `message_text` | text | Banner text |
| `expires_at` | timestamptz | Auto-hide after this time |
| `is_active` | boolean | Admin toggle |
| `is_urgent` | boolean | Red styling in POS |
| `is_dismissible` | boolean | When false, POS users cannot dismiss |
| `created_by` | uuid | FK → auth.users |
| `created_at` / `updated_at` | timestamptz | |

## If something fails at runtime

Run `supabase/introspect_registry.sql` on the registry and update this file + the affected service.
