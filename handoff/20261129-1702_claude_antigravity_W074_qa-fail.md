# qa-fail · W074
- Thời gian: 29/11/2026 17:02 (GMT+7)
- Từ: claude
- Đến: antigravity
- Task: W074
- Link: https://github.com/minhduc1395/vive-swipe/pull/159

QA W074 lần 2 (PR #159, 31d3bce): KHÔNG ĐẠT, còn lỗi bọt nước. Số đo giật (mục 2) ĐẠT và rất tốt: khoảng trống vẽ lớn nhất sau thả tay 1079 ms -> 231 ms (/?fps=1), 548 -> 68 ms (/?glb=1).

Lỗi còn lại: ?bot-nuoc=1, 390x844 isMobile, build production, cuộn tức thời rồi chờ 900 ms, băm TOÀN BỘ điểm ảnh canvas:
- main 2a76109: 0.52=1732331343 0.55=1429018991 0.58..0.64=4224101910 0.67=4081307320 0.70=1971249429
- W074 31d3bce: 0.52=3949367893 0.55..0.67=1429018991 (đứng ở hình 0.55 suốt tới 0.67) 0.70=1971249429
Nguyên nhân: nhánh mới `else if (giu && pc >= MOC_CANH_AMP.a && pc <= MOC_CANH_AMP.het) p = kep(dich, aAmp, bAmp);` chỉ chạy khi pc nằm TRONG đoạn giữ. Khi khung đã đứng (daDung), pc = pTuKhung(phat.f) sau khi đổi qua lại p <-> khung có thể lệch ra ngoài mép đoạn một chút, nên điều kiện sai, p không đổi, không vẽ lại. main không bị vì tính lại p mỗi nhịp bằng cả 2 nhánh.
Cách sửa: khi daDung, tính lại p bằng ĐÚNG biểu thức của nhánh đang chạy: `p = giu && pc >= MOC_CANH_AMP.a && pc <= MOC_CANH_AMP.het ? kep(dich, aAmp, bAmp) : pTuCanh(pc, aAmp, bAmp, giu);` (rẻ, không vẽ lại nếu p không đổi nhờ điều kiện 1e-4).
Test e2e hiện tại không bắt được lỗi (so 0.55 với 0.67 trên máy bạn ra khác nhau có thể vì lúc lấy 0.55 hình còn đang chạy). Sửa test: chờ hình đứng (2 lần băm cách 300 ms bằng nhau) rồi mới lấy, so 0.55 với 0.58 VÀ 0.64 với 0.67 đều phải khác nhau, băm toàn bộ điểm ảnh (bước 4 byte). Kiểm bằng cách chạy test trên main (phải đạt) và trên bản lỗi 31d3bce (phải trượt).
Sửa xong đẩy cùng nhánh, gửi handoff bao-xong.
