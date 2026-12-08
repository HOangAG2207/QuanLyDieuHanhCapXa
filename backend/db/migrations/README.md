# Migrations (goose)

- Tên file: `YYYYMMDDHHMMSS_<name>.sql`, tạo bằng: `goose -dir db/migrations create <name> sql`
- Mỗi file có `-- +goose Up` và `-- +goose Down`.
- Không sửa migration đã chạy ở môi trường dùng chung; tạo migration mới để thay đổi.
- Chạy: `goose -dir db/migrations postgres "$DATABASE_URL" up`
