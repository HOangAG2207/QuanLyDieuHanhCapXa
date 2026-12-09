# Thiết kế Cơ sở dữ liệu (PostgreSQL 17)

## 1. Quy ước chung
- **Khoá chính**: `id uuid PRIMARY KEY` — giá trị **UUID v7** sinh ở tầng ứng dụng Go (`uuid.NewV7()`).
- **Thời gian**: mọi cột thời gian dùng `timestamptz`, lưu UTC (hiển thị `Asia/Ho_Chi_Minh` ở client).
- **Cột kiểm toán chuẩn**: `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`, `created_by uuid`, `updated_by uuid`.
- **Xoá mềm**: các bảng dữ liệu nghiệp vụ chính có `deleted_at timestamptz`; các ràng buộc `UNIQUE` trên dữ liệu xoá mềm dùng **partial unique index** (`WHERE deleted_at IS NULL`).
- **Quản lý schema**: tập trung trong 1 file SQL thuần `backend/db/init.sql` (idempotent, tự chạy khi khởi tạo container PostgreSQL mới hoặc nạp thủ công qua `psql`), không dùng `goose` hay GORM `AutoMigrate`.

---

## 2. Sơ đồ quan hệ tổng thể (ERD)

```mermaid
erDiagram
    departments ||--o{ users : "belongs to"
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : granted
    users ||--o{ refresh_tokens : owns
    users ||--o{ audit_logs : performs

    hamlets ||--o{ households : contains
    households ||--o{ household_members : includes
    residents ||--o{ household_members : joins
    relationship_types ||--o{ household_members : defines
    ethnicities ||--o{ residents : has
    religions ||--o{ residents : has
    residents ||--o{ residences : registers
    hamlets ||--o{ residences : located_in
    residents ||--o{ population_changes : records
    welfare_types ||--o{ resident_welfares : classifies
    residents ||--o{ resident_welfares : receives
    residents ||--o{ residents : "father / mother"

    hamlets ||--o{ civil_registrations : located_in
    civil_registrations ||--o{ civil_registration_parties : involves
    residents ||--o{ civil_registration_parties : "linked as"

    feedback_categories ||--o{ feedbacks : classifies
    hamlets ||--o{ feedbacks : located_in
    departments ||--o{ feedbacks : assigned_to
    users ||--o{ feedbacks : handles
    feedbacks ||--o{ feedback_histories : tracks
    feedbacks ||--o{ feedback_attachments : attaches
```

---

## 3. Chi tiết các bảng

### Nhóm A: Tổ chức, Người dùng & Phân quyền

#### `departments` — Phòng ban / Bộ phận chuyên môn
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `code` | `varchar(50)` | NOT NULL, UNIQUE (active) | Mã phòng ban (vd: `VP-UBND`) |
| `name` | `varchar(200)` | NOT NULL | Tên phòng ban |
| `description` | `text` | | Mô tả chức năng |
| `is_active` | `boolean` | NOT NULL DEFAULT true | Trạng thái hoạt động |
| `created_at`, `updated_at` | `timestamptz` | NOT NULL | Audit |
| `created_by`, `updated_by` | `uuid` | | Audit |
| `deleted_at` | `timestamptz` | | Xoá mềm |

#### `users` — Tài khoản cán bộ, công chức
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `username` | `varchar(100)` | NOT NULL, UNIQUE (active) | Tên đăng nhập |
| `password_hash` | `text` | NOT NULL | Mật khẩu đã băm |
| `full_name` | `varchar(200)` | NOT NULL | Họ và tên |
| `email` | `varchar(200)` | UNIQUE (active, nullable) | Email công vụ |
| `phone` | `varchar(20)` | | Số điện thoại |
| `position` | `varchar(150)` | | Chức vụ |
| `department_id` | `uuid` | FK → `departments(id)` | Phòng ban công tác |
| `is_active` | `boolean` | NOT NULL DEFAULT true | Khoá / mở tài khoản |
| `last_login_at` | `timestamptz` | | Lần đăng nhập gần nhất |
| `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` | | | Chuẩn |

#### `roles`, `permissions`, `role_permissions`, `user_roles`
- `roles`: `id`, `code` (UNIQUE, vd `admin`, `leader`, `officer`, `receptionist`), `name`, `description`, `is_system` (boolean, không cho xoá vai trò mặc định), `created_at`, `updated_at`.
- `permissions`: `id`, `code` (UNIQUE, vd `residents:read`), `resource`, `action`, `description`.
- `role_permissions`: `(role_id, permission_id)` PK.
- `user_roles`: `(user_id, role_id)` PK, `assigned_at`, `assigned_by`.

#### `refresh_tokens` — Quản lý phiên đăng nhập
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `user_id` | `uuid` | NOT NULL, FK → `users(id)` | Chủ sở hữu token |
| `token_hash` | `char(64)` | NOT NULL, UNIQUE | SHA-256 hex của refresh token |
| `user_agent` | `text` | | Thiết bị / trình duyệt |
| `ip_address` | `inet` | | IP khi cấp |
| `expires_at` | `timestamptz` | NOT NULL | Thời điểm hết hạn |
| `revoked_at` | `timestamptz` | | Thời điểm thu hồi |
| `replaced_by_id` | `uuid` | FK → `refresh_tokens(id)` | Token mới khi rotation |
| `created_at` | `timestamptz` | NOT NULL | Thời điểm tạo |

#### `audit_logs` — Nhật ký kiểm toán
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `actor_id` | `uuid` | FK → `users(id)` | Người thực hiện |
| `action` | `varchar(50)` | NOT NULL | `create`, `update`, `delete`, `login`, `assign`... |
| `resource_type` | `varchar(100)` | NOT NULL | Tên bảng/đối tượng (`resident`, `household`, `user`...) |
| `resource_id` | `uuid` | | ID bản ghi bị tác động |
| `old_data` | `jsonb` | | Dữ liệu trước thay đổi (đã lọc trường nhạy cảm) |
| `new_data` | `jsonb` | | Dữ liệu sau thay đổi |
| `ip_address` | `inet` | | IP client |
| `created_at` | `timestamptz` | NOT NULL | Thời điểm thực hiện |

---

### Nhóm B: Danh mục dùng chung

- `hamlets` (Thôn / Ấp / Bản / Tổ dân phố): `id`, `code` (UNIQUE active), `name`, `leader_name`, `leader_phone`, `sort_order`, `is_active`, cột audit + `deleted_at`.
- `ethnicities` (Dân tộc): `id`, `code` (UNIQUE), `name`, `is_active`.
- `religions` (Tôn giáo): `id`, `code` (UNIQUE), `name`, `is_active`.
- `welfare_types` (Diện an sinh xã hội): `id`, `code` (UNIQUE), `name`, `has_level` (cần ghi mức độ, vd khuyết tật nặng / đặc biệt nặng), `sort_order`, `is_active`. Diện đã được dùng chỉ được ngừng sử dụng, không xoá.
- `relationship_types` (Quan hệ với chủ hộ): `id`, `code` (UNIQUE, vd `head`, `spouse`, `child`, `parent`...), `name`, `sort_order`, `is_active`. Quản lý ở Danh mục chung; `head` và `other` là mã hệ thống (không xoá/đổi mã/ngừng dùng), quan hệ đã dùng chỉ ngừng sử dụng.
- `feedback_categories` (Lĩnh vực phản ánh): `id`, `code` (UNIQUE, vd `infrastructure`, `environment`, `security`, `admin_procedure`...), `name`, `default_department_id` (FK → `departments`), `default_due_days` (int, vd 7 ngày), `is_active`.

---

### Nhóm C: Dân cư – Hộ gia đình – Cư trú

#### `residents` — Nhân khẩu
| Nhóm | Cột | Ghi chú |
|---|---|---|
| Cơ bản | `id`, `hamlet_id` (FK), `full_name`, `other_name`, `date_of_birth`, `gender` (`male`/`female`), `ethnicity_id`, `religion_id`, `nationality` (mặc định "Việt Nam"), `birth_place`, `hometown` | `hamlet_id` là đơn vị quản lý (lấy theo nơi thường trú) |
| Quan hệ gia đình | `father_resident_id`, `mother_resident_id` (FK → `residents`) | Không được tự là cha/mẹ của chính mình; được gắn tự động từ khai sinh / nhận cha mẹ con |
| Giấy tờ & liên hệ | `personal_id` (12 số, UNIQUE khi còn hiệu lực), `id_issued_date`, `id_issued_place`, `phone`, `email`, `occupation`, `workplace` | |
| Học vấn | `education_level` (`none` … `postgraduate`), `qualification`, `school_id` (FK → `schools`), `class_name` | |
| Nghĩa vụ & hôn nhân | `marital_status` (`single`/`married`/`divorced`/`widowed`), `military_status`, `is_party_member` + `party_joined_date`, `is_youth_union_member` + `youth_union_joined_date` | `marital_status` được cập nhật từ đăng ký kết hôn |
| Bảo hiểm y tế | `health_insurance_no`, `health_insurance_expiry` | |
| Trạng thái | `status` (`active`/`deceased`/`moved_out`), `date_of_death`, `note` | `deceased` do khai tử, `moved_out` do biến động chuyển đi |
| Audit | `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` | Xoá mềm |

#### `resident_welfares` — Diện an sinh của nhân khẩu
`id`, `resident_id` (FK), `welfare_type_id` (FK → `welfare_types`), `level` (bắt buộc khi diện có `has_level`), `decision_no`, `start_date`, `end_date` (≥ `start_date`), `note`, cột audit + `deleted_at`.

#### `households` — Hộ gia đình
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `household_code` | `varchar(50)` | NOT NULL, UNIQUE (active) | Mã hộ gia đình |
| `hamlet_id` | `uuid` | NOT NULL, FK → `hamlets(id)` | Thôn / tổ dân phố |
| `address_detail` | `varchar(300)` | NOT NULL | Địa chỉ chi tiết |
| `head_resident_id` | `uuid` | FK → `residents(id)` | Chủ hộ hiện tại |
| `poverty_status` | `varchar(20)` | NOT NULL DEFAULT `'none'` | `none`, `near_poor` (cận nghèo), `poor` (nghèo) |
| `poverty_year` | `smallint` | | Năm công nhận hộ nghèo / cận nghèo |
| `status` | `varchar(20)` | NOT NULL DEFAULT `'active'` | `active`, `dissolved` |
| `note` | `text` | | Ghi chú |
| `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` | | | Chuẩn |

#### `household_members` — Thành viên hộ gia đình (lưu lịch sử)
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `household_id` | `uuid` | NOT NULL, FK → `households(id)` | Hộ gia đình |
| `resident_id` | `uuid` | NOT NULL, FK → `residents(id)` | Nhân khẩu |
| `relationship_id` | `uuid` | NOT NULL, FK → `relationship_types(id)` | Quan hệ với chủ hộ |
| `joined_at` | `date` | NOT NULL | Ngày vào hộ |
| `left_at` | `date` | | Ngày rời hộ (NULL nếu đang thuộc hộ) |
| `is_current` | `boolean` | NOT NULL DEFAULT true | Đang là thành viên hiện tại |
| `created_at`, `updated_at`, `created_by`, `updated_by` | | | Audit |

Index: partial unique `(resident_id) WHERE is_current = true` (mỗi nhân khẩu tại một thời điểm thuộc tối đa 1 hộ thường trú hiện hành), `(household_id, is_current)`.

#### `residences` — Thông tin cư trú (Thường trú / Tạm trú / Tạm vắng)
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `resident_id` | `uuid` | NOT NULL, FK → `residents(id)` | Nhân khẩu |
| `household_id` | `uuid` | FK → `households(id)` | Hộ liên quan (nếu có) |
| `hamlet_id` | `uuid` | NOT NULL, FK → `hamlets(id)` | Thôn / tổ dân phố |
| `residence_type` | `varchar(20)` | NOT NULL | `permanent`, `temporary`, `temporary_absence` |
| `address_detail` | `varchar(300)` | NOT NULL | Địa chỉ cư trú |
| `start_date` | `date` | NOT NULL | Ngày bắt đầu |
| `end_date` | `date` | | Ngày kết thúc / hết hạn (bắt buộc với tạm trú) |
| `status` | `varchar(20)` | NOT NULL DEFAULT `'active'` | `active`, `expired`, `cancelled` |
| `reason` | `text` | | Lý do đăng ký / tạm vắng |
| `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` | | | Chuẩn |

Index: `(resident_id, status)`, `(residence_type, end_date) WHERE status = 'active'`.

#### `population_changes` — Biến động nhân khẩu
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `resident_id` | `uuid` | NOT NULL, FK → `residents(id)` | Nhân khẩu |
| `household_id` | `uuid` | FK → `households(id)` | Hộ liên quan |
| `change_type` | `varchar(30)` | NOT NULL | `move_in`, `move_out`, `split_household`, `merge_household` (khai sinh / khai tử thuộc Nhóm E) |
| `effective_date` | `date` | NOT NULL | Ngày hiệu lực |
| `place` | `varchar(300)` | | Nơi chuyển đến từ / chuyển đi đến (bắt buộc với chuyển đến, chuyển đi) |
| `reference_no` | `varchar(100)` | | Số giấy tờ/quyết định liên quan |
| `note` | `text` | | Ghi chú |
| `created_at`, `created_by` | | | Audit |

---

### Nhóm E: Tư pháp – Hộ tịch

#### `civil_registrations` — Sổ hộ tịch
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `registration_type` | `varchar(30)` | NOT NULL | `birth` (khai sinh), `death` (khai tử), `marriage` (kết hôn), `marital_status` (xác nhận tình trạng hôn nhân), `parent_child` (nhận cha, mẹ, con), `guardianship` (giám hộ), `civil_status_change` (thay đổi, cải chính, bổ sung) |
| `registration_no` | `varchar(50)` | NOT NULL, UNIQUE theo loại (khi còn hiệu lực) | Số đăng ký |
| `book_no` | `varchar(50)` | | Quyển số |
| `registered_date` | `date` | NOT NULL | Ngày đăng ký (không ở tương lai) |
| `hamlet_id` | `uuid` | FK → `hamlets` | Đơn vị; mặc định theo người được đăng ký (khai sinh: theo mẹ, rồi cha) |
| `signer_name`, `signer_position` | `varchar(150)` | | Người ký, chức vụ |
| `details` | `jsonb` | NOT NULL | Thông tin riêng theo loại: nơi sinh; ngày/nơi/nguyên nhân chết; mục đích, tình trạng xác nhận, hạn hiệu lực (mặc định 6 tháng); nhận cha/mẹ; hình thức giám hộ; nội dung thay đổi, thông tin trước/sau, lý do |
| `note`, audit, `deleted_at` | | | |

#### `civil_registration_parties` — Người liên quan
Mỗi vai trò tối đa 1 người / đăng ký (`UNIQUE (registration_id, role)`). Vai trò: `child`, `father`, `mother`, `declarant`, `deceased`, `husband`, `wife`, `requester`, `parent`, `guardian`, `ward`, `subject`.
Cột: `resident_id` (liên kết nhân khẩu, nếu có), bản ghi thông tin tại thời điểm đăng ký (`full_name`, `date_of_birth`, `gender`, `personal_id`, `ethnicity_id`, `nationality`, `address`, `relationship`), và dữ liệu phục vụ hoàn tác khi xoá đăng ký: `previous_status`, `created_resident`.

Hiệu ứng lên dữ liệu dân cư (hoàn tác khi xoá đăng ký):
- Khai sinh tạo nhân khẩu mới nếu trẻ chưa có hồ sơ, gắn cha/mẹ.
- Khai tử chuyển nhân khẩu sang `deceased`, huỷ cư trú còn hiệu lực, rời hộ.
- Kết hôn cập nhật `marital_status`.
- Nhận cha, mẹ, con gắn cha/mẹ cho người con.

---

### Nhóm D: Tiếp nhận phản ánh, kiến nghị

#### `feedbacks` — Hồ sơ phản ánh, kiến nghị
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `code` | `varchar(30)` | NOT NULL, UNIQUE | Mã hồ sơ (vd `PA-2026-0001`) |
| `category_id` | `uuid` | NOT NULL, FK → `feedback_categories(id)` | Lĩnh vực |
| `hamlet_id` | `uuid` | FK → `hamlets(id)` | Thôn / khu vực liên quan |
| `title` | `varchar(300)` | NOT NULL | Tiêu đề ngắn |
| `content` | `text` | NOT NULL | Nội dung chi tiết |
| `citizen_name` | `varchar(200)` | NOT NULL | Họ tên người phản ánh |
| `citizen_phone` | `varchar(20)` | | Điện thoại liên hệ |
| `citizen_personal_id` | `varchar(12)` | | CCCD người phản ánh (không bắt buộc) |
| `citizen_address` | `varchar(300)` | | Địa chỉ người phản ánh |
| `channel` | `varchar(20)` | NOT NULL DEFAULT `'direct'` | `direct`, `phone`, `online`, `document` |
| `priority` | `varchar(20)` | NOT NULL DEFAULT `'normal'` | `low`, `normal`, `high`, `urgent` |
| `status` | `varchar(20)` | NOT NULL DEFAULT `'new'` | `new`, `assigned`, `in_progress`, `answered`, `closed`, `rejected` |
| `received_by` | `uuid` | NOT NULL, FK → `users(id)` | Cán bộ tiếp nhận |
| `assigned_department_id` | `uuid` | FK → `departments(id)` | Phòng ban được phân công |
| `assigned_user_id` | `uuid` | FK → `users(id)` | Công chức phụ trách |
| `due_at` | `timestamptz` | | Hạn xử lý |
| `answered_at` | `timestamptz` | | Thời điểm trả lời |
| `closed_at` | `timestamptz` | | Thời điểm đóng |
| `answer_content` | `text` | | Nội dung trả lời chính thức |
| `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` | | | Chuẩn |

Index: `(status, due_at) WHERE deleted_at IS NULL`, `(assigned_user_id, status) WHERE deleted_at IS NULL`, `(category_id)`, `(created_at DESC)`.

#### `feedback_histories` — Lịch sử xử lý phản ánh
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `feedback_id` | `uuid` | NOT NULL, FK → `feedbacks(id)` | Hồ sơ phản ánh |
| `actor_id` | `uuid` | NOT NULL, FK → `users(id)` | Người thao tác |
| `action` | `varchar(30)` | NOT NULL | `create`, `assign`, `start`, `comment`, `answer`, `close`, `reject`, `reopen` |
| `from_status` | `varchar(20)` | | Trạng thái trước |
| `to_status` | `varchar(20)` | | Trạng thái sau |
| `note` | `text` | | Nội dung xử lý / ghi chú |
| `created_at` | `timestamptz` | NOT NULL | Thời điểm |

#### `feedback_attachments` — Tệp đính kèm
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `feedback_id` | `uuid` | NOT NULL, FK → `feedbacks(id)` | Hồ sơ phản ánh |
| `history_id` | `uuid` | FK → `feedback_histories(id)` | Gắn với bước xử lý (nếu có) |
| `file_name` | `varchar(255)` | NOT NULL | Tên tệp gốc |
| `file_path` | `text` | NOT NULL | Đường dẫn lưu trữ |
| `mime_type` | `varchar(100)` | NOT NULL | Loại MIME |
| `file_size` | `bigint` | NOT NULL | Kích thước (byte) |
| `uploaded_by` | `uuid` | NOT NULL, FK → `users(id)` | Người tải lên |
| `created_at` | `timestamptz` | NOT NULL | Thời điểm tải |

---

## 4. Triển khai Schema (`backend/db/init.sql`)
`backend/db/init.sql` hiện có 26 bảng: Auth/RBAC/Audit/cấu hình hệ thống, danh mục dùng chung (đơn vị hành chính, dân tộc, tôn giáo, quan hệ, trường học, diện an sinh), Dân cư – Hộ gia đình – Cư trú – Biến động, Tư pháp – Hộ tịch; kèm dữ liệu seed cơ bản. Nhóm D (Phản ánh, kiến nghị) chưa được triển khai.
