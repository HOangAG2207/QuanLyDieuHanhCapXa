---
trigger: always_on
description: Tổng quan dự án Hệ thống quản lý điều hành cấp xã - tech stack, phân hệ, quy ước ngôn ngữ.
---

# Hệ thống quản lý điều hành cấp xã (QuanLyDieuHanhXa)

## Mục tiêu
Phần mềm hỗ trợ UBND cấp xã (mô hình chính quyền địa phương 2 cấp) quản lý dân cư - hộ gia đình - cư trú
và người dùng/phân quyền.

## Tech stack (đã chốt)
| Thành phần | Công nghệ |
|---|---|
| Backend | Go + Gin, REST API JSON, Hexagonal (Ports & Adapters), GORM |
| Database | PostgreSQL 17, khoá chính UUID v7, schema trong `backend/db/init.sql` |
| Xác thực | JWT access token + refresh token lưu DB |
| Hạ tầng | Docker + docker compose (backend, postgres, frontend); single-tenant (mỗi xã 1 hệ thống) |
| Frontend | React + Vite + TypeScript + Tailwind CSS v4, React Router, TanStack Query, Zustand, React Hook Form + Zod, npm |
| Mã nguồn | Git |

> Không tự ý thêm/đổi framework, ORM, thư viện lớn khi chưa hỏi người dùng.

## Phân hệ giai đoạn 1
1. **Dân cư - Hộ gia đình - Cư trú** (nhân khẩu, hộ, thường trú/tạm trú/tạm vắng, biến động, danh mục thôn/tổ dân phố).
2. **Người dùng, phòng ban, phân quyền** (RBAC: `admin`, `leader`, `officer`).

## Quy ước ngôn ngữ
- Tài liệu, mô tả, giao diện người dùng: **tiếng Việt**.
- Code, tên biến/hàm/bảng/cột, commit message: **tiếng Anh**.
- Comment trong code: tiếng Anh ngắn gọn; giải thích nghiệp vụ phức tạp có thể ghi tiếng Việt.

> Phân hệ đất đai (D-014) và phân hệ phản ánh, kiến nghị + vai trò cán bộ một cửa (D-019) đã được bỏ khỏi giai đoạn 1.

## Cấu trúc thư mục
```
QuanLyDieuHanhXa/
├── .agent/            # rules, workflows, skills, learnings cho AI agent
├── backend/           # Go + Gin - module github.com/HOangAG2207/QuanLyDieuHanhCapXa
├── frontend/          # React + Vite + TS + Tailwind v4 (nginx khi chạy docker)
├── storage/           # ảnh nền (storage/image/) & logo đơn vị phát triển (storage/company/), mount vào backend /app/storage
├── docker/            # docker-compose.yml, backend.Dockerfile, frontend.Dockerfile, nginx.conf
├── docs/              # tài liệu nghiệp vụ, kiến trúc
├── .env.example
└── README.md
```

## Trạng thái hiện tại
Xem `.agent/learnings/progress.md` (luôn đọc trước khi bắt đầu việc mới).
