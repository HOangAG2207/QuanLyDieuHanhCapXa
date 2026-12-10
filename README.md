# Hệ thống quản lý điều hành cấp xã

Phần mềm hỗ trợ UBND cấp xã (mô hình chính quyền địa phương 2 cấp) quản lý **dân cư – hộ gia đình – cư trú**, **tư pháp – hộ tịch**, **danh mục dùng chung** và **người dùng – phân quyền (RBAC)** theo phạm vi địa bàn quản lý.

## Tính năng chính
- **Danh mục chung**: Đơn vị hành chính 3 cấp (Tỉnh → Xã/Phường/Đặc khu → Khóm/Ấp/Thôn), Dân tộc, Tôn giáo, Trường học (cấp học & loại hình trường), Quan hệ với chủ hộ, Diện an sinh xã hội.
- **Tư pháp – Hộ tịch**: Quản lý Nhân khẩu gốc, Sổ hộ tịch (Khai sinh liên thông, Khai tử tự động đóng cư trú/hộ gia đình, Kết hôn, ...).
- **Cư trú – Hộ gia đình**: Quản lý Hộ gia đình & thành viên hộ, đăng ký Thường trú / Tạm trú / Tạm vắng, chọn địa bàn 3 cấp liên hoàn.
- **Quản trị & Bảo mật**: Phân quyền động RBAC theo ma trận nhóm quyền, phạm vi địa bàn theo tài khoản, xác thực JWT + Refresh Token HttpOnly Cookie + CAPTCHA, đồng bộ phân quyền & dữ liệu realtime qua SSE.

## Công nghệ sử dụng
| Thành phần | Công nghệ |
|---|---|
| Backend | Go + Gin, kiến trúc Hexagonal (Ports & Adapters), GORM |
| Database | PostgreSQL 17, khoá chính UUID v7 (`backend/db/init.sql`) |
| Frontend | React + Vite + TypeScript + Tailwind CSS v4, React Router, TanStack Query, Zustand, React Hook Form + Zod |
| Hạ tầng | Docker & Docker Compose (PostgreSQL, Backend, Nginx Frontend) |

## Cấu trúc thư mục
```text
├── backend/       # Go REST API (cmd/api, cmd/seed, internal/core, internal/adapters, db/init.sql)
├── frontend/      # React SPA (TypeScript + Tailwind v4)
├── docker/        # docker-compose.yml, backend.Dockerfile, frontend.Dockerfile, nginx.conf
├── storage/       # Ảnh nền đăng nhập và logo đơn vị
├── docs/          # Tài liệu nghiệp vụ, thiết kế CSDL
├── SETUP.md       # Hướng dẫn cài đặt và khởi chạy chi tiết
└── .env.example   # Biến môi trường mẫu
```

## Cài đặt & Khởi chạy
Xem hướng dẫn từng bước (Docker Compose, seed dữ liệu mẫu tỉnh An Giang và chế độ phát triển cục bộ) tại **[SETUP.md](SETUP.md)**.
