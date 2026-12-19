-- SakanQR global property data and public image storage.
-- Run this migration in the Supabase SQL Editor or with Supabase CLI.

create table if not exists public.areas (
  name_ar text primary key,
  name_en text not null,
  created_at timestamptz not null default now()
);

insert into public.areas (name_ar, name_en) values
  ('الشيخ زايد', 'Sheikh Zayed'),
  ('النيل', 'The Nile'),
  ('مدينة نصر', 'Nasr City')
on conflict (name_ar) do nothing;

create table if not exists public.properties (
  id text primary key,
  title text not null,
  city text not null references public.areas(name_ar) on update cascade on delete restrict,
  listing_type text not null check (listing_type in ('rent', 'sale')),
  price numeric(14, 2) not null check (price >= 0),
  price_unit text not null check (price_unit in ('sale', 'month', 'day')),
  bedrooms integer not null default 0 check (bedrooms >= 0),
  bathrooms integer not null default 0 check (bathrooms >= 0),
  area_sqm numeric(10, 2) not null default 0 check (area_sqm >= 0),
  description text not null default '',
  image_url text not null default '',
  gallery_urls text[] not null default '{}',
  featured boolean not null default false,
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.areas enable row level security;
alter table public.properties enable row level security;

grant select on public.areas, public.properties to anon, authenticated;
grant insert, update, delete on public.areas, public.properties to authenticated;

drop policy if exists "Areas are public to read" on public.areas;
create policy "Areas are public to read" on public.areas
  for select to anon, authenticated using (true);

drop policy if exists "Properties are public to read" on public.properties;
create policy "Properties are public to read" on public.properties
  for select to anon, authenticated using (true);

drop policy if exists "Only SakanQR owner manages areas" on public.areas;
create policy "Only SakanQR owner manages areas" on public.areas
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com');

drop policy if exists "Only SakanQR owner manages properties" on public.properties;
create policy "Only SakanQR owner manages properties" on public.properties
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com');

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists properties_touch_updated_at on public.properties;
create trigger properties_touch_updated_at
  before update on public.properties
  for each row execute function public.touch_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-images', 'property-images', true, 10485760, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Property images are public to read" on storage.objects;
create policy "Property images are public to read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'property-images');

drop policy if exists "Only SakanQR owner uploads property images" on storage.objects;
create policy "Only SakanQR owner uploads property images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'property-images' and (auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com');

drop policy if exists "Only SakanQR owner updates property images" on storage.objects;
create policy "Only SakanQR owner updates property images" on storage.objects
  for update to authenticated
  using (bucket_id = 'property-images' and (auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com')
  with check (bucket_id = 'property-images' and (auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com');

drop policy if exists "Only SakanQR owner deletes property images" on storage.objects;
create policy "Only SakanQR owner deletes property images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'property-images' and (auth.jwt() ->> 'email') = 'sakanqradmin@gmail.com');
