# Queries (sqlc)

- Mỗi module một file `<module>.sql`, mỗi query có comment `-- name: <Name> :one|:many|:exec`.
- Sinh code: `sqlc generate` (trong thư mục `backend/`) → `internal/adapters/postgres/sqlc`.
