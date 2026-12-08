# Thiết kế Cơ sở dữ liệu (PostgreSQL 17)

## 1. Quy ước chung
- **Khoá chính**: `id uuid PRIMARY KEY` — giá trị **UUID v7** sinh ở tầng ứng dụng Go (`uuid.NewV7()`).
- **Thời gian**: mọi cột thời gian dùng `timestamptz`, lưu UTC (hiển thị `Asia/Ho_Chi_Minh` ở client).
- **Cột kiểm toán chuẩn**: `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`, `created_by uuid`, `updated_by uuid`.
- **Xoá mềm**: các bảng dữ liệu nghiệp vụ chính có `deleted_at timestamptz`; các ràng buộc `UNIQUE` trên dữ liệu xoá mềm dùng **partial unique index** (`WHERE deleted_at IS NULL`).
- **Migration**: quản lý bằng **goose** (chạy bằng container/CLI riêng), đặt tại `backend/db/migrations/YYYYMMDDHHMMSS_<name>.sql`.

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
- `relationship_types` (Quan hệ với chủ hộ): `id`, `code` (UNIQUE, vd `head`, `spouse`, `child`, `parent`...), `name`, `sort_order`, `is_active`.
- `feedback_categories` (Lĩnh vực phản ánh): `id`, `code` (UNIQUE, vd `infrastructure`, `environment`, `security`, `admin_procedure`...), `name`, `default_department_id` (FK → `departments`), `default_due_days` (int, vd 7 ngày), `is_active`.

---

### Nhóm C: Dân cư – Hộ gia đình – Cư trú

#### `residents` — Nhân khẩu
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `personal_id` | `varchar(12)` | UNIQUE (active, nullable), CHECK `^\d{12}$` | Số định danh cá nhân / CCCD |
| `full_name` | `varchar(200)` | NOT NULL | Họ và tên |
| `date_of_birth` | `date` | NOT NULL | Ngày sinh |
| `gender` | `varchar(10)` | NOT NULL, CHECK (`male`, `female`, `other`) | Giới tính |
| `ethnicity_id` | `uuid` | FK → `ethnicities(id)` | Dân tộc |
| `religion_id` | `uuid` | FK → `religions(id)` | Tôn giáo |
| `hometown` | `varchar(300)` | | Quê quán |
| `phone` | `varchar(20)` | | Điện thoại |
| `occupation` | `varchar(150)` | | Nghề nghiệp |
| `status` | `varchar(20)` | NOT NULL DEFAULT `'active'` | `active`, `deceased`, `moved_out` |
| `note` | `text` | | Ghi chú |
| `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` | | | Chuẩn |

Index: `(personal_id) WHERE deleted_at IS NULL`, `(full_name)`, `(status) WHERE deleted_at IS NULL`.

#### `households` — Hộ gia đình
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `uuid` | PK | UUID v7 |
| `household_code` | `varchar(50)` | NOT NULL, UNIQUE (active) | Mã hộ gia đình |
| `hamlet_id` | `uuid` | NOT NULL, FK → `hamlets(id)` | Thôn / tổ dân phố |
| `address_detail` | `varchar(300)` | NOT NULL | Địa chỉ chi tiết |
| `head_resident_id` | `uuid` | FK → `residents(id)` | Chủ hộ hiện tại |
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
| `change_type` | `varchar(30)` | NOT NULL | `birth`, `death`, `move_in`, `move_out`, `split_household`, `merge_household` |
| `effective_date` | `date` | NOT NULL | Ngày hiệu lực |
| `reference_no` | `varchar(100)` | | Số giấy tờ/quyết định liên quan |
| `note` | `text` | | Ghi chú |
| `created_at`, `created_by` | | | Audit |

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

## 4. Lộ trình Migration (goose)
Mỗi phân hệ đi kèm bộ migration riêng để dễ kiểm thử và rollback:
1. `00001_init_auth_rbac.sql`: `departments`, `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `refresh_tokens`, `audit_logs` + seed vai trò/quyền mặc định.
2. `00002_init_catalogs.sql`: `hamlets`, `ethnicities`, `religions`, `relationship_types`, `feedback_categories` + seed danh mục cơ bản (54 dân tộc, quan hệ chủ hộ phổ biến...).
3. `00003_init_residents.sql`: `residents`, `households`, `household_members`, `residences`, `population_changes`.
4. `00004_init_feedbacks.sql`: `feedbacks`, `feedback_histories`, `feedback_attachments`.
