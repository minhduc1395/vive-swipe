-- Đã áp lên Supabase (VIVE_APPS) qua MCP ngày 10/12/2026, BOD đồng ý.
-- Chặn staff tự ghi quan_tri_sua_boi = id quản trị để vượt khoá 15 phút.
-- Server (service_role) không có auth.uid() → giữ nguyên; người dùng đăng nhập thì quan_tri_sua_boi phải là chính mình.
CREATE OR REPLACE FUNCTION private.ca_la_quan_tri_sua(p_boi uuid, p_luc_moi timestamp with time zone, p_luc_cu timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select p_boi is not null
     and p_luc_moi is not null
     and p_luc_moi is distinct from p_luc_cu
     and p_luc_moi > now() - interval '2 minutes'
     and ((select auth.uid()) is null or (select auth.uid()) = p_boi)
     and exists (select 1 from public.nhan_vien nv where nv.id = p_boi and nv.vai_tro = 'quan_tri');
$function$;
