# VIVE Quẹt: kế hoạch tổng

Phiên bản 1.0 · 15/11/2026 · Claude (Lead) soạn, chủ dự án duyệt. Chỉ Claude hoặc chủ dự án sửa file này.
Tên làm việc: **VIVE Quẹt** (repo `vive-swipe`). Tên hiển thị chính thức chờ chủ dự án chốt.

## 1. Ý tưởng
Web bán hàng của VIVE theo kiểu Tinder: mỗi lần hiện một sản phẩm, quẹt phải nếu thích, quẹt trái để bỏ qua. Hệ thống học từ các lượt quẹt, rồi đề xuất deal hợp với từng người và báo khi có deal tốt.

Mục tiêu theo thứ tự của dự án VIVE: (1) tăng người theo dõi, (2) tăng lượt ghé booth, (3) tăng đơn hàng. Web phục vụ cả ba: khách khám phá sản phẩm nhanh như lướt mạng xã hội, giữ hàng rồi đến booth lấy, và để lại email để nhận deal.

## 2. Quyết định đã chốt (chủ dự án, 15/11/2026)
| Câu hỏi | Chốt |
|---|---|
| Dùng bao lâu | Lâu dài. Bản đầu phải chạy tại booth trước Black Friday 27/11 |
| Khách mua thế nào | Giữ hàng trên web, đến booth trả tiền và nhận hàng (nhân viên tính trên POS KiotViet) |
| Báo deal qua đâu | Mục "Deal cho bạn" trong web và email |
| Code ở đâu | Repo riêng `minhduc1395/vive-swipe`. Repo `vive_poup` chỉ giữ task điều phối (T016) |
| Supabase | Project cloud `dsrejhghgbvnwgxpdhee` (chủ dự án tạo 15/11). Migration và seed ở `supabase/` |
| Hosting | **Google Cloud Run** (chốt 17/11), vùng Tokyo `asia-northeast1` cạnh Supabase. Tự tăng giảm số máy theo lượng khách (0 khi không ai dùng). Tên miền chủ dự án tự gắn sau khi web hoàn chỉnh. Chi tiết docs/02 mục 10, task W024 (tài khoản), W025 (đưa lên) |

## 3. Phạm vi bản đầu (ra mắt 26–27/11)
**Có:**
- 3 câu hỏi nhanh (loại da, mối quan tâm, ngân sách), bỏ qua được.
- Deck quẹt: phải = thích, trái = bỏ qua, lên = thêm giỏ, có nút thay cho cử chỉ và nút hoàn tác.
- Gợi ý v1: chấm điểm theo hồ sơ sở thích, có phần khám phá và chống lặp nhãn (docs/02 mục 5).
- Danh mục: tìm và lọc theo loại sản phẩm, vấn đề da, thương hiệu (cho khách không muốn quẹt).
- Đã thích, Deal cho bạn, Giỏ với giá ước tính đã áp deal và quà dự kiến, thanh "thêm X để nhận quà".
- Giữ hàng tại booth: tên + SĐT (+ email tùy chọn), mã giữ hàng và QR, email xác nhận.
- Trang nhân viên: tra mã, đánh dấu đã soạn / đã lấy / hủy.
- Quản trị tối thiểu: bật tắt sản phẩm và deal, nhập CSV tồn KiotViet, số liệu cơ bản.
- Đăng ký nhận deal qua email (có xác nhận, hủy nhận 1 chạm); quản trị gửi email deal thủ công.

**Chưa làm ở bản đầu (sau pop-up):** thanh toán online và giao hàng, đăng nhập tài khoản, email deal tự động theo lịch, gợi ý "người thích A cũng thích B", Zalo, thông báo trình duyệt, quét QR bằng camera ở trang nhân viên.

**Nếu trễ, cắt theo thứ tự:** quản trị (tạm dùng bảng Supabase) → email deal (giữ email xác nhận giữ hàng) → trang Deal cho bạn (chỉ giữ gợi ý trong giỏ). Không cắt: quẹt, giỏ đúng giá, giữ hàng, trang nhân viên.

## 4. Kiến trúc tóm tắt
- Next.js (App Router, TypeScript) + Tailwind + Framer Motion, chạy tốt trên điện thoại.
- Supabase: Postgres, khách ẩn danh (anonymous sign-in), RLS, lưu ảnh, lịch chạy việc.
- Email: Resend (cần tên miền để gửi).
- Giai đoạn đầu chạy local (`npm run dev`), thử trên điện thoại qua cùng Wi-Fi (docs/02 mục 9). Hosting: Google Cloud Run, mỗi lần merge vào `main` tự build và đưa lên (docs/02 mục 10).
- Logic giá, deal và gợi ý viết thành hàm thuần trong `lib/`, có unit test, không phụ thuộc giao diện.
- Khoảng 130 sản phẩm nên deck được chấm điểm ngay trên máy khách; lượt quẹt gửi về server để học và làm số liệu.
Chi tiết: `docs/02-ky-thuat.md`.

## 5. Lịch (hôm nay CN 15/11; Black Friday T6 27/11; pop-up đến CN 29/11)
| Giai đoạn | Ngày | Việc chính | Ai |
|---|---|---|---|
| 0. Nền | 15–17/11 | Repo, plan, dữ liệu (xong); chủ dự án trả lời mục 8; tạo Supabase; gom ảnh sản phẩm | Claude, Người |
| 1. Quẹt chạy được | 17–20/11 | Khung app, thương hiệu, 3 câu hỏi, deck, chi tiết, đã thích, giỏ với dữ liệu tĩnh; chạy local | Antigravity |
| QA giữa kỳ | 20/11 | Claude chạy bản local, rà giá trong giỏ, chữ, trải nghiệm khung điện thoại | Claude |
| Quyết định hosting | từ 20/11 | Chủ dự án xem bản local; nếu dùng được thì thuê hosting và tên miền (W024), rồi đưa web lên (W025) | Người, Antigravity |
| 2. Có server | 20–23/11 | Khách ẩn danh, ghi lượt quẹt, gợi ý v1, giữ hàng, trang nhân viên, email xác nhận | Antigravity |
| 3. Deal | 23–25/11 | Deal cho bạn, thanh "thêm X để nhận quà", quản trị, đăng ký email, gửi email thủ công | Antigravity |
| 4. Nghiệm thu | 25–26/11 | Claude QA toàn bộ; thử tại booth với nhân viên; in QR để bàn (task bên vive_poup) | Claude, Người |
| Ra mắt | 26/11 chạy thử, 27/11 chính thức | Cần web đã lên hosting. Muốn kịp Black Friday thì W024 phải xong trước 24/11; trễ hơn thì dời ngày ra mắt | |
| Sau pop-up | từ 30/11 | Email deal tự động, gợi ý theo hành vi cộng đồng, tài khoản, đặt online, báo cáo | |

## 6. Đo lường
Bảng `su_kien` trong Supabase, xem ở trang quản trị:
- Số khách mở web, % khách quẹt đủ 10 thẻ, tỷ lệ quẹt phải.
- Số mã giữ hàng mỗi ngày, % mã được lấy, giá trị trung bình đơn giữ hàng.
- Số email đăng ký và xác nhận, tỷ lệ mở và bấm email deal.
- Lượt bấm sang Facebook, Instagram, TikTok.
Chỉ tiêu cụ thể đặt sau 3 ngày chạy đầu, khi đã có số thật.

## 7. Rủi ro và cách xử lý
| Rủi ro | Xử lý |
|---|---|
| Thiếu ảnh sản phẩm: trên Drive mới có ảnh tách nền Dermal (11/12 mã) | Web chỉ hiện sản phẩm có ảnh. Ưu tiên các nhãn có deal (LOPOE, Medicube, Celimax, SKINFOOD, Rep!el, Uniura...). Task W004 |
| Tồn và quà không theo thời gian thực | Mọi giá và quà ghi "ước tính, nhân viên xác nhận tại quầy". Nhập CSV tồn POS mỗi tối. Quản trị bật "hết quà" từng deal |
| Lệch giá giữa các nguồn | Không tự chọn. Các mục `can_xac_nhan` trong `data/deals.yaml` và `ghi_chu` trong `products.csv` chờ chủ dự án |
| Pháp lý: web có chức năng giữ hàng, thu SĐT/email | docs/03 mục 4. Hỏi người phụ trách pháp lý trước khi quảng bá rộng |
| Khuyến mại may rủi chưa đăng ký | Có trong dữ liệu nhưng bị khóa hiển thị bằng quy tắc có unit test |
| Antigravity không có quyền Supabase, hosting, Drive | Claude và chủ dự án làm phần tài khoản, đưa khóa vào biến môi trường; Antigravity chỉ code |
| Ít thời gian (12 ngày) | Cắt phạm vi theo mục 3, giữ phần lõi |

## 8. Chủ dự án cần quyết định hoặc cung cấp
1. **Tên miền:** chủ dự án tự gắn khi web hoàn chỉnh (chốt 17/11). Cần tên miền để gửi email thật. 2. ~~Hosting~~: Google Cloud Run (chốt 17/11), chủ dự án tạo project Google Cloud và bật thanh toán (W024).
3. ~~Supabase~~: đã chọn cloud, project `dsrejhghgbvnwgxpdhee` (15/11). Ghi chú cũ: **Supabase lúc chạy local:** project cloud gói miễn phí (0 đồng, Claude tạo qua MCP, Antigravity không cần cài thêm) hay Supabase chạy trên máy bằng Docker (cần Docker Desktop trên máy Antigravity). Claude đề xuất cloud miễn phí. Cần trước W013, khoảng 20/11.
4. **Ảnh sản phẩm** tách nền, đặt tên theo mã vạch (W004).
5. **Giữ hàng bao lâu:** đề xuất đến 21:00 ngày hôm sau.
6. **Quà follow (sample):** có được nêu trên web không (hướng dẫn chung đang để nhân viên nói miệng).
7. **Thông tin doanh nghiệp** cho chân trang và trang chính sách (tên, mã số thuế, địa chỉ, SĐT, email).
8. **Tên hiển thị** của web.
9. **Điểm lệch dữ liệu:** giá Mask Party 449K hay 500K; thương hiệu ISOI hay Isol; Tiela Ritual Cleanser rửa mặt hay body; tên, giá kem chống nắng và kem mềm da tặng kèm combo 2 sữa rửa mặt; danh sách 2 mặt nạ trong từng mã Mask Party.

## 9. Tài liệu
| File | Nội dung |
|---|---|
| `docs/01-trai-nghiem.md` | Luồng, màn hình, chữ trên giao diện, email |
| `docs/02-ky-thuat.md` | Công nghệ, database, quy tắc giá và deal, thuật toán gợi ý, test |
| `docs/03-thuong-hieu-va-noi-dung.md` | Màu, font, logo, ảnh, quy tắc chữ, pháp lý |
| `data/` | Sản phẩm và deal khởi tạo |
| `tasks/`, `handoff/` | Việc và tin nhắn giữa Claude và Antigravity (cách dùng: AGENTS.md) |

## Nhật ký thay đổi
- 19/12/2026 (WEB, BOD): chưa có nhân viên kho → nhân viên trực (app /nhan-vien) vào Hub giao diện Kho, chỉ xác nhận nhận hàng khi đang trong ca (luật `nguoiDangTrongCa`). Migration `20261219130000_npp_hub_kho_theo_ca`. Cài đặt thử: người xác nhận bảng kê = BOD, người nhận bản chốt = test@vive.vn (chưa đưa Thọ). Hub PR #9.
- 19/12/2026 (WEB, W096): Hub NPP tách 3 giao diện Quản trị / Kho / NPP, Hộp việc, "Xem như NPP", sản phẩm bắt buộc đủ thông tin, bảng kê chỉ người được chỉ định xác nhận. Sự kiện NPP gửi tab Nhật ký Team Hub qua n8n (5 phút/lần, khóa chuyển chỉ lưu SHA-256 trong DB). Migration `20261219110000_npp_hub_w096`, `20261219120000_npp_hub_su_kien_chuyen`. Hub PR #8.
- 13/12/2026 (WEB): BOD "Thêm cả 2 món": MIND-QUA-2 áp dụng thêm RUEM White Tone-up Body Cream MIN014 và Deep Clearing Body Scrub MIN011. Migration `20261213030000_mind_qua_2_them_ruem_body`.
- 13/12/2026 (WEB): BOD "thêm luôn": MIND-QUA-2 (tặng 2 miếng mặt nạ Ruem khi mua lẻ) áp dụng thêm JEEARA Toner MIN012 và Kem chống nắng MIN003. Migration `20261213010000_mind_qua_2_them_jeeara`.
- 12/12/2026 (WEB, sửa): 4 SP thành phần combo Mind đã được thread đối soát POS-web thêm trước (id = barcode, hiện trên web, có QR sp0156–sp0162). Combo MIND-CB1, MIND-CB3 đổi sang id barcode; xoá 4 dòng id chữ WEB thêm trùng. Migration `20261212200000_combo_mind_dung_ma_barcode`.
- 12/12/2026 (WEB): BOD chốt thêm 2 combo Mind đợt 2 theo F09-MIND-01: MIND-CB1 (JEEARA Toner MIN012 + Kem chống nắng MIN003, 1.200.000 → 1.100.000) và MIND-CB3 (cặp gội MIN001 + xả MIN002 RUEM 400ml, 620.000 → 600.000), cùng quà 4 miếng mặt nạ Ruem Peptide. Thêm 4 sản phẩm thành phần vào `san_pham` (giá, barcode theo POS 12/12, ẩn khỏi catalog khách). Mã POS trên thẻ Khuyến mãi nhân viên: MIND-CB1/2/3 (OPI tạo đúng mã trên KiotViet), Uniura CB01–CB04. Migration `20261212160000_combo_mind_cb1_cb3_ma_pos`.
- 19/11/2026 (3): QA 17:13 merge W051 (PR #27, menu v3, logo về `/`), W049 (PR #29, chân trang gọn 4 cụm), W050 (PR #28, trang chủ mới `/` theo landing v3). Claude giải xung đột khi ghép: task file, `ChanTrang.tsx` (dùng chân trang W049, giữ đọc thẳng JSON và logo webp của W050). Lighthouse mobile `/` sau khi ghép: Perf 95–96, LCP 2,3–2,4s, CLS 0, A11y 96. Việc dồn sang W052: tương phản chữ chân trang, token màu của chân trang. Trang chủ còn `[chờ ảnh]`: ảnh mặt tiền thật, logo 12 thương hiệu, ảnh Uniura (chủ dự án cung cấp).
- 20/11/2026 (5): CĐT chốt nội thất Option 2 (QD-WEB-005), web đổi mã màu. W059 (WEB-009): ảnh Medicube trang chủ bỏ hũ mở nắp, dùng hũ Deep Vita C đóng nắp + làm sạch viền serum; hộp nguyên chờ OPI chụp.
- 20/11/2026 (4): CĐT gửi file nội thất USQ_LL1_VIVE rev14 và ảnh ống nhỏ giọt thật → W058 (WEB-008): nền trang chủ theo bảng màu nội thất Option 1 (Ivory, Beige, Sand, Oak, Olive), token `--kem --be --cat --soi --oliu`; nắp ampoule là ảnh ống nhỏ giọt thật, đi kèm ống khi nhấc. Chờ CĐT chốt Option 1/2 và MKT góp ý bảng màu thương hiệu.
- 20/11/2026 (3): CĐT giao W057 (WEB-007): khối LOPOE 3D dùng ảnh thật tách nền (bỏ glb tạm), chữ căn trái, bỏ "Không sulfate" và chữ không hook, hoạt chất ampoule rõ hơn, chống giật điện thoại; gỡ ảnh salTherapy sai (hũ Mỹ, hàng bán là túi vòi), ô trang chủ đổi sang Lalarecipe; trang quẹt chạm thẻ mở chi tiết, luôn có Giới thiệu (mô tả tạm ghép từ dữ liệu tới khi W047 có mô tả thật), khóa cuộn nền khi mở khung chi tiết.
- 20/11/2026 (2): CĐT giao W056 (WEB-006): lưới dưới trang chủ đổi nhịp (6 cột, ô 1/2, 2/3, 1/3), thêm ô thương hiệu Rep!el, Tiela, salTherapy (ảnh từ kho media theo mã), bỏ mọi nền đen/tối ở ô lưới và thẻ trượt, chỉ dùng bảng màu cửa hàng. File thiết kế nội thất CĐT nhắc chưa có trên Drive, tạm dùng bảng màu docs/03.
- 20/11/2026: CĐT giao W055 (Team Hub WEB-005). Khối 2 trang chủ thay bằng khối cuộn 3D LOPOE (W054); bỏ vòng lá "Winner" ở sữa rửa mặt; huy hiệu Hwahae Awards nửa đầu 2025 (ảnh CĐT gửi, giải của Ampoule nhóm essence/ampoule/serum) gắn khối giải thưởng Ampoule, sữa rửa mặt không ghi giải khi chưa có bằng chứng; nhãn thành phần to, rõ hơn; lưới combo kiểu apple.com thêm Bộ 3, Kem + Ampoule, 2 sữa rửa mặt LOPOE, Vampire Glow; hàng thẻ combo trượt ngang. Giá, quà đọc từ deals.yaml. Claude làm và merge (Antigravity hết quota).
- 19/11/2026 (2): QA 12:13. Merge PR #26 (bản dịch en cho deals.yaml và chien-dich) sau khi Claude sửa YAML hỏng và câu chữ (KOREAN BRANDS, Saigon Ward, Moisture Cream). Duyệt 4 video W037. Chuyển 11 ảnh thẻ tự duyệt về cho_duyet, gỡ khỏi web (Beaund 6 có huy hiệu chữ Hàn và người mẫu, ISOI 4, Edit.B 1); ảnh thẻ duyệt còn 97/129. Fail: W051 (PR #27, logo dính sát menu, 1 e2e hỏng), W050 (PR #28, nút /personal-color tới /#booth hỏng, LCP / 7s), W032 (CI gọi sai tên project nên không chạy, xung đột với main, LCP / 4,3s), W047 (dien_thieu chưa đọc trang thật, còn 5 trường AI chưa xác minh), W036, W037 (còn 5 video). docs/03 mục 2 cập nhật theo chốt 19/11: Playfair Display Italic chỉ cho chữ nhấn ngắn.
- 19/11/2026: QA 1:13 merge W017 (trang quản trị, nút email khóa chờ W018). Fail: W032 (CI e2e đỏ, hero ampoule nhân đôi, LCP / 3,8s, route ảnh giả 1×1), W038 (test cũ chưa theo thanh mới, nút Đăng nhập điện thoại 32px), W036 (khoảng 70 mã có trang chính hãng chưa xử lý), W037 (còn 15 video chờ ảnh; đã duyệt video Deep Vita C Pad), W047 (mô tả AI có ý không có trên trang hãng, đang hiện trên web; PR #26 dịch yaml làm mất chú thích). Mở PR #25, #26 cho W047.
- 18/11/2026 (5): Chủ dự án yêu cầu chân trang gọn. Bản mẫu `design/ChanTrang.html`, task W049 (sau W038). `data/doanh-nghiep.yaml` thêm địa chỉ booth, link bản đồ, link mạng xã hội (sửa link Facebook đang trỏ trang chủ facebook.com).
- 18/11/2026 (4): QA 17:13 merge W028, W027, W033, W019, W005, W029, W035 (landing là trang đầu, giao diện máy tính/máy tính bảng, chân trang, ảnh từ kho media). Địa chỉ booth trong `data/chien-dich/*.yaml` sửa "Quận 1" thành "Phường Sài Gòn" theo docs/03. Ngân sách hiệu năng (LCP landing 4,4s) và bố cục máy tính bảng 768–1023px của landing chuyển sang W032.
- 18/11/2026 (3): Lập docs/05-lo-trinh-hoan-thien.md (tóm tắt, nguyên tắc co giãn, ngân sách hiệu năng, ma trận kiểm thử, thứ tự làm tới 27/11). Thêm W031 (khung co giãn, làm sớm), W032 (kiểm thử đa màn hình, hiệu năng); W027, W028 lên ưu tiên Cao.
- 18/11/2026 (2): Landing đổi hướng: trang chiến dịch giới thiệu sản phẩm mới và chương trình theo đợt, không nói về quẹt; cấu hình bằng `data/chien-dich/*.yaml` (docs/01 mục 2.0b). Thiết kế 4.1 (đợt LOPOE), 4.5 thư viện khối, 4.6 Pawlette (bản tạm). Viết lại W027, thêm W029.
- 18/11/2026: Chủ dự án yêu cầu landing page và giao diện cho máy tính, máy tính bảng. Thêm thiết kế hàng 4 trên canvas (4.1–4.4), docs/01 mục 2.0, task W027 (landing `/`), W028 (giao diện máy tính và máy tính bảng). Ưu tiên Trung bình: làm sau luồng mua tại booth (W012–W014, W025).
- 17/11/2026: Chủ dự án chọn hosting Google Cloud (Cloud Run, tự co giãn). Thêm docs/02 mục 10; viết lại W024 (chủ dự án: project, thanh toán, khóa bí mật) và W025 (Antigravity: Dockerfile, đưa lên, tự deploy từ main, lịch cron). Đưa lên sớm ngay sau W006 để có link xem thử; tên miền gắn sau. Thêm hộp thư `scripts/inbox.py` và lịch QA tự động của Claude (1:13, 12:13, 17:13).
- 15/11/2026: Đã áp database lên Supabase VIVE_APPS (`dsrejhghgbvnwgxpdhee`, Tokyo): 2 migration, 149 sản phẩm, 20 deal, Advisors sạch. Sửa lỗi deals.yaml (tên bộ gợi ý G-13, G-14 có dấu phẩy; mã vạch trong `san_pham` phải là chuỗi).
- 15/11/2026: Chủ dự án tạo Supabase `dsrejhghgbvnwgxpdhee`. Claude soạn migration, RLS, seed (supabase/), đã chạy thử trên Postgres trong bộ nhớ; chờ quyền truy cập để áp lên project.
- 15/11/2026: Web chỉ dùng Be Vietnam Pro, bỏ Playfair Display (font có chân) ở mọi màn.
- 15/11/2026: Thêm trang Danh mục (W026) và tab thứ 5; màn chào đổi tiêu đề "Thích thì quẹt phải", font Be Vietnam Pro.
- 15/11/2026: v1.1. Chủ dự án chốt chạy local trước, thuê hosting và tên miền sau khi có ít nhất 1 chức năng dùng được. Thêm W024 (thuê hosting), W025 (đưa web lên); W023 phụ thuộc W025; email ở local chỉ xem trước, không gửi thật.
- 15/11/2026: v1.0.
- 19/11/2026: Chủ dự án duyệt landing v3 (Apple tối giản, `design/landing-v3/`). Chốt: logo VIVE → `/` (trang chủ mới), landing chiến dịch cũ giữ ở `/new-arrival` và nối từ nút "Tìm hiểu thêm" của khối LOPOE; menu v3 làm chuẩn (bỏ "Ghé LL2" và "Personal color"); các trang khách đổi theo ngôn ngữ v3. Giao W050, W051, W052; W038 không còn làm đích logo. Playfair Display nghiêng được dùng lại cho chữ nhấn ngắn.
- 19/11/2026: Chủ dự án duyệt ý tưởng khối cuộn 3D LOPOE (`design/lopoe-3d`). Chữ rút gọn theo từ khóa, bỏ các câu dễ vướng Luật Quảng cáo ("số 1 Hàn Quốc", "an toàn tuyệt đối", "kháng viêm"); "Winner", "No.1" chờ bằng chứng. Giao W053 (Media: tài sản 3D thật) và W054 (Anti: dựng ở route thử nghiệm).
- 19/11/2026 tối: Antigravity hết quota. Claude làm thay và merge W040, W042, W041, W048, W039, W052, W054, W032 (làm lại từ main, CI e2e Chromium + WebKit). Còn cho Antigravity: W044, W045, W046, phần còn lại W032, thay tài sản W054 khi W053 xong; W018 chờ tên miền. Ghi ở docs/05 §4b.
- 05/12/2026 (BOD 04–05/12, PR #179): booth đợt 1 đóng 29/11, đợt 2 "Christmas Square" 11/12 – 03/01 tại Tầng LL2 Union Square. Web: dòng booth đổi sang đợt 2 (#178); giữ hàng tạm dừng 30/11 – hết 10/12, tự mở lại 11/12 theo `data/giu-hang.yaml` (#177). Khối cuộn LOPOE: ampoule dùng chuỗi 48 ảnh xoay v6 của DES (bật mặc định), 2 tuýp không xoay tấm phẳng, `/new-arrival` bỏ nghiêng 3D, ảnh LOPOE tĩnh đổi sang bản render mới, chuỗi khung điện thoại chụp lại (#180 #181 #182). BOD chỉ đạo WEB tự làm (không chờ đội khác). Không đổi giá, deal, quà; ưu đãi đợt 2 chờ QD-BOD và doc SALE.
- 06/12/2026 (BOD 06/12): điện thoại còn giật khi kéo khối LOPOE → đổi sang phát theo đoạn (mỗi lần vuốt 1 đoạn ngắn chạy theo thời gian, đang phát bỏ qua cuộn; `/?doan=0` để so cách cũ); gỡ nút trùng ở trang chủ (2 nút "Mua" ở khối combo LOPOE, "Chỉ đường" lặp ở chân trang). BOD tự làm lệnh nên WEB tự code (không giao team). Chờ BOD thử trên iPhone thật.
- 06/12/2026 tối (BOD 06/12 lần 2): phát theo đoạn hỏng trên iPhone thật (khối không chạy khi lướt) → tắt ngay (PR #185), thay bằng video ngắn dựng sẵn giữa 9 điểm nghỉ, trang cuộn tự nhiên, có đường lui chuyển mờ ảnh tĩnh khi máy không phát được video (`/?video=0` để so chuỗi khung cũ). BOD bảo tự tìm giải pháp nên WEB tự code. Chờ BOD thử trên iPhone thật.
- 06/12/2026 (BOD 06/12 lần 3): bỏ hiệu ứng nhấc nắp + nhỏ giọt của chai ampoule ở khối cuộn LOPOE; chai đóng nắp chỉ xoay nhẹ (công tắc `nho_giot.bat: false`). Chụp lại chuỗi khung và dựng lại video điện thoại. Bộ rút nắp v6b của DES vì thế không cần duyệt nữa. BOD giao trực tiếp nên WEB tự code.
- 07/12/2026 (BOD 07/12): khối cuộn LOPOE: bọt sữa rửa mặt đổi sang bong bóng xà phòng trong (shader) cho thật hơn; 4 hoạt chất ampoule hiện thành danh sách gọn cạnh chai, từng dòng nối nhau (bỏ quả cầu bay ra + đường nối); hoạt cảnh mỗi lần kéo dài hơn (máy tính bám cuộn êm hơn, video điện thoại dài hơn ~39%). Chụp lại chuỗi khung, dựng lại video. BOD giao trực tiếp nên WEB tự code.
- 07/12/2026 chiều (BOD 07/12): ảnh sản phẩm Rep!el trên web vẫn là ảnh cắt lỗi (W079 kẹt 5 ngày vì kho media cần khóa chỉ có trên máy BOD) → đưa 12 ảnh thẻ mới của DES (BOD duyệt 02/12) vào repo `public/san-pham/`, web ưu tiên bộ này (`lib/anh.ts` `ANH_TRONG_REPO`), không đụng Supabase. Còn 2 mã refill (hãng không có ảnh) và ảnh Medicube PDRN ở trang chủ chờ BOD quyết / chờ ảnh nguồn. BOD giao trực tiếp nên WEB tự làm.
- 07/12/2026 tối (BOD 07/12): 2 túi toner pad refill Rep!el (8809198846665, 8809198846672) ảnh cũ mất cả thân túi, chữ lem → cắt lại từ ảnh túi trên repiel.vn, đặt trong repo như 12 mã kia. Môi trường cloud "VIVE IT" được BOD duyệt mở thêm 2 host: repiel.vn và kho media Supabase (chỉ đọc ảnh công khai). BOD giao trực tiếp nên WEB tự làm.
- 07/12/2026 tối (ảnh BOD gửi 07/12): chai Medicube PDRN ở trang chủ (khối "Combo PDRN Pink" + thẻ trượt) bị cắt răng cưa, cháy trắng → dựng lại từ ảnh thẻ sạch trong kho media (mã 8800256108053), bỏ bong bóng trang trí; đổi tên file sang `medicube-pdrn-serum-2.webp` để điện thoại không giữ ảnh cũ. Nhãn trên chai theo bao bì mới ("ROSE PDRN") giống ảnh thẻ sản phẩm. WEB tự làm theo lệnh BOD "sửa lại hết".
- 10/12/2026 (BOD: kiểm bảo mật web): rà quyền Server Action (đủ), RLS Supabase, khóa lộ trong repo (không có), gói phụ thuộc, header. Vá trong code: thoát HTML ở email giữ hàng, giới hạn đầu vào hành động giữ hàng (tên, email, số dòng giỏ, khachId), so khóa cron an toàn thời gian và không trả chi tiết lỗi, thêm header bảo mật cơ bản. Lỗ hổng chính nằm ở Supabase (view `san_pham_hien_thi` mất `security_invoker` từ 18/11): bản vá là migration riêng, CHỜ BOD duyệt mới chạy. WEB tự làm theo lệnh BOD.
- 11/12/2026 (BOD "vá ngay"): áp migration `20261211020000_bao_mat_view_hien_thi_invoker`: `san_pham_hien_thi` bật lại `security_invoker`, thu quyền ghi của anon/authenticated trên 2 view hiển thị. Trước vá đã thử (rollback): anon sửa được giá sản phẩm qua view. Sau vá: anon đọc 101 sản phẩm, không ghi được. Gộp PR #230 (vá trong code).
- 12/12/2026 (BOD 12/12: cập nhật giá, khuyến mãi các chương trình hiện tại lên web và trang sản phẩm; nguồn: tab Quyết định QD-SALE-016/017/018 + phiếu F09 đợt 2 ngày 11/12): trang `/q/` hiện dòng quà tặng đợt 2 (`data/qr-qua-tang.json`); giá 5 máy Beaund trong dữ liệu gốc (`scripts/build_products.py` OVERRIDES, `data/products.csv`) theo QD-SALE-017: N Mode Pro 2.990.000, Foincle 2.690.000, Eye Rejuv 2.590.000, Lashcurl và Eyebrow Trimmer 839.000; migration `20261212060000_gia_beaund_dot_2` (sửa giá trên Supabase) CHỜ BOD duyệt mới chạy. Câu email mẫu ở trang quản trị bỏ "LOPOE giảm 25%" (QD-SALE-018). KHÔNG sửa `/new-arrival` (BOD 12/12: đang tạm ẩn). Chưa làm, chờ BOD: quà Laluseed, deal đợt 2 trên `/deal`, các chương trình đợt 1 có chạy tiếp không.
- 12/12/2026 (BOD 12/12 "lên hết"): đưa 9 deal đợt 2 lên `/deal` và giỏ hàng (LOPOE mua 2 tính tiền 1; quà Beaund, Tiela; quà và combo RUEM, JEEARA; 11/12/2026 – 03/01/2027; nguồn QD-SALE-016/017/018 + F09 đợt 2); ghi quà Laluseed Peeling Gel lên trang `/q/` (F09 ghi quà chưa có mã POS, số công bố: OPB hỏi Hansung). Chương trình đợt 1 (combo LOPOE, quà theo hóa đơn, voucher, vòng quay, combo Medicube/SKINFOOD, Uniura mua 4 tặng 1) chưa có quyết định cho đợt 2: không bật lại, chờ BOD.
- 12/12/2026 (BOD 12/12, chốt): đợt 2 chỉ chạy 9 deal đã lên + Uniura mua 4 tặng 1 (DC-05 nối tới 03/01/2027; trang `/q/` Uniura ghi "Mua 4 tặng 1: 5 miếng 396.000đ"). Các chương trình đợt 1 còn lại (combo LOPOE cũ, quà theo hóa đơn, voucher, vòng quay, COMBO PINK, Glow Vitamin C, Keo ong) KHÔNG chạy đợt 2. Jungsaemmool giữ giá khuyến mãi đang có (giảm 35% so với giá gốc), không đổi dữ liệu.
- 13/12/2026 (BOD 13/12, QD-BOD-123, Team Hub WEB-025): dựng Google Colab (gói Google One AI Pro) làm máy render theo lô cho ảnh/video mạng xã hội. BOD chốt: thành phẩm chỉ lên Drive; giọng Edge-TTS; BOD duyệt trên dashboard (Lịch đăng → Chờ BOD); nhạc nền dùng thư viện nhạc thương mại TikTok, thêm trong app lúc đăng (Colab không ghép nhạc). WEB tạo Drive `WEB · Colab render` + Sheet hàng đợi "VIVE Render", viết `docs/09-colab-render.md`, module `colab`. Giao: đội coder job J1 (khung + cắt clip Whisper), Antigravity Media W089 (video, hậu kỳ ảnh, sau đó ComfyUI bối cảnh). AI chỉ làm nền; sản phẩm luôn là ảnh thật.
- 18/12/2026 (BOD 18/12): module mới **VIVE Distribution Hub** (dashboard cho nhà phân phối). BOD chốt kiến trúc: repo riêng `vive-distribution-hub`, chạy Cloudflare Workers + R2 (gói $5), dữ liệu cùng Supabase trong schema riêng `npp`. WEB áp migration `20261218150000_npp_hub_nen` (test RLS đạt), giao Antigravity W092 (khung app). Đặc tả `docs/10-distribution-hub.md`.
- 18/12/2026 (BOD 18/12 "tự làm đi, không chờ anti"): WEB tự làm W092 (lý do: BOD yêu cầu trực tiếp). Khung app Hub: repo `vive-distribution-hub` PR #1 (Next.js 16 trên Cloudflare Workers qua OpenNext, đăng nhập email OTP, phân quyền theo `npp.thanh_vien`, màn Tổng quan, Điểm bán, Sản phẩm, Quản trị). Áp thêm migration `20261218170000_npp_hub_rpc`.
- 18/12/2026 (BOD 18/12 "cứ làm đi"): Hub lên live https://hub.viveshop.com.vn (Worker `vive-hub`, R2 `vive-hub-files`, custom domain). WEB mở schema `npp` cho Data API, thêm Redirect URL hub, gắn secret service role vào Worker (qua token chủ dự án, không lộ khóa). Phiên cloud bị chặn bước upload Workers Assets nên deploy bằng `npm run deploy:nhung` (nhúng file tĩnh); deploy tự động khi merge còn chờ chủ dự án thêm secret GitHub hoặc nối Workers Builds.
- 18/12/2026: Supabase Auth chuyển SMTP sang Resend (`no-reply@viveshop.com.vn`, tên gửi VIVE, khóa Resend riêng chỉ quyền gửi `supabase-auth-smtp`), mã OTP 6 số hiệu lực 10 phút, mẫu "Magic link" và "Change email address" tiếng Việt có `{{ .Token }}` (đặc tả `docs/modules/tai-khoan.md`). Trước đó mẫu mặc định chỉ có link, mã 8 số, nên đăng nhập bằng mã của web (W091) và Hub đều không chạy. Hub thêm route `/xac-nhan` để link trong mail cũng đăng nhập được (hub PR #3).
- 18/12/2026 (BOD 18/12 "Giao Antigravity"): Hub GĐ1. BOD chốt: NPP là đơn vị cấp hàng cho cửa hàng VIVE; NPP tự khai sản phẩm bằng một mẫu gộp F02+F03 khóa barcode (thông tin trước, giá/số lượng sau); số bán lấy từ file KiotViet "Chi tiết hóa đơn" nhân viên tải mỗi tối, hiện ở tab Hiệu quả. WEB viết đặc tả `docs/10` mục 11 và áp migration `20261219090000_npp_hub_gd1` + `20261219091000_npp_hub_gd1_cap_nhat` (test RLS 14/14). Giao Antigravity W093 (mẫu gộp, tải lên, phiếu gửi/nhận hàng) và W094 (nhập KiotViet, ánh xạ combo, tab Hiệu quả).
- 18/12/2026 (BOD 18/12): Hub đổi cấu trúc chức năng cho NPP thành 7 mục: Tổng quan, Sản phẩm & Giao nhận, Chương trình khuyến mãi, Doanh thu & Đối soát, Hồ sơ & Chứng từ, Biểu mẫu, Trung tâm hỗ trợ. Lộ trình GĐ1–5 và câu hỏi cho BOD ở `docs/10` mục 12. W093 thêm phần menu.
- 19/12/2026 (BOD 18/12): Hub chốt luật GĐ2–4: đối soát chốt cuối tháng, hoa hồng trên giá chưa VAT, Đức và Thọ xác nhận qua email; NPP được đề xuất khuyến mãi (viết tự do, AI chuẩn hóa, giới hạn lượt); hồ sơ theo F01; hỗ trợ bằng tin nhắn + email xác nhận, VIVE phân công; song ngữ, tiếng Việt trước. Chi tiết `docs/10` mục 12.2.
- 19/12/2026 (BOD 18/12): Hub có "Điều khoản hợp tác" riêng cho từng NPP theo hợp đồng (hoa hồng, phí quản lý, chia chi phí khuyến mãi, phí khác), form chung, chỉ số liệu khác; chi phí khuyến mãi mặc định hai bên chịu theo tỷ lệ hợp đồng. AI đọc hợp đồng điền sẵn, nhân viên duyệt. `docs/10` mục 12.3.
- 19/12/2026 (BOD): phí quản lý NPP gồm cả phần cố định/tháng và phần % doanh thu chưa VAT (`docs/10` 12.3).
- 19/12/2026 (BOD "tự làm và tự deploy ... dạng draft, thiếu thông tin thì mock up"): WEB tự làm W094 + W095 (lý do: BOD yêu cầu trực tiếp). Hub lên bản nháp đủ 7 mục + Quản trị: nhập KiotViet (bỏ cột khách ngay ở trình duyệt), ánh xạ mã hàng, Hiệu quả bán hàng, Đối soát tháng, Điều khoản hợp tác, Hồ sơ & Chứng từ (R2), Biểu mẫu, đề xuất khuyến mãi có nút Chuẩn hóa (luật đọc chữ, chưa AI, giới hạn lượt), Trung tâm hỗ trợ, Tổng quan số liệu thật. Email chưa gửi thật: ghi vào hộp thư nháp (Quản trị → Hộp thư nháp). Áp migration `npp_hub_gd2_4`, `npp_hub_thu_gui`, `npp_hub_tin_nhan_may_chu`. Hub PR #6 merge, tự deploy.
- 19/12/2026 (BOD "có hãy làm thử"): tạo NPP **DEMO-NPP** "DEMO · Nhà phân phối mẫu" trên Supabase thật để BOD xem bản nháp Hub: 6 sản phẩm giả (barcode dải 200), 286 dòng bán giả 01/10–18/12, 1 combo ánh xạ, điều khoản mẫu, đối soát T10 (đã chốt) và T11 (chờ NPP xác nhận), 2 phiếu gửi, 3 hồ sơ, 3 đề xuất KM, 2 yêu cầu hỗ trợ. Script `scripts/sql/hub_demo_seed.sql`, xóa hẳn bằng `scripts/sql/hub_demo_xoa.sql`. File PDF hồ sơ đưa lên R2 bằng workflow chạy tay "R2 hồ sơ DEMO" của repo Hub (dùng token deploy sẵn có).
- 19/12/2026 (BOD): Hub có giao diện quản trị VIVE riêng (`docs/10` mục 13). BOD chốt:
  - sản phẩm không cần duyệt nhưng bắt buộc khai đủ thông tin;
  - kho có tài khoản riêng chỉ thấy Nhận & kiểm hàng, nối app nhân viên;
  - hợp đồng đã ký là bản scan PDF;
  - bảng kê chỉ Thọ xác nhận, Đức nhận bản chốt;
  - khuyến mãi duyệt thì báo đội khuyến mãi lên kế hoạch;
  - mọi thông tin NPP gửi lên đều báo các phòng ban qua Team Hub.
- 19/12/2026 (BOD, WEB tự làm theo yêu cầu trực tiếp): Hub đổi trang Doanh thu + bảng kê đối soát có VAT và hàng tặng; bỏ chú thích nội bộ; thẻ sản phẩm thu gọn, có link/tải ảnh. Áp migration `npp_hub_bang_ke_vat`, `npp_hub_anh_san_pham` (`docs/10` mục 13.10).
- 19/12/2026 (BOD, WEB tự làm): Hub thêm nhập tay sản phẩm; phiếu gửi tạo ngay trên Hub + file F03 Excel, VIVE xác nhận đơn, kiểm nhận kèm ảnh, thư kết quả cho NCC. Áp migration `npp_hub_phieu_gui_ncc` (`docs/10` mục 13.11).
- 19/12/2026 (BOD "bỏ demo phân phối mẫu đi"): chạy `scripts/sql/hub_demo_xoa.sql` trên Supabase thật (xóa DEMO-NPP, 286 dòng bán giả, lần nhập KiotViet giả) và workflow "R2 hồ sơ DEMO" (xoa) gỡ PDF mẫu. Hub còn 3 NCC thật: CELEB, HSE, SUNSNOW.
- 19/12/2026 (BOD gửi file KiotViet `DanhSachSanPham_KV19122026`): nhập 161 sản phẩm vào Hub theo nhóm hàng: HAN → HSE (41, gồm quà QT-LALU01 chưa có giá), BLU → CELEB (89), SUN → SUNSNOW (11), MIN → NCC mới **MIND** (Công ty TNHH Mind Cosmetics, MST 0202238936, HĐ nháp VKIS-MIND-121226, 25%, 12/12/2026–03/01/2027; địa chỉ, đại diện, TK để trống), LOP + HUY (LOPOE, DERMAGARDEN) → NCC mới **HUNJIN** (mọi thông tin để trống, BOD nhập sau). 71 combo `CB…` gắn vào bảng ánh xạ mã hàng (145 dòng thành phần, theo cột Hàng thành phần). Bỏ qua gói dịch vụ Pawlette SP000001. Từ file: barcode, tên, ĐVT, giá lẻ sau VAT, VAT 8%; thương hiệu và quy cách tách từ tên khi có; các trường còn lại (số công bố, nhãn phụ, HSD, giá sàn, mã SKU nhãn) để trống cho NCC bổ sung.
- 19/12/2026 (BOD, WEB tự làm): Hub bỏ yêu cầu file giấy công bố (chỉ cần số công bố); danh mục 1 dòng/sản phẩm có màu theo trạng thái; giá theo đợt trên phiếu gửi, lịch sử giá, đối soát theo giá lúc bán. Áp migration `npp_hub_gia_theo_dot` (`docs/10` mục 13.12).
