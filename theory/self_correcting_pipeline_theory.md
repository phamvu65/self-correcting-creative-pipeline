# Thiết kế lý thuyết: Pipeline tự phát hiện & sửa lỗi ấn phẩm AI

> **Phạm vi tài liệu:** Xây dựng khung lý thuyết chuẩn và 2 sơ đồ kiến trúc cho bài toán **Option A — Self-correcting creative pipeline**. Không kèm số liệu thực nghiệm và chưa chỉnh sửa trang web nộp bài.

---

## 1. Bốn nguyên tắc thiết kế cốt lõi

1. **Tách lớp bằng Scene Graph thay vì vẽ đè lên ảnh đã gộp (raster):**
   AI chỉ nên sinh **ảnh nền sạch** (không chữ, không logo, không vẽ lại sản phẩm). Sản phẩm thật, chữ tiếng Việt, logo và nút CTA là các lớp riêng có tọa độ xác định. Khi cần sửa một lỗi, hệ thống cập nhật tham số lớp đó rồi **render lại từ đầu** — nhờ vậy tuyệt đối không xảy ra lỗi *chữ đè chữ* hay *lớp phủ tối che mất sản phẩm*.
2. **Kiểm định 3 tầng từ rẻ/xác định đến đắt/ngữ nghĩa:**
   Đừng đẩy mọi ảnh sang mô hình Vision đắt tiền ngay từ đầu. Tầng 1 đo bằng toán học/CV (`0` credit), Tầng 2 đọc chữ OCR & so khớp sản phẩm gốc, Tầng 3 mới dùng Vision/VLM để đánh giá thẩm mỹ và ngữ cảnh.
3. **Sửa lỗi từ rẻ đến đắt theo đúng mã lỗi (không thử lại mù):**
   Lỗi vị trí chữ, màu nút hay tương phản chỉ cần đổi tham số Scene Graph (`0` credit). Chỉ gọi inpaint hay sinh lại nền khi chính ảnh nền hoặc vật thể bị lỗi.
4. **Biết dừng đúng lúc và không làm xấu hơn bản tốt nhất:**
   Mọi vòng sửa phải đi qua cổng so sánh **Pareto Rollback**. Khi gặp vi phạm chính sách, hết cách sửa hợp lệ, kẹt lặp hoặc chạm trần ngân sách, hệ thống phải dừng sạch và chuyển người duyệt (**HITL**), tuyệt đối không ép điểm đỗ.

---

## 2. Kiến trúc tổng thể (6 vùng)

![Kiến trúc tổng thể 6 vùng của pipeline tự phát hiện và sửa lỗi ấn phẩm AI](file:///C:/Users/vuxnye/.gemini/antigravity/brain/7db25cdc-872a-436b-b4b5-86065af842f9/pipeline_architecture.png)

| Vùng | Vai trò chính | Đầu ra |
| :--- | :--- | :--- |
| **1 · Đầu vào & Tiền kiểm** | Nhận brief + tài sản khóa (`@Product`, `@Logo`, `@Tokens`, `@Safe-Zone`). Quét chính sách, chuẩn hóa NFKC, chống lách chữ Cyrillic/leet-speak, kiểm tra độ dài copy trước khi tốn credit sinh ảnh. | Brief hợp lệ hoặc dừng cứng `STOP_POLICY` |
| **2 · Sinh tách lớp (Scene Graph)** | AI sinh ảnh nền sạch có khoảng trống; `Compositor` ghép 4 lớp độc lập: `L1 Nền` → `L2 Sản phẩm thật + bóng` → `L3 Chữ UTF-8` → `L4 CTA / Logo`. | Phiên bản `vᵢ` (ảnh + JSON cấu trúc lớp) |
| **3 · Kiểm định 3 tầng** | Chạy lần lượt: **T1** CV xác định (`0` credit) → **T2** OCR chính tả/chữ đè chữ & so khớp sản phẩm gốc (`ORB/NCC/Embedding`) → **T3** Vision/VLM (ánh sáng, bóng đổ, viền cắt, vật thể lạ, đúng brief). | Danh sách mã lỗi kèm mức độ (`P0/P1`), vị trí và chỉ số đo |
| **4 · Định tuyến sửa lỗi (Router)** | Ánh xạ từng mã lỗi sang đúng bậc sửa nhỏ nhất còn hiệu lực: **Bậc 1** sửa Scene Graph (`0` cr) → **Bậc 2** sửa màu/inpaint cục bộ → **Bậc 3** nâng model sinh lại nền. | Kế hoạch sửa `v_cand` hoặc `STOP_NO_STRATEGY` |
| **5 · Điều phối & An toàn** | Lưu lịch sử phiên bản (`Version Store`), so sánh Pareto để **hoàn tác ngay nếu tụt điểm**, chặn vòng lặp vô hạn (`Deadlock`), khóa trần số vòng / credit và khóa chống nới ngưỡng (`Anti-Cheat`). | `v_best` và quyết định tiếp tục / dừng |
| **6 · Xuất bản, HITL & Phản hồi** | Tách 2 cửa ra rõ ràng: `APPROVE` (chỉ khi đạt hết điều kiện) và `REVIEW_REQUIRED` (gửi `v_best` + log lỗi cho người duyệt). Thống kê lỗi thực tế để cải tiến ngược lại luật, bố cục và prompt nền. | Ấn phẩm đạt chuẩn, hàng đợi duyệt và dữ liệu cải tiến |

---

## 3. Bảng phân loại lỗi & định tuyến sửa lỗi

| Nhóm / Mã lỗi điển hình | Tầng phát hiện | Bậc sửa | Hành động mục tiêu | Khi nào dừng chuyển người? |
| :--- | :---: | :---: | :--- | :--- |
| **Vi phạm chính sách / từ cấm y tế (`A3`)** | Tiền kiểm | — | Không sửa tự động để tránh lách luật | Chặn ngay `STOP_POLICY`, không xuất ảnh |
| **Tràn vùng an toàn nền tảng (`C2`)** | Tầng 1 (CV) | Bậc 1 (`0` cr) | Dịch tọa độ box; nếu chật thì xếp lại nhiều tầng chữ (*multi-layer re-stack*) | Không còn vị trí không che sản phẩm → `STOP_NO_STRATEGY` |
| **Thiếu tương phản chữ/nền (`C4`)** | Tầng 1 (CV) | Bậc 1 (`0` cr) | Đổi màu chữ/nền pill (không phủ lớp tối đè lên sản phẩm hoặc chữ cũ) | Đã thử hết cặp màu thương hiệu vẫn trượt WCAG |
| **Chữ quá nhỏ / cắt dòng xấu (`C3`)** | Tầng 1 (CV) | Bậc 1 (`0` cr) | Điều chỉnh cỡ chữ, ngắt dòng cân đối theo giới hạn tối thiểu | Quá dài không thể thu gọn → yêu cầu rút gọn copy |
| **Lệch màu thương hiệu (`B3`)** | Tầng 1 (CV) | Bậc 2 (thấp) | Cân bằng màu CIELAB nhẹ về gần bảng màu gốc | Lệch màu quá nặng do ánh sáng nền → lên Bậc 3 |
| **Sai chính tả / chữ đè chữ (`OCR`)** | Tầng 2 (OCR) | Bậc 1 (`0` cr) | Render lại từ Scene Graph sạch (cấm sửa chắp vá lên raster) | Chữ lỗi nằm sẵn trong ảnh sản phẩm gốc → `HITL` |
| **Sai / biến dạng sản phẩm gốc (`B2`)** | Tầng 2 (Match) | Bậc 1 / 3 | Thay lại lớp `L2` bằng ảnh sản phẩm gốc đã khóa | Không có ảnh gốc khóa → `STOP_NO_STRATEGY` |
| **Viền cắt thô / thiếu bóng đổ (`B5`)** | Tầng 3 (Vision) | Bậc 2 (thấp) | Làm mềm biên cắt (alpha feather), khử viền sáng, vẽ lại bóng tiếp xúc | Vẫn lộ giả sau 1 lần chỉnh → chuyển `HITL` |
| **Vật thể AI lạ / ánh sáng sai brief (`E2/E5`)** | Tầng 3 (Vision) | Bậc 3 (cao) | Siết prompt vùng trống & sinh lại nền sạch `L1` bằng model mạnh hơn | Chạm trần credit / số lần render → `STOP_CAP` |

---

## 4. Máy trạng thái vòng lặp, Rollback Pareto & 5 trạng thái dừng

![Sơ đồ quyết định và 5 trạng thái dừng của vòng lặp tự sửa](file:///C:/Users/vuxnye/.gemini/antigravity/brain/7db25cdc-872a-436b-b4b5-86065af842f9/orchestration_state_machine.png)

### Quy tắc so sánh Pareto (`Pareto Version Guard`)
Một phiên bản mới `v_cand` chỉ được phép thay thế `v_best` khi thỏa mãn thứ tự ưu tiên sau:

1. **Số lỗi chặn (`P0`) giảm:** `v_cand.p0_count < v_best.p0_count`.
2. **Nếu `P0` bằng nhau:** tổng độ nặng sai số giảm (ví dụ `px` tràn vùng an toàn ít hơn, tỷ lệ tương phản thiếu ít hơn, `ΔE` nhỏ hơn) và **không phát sinh lỗi `P0` mới**.
3. **Nếu tệ hơn hoặc đứng yên:** lập tức **hoàn tác (`ROLLBACK`) về `v_best`**, đánh dấu thao tác đó đã thử để `Strategy Router` chuyển sang hướng khác thay vì lặp vô ích.

### Năm trạng thái dừng rõ ràng
1. **`STOP_POLICY`:** vi phạm nội dung cấm ngay từ tiền kiểm — không tốn credit sinh ảnh, không xuất ảnh.
2. **`APPROVE`:** `P0 = 0`, toàn bộ tiêu chí `Must` ở cả 3 tầng đều đạt — cho phép lưu thư viện / xuất bản.
3. **`STOP_CAP / DEADLOCK`:** vượt trần số vòng `N`, vượt trần credit `C`, hoặc nhiều vòng liên tiếp không cải thiện — gửi `v_best` kèm log cho người duyệt.
4. **`STOP_NO_STRATEGY`:** không còn phép sửa hợp lệ nào (ví dụ bố cục kín hết chỗ đặt CTA mà không che sản phẩm) — dừng sạch và chuyển người duyệt.
5. **`REVIEW_REQUIRED`:** đạt phần kỹ thuật nhưng **Tầng 3 (Vision)** chưa chạy hoặc độ tin cậy thấp — tuyệt đối không tự đánh dấu `APPROVE`.

---

## 5. Thiết kế chống tự lừa dối khi kiểm chứng (khi bước sang thực nghiệm)

Để kết quả sau này đáng tin với người chấm kỹ thuật, bản thiết kế yêu cầu sẵn 5 chốt chặn:

- **Đối chứng `FIX-OFF` vs `FIX-ON`:** chạy cùng một bộ chấm trên cùng tập ảnh lỗi khi tắt bộ sửa và khi bật bộ sửa để chứng minh điểm tăng là nhờ cơ chế tự sửa thật.
- **Kiểm tra báo nhầm trên đầu vào sạch:** chạy trên ảnh/brief vốn đã đạt để đảm bảo tỷ lệ báo nhầm gần `0%` và ảnh sạch **không bị sửa biến dạng**.
- **Đóng băng cấu hình & mã nguồn trước khi chấm:** lưu mã băm SHA-256 của luật, ngưỡng đo và mã nguồn để không ai chỉnh ngưỡng cho đẹp số sau khi thấy kết quả.
- **Tách riêng bộ kiểm chứng độc lập:** tránh dùng chính đoạn code sửa để tự chấm đậu cho mình.
- **Giữ nguyên ca thất bại:** mọi ca dừng `STOP_NO_STRATEGY` hoặc `STOP_CAP` phải giữ nguyên trong báo cáo như bằng chứng trung thực về giới hạn của hệ thống.

---

## 6. Ánh xạ sang nền tảng tạo ấn phẩm AI (ví dụ Vita Dream)

| Khối trong sơ đồ | Thành phần tương ứng |
| :--- | :--- |
| Tài sản khóa (`@Product`, `@Logo`, `@Tokens`) | Brand Guidelines + Brand Assets (`@` mentions) |
| Clean-Canvas Generator (Bậc 3) | Bước `Image` trong Workflow (chọn model theo bậc) |
| Policy Gate + CV + OCR (Tầng 1–2) | Bước `Agent` chạy Python trong Sandbox |
| Vision / VLM Judge (Tầng 3) | Bước đánh giá đa phương thức trên ảnh kết quả |
| Vòng lặp + Router + Rollback | Bước `Repeat` + `Decide` + Lịch sử phiên bản (24 snapshots) |
| Release Gate & HITL | `Save to gallery` (chỉ khi `APPROVE`) và `Request review` (mọi ca còn lại) |
