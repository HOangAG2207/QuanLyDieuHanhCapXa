# Skills

Mỗi skill là một thư mục `skills/<ten-skill>/SKILL.md` (frontmatter `name`, `description`).
Chỉ tạo skill khi một quy trình đã lặp lại và ổn định (có xác nhận của người dùng).

Skill dự kiến trong tương lai:
- `add-backend-module` - thêm một phân hệ backend theo Hexagonal (domain → ports → services → postgres repo + sqlc query → http handler/dto → migration goose → wiring main.go).
- `add-frontend-feature` - thêm trang/feature frontend kết nối API.
- `db-migration` - tạo và chạy migration PostgreSQL trong Docker.
