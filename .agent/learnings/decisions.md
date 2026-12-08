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

---

## Câu hỏi mở (cần người dùng chốt)
- (hiện không có)
