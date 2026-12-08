-- +goose Up
-- Auth, Departments, RBAC and Audit Logs (Phase 1 - Module 1)

CREATE TABLE departments (
    id          uuid         PRIMARY KEY,
    code        varchar(50)  NOT NULL,
    name        varchar(200) NOT NULL,
    description text,
    is_active   boolean      NOT NULL DEFAULT true,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    created_by  uuid,
    updated_by  uuid,
    deleted_at  timestamptz
);

CREATE UNIQUE INDEX uq_departments_code_active
    ON departments (code)
    WHERE deleted_at IS NULL;

CREATE TABLE users (
    id            uuid         PRIMARY KEY,
    username      varchar(100) NOT NULL,
    password_hash text         NOT NULL,
    full_name     varchar(200) NOT NULL,
    email         varchar(200),
    phone         varchar(20),
    position      varchar(150),
    department_id uuid         REFERENCES departments (id),
    is_active     boolean      NOT NULL DEFAULT true,
    last_login_at timestamptz,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now(),
    created_by    uuid,
    updated_by    uuid,
    deleted_at    timestamptz
);

CREATE UNIQUE INDEX uq_users_username_active
    ON users (username)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_users_email_active
    ON users (email)
    WHERE deleted_at IS NULL AND email IS NOT NULL;

CREATE INDEX idx_users_department_id
    ON users (department_id)
    WHERE deleted_at IS NULL;

CREATE TABLE roles (
    id          uuid         PRIMARY KEY,
    code        varchar(50)  NOT NULL UNIQUE,
    name        varchar(150) NOT NULL,
    description text,
    is_system   boolean      NOT NULL DEFAULT false,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
    id          uuid         PRIMARY KEY,
    code        varchar(100) NOT NULL UNIQUE,
    resource    varchar(50)  NOT NULL,
    action      varchar(50)  NOT NULL,
    description text
);

CREATE TABLE role_permissions (
    role_id       uuid NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    permission_id uuid NOT NULL REFERENCES permissions (id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE user_roles (
    user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role_id     uuid        NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    assigned_by uuid        REFERENCES users (id),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE refresh_tokens (
    id             uuid        PRIMARY KEY,
    user_id        uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash     char(64)    NOT NULL UNIQUE,
    user_agent     text,
    ip_address     inet,
    expires_at     timestamptz NOT NULL,
    revoked_at     timestamptz,
    replaced_by_id uuid        REFERENCES refresh_tokens (id),
    created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens (expires_at);

CREATE TABLE audit_logs (
    id            uuid         PRIMARY KEY,
    actor_id      uuid         REFERENCES users (id),
    action        varchar(50)  NOT NULL,
    resource_type varchar(100) NOT NULL,
    resource_id   uuid,
    old_data      jsonb,
    new_data      jsonb,
    ip_address    inet,
    created_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_actor_id ON audit_logs (actor_id);
CREATE INDEX idx_audit_logs_resource ON audit_logs (resource_type, resource_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at DESC);

-- Seed system roles
INSERT INTO roles (id, code, name, description, is_system) VALUES
    ('019b0000-0000-7000-8000-000000000001', 'admin',        'Quản trị hệ thống',       'Toàn quyền quản trị hệ thống', true),
    ('019b0000-0000-7000-8000-000000000002', 'leader',       'Lãnh đạo UBND xã',        'Xem báo cáo, duyệt và phân công xử lý phản ánh', true),
    ('019b0000-0000-7000-8000-000000000003', 'officer',      'Công chức chuyên môn',    'Quản lý dân cư, hộ gia đình, cư trú và xử lý phản ánh', true),
    ('019b0000-0000-7000-8000-000000000004', 'receptionist', 'Cán bộ tiếp dân / Một cửa', 'Tiếp nhận phản ánh kiến nghị và tra cứu cơ bản', true);

-- Seed core permissions
INSERT INTO permissions (id, code, resource, action, description) VALUES
    ('019b0000-0001-7000-8000-000000000001', 'departments:read',  'departments', 'read',    'Xem danh sách phòng ban'),
    ('019b0000-0001-7000-8000-000000000002', 'departments:write', 'departments', 'write',   'Thêm, sửa, vô hiệu hoá phòng ban'),
    ('019b0000-0001-7000-8000-000000000003', 'users:read',        'users',       'read',    'Xem danh sách người dùng'),
    ('019b0000-0001-7000-8000-000000000004', 'users:write',       'users',       'write',   'Tạo, sửa, khoá tài khoản người dùng'),
    ('019b0000-0001-7000-8000-000000000005', 'roles:read',        'roles',       'read',    'Xem vai trò và quyền'),
    ('019b0000-0001-7000-8000-000000000006', 'roles:write',       'roles',       'write',   'Quản lý vai trò và gán quyền'),
    ('019b0000-0001-7000-8000-000000000007', 'audit_logs:read',   'audit_logs',  'read',    'Xem nhật ký kiểm toán'),
    ('019b0000-0001-7000-8000-000000000008', 'catalogs:read',     'catalogs',    'read',    'Xem danh mục dùng chung'),
    ('019b0000-0001-7000-8000-000000000009', 'catalogs:write',    'catalogs',    'write',   'Quản lý danh mục dùng chung'),
    ('019b0000-0001-7000-8000-000000000010', 'residents:read',    'residents',   'read',    'Xem thông tin nhân khẩu'),
    ('019b0000-0001-7000-8000-000000000011', 'residents:write',   'residents',   'write',   'Thêm, sửa, xoá nhân khẩu'),
    ('019b0000-0001-7000-8000-000000000012', 'households:read',   'households',  'read',    'Xem thông tin hộ gia đình'),
    ('019b0000-0001-7000-8000-000000000013', 'households:write',  'households',  'write',   'Thêm, sửa, tách/nhập hộ gia đình'),
    ('019b0000-0001-7000-8000-000000000014', 'residences:read',   'residences',  'read',    'Xem thông tin cư trú'),
    ('019b0000-0001-7000-8000-000000000015', 'residences:write',  'residences',  'write',   'Đăng ký, cập nhật thường trú/tạm trú/tạm vắng'),
    ('019b0000-0001-7000-8000-000000000016', 'feedbacks:read',    'feedbacks',   'read',    'Xem phản ánh, kiến nghị'),
    ('019b0000-0001-7000-8000-000000000017', 'feedbacks:create',  'feedbacks',   'create',  'Tiếp nhận phản ánh, kiến nghị mới'),
    ('019b0000-0001-7000-8000-000000000018', 'feedbacks:assign',  'feedbacks',   'assign',  'Phân công xử lý phản ánh, kiến nghị'),
    ('019b0000-0001-7000-8000-000000000019', 'feedbacks:process', 'feedbacks',   'process', 'Xử lý và soạn trả lời phản ánh, kiến nghị'),
    ('019b0000-0001-7000-8000-000000000020', 'feedbacks:close',   'feedbacks',   'close',   'Đóng hoặc từ chối hồ sơ phản ánh, kiến nghị');

-- Assign all permissions to admin
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'admin';

-- Assign permissions to leader
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'departments:read', 'users:read', 'roles:read', 'audit_logs:read',
    'catalogs:read', 'residents:read', 'households:read', 'residences:read',
    'feedbacks:read', 'feedbacks:assign', 'feedbacks:close'
)
WHERE r.code = 'leader';

-- Assign permissions to officer
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'departments:read', 'catalogs:read',
    'residents:read', 'residents:write',
    'households:read', 'households:write',
    'residences:read', 'residences:write',
    'feedbacks:read', 'feedbacks:process'
)
WHERE r.code = 'officer';

-- Assign permissions to receptionist
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'departments:read', 'catalogs:read',
    'residents:read', 'households:read',
    'feedbacks:read', 'feedbacks:create'
)
WHERE r.code = 'receptionist';

-- +goose Down
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS refresh_tokens;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS role_permissions;
DROP TABLE IF EXISTS permissions;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS departments;
