---
description: Quy trình bắt đầu một công việc mới - đọc bối cảnh, lập kế hoạch và xin xác nhận người dùng.
---

# Bắt đầu công việc mới

1. Đọc bối cảnh:
   - `.agent/learnings/progress.md` (đang ở đâu, việc tiếp theo)
   - `.agent/learnings/decisions.md` (các quyết định đã chốt)
   - `.agent/learnings/lessons.md` (lỗi/kinh nghiệm đã gặp)
   - Rule liên quan trong `.agent/rules/`
2. Khảo sát code hiện có liên quan đến yêu cầu (chỉ đọc).
3. Trình bày cho người dùng:
   - Mục tiêu công việc
   - Danh sách file sẽ tạo/sửa
   - Các lựa chọn cần chốt (kèm khuyến nghị)
4. **Dừng lại, chờ người dùng xác nhận.** Không thay đổi file trước khi được đồng ý.
5. Thực hiện công việc theo từng bước nhỏ, kiểm tra build/test.
6. Kết thúc bằng workflow `/update-agent-context`.
