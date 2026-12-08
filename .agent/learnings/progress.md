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
  - `npm run build` + `npm run lint` (oxlint) pass 0 lỗi/cảnh báo; rebuild Docker `backend` + `frontend` và kiểm thử E2E thành công `login` → `me` → `refresh` (xoay vòng token) → `logout` qua `http://localhost:5173`.

## Đang làm
- (trống)

## Việc tiếp theo (đề xuất - chờ người dùng xác nhận)
1. Triển khai quản lý **Phòng ban (`departments`) & Người dùng (`users`) & Vai trò (`roles`)** (backend + frontend).
2. Triển khai phân hệ 2: Dân cư – Hộ gia đình – Cư trú (kèm danh mục).
3. Triển khai phân hệ 3: Tiếp nhận phản ánh, kiến nghị.
