# Nhật ký quyết định (Decision Log)

Mẫu:
```
## D-XXX: <Tiêu đề>  (YYYY-MM-DD)
- Bối cảnh:
- Quyết định:
- Lý do:
- Trạng thái: Đã chốt | Thay thế bởi D-YYY
```

## D-001: Tech stack  (2026-12-08)
- Quyết định: Backend Go + Gin; PostgreSQL; chạy bằng Docker; Frontend React + Vite + TypeScript + Tailwind CSS v4.
- Trạng thái: Đã chốt (người dùng chọn).

## D-002: Phân hệ giai đoạn 1  (2026-12-08)
- Quyết định ban đầu: Dân cư/hộ gia đình/cư trú; Đất đai; Người dùng - phòng ban - phân quyền; Tiếp nhận phản ánh kiến nghị.
- Trạng thái: Thay thế bởi D-014.

## D-003: Ngôn ngữ  (2026-12-08)
- Quyết định: Tài liệu & UI tiếng Việt; code, tên biến, commit tiếng Anh.
- Trạng thái: Đã chốt.

## D-004: Quy trình làm việc với AI agent  (2026-12-08)
- Quyết định: Xác nhận với người dùng trước mỗi công việc; cập nhật `.agent` sau mỗi công việc.
- Trạng thái: Đã chốt.

## D-005: Truy cập database  (2026-12-08)
- Quyết định: `pgx/v5` + `sqlc` (viết SQL thuần trong `db/queries`, sinh code Go type-safe).
- Trạng thái: Thay thế bởi D-018.

## D-006: Migration  (2026-12-08)
- Quyết định: `goose` (thư mục `backend/db/migrations`, file SQL có `-- +goose Up` / `-- +goose Down`).
- Trạng thái: Thay thế bởi D-018.

## D-007: Kiến trúc backend  (2026-12-08)
- Quyết định: Clean Architecture theo kiểu **Hexagonal (Ports & Adapters)**:
  `internal/core/{domain, ports, services}` + `internal/adapters/{http, postgres}`.
- Chi tiết: xem `.agent/rules/backend-go.md`.
- Trạng thái: Đã chốt.

## D-008: Khoá chính  (2026-12-08)
- Quyết định: UUID v7 (sinh ở tầng ứng dụng, cột kiểu `uuid`).
- Trạng thái: Đã chốt.

## D-009: Xác thực  (2026-12-08)
- Quyết định: JWT access token (ngắn hạn) + refresh token lưu DB (có thể thu hồi, xoay vòng).
- Trạng thái: Đã chốt.

## D-010: Frontend libs  (2026-12-08)
- Quyết định: React Router + TanStack Query + React Hook Form + Zod + Zustand; UI tự viết bằng Tailwind v4 (KHÔNG dùng shadcn/ui).
- Package manager: **npm**.
- Trạng thái: Đã chốt.

## D-011: Mô hình triển khai  (2026-12-08)
- Quyết định: Single-tenant (mỗi xã một hệ thống), thiết kế để có thể mở rộng sau.
- Trạng thái: Đã chốt.

## D-012: Quản lý mã nguồn  (2026-12-08)
- Quyết định: Dùng Git, khởi tạo repo và commit lần đầu khi dựng khung dự án.
- Trạng thái: Đã chốt.

## D-013: Phiên bản  (2026-12-08)
- Quyết định: Bản ổn định mới nhất: Go (máy dev đang có go1.27.4), PostgreSQL 17, Node 24 LTS (máy dev: v24.22.3).
- Trạng thái: Đã chốt.

## D-014: Bỏ phân hệ đất đai  (2026-12-08)
- Quyết định: Giai đoạn 1 gồm 3 phân hệ: Dân cư/hộ gia đình/cư trú; Người dùng - phòng ban - phân quyền; Tiếp nhận phản ánh kiến nghị.
  Không làm đất đai, dùng image PostgreSQL thường (không PostGIS).
- Trạng thái: Thay thế bởi D-019.

## D-015: Go module path  (2026-12-08)
- Quyết định: `github.com/HOangAG2207/QuanLyDieuHanhCapXa` (giữ đúng chữ hoa "HO" theo yêu cầu người dùng).
- Ghi chú: module path phân biệt hoa/thường; cách đổi nhanh xem `lessons.md` L-002.
- Trạng thái: Đã chốt.

## D-016: Phiên bản thư viện khi khởi tạo  (2026-12-08)
- Backend: Gin v1.12.0, pgx v5.13.0.
- Frontend: Vite 8, React 19, TypeScript 7, Tailwind 4.3, React Router 8 (import từ `react-router`),
  TanStack Query 5, Zustand 5, React Hook Form 7, Zod 4, linter **oxlint** (mặc định của create-vite).
- Triển khai frontend: build tĩnh, phục vụ bằng nginx, nginx proxy `/api` → `backend:8080`.
  Dev: Vite proxy `/api` → `http://localhost:8080` (đổi bằng `VITE_API_PROXY_TARGET`).
- Trạng thái: Đã chốt.

## D-017: Cách chạy migration goose  (2026-12-08)
- Quyết định: Chạy `goose` bằng container/CLI riêng, tách biệt khỏi ứng dụng backend (không nhúng auto-migrate vào `cmd/api`).
- Lý do: Kiểm soát rõ thời điểm thay đổi schema, an toàn khi triển khai hoặc rollback.
- Trạng thái: Thay thế bởi D-018.

## D-018: Chuyển sang GORM và 1 file SQL thuần  (2026-12-08)
- Bối cảnh: Người dùng yêu cầu đơn giản hoá tầng DB và quản lý schema.
- Quyết định:
  - Dùng **GORM** (`gorm.io/gorm` + `gorm.io/driver/postgres`) trong `internal/adapters/postgres` (vẫn giữ Hexagonal: `core/*` không import GORM).
  - Bỏ `sqlc` và `goose` migration; quản lý toàn bộ schema + seed cơ bản trong 1 file SQL thuần [backend/db/init.sql](../../backend/db/init.sql) (idempotent `IF NOT EXISTS` / `ON CONFLICT DO NOTHING`, mount vào `/docker-entrypoint-initdb.d/init.sql`).
- Trạng thái: Đã chốt (người dùng chọn).

## D-019: Bỏ phân hệ phản ánh, kiến nghị và vai trò Cán bộ 1 cửa  (2026-12-08)
- Quyết định: Giai đoạn 1 tập trung vào 2 phân hệ: **Dân cư – Hộ gia đình – Cư trú** và **Người dùng – Phòng ban – Phân quyền** (3 vai trò hệ thống: `admin`, `leader`, `officer`; 17 bảng trong `backend/db/init.sql`). Bỏ hoàn toàn phân hệ phản ánh kiến nghị và vai trò `receptionist`.
- Trạng thái: Đã chốt (người dùng chọn).

## D-020: Đơn vị địa bàn đa cấp (3 cấp hiện tại, mở rộng N cấp) & Phân quyền theo đơn vị quản lý  (2026-12-09)
- Bối cảnh: Nâng cấp danh mục thôn/tổ dân phố phẳng sang mô hình địa bàn hành chính 3 cấp lớn và có thể mở rộng thêm cấp sau này, kèm phân quyền dữ liệu theo đơn vị quản lý.
- Quyết định:
  - Mở rộng bảng `hamlets` với `parent_id` (tự tham chiếu), `level smallint CHECK (level >= 1)` (mở rộng được N cấp; hiện tại dùng 3 cấp: `1` Tỉnh/TP, `2` Xã/Phường/Đặc khu, `3` Khóm/Ấp/Thôn/Tổ dân phố), `unit_type varchar(50)`.
  - Thêm cột `residents.hamlet_id` để gắn trực tiếp đơn vị địa bàn cho nhân khẩu; tạo bảng `user_hamlets` (nhiều-nhiều) cho phép gán nhiều đơn vị quản lý cho 1 tài khoản.
  - Middleware `AreaScope` dùng `WITH RECURSIVE` giải mã toàn bộ đơn vị được gán + đơn vị con cấp dưới; `admin` có `FullAccess`. Phạm vi chỉ áp dụng cho phân hệ **Dân cư** (Nhân khẩu, Hộ, Cư trú, Biến động, Đơn vị địa bàn) và **Dashboard thống kê**; không giới hạn phân hệ Tổ chức/Người dùng/Vai trò.
- Trạng thái: Đã chốt (người dùng chọn).

## D-021: Mô hình dữ liệu nhân khẩu mở rộng & tách Biến động khỏi Hộ tịch  (2026-12-09)
- Bối cảnh: Mục tiêu đầu tiên của hệ thống là quản lý nhân khẩu và các thông tin liên quan. Người dùng chọn đủ 4 nhóm: giấy tờ & liên hệ, học vấn, an sinh xã hội, nghĩa vụ & hôn nhân.
- Quyết định:
  - Thông tin 1–1 với nhân khẩu được lưu thành cột trên `residents`; các giá trị liệt kê có CHECK ràng buộc.
  - Diện chính sách là quan hệ 1–n theo thời gian: tách thành `resident_welfares`, tham chiếu danh mục `welfare_types` (`has_level` cho biết diện đó có cần ghi mức độ hay không).
  - Hộ nghèo/cận nghèo được ghi trên `households`, kèm năm rà soát.
  - Khai sinh/khai tử không còn là biến động dân cư mà chuyển sang phân hệ Tư pháp – Hộ tịch. `population_changes` chỉ còn 4 loại: chuyển đến, chuyển đi, tách hộ, nhập hộ. Ghi nhận chuyển đi/chuyển đến tự cập nhật trạng thái nhân khẩu, cư trú và hộ trong cùng một transaction.
  - Dashboard tạm thời đếm khai sinh/khai tử từ `residents`; khi có Bước 2 sẽ đếm từ `civil_registrations`.
- Trạng thái: Đã chốt (người dùng chọn).

## D-022: Thông báo lỗi nghiệp vụ cụ thể qua `domain.RuleError`  (2026-12-09)
- Bối cảnh: Trước đây lỗi chỉ trả mã chung chung (`VALIDATION_ERROR` hoặc `CONFLICT`) kèm thông báo mặc định, người dùng không biết sai ở đâu.
- Quyết định: Service dùng `domain.Invalid(msg)` hoặc `domain.Conflict(msg)` (có Unwrap về sentinel). `apperror.Map` giữ mã HTTP theo sentinel và dùng `Message` tiếng Việt làm thông báo. Repo dùng `withConflictMessage` cho lỗi unique (ví dụ: trùng CCCD, trùng mã hộ).
- Trạng thái: Đã áp dụng.

## D-023: Sổ hộ tịch dùng chung 1 bảng + người liên quan theo vai trò  (2026-12-09)
- Bối cảnh: Người dùng chọn đủ các loại việc hộ tịch: khai sinh, khai tử, kết hôn, xác nhận tình trạng hôn nhân, nhận cha mẹ con, giám hộ, thay đổi/cải chính.
- Quyết định:
  - Một bảng `civil_registrations`, phân loại bằng `registration_type`. Các trường riêng của từng loại lưu trong `details` JSONB, map với struct có kiểu `domain.CivilDetails`; service chỉ giữ lại các trường thuộc đúng loại.
  - Người liên quan lưu ở `civil_registration_parties`, mỗi vai trò tối đa 1 người (vai trò hợp lệ theo từng loại khai báo tại `domain.CivilPartyRules`). Thông tin cá nhân là bản ghi tại thời điểm đăng ký; `resident_id` liên kết nhân khẩu nếu có, khi đó ngày sinh và giới tính luôn lấy từ hồ sơ nhân khẩu.
  - Hiệu ứng lên hồ sơ nhân khẩu được áp dụng trong cùng transaction khi tạo. Trạng thái cũ lưu ở `previous_status` và `created_resident` để hoàn tác khi xoá. Khi sửa thì không đổi được loại việc và nhân khẩu liên kết (muốn đổi phải xoá rồi đăng ký lại).
  - Xoá khai tử chỉ khôi phục trạng thái nhân khẩu, không khôi phục cư trú và thành viên hộ: cán bộ đăng ký lại nếu cần.
  - Số đăng ký là duy nhất trong từng loại việc (`uq_civil_registrations_no_active`).
- Trạng thái: Đã áp dụng.

---

## Câu hỏi mở (cần người dùng chốt)
- (hiện không có)

## D-024: Frontend nhân khẩu tách thành module `features/population`  (2026-12-09)
- **Bối cảnh:** `features/residents` vừa chứa danh mục vừa chứa nghiệp vụ nhân khẩu, mỗi màn hình là một tab lớn dùng react-hook-form/zod, trong khi mô hình dữ liệu đã mở rộng nhiều (D-021).
- **Quyết định:**
  - Nghiệp vụ Cư dân – Hộ gia đình chuyển sang `features/population`, với form controlled và kiểm tra hợp lệ do backend đảm nhận (RuleError, D-022).
  - Nhân khẩu có trang chi tiết riêng `/residents/:id` thay cho modal.
  - `features/residents` chỉ giữ danh mục (thôn, dân tộc, tôn giáo, trường) vì nhiều nơi khác đang import.
- **Hệ quả:** mọi mutation trong population đều làm mới các key `residents`, `households`, `residences`, `population-changes`, `civil-registrations` và dashboard, để các màn hình luôn khớp nhau khi một nghiệp vụ có hiệu ứng chéo.

## D-025: Người liên quan hộ tịch: chọn nhân khẩu hoặc nhập tay; người đi khai được trùng một bên  (2026-12-09)
- **Bối cảnh:** sổ hộ tịch ghi cả người không có hồ sơ trên địa bàn (cha/mẹ ở nơi khác, người đi khai hộ). Mặt khác, rất thường gặp trường hợp cha đi khai sinh cho con.
- **Quyết định:**
  - Mỗi người liên quan có 2 chế độ:
    - Liên kết nhân khẩu: frontend chỉ gửi `resident_id`, backend tự điền thông tin của người đó.
    - Nhập tay.
  - Người đi đăng ký (`declarant`) được trùng với bên khác, nhưng không được là chính người được khai sinh hay người chết. Các vai trò khác vẫn phải là những người khác nhau.
  - Khai sinh cho trẻ chưa có hồ sơ mà không chọn đơn vị: lấy đơn vị theo mẹ, nếu không có thì theo cha.
- **Hệ quả:** form khoá liên kết của người con khi hồ sơ được tạo từ chính đăng ký khai sinh (`created_resident`). Muốn đổi thì xoá đăng ký rồi đăng ký lại.

## D-026: Chỉ vai trò superAdmin không xoá được  (2026-12-09)
- **Bối cảnh:** trước đây mọi vai trò hệ thống (`is_system`: superAdmin, leader, officer) đều bị chặn xoá. Người dùng yêu cầu chỉ giữ cố định vai trò quản trị tổng.
- **Quyết định:**
  - `roleService.Delete` chỉ chặn `code = superAdmin`. Các vai trò khác, kể cả leader và officer, xoá được như vai trò tuỳ biến.
  - superAdmin vẫn không sửa được (như cũ).
  - Frontend (RoleTab) cho chọn và xoá mọi vai trò trừ superAdmin. Hộp xác nhận xoá cảnh báo rằng các tài khoản đang được gán vai trò sẽ mất quyền.
- **Hệ quả:** xoá vai trò là xoá cứng, kéo theo xoá `user_roles` và `role_permissions` (ON DELETE CASCADE). Nếu chạy lại `init.sql`, leader và officer sẽ được tạo lại cùng quyền mặc định.

## D-027: "Quan hệ với chủ hộ" là danh mục chung quản lý được  (2026-12-09)
- Bảng `relationship_types` có CRUD riêng, quyền `relationship_types:*`, menu trong Danh mục chung.
- Mã `head` (chủ hộ) và `other` (gán khi đổi chủ hộ) là quan hệ hệ thống: không xoá, không đổi mã, không ngừng dùng; chỉ đổi tên/thứ tự.
- Quan hệ đã gán cho thành viên hộ (kể cả lịch sử) không xoá được, chỉ ngừng sử dụng.
- API GET vẫn mở cho `households:read`/`residents:read` để form thêm thành viên dùng được; bỏ `areas:read` vì không cần.

## D-028: Trang Đơn vị hành chính theo mô hình "chọn xã → khóm/ấp"  (2026-12-09)
- Thiết kế cho cả tỉnh (~100 xã, ~2.000 khóm/ấp): chỉ tải danh sách xã; khóm/ấp tải theo xã, phân trang ở server.
- Danh mục chung chỉ hiển thị dữ liệu danh mục (số đơn vị con), không thống kê hộ/nhân khẩu (theo yêu cầu người dùng).
- Không còn chọn "cấp" bằng tay khi thêm: cấp và đơn vị cấp trên lấy theo vị trí thêm.
- Phạm vi một phần: tài khoản được giao một số khóm/ấp (không giao cả phường) vẫn thấy phường và tỉnh làm khung tham chiếu (`/hamlets?with_ancestors=true`, `in_scope=false`, chỉ xem); `child_count` chỉ đếm đơn vị trong phạm vi; sửa khóm giữ nguyên cấp trên không cần cấp trên nằm trong phạm vi, chuyển sang cấp trên khác thì cần.

## D-029: Trạng thái hoạt động trong Danh mục chung chỉ hiện với quản trị viên tổng  (2026-12-09)
- superAdmin: thấy cả mục ngừng hoạt động, cột/lọc/nhãn trạng thái và ô "Đang sử dụng" trong form.
- Người dùng khác: chỉ tải mục đang hoạt động, không có giao diện trạng thái; số đơn vị con chỉ đếm đơn vị đang hoạt động.
- Áp dụng: Đơn vị hành chính, Dân tộc, Tôn giáo, Cấp học, Loại hình trường, Diện an sinh, Quan hệ với chủ hộ. Helper `selectIsSuperAdmin` trong authStore.
- Chỉ ở giao diện: backend chưa chặn người dùng khác đổi is_active qua API.
