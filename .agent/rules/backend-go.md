---
trigger: model_decision
description: Áp dụng khi viết hoặc sửa code backend Go/Gin trong thư mục backend/.
---

# Quy ước Backend (Go + Gin, Hexagonal / Ports & Adapters)

## Thư viện đã chốt
Gin, **GORM** (`gorm.io/gorm` + `gorm.io/driver/postgres`), JWT (access + refresh token lưu DB),
UUID v7 (`github.com/google/uuid`), `log/slog`, `go-playground/validator/v10` (qua Gin binding).

## Cấu trúc thư mục
```
backend/
├── cmd/api/main.go                 # composition root: đọc config, tạo DB, wire adapters -> services -> handlers
├── internal/
│   ├── config/                     # đọc ENV
│   ├── core/                       # KHÔNG import Gin, GORM
│   │   ├── domain/                 # entity, value object, lỗi nghiệp vụ (ErrNotFound...), quy tắc nghiệp vụ thuần
│   │   ├── ports/                  # interface: repository (driven) & service/use case (driving)
│   │   └── services/               # triển khai use case, chỉ phụ thuộc domain + ports
│   └── adapters/
│       ├── http/                   # driving adapter (Gin)
│       │   ├── router.go
│       │   ├── middleware/         # auth JWT, RBAC, logging, recovery, CORS, request id
│       │   ├── handlers/           # <module>_handler.go: bind/validate DTO -> gọi port service -> response
│       │   └── dto/                # request/response struct + mapper domain <-> DTO
│       └── postgres/               # driven adapter (GORM)
│           ├── db.go               # kết nối GORM + Ping/Close
│           ├── models/             # struct GORM (tag gorm:"...") + mapper <-> core/domain
│           ├── <module>_repo.go    # implement ports.<X>Repository
│           └── tx.go               # transaction helper
├── pkg/                            # tiện ích độc lập (response, pagination, apperror, jwt, password)
├── db/
│   └── init.sql                    # 1 file SQL thuần tạo toàn bộ bảng, index, seed cơ bản
├── Dockerfile
└── go.mod
```
Module giai đoạn 1: `auth`, `user`, `department`, `role` (+ permission), `catalog` (hamlets, ethnicities, religions, relationship_types), `resident`, `household`, `residence` (thường trú/tạm trú/tạm vắng), `audit`.

## Quy tắc phụ thuộc (bắt buộc)
- Chiều phụ thuộc: `adapters` → `core/ports` ← `core/services` → `core/domain`.
- `core/*` không được import `adapters`, Gin, GORM hay bất kỳ thư viện hạ tầng nào.
- Handler chỉ gọi interface trong `ports`, không gọi repository trực tiếp.
- Repository trả về entity `domain`, không trả model GORM ra ngoài adapter.
- Không dùng `db.AutoMigrate(...)` của GORM; schema quản lý tập trung trong `backend/db/init.sql`.
- Wiring (dependency injection thủ công) chỉ đặt ở `cmd/api/main.go`.
- Transaction: service gọi qua port (ví dụ `ports.TxManager.WithinTx(ctx, func(ctx) error)`).

## Quy ước API & code
- Prefix `/api/v1`; resource số nhiều kebab-case (`/api/v1/households`).
- JSON `snake_case`; thời gian RFC3339, lưu UTC, hiển thị Asia/Ho_Chi_Minh.
- Response thành công: `{ "data": ..., "meta": { "page", "page_size", "total" } }`.
- Response lỗi: `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`;
  map lỗi domain → HTTP status tại adapter http.
- Truyền `context.Context` xuyên suốt; không dùng biến toàn cục cho DB.
- Cấu hình chỉ qua ENV (`.env` cho dev, có `.env.example`, không commit secret).
- Lỗi: wrap `fmt.Errorf("...: %w", err)`; log có cấu trúc bằng `slog`, không log dữ liệu nhạy cảm.
- Mọi endpoint (trừ health, login, refresh) yêu cầu JWT + kiểm tra quyền.
- Ghi audit log cho thao tác thêm/sửa/xoá dữ liệu dân cư.

## Công cụ & lệnh
- Nạp schema SQL: `docker cp backend/db/init.sql quanlydieuhanhxa-postgres-1:/tmp/init.sql` rồi `docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U qldh -d qldh_xa -f /tmp/init.sql`.
- Test: `go test ./...` - service test bằng mock/fake của ports, table-driven.
- Chất lượng: `gofmt`, `go vet`.
