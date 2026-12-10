-- PRD-005 (BOD 11/12 08:40 + góp ý sau): thêm thông tin pháp lý và hướng dẫn cho trang /q/<ma_qr>.
-- Chỉ THÊM cột, không xóa hay đổi cột cũ. View san_pham_hien_thi giữ nguyên.
-- Nội dung do PRD ghi (đội Gemini viết, PRD kiểm, LEG duyệt sau theo QD-PRD-002).
-- Cột trống thì trang tự ẩn khối (QD-BOD-106); riêng số công bố và hạn sử dụng
-- trang hiện "Xem trên bao bì" khi trống (BOD 11/12).

alter table public.san_pham
  add column if not exists thanh_phan_noi_bat text[] not null default '{}',
  add column if not exists thanh_phan_noi_bat_en text[] not null default '{}',
  add column if not exists thanh_phan_day_du text,
  add column if not exists khuyen_dung text,
  add column if not exists khuyen_dung_en text,
  add column if not exists loai_da_phu_hop_nhat text[] not null default '{}',
  add column if not exists xuat_xu text,
  add column if not exists xuat_xu_en text,
  add column if not exists nha_phan_phoi text,
  add column if not exists so_cong_bo text;

comment on column public.san_pham.thanh_phan_noi_bat is
  'PRD-005: 1–2 thành phần nổi bật, ghi rõ loại và % nếu có (khác thanh_phan dùng cho deck quét).';
comment on column public.san_pham.thanh_phan_day_du is
  'PRD-005: bảng thành phần đầy đủ (INCI) theo bao bì, trang hiện thu gọn/mở rộng.';
comment on column public.san_pham.khuyen_dung is
  'PRD-005: khuyên dùng khi nào (bước trong quy trình, thời điểm, tần suất).';
comment on column public.san_pham.loai_da_phu_hop_nhat is
  'PRD-005: loại da phù hợp nhất (loai_da = loại da dùng được).';
comment on column public.san_pham.nha_phan_phoi is
  'PRD-005: tên pháp nhân nhà phân phối tại VN (QD-PRD-007/008).';
comment on column public.san_pham.so_cong_bo is
  'PRD-005: số phiếu công bố mỹ phẩm; trống thì trang hiện "Xem trên bao bì".';
