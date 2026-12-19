# SakanQR

Bilingual (Arabic/English), responsive property listings for the SakanQR brand. Shared property/area records, owner sign-in, and property photos are backed by Supabase.

## Local development

1. Install Node.js, then run `npm install`.
2. `.env.local` contains this project's Supabase URL, publishable key, and owner email. It is ignored by Git. Never put a Supabase `service_role` or secret key in this frontend.
3. Run the database SQL in [`supabase/migrations/202612190001_initial_schema.sql`](supabase/migrations/202612190001_initial_schema.sql) in the Supabase SQL Editor.
4. In Supabase Authentication → Users, create the owner user using the configured owner email. Set its password in Supabase; it is not stored in this repository.
5. Restart with `npm run dev`. Build production with `npm run build`.

The SQL migration creates public-read listings/areas, owner-email-only write policies, and a public `property-images` storage bucket with owner-only uploads. On the first owner login to an empty properties table, the app migrates the current browser's catalog and locally uploaded photos to Supabase. After that, visitors share the cloud catalog across browsers/devices.

For deployment, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_OWNER_EMAIL` in the hosting provider's environment settings. The owner email in the RLS policies must match `VITE_OWNER_EMAIL`. Apply the migration to the production Supabase project before deploying.

## Existing media

Original property photos stay under `Files/`. `npm run dev` and `npm run build` generate optimized WebP copies and a manifest. Those bundled listing images continue to work; new owner-uploaded photos are stored in Supabase Storage.
