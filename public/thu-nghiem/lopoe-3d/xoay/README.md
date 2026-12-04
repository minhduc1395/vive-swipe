# Chuỗi ảnh xoay ampoule LOPOE · bản v6 "chân thực" (DES 05/12 00:19)

Thay bản v1 (04/12, BOD chê giả). BOD 05/12 00:30 **duyệt phần đóng nắp** (48 góc xoay + nắp + cổ); phần rút nắp (`ampoule-than-mo.webp`, ống trong ảnh nắp) DES còn sửa, khi có bản mới thì thay file cùng tên.

| File | Cỡ | Dùng |
|---|---|---|
| `ampoule-than-AAAA.webp` × 48 | 294×654 | Thân chai ĐÓNG nắp theo góc. AAAA = góc × 10 (`0000` mặt trước, cách nhau 7,5°). Ống nhỏ giọt đã nằm sẵn trong dung dịch. |
| `ampoule-than-mo.webp` | 294×654 | Thân chai MỞ nắp, góc 0, không có ống. Dùng khi nắp đang nhấc. |
| `ampoule-nap.webp` | 294×975 | Bầu + cổ nắp + ống (bản v6). Đáy cổ nắp ở y≈340 (file cũ ở thư mục cha: 366), đầu ống ở y≈895 (cũ: 921). |
| `ampoule-co.webp` | 294×100 | Cổ chai (bản v6). |

- Cùng khung, cùng điểm chân với bộ ảnh ở thư mục cha (`../ampoule-than.webp`, `../ampoule-nap.webp`, `../ampoule-co.webp`), các file đó là bản cũ v5f, còn dùng khi công tắc `xoay_anh` tắt.
- Khung theo góc: k = round((ry mod 2π) / 2π × 48) mod 48. Thứ tự lớp: cổ chai (sau) → nắp → thân (trước). Đỉnh ảnh nắp = đỉnh ảnh thân + 359px.
- Thân đóng nắp là ảnh ĐẶC, đã có ống bên trong: khi nắp nhấc phải đổi sang `ampoule-than-mo.webp`, không thì thấy 2 ống.
- Cả bộ ~0,65 MB. Nguồn: Drive DES https://drive.google.com/drive/folders/1SI84C4hEsPtKdY6CxUvHHY-T2XiXEADs (`00_DOC-TRUOC_v6.md`).
- Ảnh tĩnh `public/trang-chu/ampoule.webp` (chai đóng nắp) ghép từ bộ này: cổ → nắp → thân `0000`.
