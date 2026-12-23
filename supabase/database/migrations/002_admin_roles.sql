begin;

-- Prevent clients from promoting their own account by updating client.is_admin.
revoke update on public.client from authenticated;
grant update (email, phone, display_name, business_name, business_field, city, representative_confirmed, updated_at) on public.client to authenticated;

commit;

-- Bootstrap the first Admin/PM manually in SQL Editor, then remove this commented example:
-- update public.client set is_admin = true where email = 'ADMIN_EMAIL_YANG_SUDAH_VERIFIKASI';
