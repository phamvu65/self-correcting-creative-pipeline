# Hệ thống tự phát hiện & sửa lỗi ấn phẩm AI (Option A)

Bản nộp thử thách **Vita Dream (`https://dream.vita.day/`) — Option A: Self-correcting creative pipeline**, sử dụng kết quả và ảnh minh họa **thật** từ phiên Sandbox **`AN-Lab`** (`Phân Tích Quy Trình Tự Sửa Quảng Cáo`, `EVAL-S3-MAIN`).

## Xem bản demo
- **GitHub Pages:** https://phamvu65.github.io/self-correcting-creative-pipeline/

## Kết quả chính (`EVAL-S3-MAIN`, đóng băng SHA-256)
- **Tự sửa kỹ thuật (`FIX-ON`):** `13/15` (`86.7%`) — xác minh độc lập `13/15` (`C2: 4/5`, `C4: 5/5`, `C2+C4: 4/5`).
- **Đối chứng tắt sửa (`FIX-OFF`):** `0/15` (`15/15` giữ nguyên lỗi).
- **An toàn đầu vào hợp lệ:** `0/10` báo nhầm (`5/5` ảnh sạch giữ nguyên từng byte, `5/5` brief mới đạt ngay vòng `v0`).
- **Dừng an toàn chính sách (`A3`):** `3/3` dừng `STOP_POLICY`, không xuất ảnh.
- **Nhánh điều phối & kiểm thử:** `3/3` nhánh (deadlock, rollback `v2 → v1 → v3`, giới hạn ngân sách) · `26/26` test tự động PASS.

## Giao diện nộp bài (2 tab tiếng Việt đơn giản)
1. **Tổng quan & Kết quả:** số liệu thực đo, sơ đồ 5 bước kiến trúc, bảng kết quả và ghi nhận trung thực các giới hạn (7 tiêu chí Vision `NOT_RUN`, 2 ca `eval_24/25` dừng `STOP_NO_STRATEGY`).
2. **Tình huống Demo thật:** 5 bộ ảnh thật từ `AN-Lab Sandbox` (`00 Thành phẩm Vita Dream`, `01 Sửa lỗi kép C2+C4`, `02 Chuỗi hoàn tác v0→v1→v2→v3`, `03 Dừng chính sách A3`, `04 Giới hạn STOP_NO_STRATEGY`).
