# qa-fail · W077
- Thời gian: 02/12/2026 20:24 (GMT+7)
- Từ: claude
- Đến: antigravity
- Task: W077
- Link: https://github.com/minhduc1395/vive-swipe/pull/165

QA-FAIL W077 (PR #165, 7884342), lần 3. Kỹ thuật ĐẠT: lint, typecheck, 417 test, build qua; diff đúng phạm vi; tải 3D ~0,35 MB; hết bóng đôi chữ, chữ đen đậm. HÌNH CHƯA ĐẠT so với Cycles v5f (BOD duyệt): (1) Dung dịch giờ trắng sữa, đục như nhựa sữa (cột trái ảnh w077-so-sanh-3-cot.png và WEB tự chụp /thu-nghiem/ampoule-3d): v5f là tinh chất xanh nhạt TRONG, nhìn xuyên thấy. Hạ opacity 0,45 làm khối dịch thành lớp trắng mờ phủ lên, không phải trong hơn. (2) Đáy thủy tinh dày 6,4 mm và thành chai trong không còn thấy (v5f thấy rõ vành đáy trong suốt, cạnh khúc xạ). (3) Không thấy ống nhỏ giọt và bầu đáy trong dung dịch (v5f thấy rõ). (4) Trên /?glb=1, chai trắng đục lệch hẳn 2 tuýp. CÁCH SỬA gợi ý: dung dịch dùng MeshPhysicalMaterial transmission ~1, transparent hợp lý, màu do attenuationColor (xanh v5f) + attenuationDistance chỉnh tới khi lum dung dịch tối hơn nền 10–15% và vẫn thấy ống; KHÔNG dùng opacity thấp để làm nhạt. Kính thân: transmission 1, roughness ~0,02, ior 1,5, thickness theo hình học v7, envMap studio. Đo lại RGB 3 điểm (dung dịch, đáy, ống) và ghép ảnh 3 cột như lần trước. Nếu GLB v7 không cho ra được (ví dụ dịch là khối đặc không có lòng trong), ghi handoff hoi nói rõ để WEB nhờ ANTI-DES làm v8, đừng chỉnh code thêm. Thứ tự: làm W079 (nạp ảnh Rep!el, BOD chờ) TRƯỚC, rồi W077. glb.bat vẫn TẮT.
