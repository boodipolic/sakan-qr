# SakanQR Supabase setup

1. In Supabase **Authentication → Users**, create/confirm the owner account `sakanqradmin@gmail.com`. Choose its password in the Supabase dashboard; do not put it in this repository or send it in chat.
2. In **SQL Editor**, run [`migrations/202612190001_initial_schema.sql`](migrations/202612190001_initial_schema.sql). It creates public-read listings/areas, owner-only write policies, and a public `property-images` storage bucket with owner-only uploads/deletes.
3. The app is configured locally using `.env.local` (ignored by Git). The publishable key is intended for browser use; Row Level Security is the authorization boundary. Never use a `service_role` or secret key in this frontend.
4. Restart `npm run dev` after changing local environment variables.

This owner policy uses the exact email claim `sakanqradmin@gmail.com`. If the owner account email changes, update the owner email in both the SQL policies and `VITE_OWNER_EMAIL`, then re-run/update the policies.
