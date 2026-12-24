# Quy trình tự kiểm định & sửa lỗi ấn phẩm AI (DreamGuard × Vita Dream)

> **Mục tiêu:** Dùng trực tiếp trong Playbook / Workflow của **Vita Dream (`dream.vita.day`)** để kiểm tra ấn phẩm trên **pixel thật**, tự sửa các lỗi có thể cứu bằng hậu kỳ, và **chủ động đẩy người duyệt** khi gặp lỗi nặng (sai sản phẩm hoặc ảnh quá mờ).

## 1. Tài sản gốc cần đính kèm bằng `@`
- `@Brand Guidelines` — mã màu hex chính thức, màu cấm, quy định giọng văn.
- `@Locked Logo Asset` — file logo SVG/PNG nền trong suốt (không để AI tự vẽ lại logo).
- `@Product Hero Reference` — ảnh sản phẩm thật làm chuẩn so khớp (hũ, hộp, xe, bao bì).
- `@Approved Font Files` — font tiếng Việt UTF-8 rõ nét (Be Vietnam Pro / Segoe UI / Arial).

## 2. Nguyên tắc tách lớp (Decoupled Generation)
Không yêu cầu mô hình sinh ảnh tự viết chữ tiếng Việt hay tự vẽ logo trực tiếp vào ảnh chụp.
1. Sinh ảnh nền sạch, **không chữ, không logo**, chừa khoảng trống phù hợp từng tỷ lệ:
   - `1:1` (ảnh vuông): chừa lề an toàn `5%` mỗi cạnh.
   - `9:16` (TikTok / Reels): chừa `14%` trên, `24%` dưới, `15%` phải; đặt sản phẩm ở giữa màn hình.
   - `16:9` (banner ngang): giữ nguyên sản phẩm/logo chính giữa, đặt tiêu đề và CTA ở dải trên/dưới.
2. Ghép chữ tiếng Việt, logo khóa và nút CTA bằng lớp đồ họa xác định (Canvas Editor hoặc Python sandbox).

## 3. Cổng kiểm định thực đo trên pixel (`pipeline/detector.py`)
| Hạng mục | Cách đo thật | Ngưỡng đạt | Khi trượt |
| :--- | :--- | :--- | :--- |
| **Màu thương hiệu** | `CIELAB CIE76 ΔE` (k-means 6 màu chủ đạo) | `ΔE ≤ 28.0` | `P1` (>28) / `P0` (>40) |
| **Tương phản chữ/nền** | `W3C WCAG 2.1` (tách riêng nét chữ khỏi nền) | `≥ 4.5:1` (mục tiêu `≥ 7.0:1`) | `P1` (<4.5) / `P0` (<3.0) |
| **Vùng an toàn nền tảng** | Kiểm tra chồng lấn box layout + mật độ cạnh Canny | `0%` chồng lấn | `P0` (`9:16`) / `P1` |
| **Đọc chữ thật (OCR)** | `Windows WinRT OcrEngine` trực tiếp trên ảnh | Đủ từ khóa nhãn/copy, `0` mẫu chữ méo | `P0` / `P1` |
| **Đúng sản phẩm gốc** | `ORB` + `HSV Histogram` + `NCC` so ảnh gốc | Khớp `≥ 46%` & đủ nhãn | `P0` (`PRODUCT_IDENTITY_DRIFT`) |
| **Độ sắc nét** | Phương sai Laplacian + kiểm tra vỡ khối nén | `Lap ≥ 65` (dưới `35` là mờ nặng) | `P1` / `P0` |

## 4. Bảng định tuyến hành động (`pipeline/router.py`)
- `PRODUCT_IDENTITY_DRIFT` / `PACKAGING_OCR_CORRUPT`:
  - Có ảnh sản phẩm gốc đã khóa → **`LOCKED_PRODUCT_COMPOSITE`** (ghép hũ/sản phẩm thật lên nền sạch).
  - Không có ảnh sản phẩm khóa → **`ESCALATE_HUMAN_REVIEW`** (chặn xuất bản, đẩy người duyệt).
- `VISUAL_ARTIFACT`:
  - Mờ nhẹ (`P1`) → thử **`UNSHARP_RECOVERY`** tối đa 1 lần.
  - Mờ nặng (`P0`, `Lap < 35`) → **`ESCALATE_HUMAN_REVIEW`** (cần sinh lại bằng model mạnh hơn).
- `BRAND_COLOR_DRIFT` → **`COLOR_GRADE_AND_TOKEN_LOCK`** (0 credit).
- `CONTRAST_FAIL` → **`ADAPTIVE_SCRIM_INJECTION`** (vòng lặp kín đến WCAG `≥ 7.0:1`, 0 credit).
- `SAFE_ZONE_VIOLATION` → **`SAFE_ZONE_REFRAME`** (0 credit).
- `TYPOGRAPHY_OCR_FAIL` → **`PROGRAMMATIC_DECOUPLE_COMPOSITE`** (0 credit).

## 5. Khóa chống tụt điểm Pareto
Mỗi phiên bản sau khi sửa phải tốt hơn hoặc bằng phiên bản tốt nhất hiện có (`p0_count` không tăng và điểm tổng không tụt). Nếu tụt điểm, hệ thống tự **hoàn tác về bản tốt nhất** (`REGRESSION_BLOCKED`).
