# Tiến độ dự án

## Đã hoàn thành
- **2026-12-08** - Khởi tạo thư mục `.agent`: rules (tổng quan, quy ước làm việc, backend, frontend,
  database/nghiệp vụ), workflows (bắt đầu công việc, cập nhật bối cảnh), learnings.
- **2026-12-08** - Chốt các lựa chọn kỹ thuật D-005 → D-015 (pgx+sqlc, goose, Hexagonal, UUID v7, JWT+refresh,
  frontend libs + npm, single-tenant, Git, bỏ phân hệ đất đai, module path). Cập nhật rules tương ứng.
- **2026-12-08** - Dựng khung dự án:
  - `backend/`: Go module `github.com/HOangAG2207/QuanLyDieuHanhCapXa`, cấu trúc Hexagonal,
    `GET /api/v1/health` (ping DB qua port `DatabasePinger`), `pkg/response`, `sqlc.yaml`, `db/migrations`,
    `db/queries`, Dockerfile. `go vet`, `go build`, `go test` đều pass.
  - `frontend/`: Vite 8 + React 19 + TS 7 + Tailwind v4 (`@tailwindcss/vite`), React Router 8, TanStack Query 5,
    Zustand 5, RHF + Zod 4; layout chính (sidebar), trang Tổng quan gọi health, `lib/apiClient`, `stores/authStore`,
    Dockerfile (nginx, proxy `/api` → backend). `npm run build` + `npm run lint` (oxlint) pass.
  - Gốc: `docker-compose.yml` (postgres:17-alpine, backend, frontend), `.env.example`, `.gitignore`,
    `.gitattributes`, `README.md`, `docs/`.
  - `git init -b main`, cấu hình `user.name`/`user.email` cục bộ, thêm remote `origin` (`https://github.com/HOangAG2207/QuanLyDieuHanhCapXa.git`), commit lần đầu `0676d44 chore: initial project scaffold`.
- **2026-12-08** - Kiểm chứng Docker Compose & thiết kế giai đoạn 1:
  - Tạo `.env` từ `.env.example`, chạy `docker compose up -d --build` thành công (postgres:17-alpine healthy, backend, frontend).
  - Kiểm tra live `GET http://localhost:8080/api/v1/health` và `GET http://localhost:5173/api/v1/health` → `{"data":{"status":"up","database":"up"}}`; `http://localhost:5173/` → `200 OK`.
  - Chốt D-017: chạy migration `goose` bằng container/CLI riêng (không nhúng auto-migrate vào `cmd/api`).
  - Hoàn thành tài liệu thiết kế: `docs/01-domain-requirements.md`, `docs/02-database-design.md`, `docs/README.md` (commit `3b75cd0`).
- **2026-12-08** - Cài đặt `goose` migration container & migration đầu tiên:
  - Thêm `backend/Dockerfile.migrate` (`goose` v3.30.2) và service `migrate` (`profiles: ["tools"]`) vào `docker-compose.yml`.
  - Viết `backend/db/migrations/20261208000001_init_auth_rbac.sql` (8 bảng: `departments`, `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `refresh_tokens`, `audit_logs` + seed 4 vai trò hệ thống và 20 quyền cơ bản).
  - Kiểm thử `docker compose run --rm migrate up` → `down` → `up` → `status` đều pass.
- **2026-12-08** - Chuyển sang **GORM** + 1 file SQL thuần `backend/db/init.sql` (D-018):
  - Gỡ bỏ `sqlc`, `goose`, `backend/Dockerfile.migrate`, service `migrate` trong `docker-compose.yml`.
  - Tạo `backend/db/init.sql` (đủ 21 bảng giai đoạn 1 + seed vai trò, quyền và danh mục cơ bản), mount vào `/docker-entrypoint-initdb.d/init.sql`.
  - Nạp `init.sql` vào PostgreSQL đang chạy (xoá bảng `goose_db_version`), xác nhận đủ 21 bảng.
  - Chuyển `backend/internal/adapters/postgres/db.go` sang GORM (`gorm.io/gorm` v1.31.2 + `gorm.io/driver/postgres` v1.6.3); `go vet`, `go build`, `go test` pass.
  - Cập nhật rules, decisions, README, docs (commit `b0b1880`).
- **2026-12-08** - Hoàn thành backend **Module Auth & RBAC**:
  - Tầng `pkg/`: `pkg/password` (bcrypt), `pkg/jwt` (HS256 access token + opaque refresh token SHA-256 hash), `pkg/apperror` (map lỗi domain → HTTP).
  - Tầng `core/`: `domain/auth.go`, `ports/auth.go`, `services/auth_service.go` (`Login`, `Refresh` có rotation & reuse detection thu hồi toàn bộ phiên, `Logout`, `Me`) + unit tests.
  - Tầng `adapters/`: GORM models (`adapters/postgres/models/auth.go`) + `auth_repo.go`; Gin `middleware/auth.go`, `middleware/rbac.go` (`RequirePermission`), `handlers/auth_handler.go`, `dto/auth.go`.
  - Endpoints: `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
  - CLI `cmd/seed`: tạo tài khoản `admin` đầu tiên (đã chạy thử thành công trên PostgreSQL 17).
  - Toàn bộ `gofmt`, `go vet`, `go build`, `go test ./...` đều pass (commit `a05aee8`).
- **2026-12-08** - Hoàn thành frontend **Đăng nhập & tự động refresh token** + kiểm thử E2E Docker:
  - `stores/authStore.ts` (Zustand `persist` lưu session + `hasPermission`), `lib/apiClient.ts` (tự refresh khi 401 với single-flight lock).
  - UI components tự viết bằng Tailwind v4: `components/ui/Button.tsx`, `components/ui/Input.tsx`.
  - Feature auth: `features/auth/{types.ts, schemas.ts, api.ts, pages/LoginPage.tsx}` (React Hook Form + Zod v4 + TanStack Query).
  - `app/ProtectedRoute.tsx`, `app/router.tsx`, `app/layouts/MainLayout.tsx` (hiển thị cán bộ đang đăng nhập, nút Đăng xuất, ẩn/hiện menu theo quyền).
  - `npm run build` + `npm run lint` (oxlint) pass 0 lỗi/cảnh báo; rebuild Docker `backend` + `frontend` và kiểm thử E2E thành công `login` → `me` → `refresh` (xoay vòng token) → `logout` qua `http://localhost:5173` (commit `9258b2b`).
- **2026-12-08** - Gom các file Docker vào thư mục `docker/` (commit `fd518f7`):
  - `docker/docker-compose.yml`, `docker/backend.Dockerfile`, `docker/frontend.Dockerfile`, `docker/nginx.conf`.
  - Cập nhật `README.md` và `.agent/rules/00-project-overview.md`.
- **2026-12-08** - Hoàn thành backend **Phòng ban, Người dùng & Vai trò**:
  - `pkg/pagination` (`page`, `page_size`, `total`).
  - `core/`: `domain/org.go`, `ports/org.go`, `services/{department,user,role}_service.go` + unit tests (`department_service_test.go`, `user_service_test.go`).
  - `adapters/postgres/`: `audit_repo.go`, `department_repo.go`, `user_repo.go`, `role_repo.go`, `errors.go` (map Postgres `23505`/`23503` → lỗi domain).
  - `adapters/http/`: `dto/org.go`, `handlers/{department,user,role}_handler.go`, đăng ký route có `middleware.Auth` + `middleware.RequirePermission` cho `/api/v1/departments`, `/api/v1/users`, `/api/v1/roles` (commit `1412aae`).
- **2026-12-08** - Hoàn thành frontend **Quản lý Người dùng – Phòng ban – Phân quyền**:
  - Component UI dùng chung: `components/ui/Modal.tsx`, `components/ui/Pagination.tsx`.
  - Feature org: `features/org/{types.ts, schemas.ts, api.ts, components/DepartmentTab.tsx, components/UserTab.tsx, pages/OrgManagementPage.tsx}`.
  - Kích hoạt menu `Người dùng - Phân quyền` (`/users`) trong `MainLayout.tsx` & `router.tsx`.
  - `npm run build` + `npm run lint` (oxlint) pass 0 lỗi/cảnh báo; rebuild Docker từ `docker/docker-compose.yml` (commit `57205ce`).
- **2026-12-08** - Bỏ phân hệ Phản ánh kiến nghị & vai trò Cán bộ 1 cửa (D-019) và hoàn thành **Danh mục + Nhân khẩu** (Bước 2.1):
  - Dọn `backend/db/init.sql` (còn 17 bảng, 3 vai trò hệ thống `admin`/`leader`/`officer`, 15 quyền) và xoá 4 bảng phản ánh + role `receptionist` + quyền `feedbacks:*` trong PostgreSQL.
  - Backend: `domain/resident.go`, `ports/resident.go`, `services/{catalog,resident}_service.go` (+ `resident_service_test.go`), GORM `models/resident.go` + `{catalog,resident}_repo.go`, HTTP `dto/resident.go` + `handlers/{catalog,resident}_handler.go`, routes `/api/v1/hamlets`, `/api/v1/catalogs/{ethnicities,religions,relationship-types}`, `/api/v1/residents`.
  - Frontend: `features/residents/{types,schemas,api}.ts`, `components/{ResidentTab,HamletTab}.tsx`, `pages/ResidentsPage.tsx`; kích hoạt menu `/residents`, gỡ menu Phản ánh kiến nghị.
  - `gofmt`, `go vet`, `go build`, `go test ./...`, `npm run build`, `npm run lint` đều pass 0 lỗi (commit `7d4cab0`).
- **2026-12-08** - Hoàn thành **Bước 2.2 — Hộ gia đình, Thành viên hộ, Cư trú & Biến động** (toàn bộ phân hệ Dân cư giai đoạn 1):
  - Backend: `domain/household.go`, `ports/household.go`, `services/{household,residence}_service.go` (+ `residence_service_test.go`), GORM `models/household.go` + `{household,residence}_repo.go`, HTTP `dto/household.go` + `handlers/{household,residence}_handler.go`, routes `/api/v1/households` (+ `/members`), `/api/v1/residences`, `/api/v1/population-changes`.
  - Frontend: bổ sung `HouseholdTab.tsx` (kèm modal quản lý thành viên vào/rời hộ), `ResidenceTab.tsx`, `PopulationChangeTab.tsx` vào trang `/residents` (đủ 5 tab: Nhân khẩu, Hộ gia đình, Cư trú, Biến động, Thôn/Tổ dân phố); đã chuẩn hoá toàn diện hiển thị: dải 4 thẻ KPI tổng quan + thanh tab có icon/số đếm trên `ResidentsPage.tsx`, thanh tìm kiếm & lọc đồng bộ có icon kính lúp + nút Xoá lọc, cột STT, modal xem chi tiết hồ sơ nhân khẩu, và mở rộng các modal form sang `max-w-2xl`.
  - Kiểm chứng `gofmt`, `go vet`, `go build`, `go test ./...`, `npm run build`, `npm run lint` + rebuild Docker stack (commit `0270929`).
- **2026-12-08** - Hoàn thành **Dashboard thống kê tổng quan & Nhật ký hệ thống (`audit_logs`)**:
  - Backend: `domain/dashboard.go`, `ports/dashboard.go`, `services/dashboard_service.go`, `adapters/postgres/dashboard_repo.go`, `adapters/http/{dto/dashboard.go, handlers/dashboard_handler.go}` (`GET /api/v1/dashboard/stats`, `GET /api/v1/audit-logs` quyền `audit_logs:read`).
  - Frontend: thẻ KPI tổng quan trên `HomePage.tsx` (nhân khẩu, hộ, thôn, cán bộ, thường trú/tạm trú/tạm vắng, cảnh báo tạm trú sắp hết hạn 30 ngày) và trang `AuditLogsPage.tsx` (`/audit-logs`, lọc theo đối tượng/hành động, phân trang).
  - Kiểm chứng `go test ./...`, `npm run lint` (0 lỗi/0 cảnh báo), `npm run build`, rebuild Docker và push lên GitHub `origin/main` (commit `fa3e635`).
- **2026-12-08** - Bổ sung **Xem & đổi thông tin cá nhân + Đổi mật khẩu** và **Seed dữ liệu ảo (`-demo`)**:
  - Backend: `PUT /api/v1/auth/me` (tự cập nhật `full_name`, `email`, `phone`, `position`) và `PATCH /api/v1/auth/password` (kiểm tra mật khẩu cũ, đổi mật khẩu mới, thu hồi refresh token, ghi `audit_logs`) + unit tests.
  - Seed dữ liệu ảo: `backend/cmd/seed/demo.go` (`go run ./cmd/seed -demo`, idempotent): 3 phòng ban, 2 tài khoản mẫu (`lanhdao`/`congchuc`, MK `Demo@1234`), 4 thôn/tổ dân phố, 12 nhân khẩu giả, 4 hộ gia đình + 10 thành viên, 8 đăng ký cư trú (gồm 2 tạm trú sắp hết hạn trong 15 ngày tới và 1 tạm vắng), 4 biến động.
  - Frontend: tách riêng `ProfilePage.tsx` (`/profile` — chỉ Thông tin cá nhân) và `ChangePasswordModal.tsx` (popup form Đổi mật khẩu mở trực tiếp từ dropdown tài khoản); `MainLayout.tsx` có nút **ẩn/hiện sidebar trên thanh header** (desktop `>= lg`: trượt ẩn hoàn toàn `w-64` ↔ `w-0`, nhớ trạng thái `localStorage`; tablet nhỏ & điện thoại `< lg`: **drawer trượt từ trái** kèm lớp nền mờ), menu sidebar **gom nhóm nghiệp vụ** (Chung, Quản lý dân cư, Quản trị hệ thống) kèm icon SVG và **dropdown menu tài khoản** ở góc trên-phải.
  - Đã chạy seed demo trên PostgreSQL 17, `go test ./...` + `oxlint` (0 lỗi/0 cảnh báo) + `npm run build` pass, rebuild Docker và push lên GitHub (commit `16bd14f`).
- **2026-12-09** - Hoàn thiện giao diện đăng nhập & cấu hình thông tin:
  - Tạo `storage/image/default-login-bg.svg` (cùng cấp `frontend/`), mount `../storage:/app/storage` vào container `backend`, tăng `client_max_body_size 10m` trong `docker/nginx.conf`.
  - Thêm bảng `system_settings` vào `backend/db/init.sql` (nạp vào PostgreSQL đang chạy, tổng 18 bảng).
  - Backend: `GET /api/v1/settings/public`, `GET /api/v1/storage/image/:filename`, và API chỉ dành cho vai trò `admin` (`middleware.RequireRole("admin")`): `PUT /api/v1/settings/branding`, `POST /api/v1/settings/login-background`, `POST /api/v1/settings/company-logo`.
  - Frontend: đưa cố định banner (`/default-login-bg.svg`), logo (`/aggdxcenter-logo.png`) và favicon (`/aggdxcenter-icon.ico`) vào `frontend/public/`; `LoginPage.tsx` dùng kính trong suốt mờ nhẹ (`bg-white/10 backdrop-blur-md`) bố cục 3 vùng, nút mắt ẩn/hiện mật khẩu tích hợp trong `components/ui/Input.tsx`, và **Captcha (Mã kiểm tra)** dot-matrix PNG xác thực phía backend (`GET /api/v1/auth/captcha`, gói `backend/pkg/captcha` thuần stdlib Go, TTL 5 phút, dùng 1 lần); trang `SettingsPage.tsx` (`/settings`) cho `admin` sửa thông tin chữ (tiêu đề, phụ đề, thông tin xã/phường, thông tin đơn vị phát triển).
- **2026-12-09** - Hoàn thành **Quản lý Vai trò & Phân quyền (RBAC)** đầy đủ + tách quyền chi tiết theo thao tác (30 quyền):
  - Database & Backend: mở rộng ma trận phân quyền lên **41 quyền chi tiết** khớp 1–1 với Sidebar (`areas:*`, `ethnicities:*`, `religions:*`, `residents:*`, `households:*`, `population_changes:read/create`, `residences:*`, `users:*`, `departments:*`, `roles:*`, `audit_logs:read`, `settings:update`), đã migrate live trên PostgreSQL đang chạy; bổ sung `middleware.RequireAnyPermission` cho các API đọc danh mục tham chiếu; mở rộng `RoleRepository`, `RoleService` (kèm `role_service_test.go`), `RoleHandler` (`GET /api/v1/permissions`, `POST/PUT/DELETE /api/v1/roles`) và áp quyền chi tiết trên toàn bộ `router.go`.
  - Frontend: thêm `RoleTab.tsx` (bảng danh sách vai trò, modal tạo/sửa/xem kèm ma trận quyền **gom 2 phân hệ lớn giống Sidebar** — *Quản lý dân cư* và *Quản trị hệ thống*, sắp xếp thứ tự Xem → Thêm → Sửa → Đặt lại MK → Xoá) vào `OrgManagementPage.tsx` (`/users`); kiểm tra quyền chi tiết theo từng nút trên cả 8 tab; chuẩn hoá nút thao tác bảng sang `ActionIconButton.tsx`, chuẩn hoá badge trạng thái/loại có màu phân biệt sang `components/ui/Badge.tsx`, nâng cỡ chữ bảng lên `15px` (header `13px`), tạo bộ chọn ngày 100% tiếng Việt `components/ui/DatePicker.tsx` (`dd/mm/yyyy`, chọn nhanh tháng/năm), bổ sung `components/ui/Select.tsx` & `Textarea.tsx` (tự tô đỏ dấu `*` bắt buộc và đồng bộ toàn bộ 7 modal form thêm/sửa), nâng cấp `components/ui/Pagination.tsx` (chọn số dòng `10 / 20 / 50 / 100` mặc định `10`, nút icon `<` / `>`), và xây dựng hệ thống **Toast notification** dùng chung (`stores/toastStore.ts` + `components/ui/ToastContainer.tsx` nền pastel theo trạng thái) thay toàn bộ thông báo lỗi/thành công nội tuyến và `window.alert` trên toàn ứng dụng.
- **2026-12-09** - Hoàn thành **Đơn vị địa bàn 3 cấp (mở rộng N cấp) & Phân quyền theo nhiều đơn vị quản lý (D-020)**:
  - Database: nâng cấp `hamlets` (`parent_id`, `level >= 1`, `unit_type`), thêm `residents.hamlet_id`, tạo bảng `user_hamlets` (tổng 19 bảng trong `backend/db/init.sql`), migrate live an toàn trên PostgreSQL đang chạy (giữ nguyên dữ liệu cũ, tạo Cấp 1 `Tỉnh An Giang` → Cấp 2 `Phường Long Xuyên` → Cấp 3 các thôn/tổ hiện có, backfill `residents.hamlet_id`, gán phạm vi mẫu cho `lanhdao` & `congchuc`).
  - Backend: thêm `domain.AreaScope`, `postgres.NewAreaScopeResolver` (`WITH RECURSIVE`), `middleware.AreaScope`; áp dụng lọc & chặn ngoài phạm vi (`403`) cho `hamlets`, `residents`, `households`, `residences`, `population_changes`, và `dashboard/stats` (`admin` xem toàn hệ thống); hỗ trợ gán nhiều `managed_hamlet_ids` trên `/api/v1/users` và trả về trong `/api/v1/auth/me`; bổ sung `catalog_service_test.go`.
  - Frontend: tách **Đơn vị địa bàn** (`/areas`), **Dân tộc** (`/catalogs/ethnicities`), **Tôn giáo** (`/catalogs/religions`) và **Trường học trong tỉnh** (`/catalogs/schools`, bảng `schools` + 4 quyền `schools:*` + đủ CRUD Backend/Frontend + 8 trường mẫu) vào nhóm **Danh mục chung** trên Sidebar; đổi nhóm nghiệp vụ thành **Tư pháp, Hộ tịch** gồm **Nhân khẩu** (`/residents`, 2 tab Nhân khẩu & Hộ gia đình, bỏ Biến động, giới tính radio Nam/Nữ, gom toàn bộ bộ lọc vào Modal gồm Đơn vị địa bàn, Giới tính, Khai sinh/tử và Độ tuổi từ–đến, modal xem chi tiết gom 4 nhóm Cá nhân/Hộ/Cư trú/Khai sinh-tử), **Cư trú** (`/residences`, 3 tab Thường trú / Tạm trú / Tạm vắng; chuẩn hoá Luật Cư trú + trạng thái Sắp hết hạn mốc 15 ngày), và **Khai sinh/tử** (`/vital-events`, 2 tab Khai sinh & Khai tử đủ Thêm/Sửa/Xoá, tự đồng bộ trạng thái `deceased`/`active`); đổi vai trò/tài khoản gốc sang `superAdmin` (*Quản trị tổng*, bảo vệ không sửa/xoá, chỉ `superAdmin` đổi mật khẩu `superAdmin`), bỏ Phòng ban & Chức vụ trên Người dùng, nâng cấp chọn đơn vị quản lý dạng cây thu gọn/mở rộng có tick cha chọn hết con (`AreaTreePicker.tsx`); đồng hồ realtime trên Header, logo vuông + đầu mục vàng dịu + đường nối dọc mờ + footer Hướng dẫn (`/guide`) cố định trên Sidebar; thay cột STT bằng checkbox xoá nhiều ẩn khi không có quyền xoá (`BulkDeleteBar.tsx` + `lib/bulkDelete.ts`); thêm `Cache-Control: no-cache` cho `index.html` trong `docker/nginx.conf`.
- **2026-12-09** - Làm lại **Cư dân – Hộ gia đình**, Bước 1/5: DB và Backend (D-021, D-022):
  - DB (`backend/db/init.sql`, 24 bảng):
    - Thêm 2 bảng mới: `welfare_types` (danh mục diện chính sách, có 7 bản ghi mẫu và 4 quyền `welfare_types:*`) và `resident_welfares`.
    - Mở rộng `residents` thêm 4 nhóm thông tin:
      - Giấy tờ & liên hệ: ngày/nơi cấp CCCD, nơi sinh, quốc tịch, email, nơi làm việc.
      - Học vấn: trình độ, chuyên môn, trường, lớp.
      - Nghĩa vụ & hôn nhân: hôn nhân, nghĩa vụ quân sự, Đảng viên, Đoàn viên.
      - An sinh: thẻ BHYT.
    - Thêm `households.poverty_status/poverty_year` để ghi hộ nghèo và cận nghèo.
    - `population_changes` chỉ còn 4 loại: chuyển đến, chuyển đi, tách hộ, nhập hộ; thêm cột `place`.
  - Backend:
    - Viết lại domain, service, repo và handler cho Nhân khẩu, Hộ, Cư trú; tách `PopulationChangeService` riêng; thêm CRUD diện chính sách.
    - Nghiệp vụ:
      - Không xoá hoặc chuyển đi chủ hộ khi hộ còn thành viên khác.
      - Chuyển đi thì tự huỷ cư trú, rời hộ và giải thể hộ nếu chỉ còn một người; chuyển đến thì kích hoạt lại nhân khẩu.
      - Kiểm tra cha/mẹ của nhân khẩu.
    - Thông báo lỗi tiếng Việt cụ thể qua `domain.RuleError`.
    - Thêm unit test cho các service.
  - Seed demo: thêm `cmd/seed/demo_profile.go` (hồ sơ mở rộng cho 32 nhân khẩu, 2 hộ nghèo/cận nghèo, 4 diện chính sách, 5 biến động); bỏ seed khai sinh/khai tử, việc này chuyển sang phân hệ Hộ tịch.
  - Đã xoá và tạo lại các bảng dân cư trên PostgreSQL local (có sự đồng ý của người dùng), chạy lại seed `-demo`, `go build/vet/test` đều pass và smoke-test API thành công.
  - Màn hình cũ ở Frontend (Nhân khẩu, Hộ, Cư trú, Khai sinh/tử) chưa khớp API mới; sẽ làm ở Bước 3.

- **2026-12-09** - Làm lại **Tư pháp – Hộ tịch**, Bước 2/5: Backend (D-023):
  - DB (`backend/db/init.sql`, 26 bảng):
    - Thêm 2 bảng: `civil_registrations` (số đăng ký, quyển số, ngày đăng ký, đơn vị địa bàn, người ký, `details` JSONB) và `civil_registration_parties` (người liên quan theo vai trò, liên kết nhân khẩu nếu có, kèm bản ghi thông tin tại thời điểm đăng ký).
    - Thêm 4 quyền `civil_registrations:*`: leader được xem, officer có đủ 4 quyền.
  - Backend: API `/api/v1/civil-registrations` (list/get/create/update/delete), lọc theo loại, đơn vị, nhân khẩu, khoảng ngày, tìm theo số đăng ký, họ tên hoặc CCCD. Có 7 loại việc:
    - Khai sinh: tạo nhân khẩu mới nếu trẻ chưa có hồ sơ; gắn cha mẹ vào hồ sơ.
    - Khai tử: chuyển nhân khẩu sang đã mất, huỷ cư trú, rời hộ; không cho khai tử chủ hộ khi hộ còn thành viên khác.
    - Kết hôn: kiểm tra tuổi kết hôn (nam ≥ 20, nữ ≥ 18) và người đang có vợ/chồng; cập nhật tình trạng hôn nhân.
    - Xác nhận tình trạng hôn nhân: hiệu lực mặc định 6 tháng.
    - Nhận cha, mẹ, con: gắn cha/mẹ vào hồ sơ người con.
    - Giám hộ: người giám hộ phải ≥ 18 tuổi.
    - Thay đổi, cải chính, bổ sung hộ tịch.
  - Xoá đăng ký sẽ hoàn tác hiệu ứng: khôi phục trạng thái và tình trạng hôn nhân trước đó, gỡ cha/mẹ; xoá luôn nhân khẩu do khai sinh tạo ra nếu nhân khẩu đó chưa phát sinh dữ liệu khác.
  - Tách `releaseResident` (`postgres/resident_release.go`) dùng chung cho chuyển đi và khai tử.
  - Dashboard: số khai sinh/khai tử trong năm nay đếm từ sổ hộ tịch.
  - Seed demo (`cmd/seed/demo_civil.go`): 15 đăng ký (5 khai sinh, 4 khai tử, 2 kết hôn và 1 cho mỗi loại còn lại), gắn cha mẹ cho trẻ. Phần seed này làm sớm (dự kiến ở Bước 5) để có dữ liệu kiểm thử.
  - Đã nạp schema và seed vào PostgreSQL local; `go build/vet/test` đều pass (`civil_registration_service_test.go`); đã smoke-test đủ các luồng qua API.
- **2026-12-09** - Làm lại **Cư dân – Hộ gia đình**, Bước 3/5: Frontend (D-024):
  - Module mới `frontend/src/features/population/` gồm `types`, `labels`, `api` và các component dùng chung (PageHeader, ListToolbar, Section, ResidentPicker tìm kiếm nhân khẩu bất đồng bộ).
  - Nhân khẩu:
    - Danh sách có bộ lọc nâng cao (thôn, trạng thái, giới tính, học vấn, hôn nhân, nghĩa vụ quân sự, diện an sinh, đảng viên, đoàn viên, độ tuổi) và xoá hàng loạt.
    - Trang chi tiết `/residents/:id` có 5 tab: Cá nhân; Học vấn & Nghĩa vụ; An sinh (thêm/sửa/xoá); Hộ & Cư trú; Lịch sử biến động (gồm cả sổ hộ tịch).
  - Hộ gia đình: lọc theo diện nghèo; modal chi tiết có thành viên hiện tại và đã rời, thêm/bớt thành viên kèm ngày rời; mở trực tiếp bằng `?open=<id>`.
  - Cư trú: chia tab theo loại, cảnh báo sắp hết hạn trong 15 ngày, kiểm tra tạm trú từ 30 ngày đến 2 năm.
  - Màn hình mới **Biến động dân cư** `/population-changes`: form chọn loại bằng thẻ, có gợi ý hệ quả của từng loại.
  - Menu: gộp thành nhóm "Cư dân – Hộ gia đình" (Nhân khẩu, Hộ gia đình, Cư trú, Biến động dân cư); bỏ mục Khai sinh/tử cũ.
  - Router: đổi sang các trang mới, bỏ route `vital-events`.
  - SSE: thêm `civil_registrations` và `welfare_types`; biến động và cư trú làm mới thêm `households`.
  - Xoá màn hình cũ trong `features/residents` (các tab Resident/Household/Residence/PopulationChange/VitalEvent cùng 4 trang); `residents/` chỉ còn danh mục (thôn, dân tộc, tôn giáo, trường) và phần api, schemas, types liên quan.
  - `npm run build` và `npm run lint` đều sạch.

## Đang làm
- Làm lại 2 nhóm **Cư dân – Hộ gia đình** và **Tư pháp – Hộ tịch** theo 5 bước. Đã xong Bước 1, 2 và 3.

## Việc tiếp theo (đề xuất - chờ người dùng xác nhận)
- Bước 4: Frontend Hộ tịch (`features/civil-status/`), cập nhật menu, ma trận quyền và dashboard.
- Bước 5: Kiểm tra toàn bộ, bỏ màn hình Khai sinh/tử cũ, cập nhật `.agent`.
