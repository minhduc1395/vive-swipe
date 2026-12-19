-- BOD 19/12: hồ sơ nhà cung cấp (NPP) có địa chỉ đăng ký và tài khoản ngân hàng nhận thanh toán.
alter table npp.nha_phan_phoi
  add column if not exists dia_chi text check (dia_chi is null or char_length(dia_chi) <= 300),
  add column if not exists tai_khoan_ngan_hang text check (tai_khoan_ngan_hang is null or char_length(tai_khoan_ngan_hang) <= 300);

grant select (dia_chi, tai_khoan_ngan_hang) on npp.nha_phan_phoi to authenticated;
grant insert (dia_chi, tai_khoan_ngan_hang), update (dia_chi, tai_khoan_ngan_hang) on npp.nha_phan_phoi to authenticated;
