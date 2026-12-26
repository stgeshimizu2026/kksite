# Children Event Site - Supabase Events

## Fresh Supabase setup

For a brand-new Supabase project, run `supabase/initial_setup.sql` once in Supabase SQL Editor.

This file combines the base schema and all current migrations required by the application, including member/family groups, membership expiry, planetarium, QR/check-in, lottery, notifications, operation logs, founder role, and Supabase event management.

Do not run `seed_demo_data.sql` unless demo data is desired.

After the SQL finishes, configure the Vercel environment variables used by the Astro app.


## 2026-10-06 v5
- Fixed Supabase service_role permissions for the `events` table.
- This is required for administrator CSV/individual event registration through the Vercel server API.
