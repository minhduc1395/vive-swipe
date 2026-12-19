-- BOD 19/12: thẻ sản phẩm NPP có thư mục ảnh.
-- 1) Link thư mục ảnh (Drive, Dropbox…) trên từng sản phẩm.
-- 2) Hoặc tải ảnh từ máy lên: tai_lieu loại 'anh_san_pham', gắn san_pham_id (file ở R2).

alter table npp.san_pham_npp
  add column if not exists link_anh text
  check (link_anh is null or (link_anh ~ '^https?://' and length(link_anh) <= 1000));

grant select (link_anh), update (link_anh) on npp.san_pham_npp to authenticated;

alter table npp.tai_lieu drop constraint if exists tai_lieu_loai_check;
alter table npp.tai_lieu add constraint tai_lieu_loai_check check (loai in (
  'hop_dong', 'phu_luc', 'dkkd', 'uy_quyen', 'cong_bo_my_pham', 'chung_tu_nhap_khau',
  'bang_ke_doanh_thu', 'hoa_don_gtgt', 'tai_khoan_ngan_hang', 'chinh_sach_doi_tra',
  'huong_dan', 'anh_san_pham', 'khac'));
