-- Sprint 8.5 - Supabase Storage para imagens oficiais dos produtos.
-- Execute este arquivo no Supabase SQL Editor antes de usar upload real na interface.

alter table public.products
  add column if not exists hero_image text,
  add column if not exists thumbnail text,
  add column if not exists gallery_images text[] not null default '{}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product images public read" on storage.objects;
drop policy if exists "product images admin insert" on storage.objects;
drop policy if exists "product images admin update" on storage.objects;
drop policy if exists "product images admin delete" on storage.objects;

create policy "product images public read"
on storage.objects for select
to public
using (bucket_id = 'product-images');

create policy "product images admin insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and public.current_user_role() = 'admin'
);

create policy "product images admin update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'product-images'
  and public.current_user_role() = 'admin'
)
with check (
  bucket_id = 'product-images'
  and public.current_user_role() = 'admin'
);

create policy "product images admin delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'product-images'
  and public.current_user_role() = 'admin'
);
