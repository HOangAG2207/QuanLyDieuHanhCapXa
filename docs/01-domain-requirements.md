# Phân tích nghiệp vụ giai đoạn 1

Tài liệu mô tả phạm vi và luồng nghiệp vụ cho 3 phân hệ giai đoạn 1 của **Hệ thống quản lý điều hành cấp xã** (UBND xã theo mô hình chính quyền địa phương 2 cấp).

## 1. Phân hệ Người dùng – Phòng ban – Phân quyền (Auth & RBAC)

### Mục tiêu
Quản lý cơ cấu phòng/bộ phận thuộc UBND xã, tài khoản cán bộ/công chức và kiểm soát quyền truy cập theo vai trò (RBAC).

### Vai trò dự kiến (seed mặc định, có thể mở rộng)
| Mã vai trò | Tên hiển thị | Phạm vi chính |
|---|---|---|
| `admin` | Quản trị hệ thống | Toàn quyền: quản lý phòng ban, người dùng, vai trò, danh mục, xem audit log |
| `leader` | Lãnh đạo UBND xã | Xem toàn bộ báo cáo/dữ liệu, duyệt và phân công xử lý phản ánh kiến nghị |
| `officer` | Công chức chuyên môn | Quản lý dân cư/hộ gia đình/cư trú; xử lý phản ánh được phân công |
| `receptionist` | Cán bộ tiếp dân / Một cửa | Tiếp nhận phản ánh kiến nghị, tra cứu cơ bản |

### Yêu cầu chức năng
- **Đăng nhập / Đăng xuất / Làm mới phiên**:
  - Xác thực bằng `username` + mật khẩu (băm bằng `argon2id` hoặc `bcrypt`).
  - Trả về JWT access token (ngắn hạn, đề xuất 15 phút) + refresh token (dài hạn, đề xuất 7 ngày, lưu dạng hash trong DB, xoay vòng khi refresh và thu hồi khi đăng xuất hoặc phát hiện dùng lại).
- **Quản lý phòng ban**: thêm, sửa, vô hiệu hoá phòng/bộ phận (Văn phòng HĐND & UBND, Phòng Kinh tế, Phòng Văn hoá - Xã hội, Trung tâm Phục vụ HCC...).
- **Quản lý người dùng**: tạo tài khoản cán bộ, gán phòng ban, gán một hoặc nhiều vai trò, khoá/mở khoá tài khoản, đặt lại mật khẩu.
- **Phân quyền (RBAC)**:
  - Quyền định nghĩa theo mẫu `<resource>:<action>` (ví dụ `residents:read`, `residents:write`, `feedbacks:assign`, `users:manage`).
  - Mọi API nghiệp vụ kiểm tra quyền tại middleware backend; frontend ẩn/hiện menu & nút theo danh sách quyền của người dùng hiện tại.
- **Nhật ký kiểm toán (Audit log)**:
  - Tự động ghi nhận các thao tác thêm/sửa/xoá dữ liệu dân cư, người dùng, phân quyền và xử lý phản ánh.
  - Tuyệt đối không ghi mật khẩu, token hoặc dữ liệu nhạy cảm ra file log ứng dụng.

---

## 2. Phân hệ Dân cư – Hộ gia đình – Cư trú

### Căn cứ nghiệp vụ
- Theo **Luật Cư trú 2020**, sổ hộ khẩu giấy không còn giá trị sử dụng; quản lý dân cư dựa trên **số định danh cá nhân (12 chữ số)**, **hộ gia đình**, **chủ hộ** và các hình thức cư trú (**thường trú**, **tạm trú**, **tạm vắng**).
- Địa bàn cấp xã chia thành các **thôn / ấp / bản / tổ dân phố** (gọi chung là `hamlets`).

### Yêu cầu chức năng
- **Danh mục dùng chung** (không hard-code):
  - Thôn / ấp / bản / tổ dân phố (`hamlets`).
  - Dân tộc (`ethnicities`), tôn giáo (`religions`), quan hệ với chủ hộ (`relationship_types`).
- **Quản lý Nhân khẩu (`residents`)**:
  - Tra cứu nhanh theo số định danh cá nhân (12 số), họ tên, ngày sinh, thôn/tổ dân phố, trạng thái cư trú.
  - Thêm mới, cập nhật thông tin nhân khẩu; kiểm tra trùng số định danh (cho phép để trống với trẻ mới sinh chưa cấp mã định danh nếu cần, nhưng khi có phải là duy nhất và đủ 12 chữ số).
  - Xoá mềm (`deleted_at`) để bảo toàn lịch sử.
- **Quản lý Hộ gia đình (`households`)**:
  - Tạo hộ gắn với thôn/tổ dân phố, địa chỉ chi tiết và chỉ định chủ hộ.
  - Thêm/bớt thành viên trong hộ kèm quan hệ với chủ hộ; lưu thời điểm vào hộ (`joined_at`) và rời hộ (`left_at`) để truy vết lịch sử tách hộ / nhập hộ / đổi chủ hộ.
- **Quản lý Cư trú (`residences`)**:
  - Ghi nhận và theo dõi **thường trú** (`permanent`), **tạm trú** (`temporary`, có ngày hết hạn để nhắc gia hạn) và **tạm vắng** (`temporary_absence`).
- **Biến động dân cư (`population_changes`)**:
  - Ghi nhận chuyển đến, chuyển đi, tách hộ, nhập hộ, phục vụ thống kê định kỳ theo thôn và toàn xã. Chuyển đi cập nhật trạng thái nhân khẩu, huỷ cư trú còn hiệu lực và rời hộ.
- **An sinh xã hội (`welfare_types`, `resident_welfares`)**: danh mục diện chính sách, bảo trợ xã hội; ghi nhận diện của từng nhân khẩu (mức độ, số quyết định, thời gian hưởng). Hộ gia đình ghi nhận hộ nghèo / cận nghèo theo năm.
- **Tư pháp – Hộ tịch (`civil_registrations`)**: sổ hộ tịch gồm khai sinh, khai tử, kết hôn, xác nhận tình trạng hôn nhân, nhận cha mẹ con, giám hộ, thay đổi / cải chính / bổ sung hộ tịch. Mỗi đăng ký có người liên quan theo vai trò (liên kết nhân khẩu hoặc nhập tay) và tự cập nhật hồ sơ dân cư: khai sinh tạo nhân khẩu, khai tử chuyển trạng thái đã mất, kết hôn cập nhật tình trạng hôn nhân; xoá đăng ký thì hoàn tác.

---

## 3. Phân hệ Tiếp nhận phản ánh, kiến nghị của người dân

### Vòng đời xử lý (Workflow)
```mermaid
stateDiagram-v2
    [*] --> new: Tiếp nhận
    new --> assigned: Lãnh đạo phân công
    new --> rejected: Từ chối (không thuộc thẩm quyền / trùng)
    assigned --> in_progress: Cán bộ bắt đầu xử lý
    assigned --> assigned: Chuyển phân công lại
    in_progress --> answered: Ban hành nội dung trả lời
    answered --> closed: Hoàn tất / Đóng hồ sơ
    answered --> in_progress: Yêu cầu bổ sung xử lý
```

### Yêu cầu chức năng
- **Tiếp nhận**: ghi nhận phản ánh theo các kênh (`direct` trực tiếp, `phone` điện thoại, `online` trực tuyến, `document` đơn thư giấy); tự sinh mã hồ sơ (ví dụ `PA-2026-0001`); gắn lĩnh vực (`feedback_categories`), thôn/tổ dân phố, mức độ ưu tiên (`low`, `normal`, `high`, `urgent`) và hạn xử lý (`due_at`).
- **Phân công**: lãnh đạo hoặc cán bộ phụ trách phân công cho phòng ban và/hoặc công chức cụ thể.
- **Xử lý & Trả lời**: cập nhật tiến độ, đính kèm tài liệu/hình ảnh minh chứng (`feedback_attachments`), nhập nội dung trả lời chính thức và đóng hồ sơ.
- **Lịch sử xử lý (`feedback_histories`)**: lưu toàn bộ vết chuyển trạng thái, người thực hiện, thời điểm và ghi chú.
- **Cảnh báo quá hạn**: lọc các phản ánh sắp đến hạn hoặc đã quá hạn (`due_at < now()` và chưa `answered`/`closed`).

---

## 4. Các điểm cần xác nhận thêm (nếu có thay đổi so với mặc định)
1. **Số định danh cá nhân**: mặc định cho phép `NULL` tạm thời (trường hợp trẻ mới sinh chưa có mã), nhưng khi nhập phải đúng 12 chữ số và duy nhất.
2. **Lưu trữ tệp đính kèm phản ánh**: giai đoạn 1 lưu trên volume cục bộ của container backend (ví dụ `/data/uploads`), thiết kế qua port `FileStorage` để sau này chuyển sang MinIO/S3 không phải sửa nghiệp vụ.
3. **Cổng gửi phản ánh công khai cho người dân**: giai đoạn 1 chỉ cán bộ nhập (nội bộ UBND xã); cổng công khai không cần đăng nhập sẽ bổ sung ở giai đoạn sau nếu cần.
