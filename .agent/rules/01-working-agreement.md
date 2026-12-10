---
trigger: always_on
description: Quy trình làm việc bắt buộc với người dùng - xác nhận trước mỗi công việc và cập nhật .agent sau mỗi công việc.
---

# Quy ước làm việc (BẮT BUỘC)

## 1. Trước mỗi công việc: hỏi lại người dùng
- Đọc `.agent/learnings/progress.md`, `decisions.md`, `lessons.md` để nắm bối cảnh.
- Trình bày ngắn gọn **kế hoạch**: việc sẽ làm, file sẽ tạo/sửa, lựa chọn kỹ thuật cần chốt.
- **Chờ người dùng xác nhận** rồi mới viết code / tạo file / chạy lệnh thay đổi hệ thống.
- Nếu yêu cầu mơ hồ hoặc có nhiều phương án, đưa ra lựa chọn (kèm phương án khuyến nghị).
- Chỉ được bỏ qua bước hỏi với thao tác chỉ-đọc (đọc file, liệt kê thư mục, tra cứu).

## 2. Sau mỗi công việc: cập nhật `.agent`, `README.md` và `SETUP.md`
Thực hiện theo workflow `.agent/workflows/update-agent-context.md`:
- `learnings/progress.md`: việc đã xong, việc tiếp theo.
- `learnings/decisions.md`: quyết định kỹ thuật/nghiệp vụ mới (nếu có).
- `learnings/lessons.md`: lỗi gặp phải, cách khắc phục, kinh nghiệm (nếu có).
- `rules/*.md`: khi quy ước code/kiến trúc thay đổi.
- `skills/`: khi một quy trình lặp lại đã ổn định (ví dụ: thêm module mới).
- `README.md` & `SETUP.md`: cập nhật nếu có thay đổi về tính năng, cấu trúc thư mục, biến môi trường, lệnh seed hoặc cách cài đặt/chạy dự án.

## 3. Nguyên tắc chung
- Làm từng bước nhỏ, có thể kiểm chứng (build/test chạy được).
- Không xoá dữ liệu, không reset database, không force-push khi chưa được đồng ý.
- Báo cáo kết quả bằng tiếng Việt, ngắn gọn, có link tới file đã thay đổi.
