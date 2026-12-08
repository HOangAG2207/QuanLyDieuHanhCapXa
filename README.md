# Hệ thống quản lý điều hành cấp xã

Phần mềm hỗ trợ UBND cấp xã quản lý dân cư - hộ gia đình - cư trú và người dùng - phòng ban - phân quyền.

## Công nghệ
- **Backend**: Go + Gin, kiến trúc Hexagonal (Ports & Adapters), GORM
- **Database**: PostgreSQL 17 (schema trong `backend/db/init.sql`)
- **Frontend**: React + Vite + TypeScript + Tailwind CSS v4, React Router, TanStack Query, Zustand, React Hook Form + Zod
- **Hạ tầng**: Docker Compose

## Cấu trúc
```
backend/    # Go API (cmd/api, internal/core, internal/adapters, db/init.sql)
frontend/   # React SPA
docker/     # docker-compose.yml, backend.Dockerfile, frontend.Dockerfile, nginx.conf
docs/       # tài liệu nghiệp vụ, kiến trúc
.agent/     # rules, workflows, learnings cho AI agent
```

## Chạy bằng Docker
```powershell
Copy-Item .env.example .env   # sửa mật khẩu trong .env
docker compose --env-file .env -f docker/docker-compose.yml up -d --build
```
- Frontend: http://localhost:5173
- API health: http://localhost:8080/api/v1/health

## Chạy khi phát triển
```powershell
# 1. Database
docker compose --env-file .env -f docker/docker-compose.yml up -d postgres

# 2. Backend
cd backend
$env:DATABASE_URL = "postgres://qldh:change_me@localhost:5432/qldh_xa?sslmode=disable"
go run ./cmd/api

# 3. Frontend (terminal khác) - /api được proxy sang http://localhost:8080
cd frontend
npm install
npm run dev
```

## Lệnh hữu ích
| Việc | Lệnh |
|---|---|
| Test backend | `cd backend; go test ./...` |
| Tạo tài khoản admin đầu tiên | `cd backend; $env:DATABASE_URL="..."; $env:ADMIN_PASSWORD="ChangeMe@123"; go run ./cmd/seed` |
| Seed thêm dữ liệu ảo (demo) | `cd backend; $env:DATABASE_URL="..."; go run ./cmd/seed -demo` |
| Nạp schema SQL vào Postgres (Docker) | `docker cp backend/db/init.sql quanlydieuhanhxa-postgres-1:/tmp/init.sql; docker compose --env-file .env -f docker/docker-compose.yml exec -T postgres psql -v ON_ERROR_STOP=1 -U qldh -d qldh_xa -f /tmp/init.sql` |
| Build frontend | `cd frontend; npm run build` |
| Lint frontend | `cd frontend; npm run lint` |
