---
trigger: model_decision
description: Áp dụng khi thiết kế database PostgreSQL, viết migration, hoặc xử lý nghiệp vụ dân cư, phản ánh kiến nghị, dữ liệu cá nhân.
---

# Quy ước Database & Nghiệp vụ

## PostgreSQL
- PostgreSQL 17 (image thường, không PostGIS).
- Tên bảng/cột: `snake_case`, bảng số nhiều (`residents`, `households`, `feedbacks`).
- Khoá chính: `id uuid` - giá trị **UUID v7** sinh ở tầng ứng dụng.
- Schema quản lý tập trung trong 1 file SQL thuần: `backend/db/init.sql` (viết idempotent `IF NOT EXISTS` / `ON CONFLICT DO NOTHING`), không dùng `goose` hay GORM `AutoMigrate`.
- File `backend/db/init.sql` được mount vào `/docker-entrypoint-initdb.d/init.sql` để tự chạy khi khởi tạo DB mới, hoặc nạp thủ công qua `psql`.
- Cột chuẩn: `created_at`, `updated_at` (`timestamptz`), `created_by`, `updated_by`;
  dữ liệu nghiệp vụ quan trọng dùng xoá mềm `deleted_at`.
- Mọi thay đổi schema cập nhật trực tiếp vào `backend/db/init.sql` (kèm lệnh `ALTER TABLE` tương ứng nếu áp dụng lên DB đang chạy).
- Đặt index cho cột tra cứu thường xuyên (số định danh, số thửa + số tờ, trạng thái...).
- Danh mục (dân tộc, tôn giáo, quan hệ với chủ hộ, thôn/tổ dân phố...) để trong bảng danh mục, không hard-code.

## Ghi chú nghiệp vụ (cần người dùng xác nhận khi thiết kế chi tiết)
- **Dân cư**: theo Luật Cư trú 2020, sổ hộ khẩu giấy không còn dùng; quản lý theo
  *hộ gia đình, chủ hộ, thường trú, tạm trú, tạm vắng*. Số định danh cá nhân/CCCD: 12 chữ số.
- **Địa bàn**: cấp xã gồm các thôn/ấp/bản/tổ dân phố.
- **Phản ánh kiến nghị**: vòng đời trạng thái (mới → đã phân công → đang xử lý → đã trả lời → đóng),
  có hạn xử lý, người phụ trách, lịch sử xử lý, tệp đính kèm.

## Dữ liệu cá nhân (bảo mật)
- Dữ liệu dân cư là dữ liệu cá nhân, tuân thủ quy định pháp luật về bảo vệ dữ liệu cá nhân.
- Phân quyền xem/sửa theo vai trò; ghi audit log truy cập và thay đổi.
- Không log thông tin nhạy cảm (số định danh, mật khẩu, token) ra file log.
- Không dùng dữ liệu thật trong seed/test - chỉ dùng dữ liệu giả.
