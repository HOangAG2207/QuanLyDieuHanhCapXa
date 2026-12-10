# Hướng dẫn cài đặt và chạy dự án (SETUP)

Tài liệu này hướng dẫn các bước cài đặt và khởi chạy **Hệ thống quản lý điều hành cấp xã** sau khi clone mã nguồn từ GitHub.

---

## 1. Yêu cầu hệ thống

### Chạy nhanh bằng Docker (Khuyến nghị)
- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (kèm Docker Compose v2)
- [Go 1.24+](https://go.dev/dl/) (dùng để chạy lệnh seed tài khoản quản trị & dữ liệu mẫu)

### Chạy phát triển cục bộ (Local Dev)
- [Go 1.24+](https://go.dev/dl/)
- [Node.js 22+](https://nodejs.org/) (kèm `npm`)
- [PostgreSQL 17](https://www.postgresql.org/) (hoặc chạy riêng service `postgres` bằng Docker)

---

## 2. Chạy nhanh bằng Docker Compose

### Bước 1: Clone mã nguồn
```bash
git clone https://github.com/HOangAG2207/QuanLyDieuHanhCapXa.git
cd QuanLyDieuHanhCapXa
```

### Bước 2: Tạo file cấu hình `.env`
**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

**Linux / macOS:**
```bash
cp .env.example .env
```

Mở file `.env` và kiểm tra/cập nhật các biến quan trọng (nhất là khi triển khai thực tế):
- `POSTGRES_PASSWORD`: mật khẩu PostgreSQL
- `DATABASE_URL`: đồng bộ mật khẩu với `POSTGRES_PASSWORD`
- `JWT_SECRET`: chuỗi bí mật ngẫu nhiên (tối thiểu 32 ký tự)
- `ADMIN_USERNAME` / `ADMIN_PASSWORD`: tài khoản quản trị tổng khởi tạo ban đầu

### Bước 3: Khởi động các container (PostgreSQL, Backend, Frontend)
```bash
docker compose --env-file .env -f docker/docker-compose.yml up -d --build
```

> Khi khởi chạy lần đầu, PostgreSQL tự động nạp schema và danh mục mặc định từ `backend/db/init.sql`.

Kiểm tra trạng thái dịch vụ:
```bash
docker compose --env-file .env -f docker/docker-compose.yml ps
```

### Bước 4: Khởi tạo tài khoản quản trị & dữ liệu mẫu
Chạy từ thư mục `backend/`:

**Windows (PowerShell):**
```powershell
cd backend
$env:DATABASE_URL="postgres://qldh:change_me@localhost:5432/qldh_xa?sslmode=disable"
$env:ADMIN_USERNAME="superAdmin"
$env:ADMIN_PASSWORD="ChangeMe@123"

# Chỉ tạo tài khoản quản trị tổng:
go run ./cmd/seed

# Hoặc tạo tài khoản quản trị tổng + dữ liệu mẫu tỉnh An Giang:
go run ./cmd/seed -demo
```

**Linux / macOS:**
```bash
cd backend
export DATABASE_URL="postgres://qldh:change_me@localhost:5432/qldh_xa?sslmode=disable"
export ADMIN_USERNAME="superAdmin"
export ADMIN_PASSWORD="ChangeMe@123"

# Chỉ tạo tài khoản quản trị tổng:
go run ./cmd/seed

# Hoặc tạo tài khoản quản trị tổng + dữ liệu mẫu tỉnh An Giang:
go run ./cmd/seed -demo
```

> Nếu cần làm sạch và nạp lại bộ dữ liệu mẫu: chạy `go run ./cmd/seed -demo -reset-demo`.

### Bước 5: Truy cập hệ thống
- **Giao diện Web (Frontend):** http://localhost:5173
- **API Healthcheck (Backend):** http://localhost:8080/api/v1/health

---

## 3. Tài khoản mặc định (khi chạy seed `-demo`)

| Tài khoản | Mật khẩu | Vai trò | Ghi chú |
|---|---|---|---|
| `superAdmin` | `ChangeMe@123` | Quản trị tổng | Toàn quyền hệ thống (cấu hình trong `.env`) |
| `lanhdao` | `Demo@1234` | Lãnh đạo UBND xã | Xem báo cáo, tra cứu dữ liệu |
| `congchuc` | `Demo@1234` | Công chức chuyên môn | Nhập liệu dân cư, hộ gia đình, cư trú, hộ tịch |

---

## 4. Chạy chế độ phát triển cục bộ (Local Dev)

Nếu muốn chỉnh sửa code và bật hot-reload cho Frontend/Backend:

1. **Khởi động PostgreSQL bằng Docker:**
   ```bash
   docker compose --env-file .env -f docker/docker-compose.yml up -d postgres
   ```

2. **Chạy Backend (Go + Gin) tại cổng `8080`:**
   ```powershell
   cd backend
   $env:DATABASE_URL="postgres://qldh:change_me@localhost:5432/qldh_xa?sslmode=disable"
   $env:JWT_SECRET="dev_secret_change_me_please_32chars"
   go run ./cmd/api
   ```

3. **Chạy Frontend (Vite Dev Server) tại cổng `5173`:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## 5. Các lệnh thường dùng

### Docker
```bash
# Xem log backend / frontend
docker compose --env-file .env -f docker/docker-compose.yml logs -f backend
docker compose --env-file .env -f docker/docker-compose.yml logs -f frontend

# Dừng hệ thống (giữ nguyên dữ liệu DB)
docker compose --env-file .env -f docker/docker-compose.yml down

# Khởi động lại
docker compose --env-file .env -f docker/docker-compose.yml up -d
```

### Kiểm thử & kiểm tra mã nguồn
```bash
# Backend unit tests
cd backend && go test ./...

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```
