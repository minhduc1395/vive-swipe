-- Gỡ file PDF trong R2: repo vive-distribution-hub, Actions "R2 hồ sơ DEMO", chọn xoa.
-- Xóa toàn bộ dữ liệu DEMO của Hub (NPP mã DEMO-NPP và bán hàng mã DEMO-*). Chạy lại được.
do $$
declare v_npp uuid := (select id from npp.nha_phan_phoi where ma = 'DEMO-NPP');
begin
  delete from npp.ban_hang_dong where ma_hoa_don like 'DEMO-%';
  delete from npp.lan_tai_len where loai = 'kiotviet' and ten_file like 'DEMO%';
  if v_npp is not null then
    delete from npp.phieu_gui where nha_phan_phoi_id = v_npp;
    delete from npp.tai_lieu where nha_phan_phoi_id = v_npp;
    delete from npp.san_pham_npp where nha_phan_phoi_id = v_npp;
    delete from npp.nha_phan_phoi where id = v_npp; -- cascade: điều khoản, đối soát, đề xuất, hỗ trợ, thư nháp
  end if;
end $$;
