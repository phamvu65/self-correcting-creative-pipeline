# Pipeline tự phát hiện & sửa lỗi ấn phẩm AI cho Vita Dream (Option A)

Bản nộp thử thách **Vita Dream (`https://dream.vita.day/`) — Option A: Self-correcting creative pipeline**.

## Xem bài nộp
- **GitHub Pages:** https://phamvu65.github.io/self-correcting-creative-pipeline/

## Cấu trúc bài nộp (3 tab tiếng Việt gọn nhẹ)
1. **Kiến trúc cho Vita Dream** (tab mặc định):
   - 4 nguyên tắc thiết kế cốt lõi (tách lớp Scene Graph, kiểm định 3 tầng, sửa từ rẻ đến đắt, dừng an toàn & hoàn tác Pareto).
   - **Sơ đồ 1:** Kiến trúc tổng thể 6 vùng ánh xạ trực tiếp sang tính năng gốc Vita Dream ([vita_dream_pipeline_architecture.png](web/public/diagrams/vita_dream_pipeline_architecture.png)).
   - Bảng phân loại lỗi & định tuyến sửa lỗi theo bậc chi phí.
   - **Sơ đồ 2:** Máy trạng thái vòng lặp `Workflow Repeat`, hoàn tác Pareto (`Artifact History 24 bản`) & 5 trạng thái dừng ([vita_dream_state_machine.png](web/public/diagrams/vita_dream_state_machine.png)).
   - Bảng ánh xạ 1-1 sang `Brand Guidelines`, `Workflow Ask/Image/Repeat/Decide`, `Agent Sandbox`, `Save to gallery`, `Request review`, `Memory/Playbooks`.
2. **Kiểm chứng (AN-Lab):** 5 chốt chặn chống tự lừa dối và số liệu thật từ phiên `EVAL-S3-MAIN` trong Sandbox AN-Lab (`13/15` tự sửa kỹ thuật, `0/15` FIX-OFF, `0/10` báo nhầm, `3/3 STOP_POLICY`, `3/3` nhánh điều phối, `26/26` test).
3. **5 Tình huống Demo thật:** 13 ảnh sạch xuất trực tiếp từ AN-Lab Sandbox (`00 Thành phẩm`, `01 Sửa kép C2+C4`, `02 Chuỗi hoàn tác v0→v1→v2→v3`, `03 Dừng chính sách A3`, `04 Giới hạn STOP_NO_STRATEGY`).
