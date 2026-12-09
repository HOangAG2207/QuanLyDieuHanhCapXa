# Bài học kinh nghiệm (Lessons Learned)

Ghi lại lỗi, khó khăn và cách xử lý để không lặp lại.

Mẫu:
```
## L-XXX: <Tiêu đề ngắn>  (YYYY-MM-DD)
- Vấn đề:
- Nguyên nhân:
- Cách xử lý:
- Áp dụng cho:
```

## Môi trường
- Máy phát triển: Windows, shell PowerShell 5.1 (không dùng `&&`, `||`; dùng `;` và kiểm tra `$LASTEXITCODE`).

- Công cụ có sẵn (2026-12-08): go1.27.4, Node v24.22.3, npm 11.19.1, Docker 29.4.2, Git 2.50.1.

## L-001: `docker compose` không nhận trong sandbox  (2026-12-08)
- Vấn đề: `docker compose version` báo `unknown command`; có cảnh báo không đọc được `~/.docker/config.json` (Access denied).
- Nguyên nhân (giả định): sandbox chặn đọc thư mục `~/.docker` nên không nạp được plugin compose.
- Cách xử lý: chạy lệnh docker compose ngoài sandbox (cần người dùng cho phép), hoặc người dùng tự chạy.
- Áp dụng cho: mọi lệnh docker/docker compose.

## L-002: Đổi Go module path khi dự án đã lớn  (2026-12-08)
- Cách làm (trong `backend/`):
  ```powershell
  go mod edit -module github.com/<new>/QuanLyDieuHanhCapXa
  Get-ChildItem -Recurse -Filter *.go | ForEach-Object {
    (Get-Content $_.FullName -Raw) -replace 'github.com/HOangAG2207/QuanLyDieuHanhCapXa', 'github.com/<new>/QuanLyDieuHanhCapXa' |
      Set-Content $_.FullName -NoNewline
  }
  go build ./... ; go vet ./...
  ```
- Kiểm tra thêm: `sqlc.yaml` / `Dockerfile` nếu có chứa module path.

## L-003: Lệnh cần mạng phải chạy ngoài sandbox  (2026-12-08)
- Vấn đề: `go get`, `go mod tidy` (khi thiếu module), `npm install`, `npx create-vite` lỗi `no such host` trong sandbox.
- Cách xử lý: chạy riêng lệnh tải thư viện ngoài sandbox; build/test/lint vẫn chạy trong sandbox (dùng cache).

## L-004: `go mod tidy` xoá dependency chưa được import  (2026-12-08)
- `github.com/google/uuid` bị tidy xoá vì chưa dùng; `sqlc.yaml` đã override `uuid` → `google/uuid`,
  nên khi viết module đầu tiên dùng UUID cần `go get github.com/google/uuid` lại (ngoài sandbox).

## L-005: create-vite v9 mặc định dùng oxlint (không phải ESLint)  (2026-12-08)
- `npm run lint` = `oxlint`, cấu hình ở `frontend/.oxlintrc.json`. TS 7 - đã thêm `"strict": true` tường minh.

## L-006: `c.SaveUploadedFile` của Gin v1.12.0 lỗi EPERM trên Docker bind mount  (2026-12-09)
- Vấn đề: `POST /api/v1/settings/login-background` trả 500 dù container user `app` ghi được vào `/app/storage/image`.
- Nguyên nhân: Gin v1.12.0 gọi `os.Chmod(dir, 0750)` bên trong `c.SaveUploadedFile`; thư mục bind mount từ Windows thuộc quyền `root`, user `app` (UID 1000) không được `chmod` nên thất bại.
- Cách xử lý: ghi file trực tiếp bằng `file.Open()` + `os.Create(dst)` + `io.Copy` thay vì `c.SaveUploadedFile`.
- Áp dụng cho: mọi endpoint upload file lưu vào Docker bind mount.

## L-007: Pipe file SQL tiếng Việt qua `Get-Content` trên PowerShell 5.1 gây lỗi font UTF-8  (2026-12-09)
- Vấn đề: Chạy `Get-Content file.sql | docker compose exec -T postgres psql ...` làm tiếng Việt trong DB bị vỡ mã (`thông` → `thÃ´ng`).
- Nguyên nhân: PowerShell 5.1 mặc định đọc/pipe bằng bảng mã ANSI (Windows-1252) thay vì UTF-8.
- Cách xử lý: Dùng `docker cp file.sql <container>:/tmp/file.sql` rồi chạy `psql -f /tmp/file.sql` trực tiếp trong container Linux để giữ nguyên byte UTF-8.
- Áp dụng cho: mọi thao tác nạp/migrate file SQL có dữ liệu tiếng Việt vào PostgreSQL trên Windows.

## L-008: Không gọi được API khi kiểm thử local vì đăng nhập có captcha  (2026-12-09)
- Vấn đề: `POST /auth/login` bắt buộc có `captcha_id` và `captcha_code`, nên không smoke-test API bằng curl được.
- Cách xử lý: Viết tạm một chương trình Go trong module (`cmd/_devtoken`; thư mục bắt đầu bằng `_` sẽ bị `./...` bỏ qua), dùng `pkg/jwt.NewManager(JWT_SECRET)` để tạo access token cho `superAdmin` với đủ quyền. Chạy xong thì xoá chương trình. Chỉ dùng với secret dev.
- Lưu ý: Trên Git Bash/Windows, chữ tiếng Việt truyền qua đối số curl bị lỗi mã hoá (`ễ` → `?`). Lỗi nằm ở phía client, không phải server; muốn test tiếng Việt thì gửi body từ file UTF-8 (`--data-binary @file.json`).
- Áp dụng cho: mọi lần smoke-test API ở môi trường local.

## L-009: Tiếng Việt trong tham số dòng lệnh `psql` trên Git Bash/Windows bị lỗi mã hoá  (2026-12-09)
- Vấn đề: `psql -c "... where full_name='Ngô Quang Huy'"` báo `invalid byte sequence for encoding "UTF8"`.
- Nguyên nhân: Git Bash truyền tham số cho chương trình Windows theo bảng mã ANSI, không phải UTF-8.
- Cách xử lý: Tra cứu theo khoá ASCII (id, số CCCD). Khi cần ghi tiếng Việt thì viết câu SQL vào file UTF-8 rồi chạy `psql -f file.sql`.
- Thêm: smoke-test có ghi dữ liệu vào DB demo (ví dụ khai tử rồi xoá) có thể để lại thay đổi không hoàn tác được (cư trú đã bị huỷ). Nên kiểm thử trên nhân khẩu tạo riêng cho bài test, hoặc khôi phục lại ngay sau khi test.
- Áp dụng cho: mọi thao tác kiểm thử hoặc sửa dữ liệu local trên Windows.

## L-010: Máy dev không có Python; dùng Node cho các script sửa file  (2026-12-09)
- **Hiện tượng:** chạy `python -` trong Git Bash báo `command not found`.
- **Cách xử lý:** dùng `node -` với heredoc. `fs.readFileSync`/`writeFileSync` giữ đúng UTF-8 tiếng Việt; perl `-0pi` cũng dùng được cho các thay thế ngắn.
- **Lưu ý:** khi smoke-test API, chỉ tạo rồi xoá dữ liệu thử do chính mình tạo, không xoá bản ghi seed. Lệnh đụng dữ liệu seed có thể bị chặn ở auto mode.
