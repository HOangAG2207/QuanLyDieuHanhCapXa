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
  - `git init -b main`.

## Đang làm
- Commit lần đầu: **chờ người dùng cung cấp `user.name` / `user.email` cho Git** (máy chưa cấu hình).

## Chưa kiểm chứng
- `docker compose up` chưa chạy thử (lệnh docker compose không chạy được trong sandbox - xem L-001).

## Việc tiếp theo (đề xuất - chờ người dùng xác nhận)
1. Chạy thử `docker compose up -d --build`, kiểm tra http://localhost:5173 và `/api/v1/health`.
2. Cơ chế chạy migration (goose CLI trong container riêng, hay nhúng goose vào backend khi khởi động?).
3. Phân tích nghiệp vụ & thiết kế CSDL giai đoạn 1 (`docs/`).
4. Module người dùng - phòng ban - phân quyền (đăng nhập JWT, RBAC).
5. Module dân cư - hộ gia đình - cư trú.
6. Module tiếp nhận phản ánh, kiến nghị.
