-- Dữ liệu DEMO cho VIVE Distribution Hub (BOD 19/12: "làm thử"). Mọi thứ đều giả, gắn nhãn DEMO.
-- Chạy bằng quyền postgres (SQL editor / Management API). Chạy lại được: xóa DEMO cũ trước.
-- Xóa hẳn: scripts/sql/hub_demo_xoa.sql. Barcode dùng dải 200 (GS1 nội bộ) nên không trùng hàng thật.
-- Hồ sơ DEMO trỏ tới ho-so/DEMO-NPP/*.pdf trong R2 (chưa tải lên: phiên cloud không có quyền ghi R2), bấm tải sẽ báo không thấy file.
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

do $$
declare
  v_qt uuid := (select id from public.nhan_vien where vai_tro = 'quan_tri' order by id limit 1);
  v_npp uuid;
  v_dk uuid;
  v_lan uuid;
  v_pg uuid;
  v_ds uuid;
  v_yc uuid;
  v_sp uuid[];
  d date;
  k int;
  h int;
  i int;
  sl int;
  v_gia bigint;
  tt bigint;
  n int := 0;
begin
  insert into npp.nha_phan_phoi (ma, ten, ma_so_thue, khu_vuc, lien_he, trang_thai, so_hop_dong, nguoi_dai_dien, ty_le_hoa_hong_mac_dinh)
  values ('DEMO-NPP', 'DEMO · Nhà phân phối mẫu', '0000000000', 'TP.HCM',
          '{"ten": "Nguyễn Văn Mẫu (DEMO)", "sdt": "0900000000", "email": "demo@npp.test"}', 'thu_nghiem',
          'HD-DEMO-2026', 'Nguyễn Văn Mẫu (DEMO)', 30)
  returning id into v_npp;

  with sp(stt, barcode, sku, ten, quy_cach, dvt, thuong_hieu, cong_bo, gia_le, vat, hh) as (values
    (1,'2009900000019','DEMO-SKU-1','[DEMO] Serum phục hồi B5 30ml','30ml','Chai','RUEM','CB-DEMO-1',420000,8,null),
    (2,'2009900000026','DEMO-SKU-2','[DEMO] Kem dưỡng ẩm ceramide 50ml','50ml','Hũ','RUEM','CB-DEMO-2',380000,8,null),
    (3,'2009900000033','DEMO-SKU-3','[DEMO] Sữa rửa mặt dịu nhẹ 150ml','150ml','Tuýp','RUEM','CB-DEMO-3',250000,8,null),
    (4,'2009900000040','DEMO-SKU-4','[DEMO] Mặt nạ đất sét 100g','100g','Hũ','JEEARA','CB-DEMO-4',320000,8,25),
    (5,'2009900000057','DEMO-SKU-5','[DEMO] Toner cân bằng 200ml','200ml','Chai','JEEARA','CB-DEMO-5',290000,8,null),
    (6,'2009900000064','DEMO-SKU-6','[DEMO] Kem chống nắng SPF50 50ml','50ml','Tuýp','JEEARA','CB-DEMO-6',450000,10,null)
  ), ins as (
    insert into npp.san_pham_npp (nha_phan_phoi_id, barcode, ma_sku_nhan, ten_vi, quy_cach, dvt, thuong_hieu, so_cong_bo, nhan_phu_vi, gia_ban_le_vat, thue_gtgt, ty_le_hoa_hong)
    select v_npp, barcode, sku, ten, quy_cach, dvt, thuong_hieu, cong_bo, true, gia_le, vat, hh from sp order by stt
    returning id, barcode
  )
  select array_agg(id order by barcode) into v_sp from ins;

  -- Combo bán trên KiotViet bằng 1 mã hàng riêng: tách về serum + kem
  insert into npp.ma_hang_anh_xa (ma_hang, san_pham_id, he_so) values ('DEMO-COMBO-01', v_sp[1], 1), ('DEMO-COMBO-01', v_sp[2], 1);

  insert into npp.dieu_khoan (nha_phan_phoi_id, so_hop_dong, hieu_luc_tu, ty_le_hoa_hong, phi_quan_ly_co_dinh, phi_quan_ly_phan_tram,
                              km_cach_chia, km_ty_le_npp, phi_khac, han_thanh_toan_ngay, ghi_chu)
  values (v_npp, 'HD-DEMO-2026', '2026-10-01', 30, 500000, 2, 'rieng', 50,
          '[{"ten": "Phí trưng bày quầy (DEMO)", "kieu": "co_dinh", "gia_tri": 300000, "chu_ky": "thang"}]', 15,
          'Điều khoản DEMO: hoa hồng 30% trên giá chưa VAT, phí quản lý 500.000đ/tháng + 2% doanh thu, KM chia 50/50')
  returning id into v_dk;

  -- Bán hàng giả 01/10 → 18/12/2026, như file KiotViet đã nhập
  insert into npp.lan_tai_len (loai, nguoi_tai, ten_file, so_dong, tu_ngay, den_ngay)
  values ('kiotviet', v_qt, 'DEMO - KiotViet Chi tiết hóa đơn (dữ liệu giả)', 0, '2026-10-01', '2026-12-18')
  returning id into v_lan;
  for d in select generate_series('2026-10-01'::date, '2026-12-18'::date, interval '1 day')::date loop
    for k in 1 .. 2 + abs(hashtext(d::text)) % 4 loop
      h := abs(hashtext(d::text || '-' || k));
      n := n + 1;
      if h % 9 = 0 then
        sl := 1; v_gia := 700000; tt := 600000;
        insert into npp.ban_hang_dong (lan_tai_len_id, ma_hoa_don, ma_hoa_don_goc, thu_tu_dong, thoi_gian, chi_nhanh, ma_hang, ma_vach, ten_hang, thuong_hieu, dvt, so_luong, don_gia, giam_gia, gia_ban, thanh_tien)
        values (v_lan, 'DEMO-HD' || lpad(n::text, 5, '0'), 'DEMO-HD' || lpad(n::text, 5, '0'), 1,
                (d + time '09:00' + (h % 720) * interval '1 minute') at time zone 'Asia/Ho_Chi_Minh',
                'VIVE (DEMO)', 'DEMO-COMBO-01', null, '[DEMO] Combo serum + kem', 'RUEM', 'Bộ', sl, v_gia, v_gia - tt, tt, tt);
      else
        i := 1 + h % 6;
        sl := case when h % 4 = 0 then 2 else 1 end;
        select s.gia_ban_le_vat into v_gia from npp.san_pham_npp s where s.id = v_sp[i];
        tt := case when h % 5 = 0 then round(v_gia * sl * 0.85) else v_gia * sl end;
        insert into npp.ban_hang_dong (lan_tai_len_id, ma_hoa_don, ma_hoa_don_goc, thu_tu_dong, thoi_gian, chi_nhanh, ma_hang, ma_vach, ten_hang, thuong_hieu, dvt, so_luong, don_gia, giam_gia, gia_ban, thanh_tien)
        select v_lan, 'DEMO-HD' || lpad(n::text, 5, '0'), 'DEMO-HD' || lpad(n::text, 5, '0'), 1,
               (d + time '09:00' + (h % 720) * interval '1 minute') at time zone 'Asia/Ho_Chi_Minh',
               'VIVE (DEMO)', 'DEMO-SP' || i, s.barcode, s.ten_vi, s.thuong_hieu, s.dvt, sl, v_gia, v_gia * sl - tt, tt / sl, tt
        from npp.san_pham_npp s where s.id = v_sp[i];
      end if;
    end loop;
  end loop;
  update npp.lan_tai_len set so_dong = n where id = v_lan;

  -- Phiếu gửi hàng: 1 đã nhận (tháng 9), 1 chờ VIVE nhận
  insert into npp.phieu_gui (nha_phan_phoi_id, trang_thai, ngay_gui, nhan_luc, ghi_chu)
  values (v_npp, 'da_nhan', '2026-09-28', '2026-09-30 10:00+07', 'Lô đầu (DEMO)') returning id into v_pg;
  insert into npp.phieu_gui_dong (phieu_gui_id, san_pham_id, so_lo, han_dung, sl_gui, sl_nhan, sl_dat, sl_loi, sl_tester)
  select v_pg, v_sp[x], 'LO-DEMO-' || x, '2028-06-30', 200, 200, 198, 2, 2 from generate_series(1, 6) x;
  insert into npp.phieu_gui (nha_phan_phoi_id, trang_thai, ngay_gui, ghi_chu)
  values (v_npp, 'cho_nhan', '2026-12-17', 'Bổ sung hàng Tết (DEMO)') returning id into v_pg;
  insert into npp.phieu_gui_dong (phieu_gui_id, san_pham_id, so_lo, han_dung, sl_gui)
  select v_pg, v_sp[x], 'LO-DEMO-T' || x, '2028-12-31', 60 from generate_series(1, 6) x;

  -- Hồ sơ (file PDF mẫu trong R2)
  insert into npp.tai_lieu (nha_phan_phoi_id, loai, ten, khoa_r2, kich_thuoc, mime, chieu, hieu_luc_den, ghi_chu) values
    (v_npp, 'hop_dong', 'Hợp đồng ký gửi HD-DEMO-2026.pdf', 'ho-so/DEMO-NPP/hop-dong.pdf', 600, 'application/pdf', 'vive_gui', '2027-09-30', 'DEMO'),
    (v_npp, 'dkkd', 'Giấy chứng nhận ĐKKD.pdf', 'ho-so/DEMO-NPP/dkkd.pdf', 600, 'application/pdf', 'npp_gui', null, 'DEMO'),
    (v_npp, 'cong_bo_my_pham', 'Phiếu công bố mỹ phẩm (6 sản phẩm).pdf', 'ho-so/DEMO-NPP/cong-bo.pdf', 600, 'application/pdf', 'npp_gui', '2027-01-10', 'DEMO: sắp hết hạn để thấy cảnh báo');

  -- Đề xuất khuyến mãi
  insert into npp.de_xuat_km (nha_phan_phoi_id, tieu_de, mo_ta_tu_do, co_che, gia_tri, san_pham_ids, bat_dau, ket_thuc, npp_chiu_phan_tram, trang_thai, duyet_luc) values
    (v_npp, 'Giảm 20% · 2 sản phẩm', 'Giảm 20% serum B5 và kem ceramide dịp Tết từ 10/1 đến 31/1/2027, NPP chịu 50%.', 'giam_phan_tram', 'Giảm 20%', array[v_sp[1], v_sp[2]], '2027-01-10', '2027-01-31', 50, 'da_gui', null),
    (v_npp, 'Mua 2 tặng 1 · Mặt nạ đất sét', 'Mua 2 mặt nạ đất sét tặng 1 toner mini, tháng 12.', 'mua_x_tang_y', 'Mua 2 tặng 1', array[v_sp[4]], '2026-12-01', '2026-12-31', null, 'da_duyet', '2026-11-25 15:00+07'),
    (v_npp, 'Đồng giá 199k sữa rửa mặt', 'Đồng giá 199k sữa rửa mặt cả tháng 11.', 'dong_gia', 'Đồng giá 199.000 đ', array[v_sp[3]], '2026-11-01', '2026-11-30', 100, 'tra_lai', null);
  update npp.de_xuat_km set ly_do_tra_lai = 'Giá đồng giá thấp hơn giá sàn F09, đề nghị 219k.' where nha_phan_phoi_id = v_npp and trang_thai = 'tra_lai';

  -- Đối soát tháng 10 (đã chốt) và tháng 11 (chờ NPP xác nhận): lập bằng hàm thật, dưới tên quản trị VIVE
  perform set_config('request.jwt.claims', json_build_object('sub', v_qt, 'role', 'authenticated')::text, true);
  v_ds := npp.lap_doi_soat(v_npp, '2026-10-01');
  perform npp.doi_soat_chuyen(v_ds, 'vive_xac_nhan', null);
  update npp.doi_soat set trang_thai = 'chot', npp_xac_nhan_luc = '2026-11-05 10:00+07' where id = v_ds;
  v_ds := npp.lap_doi_soat(v_npp, '2026-11-01');
  perform npp.doi_soat_chuyen(v_ds, 'vive_xac_nhan', null);

  -- Hỗ trợ: 1 yêu cầu đang xử lý (có trả lời), 1 yêu cầu mới
  perform set_config('request.jwt.claims', '', true);
  insert into npp.yeu_cau_ho_tro (nha_phan_phoi_id, loai, tieu_de) values (v_npp, 'giao_nhan', 'Lịch nhận lô hàng Tết (DEMO)') returning id into v_yc;
  -- Tin của NPP giả: không có tài khoản thật, nên ghi thẳng (tắt trigger gán người gửi trong chính giao dịch này rồi bật lại)
  alter table npp.tin_nhan_ho_tro disable trigger tin_nhan_gan_nguoi_gui;
  insert into npp.tin_nhan_ho_tro (yeu_cau_id, nguoi_gui, nguoi_gui_email, la_vive, noi_dung) values (v_yc, v_qt, 'demo@npp.test', false, 'Bên em gửi phiếu bổ sung hàng Tết ngày 17/12, khi nào VIVE nhận được ạ?');
  alter table npp.tin_nhan_ho_tro enable trigger tin_nhan_gan_nguoi_gui;
  perform set_config('request.jwt.claims', json_build_object('sub', v_qt, 'role', 'authenticated')::text, true);
  insert into npp.tin_nhan_ho_tro (yeu_cau_id, noi_dung) values (v_yc, 'VIVE nhận hàng sáng thứ 2 tuần sau, kho sẽ kiểm và cập nhật phiếu trên Hub.');
  update npp.yeu_cau_ho_tro set trang_thai = 'dang_xu_ly', phu_trach = 'Kho VIVE (DEMO)' where id = v_yc;
  perform set_config('request.jwt.claims', '', true);
  insert into npp.yeu_cau_ho_tro (nha_phan_phoi_id, loai, tieu_de) values (v_npp, 'doi_soat', 'Hỏi về phí trưng bày tháng 11 (DEMO)') returning id into v_yc;
  -- Tin của NPP giả: không có tài khoản thật, nên ghi thẳng (tắt trigger gán người gửi trong chính giao dịch này rồi bật lại)
  alter table npp.tin_nhan_ho_tro disable trigger tin_nhan_gan_nguoi_gui;
  insert into npp.tin_nhan_ho_tro (yeu_cau_id, nguoi_gui, nguoi_gui_email, la_vive, noi_dung) values (v_yc, v_qt, 'demo@npp.test', false, 'Phí trưng bày 300.000đ/tháng tính từ tháng nào ạ?');
  alter table npp.tin_nhan_ho_tro enable trigger tin_nhan_gan_nguoi_gui;
end $$;
