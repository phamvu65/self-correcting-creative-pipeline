# DreamGuard — Hệ thống tự phát hiện & sửa lỗi ấn phẩm AI (Option A)

Bản nộp cho thử thách **Vita Dream (`https://dream.vita.day/`) — Option A: Self-correcting creative pipeline**.

## Điểm khác biệt chính
- **Kiểm định 100% trên pixel thật** (không dùng cờ `metadata` để ép điểm đỗ):
  - **Màu thương hiệu:** `CIELAB CIE76 ΔE` (k-means 6 màu chủ đạo).
  - **Tương phản chữ/nền:** `W3C WCAG 2.1` (tách riêng pixel nét chữ khỏi nền).
  - **Vùng an toàn nền tảng:** kiểm tra chồng lấn box layout + mật độ cạnh Canny.
  - **Đọc chữ thật:** `Windows WinRT OcrEngine` trực tiếp trên ảnh (nhãn sản phẩm + copy truyền thông).
  - **Đúng sản phẩm gốc:** kết hợp `ORB` + `HSV Histogram` + `NCC` so với ảnh tham chiếu.
  - **Độ sắc nét:** phương sai Laplacian + kiểm tra vỡ khối nén JPEG.
- **Vòng lặp tự động thật (`pipeline/loop_runner.py`):** `StrategyRouter` tự đọc lỗi thực tế và chọn đúng thao tác sửa; `VersionHistoryGuard` tự hoàn tác nếu bản mới kém hơn.
- **Chủ động đẩy người duyệt (`ESCALATE_HUMAN_REVIEW`):** khi ảnh bị mờ nặng (`Laplacian < 35`) hoặc AI vẽ sai sản phẩm mà không có ảnh gốc khóa (như ca **Xanh SM**), hệ thống chặn xuất bản thay vì chấm ĐẠT giả.
- **Giao diện tiếng Việt tối giản, dễ hiểu:** nền sáng, 4 tab rõ ràng, tích hợp sandbox HTML5 Canvas chạy trực tiếp không cần API key.

## Cấu trúc thư mục
- `pipeline/brands.py` — thông số 4 bộ thương hiệu thật (`gung_doitim`, `argo_nutri`, `rau_ma`, `greensm_mismatch`).
- `pipeline/prepare_assets.py` — tạo bộ tài sản chuẩn trong `pipeline/assets/real/`.
- `pipeline/ocr_engine.py` — đọc chữ thật bằng Windows WinRT OCR kèm cache SHA-256.
- `pipeline/detector.py` — bộ kiểm định CV + OCR + so khớp sản phẩm gốc.
- `pipeline/router.py` — định tuyến chiến lược sửa lỗi + khóa chống tụt điểm Pareto.
- `pipeline/repair.py` — các toán tử sửa lỗi thực tế (khóa sản phẩm, cân màu CIELAB, scrim vòng lặp kín WCAG, tăng nét nhẹ, vẽ chữ tiếng Việt UTF-8).
- `pipeline/loop_runner.py` — vòng lặp tự động khép kín.
- `pipeline/run_benchmark.py` — chạy 4 tình huống thực tế và đối chứng trung thực trên 24 ảnh lỗi.
- `pipeline/vita_mcp_client.py` — client Python kết nối Vita Dream MCP (hỗ trợ base64, URL và đường dẫn file cục bộ).
- `pipeline/test_pipeline.py` — kiểm thử tự động các cơ chế cốt lõi.
- `vita-dream-native/` — Playbook tiếng Việt và Workflow Blueprint JSON cho `dream.vita.day`.
- `web/` — ứng dụng web React + Vite (dữ liệu thật ở `web/src/data/benchmark-data.json`).
- `docs/` — bản build tĩnh phục vụ trực tiếp trên GitHub Pages.

## Lệnh chạy tái lập
```bash
python -m pipeline.prepare_assets
python -m unittest pipeline.test_pipeline -v
python -m pipeline.run_benchmark
python -m pipeline.vita_mcp_client --dry-run --brand gung_doitim
```

## Xem bản demo
Mở trực tiếp bản build tại GitHub Pages: `https://phamvu65.github.io/self-correcting-creative-pipeline/`
