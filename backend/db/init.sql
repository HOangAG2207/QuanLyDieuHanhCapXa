-- =============================================================================
-- Hệ thống quản lý điều hành cấp xã - Schema giai đoạn 1 (PostgreSQL 17)
-- Gồm 21 bảng:
--   A. Tổ chức, Người dùng & Phân quyền (8 bảng)
--   B. Danh mục dùng chung (5 bảng)
--   C. Dân cư - Hộ gia đình - Cư trú (5 bảng)
--   D. Tiếp nhận phản ánh, kiến nghị (3 bảng)
-- Script idempotent (IF NOT EXISTS / ON CONFLICT DO NOTHING), an toàn khi chạy lại.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- A. TỔ CHỨC, NGƯỜI DÙNG & PHÂN QUYỀN (RBAC + AUTH + AUDIT)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS departments (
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

CREATE UNIQUE INDEX IF NOT EXISTS uq_departments_code_active
    ON departments (code)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS users (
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

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_active
    ON users (username)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_active
    ON users (email)
    WHERE deleted_at IS NULL AND email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_department_id
    ON users (department_id)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS roles (
    id          uuid         PRIMARY KEY,
    code        varchar(50)  NOT NULL UNIQUE,
    name        varchar(150) NOT NULL,
    description text,
    is_system   boolean      NOT NULL DEFAULT false,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
    id          uuid         PRIMARY KEY,
    code        varchar(100) NOT NULL UNIQUE,
    resource    varchar(50)  NOT NULL,
    action      varchar(50)  NOT NULL,
    description text
);

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id       uuid NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    permission_id uuid NOT NULL REFERENCES permissions (id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS user_roles (
    user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role_id     uuid        NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    assigned_by uuid        REFERENCES users (id),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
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

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens (expires_at);

CREATE TABLE IF NOT EXISTS audit_logs (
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

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);

-- -----------------------------------------------------------------------------
-- B. DANH MỤC DÙNG CHUNG
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS hamlets (
    id           uuid         PRIMARY KEY,
    code         varchar(50)  NOT NULL,
    name         varchar(200) NOT NULL,
    leader_name  varchar(200),
    leader_phone varchar(20),
    sort_order   int          NOT NULL DEFAULT 0,
    is_active    boolean      NOT NULL DEFAULT true,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now(),
    created_by   uuid,
    updated_by   uuid,
    deleted_at   timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_hamlets_code_active
    ON hamlets (code)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS ethnicities (
    id        uuid         PRIMARY KEY,
    code      varchar(50)  NOT NULL UNIQUE,
    name      varchar(150) NOT NULL,
    is_active boolean      NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS religions (
    id        uuid         PRIMARY KEY,
    code      varchar(50)  NOT NULL UNIQUE,
    name      varchar(150) NOT NULL,
    is_active boolean      NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS relationship_types (
    id         uuid         PRIMARY KEY,
    code       varchar(50)  NOT NULL UNIQUE,
    name       varchar(150) NOT NULL,
    sort_order int          NOT NULL DEFAULT 0,
    is_active  boolean      NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS feedback_categories (
    id                    uuid         PRIMARY KEY,
    code                  varchar(50)  NOT NULL UNIQUE,
    name                  varchar(200) NOT NULL,
    default_department_id uuid         REFERENCES departments (id),
    default_due_days      int          NOT NULL DEFAULT 7,
    is_active             boolean      NOT NULL DEFAULT true
);

-- -----------------------------------------------------------------------------
-- C. DÂN CƯ - HỘ GIA ĐÌNH - CƯ TRÚ
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS residents (
    id            uuid         PRIMARY KEY,
    personal_id   varchar(12),
    full_name     varchar(200) NOT NULL,
    date_of_birth date         NOT NULL,
    gender        varchar(10)  NOT NULL CHECK (gender IN ('male', 'female', 'other')),
    ethnicity_id  uuid         REFERENCES ethnicities (id),
    religion_id   uuid         REFERENCES religions (id),
    hometown      varchar(300),
    phone         varchar(20),
    occupation    varchar(150),
    status        varchar(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deceased', 'moved_out')),
    note          text,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now(),
    created_by    uuid,
    updated_by    uuid,
    deleted_at    timestamptz,
    CONSTRAINT chk_residents_personal_id CHECK (personal_id IS NULL OR personal_id ~ '^[0-9]{12}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_residents_personal_id_active
    ON residents (personal_id)
    WHERE deleted_at IS NULL AND personal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_residents_full_name ON residents (full_name);
CREATE INDEX IF NOT EXISTS idx_residents_status_active ON residents (status) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS households (
    id               uuid         PRIMARY KEY,
    household_code   varchar(50)  NOT NULL,
    hamlet_id        uuid         NOT NULL REFERENCES hamlets (id),
    address_detail   varchar(300) NOT NULL,
    head_resident_id uuid         REFERENCES residents (id),
    status           varchar(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'dissolved')),
    note             text,
    created_at       timestamptz  NOT NULL DEFAULT now(),
    updated_at       timestamptz  NOT NULL DEFAULT now(),
    created_by       uuid,
    updated_by       uuid,
    deleted_at       timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_households_code_active
    ON households (household_code)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_households_hamlet_id ON households (hamlet_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS household_members (
    id              uuid        PRIMARY KEY,
    household_id    uuid        NOT NULL REFERENCES households (id),
    resident_id     uuid        NOT NULL REFERENCES residents (id),
    relationship_id uuid        NOT NULL REFERENCES relationship_types (id),
    joined_at       date        NOT NULL,
    left_at         date,
    is_current      boolean     NOT NULL DEFAULT true,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    created_by      uuid,
    updated_by      uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_household_members_resident_current
    ON household_members (resident_id)
    WHERE is_current = true;

CREATE INDEX IF NOT EXISTS idx_household_members_household_current
    ON household_members (household_id, is_current);

CREATE TABLE IF NOT EXISTS residences (
    id             uuid         PRIMARY KEY,
    resident_id    uuid         NOT NULL REFERENCES residents (id),
    household_id   uuid         REFERENCES households (id),
    hamlet_id      uuid         NOT NULL REFERENCES hamlets (id),
    residence_type varchar(20)  NOT NULL CHECK (residence_type IN ('permanent', 'temporary', 'temporary_absence')),
    address_detail varchar(300) NOT NULL,
    start_date     date         NOT NULL,
    end_date       date,
    status         varchar(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
    reason         text,
    created_at     timestamptz  NOT NULL DEFAULT now(),
    updated_at     timestamptz  NOT NULL DEFAULT now(),
    created_by     uuid,
    updated_by     uuid,
    deleted_at     timestamptz
);

CREATE INDEX IF NOT EXISTS idx_residences_resident_status ON residences (resident_id, status);
CREATE INDEX IF NOT EXISTS idx_residences_type_end_date ON residences (residence_type, end_date) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS population_changes (
    id             uuid         PRIMARY KEY,
    resident_id    uuid         NOT NULL REFERENCES residents (id),
    household_id   uuid         REFERENCES households (id),
    change_type    varchar(30)  NOT NULL CHECK (change_type IN ('birth', 'death', 'move_in', 'move_out', 'split_household', 'merge_household')),
    effective_date date         NOT NULL,
    reference_no   varchar(100),
    note           text,
    created_at     timestamptz  NOT NULL DEFAULT now(),
    created_by     uuid
);

CREATE INDEX IF NOT EXISTS idx_population_changes_resident_id ON population_changes (resident_id);
CREATE INDEX IF NOT EXISTS idx_population_changes_effective_date ON population_changes (effective_date DESC);

-- -----------------------------------------------------------------------------
-- D. TIẾP NHẬN PHẢN ÁNH, KIẾN NGHỊ CỦA NGƯỜI DÂN
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS feedbacks (
    id                     uuid         PRIMARY KEY,
    code                   varchar(30)  NOT NULL UNIQUE,
    category_id            uuid         NOT NULL REFERENCES feedback_categories (id),
    hamlet_id              uuid         REFERENCES hamlets (id),
    title                  varchar(300) NOT NULL,
    content                text         NOT NULL,
    citizen_name           varchar(200) NOT NULL,
    citizen_phone          varchar(20),
    citizen_personal_id    varchar(12),
    citizen_address        varchar(300),
    channel                varchar(20)  NOT NULL DEFAULT 'direct' CHECK (channel IN ('direct', 'phone', 'online', 'document')),
    priority               varchar(20)  NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status                 varchar(20)  NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'assigned', 'in_progress', 'answered', 'closed', 'rejected')),
    received_by            uuid         NOT NULL REFERENCES users (id),
    assigned_department_id uuid         REFERENCES departments (id),
    assigned_user_id       uuid         REFERENCES users (id),
    due_at                 timestamptz,
    answered_at            timestamptz,
    closed_at              timestamptz,
    answer_content         text,
    created_at             timestamptz  NOT NULL DEFAULT now(),
    updated_at             timestamptz  NOT NULL DEFAULT now(),
    created_by             uuid,
    updated_by             uuid,
    deleted_at             timestamptz
);

CREATE INDEX IF NOT EXISTS idx_feedbacks_status_due ON feedbacks (status, due_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_feedbacks_assigned_user ON feedbacks (assigned_user_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_feedbacks_category_id ON feedbacks (category_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_created_at ON feedbacks (created_at DESC);

CREATE TABLE IF NOT EXISTS feedback_histories (
    id          uuid        PRIMARY KEY,
    feedback_id uuid        NOT NULL REFERENCES feedbacks (id) ON DELETE CASCADE,
    actor_id    uuid        NOT NULL REFERENCES users (id),
    action      varchar(30) NOT NULL CHECK (action IN ('create', 'assign', 'start', 'comment', 'answer', 'close', 'reject', 'reopen')),
    from_status varchar(20),
    to_status   varchar(20),
    note        text,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedback_histories_feedback_id ON feedback_histories (feedback_id, created_at);

CREATE TABLE IF NOT EXISTS feedback_attachments (
    id          uuid         PRIMARY KEY,
    feedback_id uuid         NOT NULL REFERENCES feedbacks (id) ON DELETE CASCADE,
    history_id  uuid         REFERENCES feedback_histories (id) ON DELETE SET NULL,
    file_name   varchar(255) NOT NULL,
    file_path   text         NOT NULL,
    mime_type   varchar(100) NOT NULL,
    file_size   bigint       NOT NULL,
    uploaded_by uuid         NOT NULL REFERENCES users (id),
    created_at  timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedback_attachments_feedback_id ON feedback_attachments (feedback_id);

-- -----------------------------------------------------------------------------
-- E. DỮ LIỆU KHỞI TẠO (SEED CƠ BẢN)
-- -----------------------------------------------------------------------------

-- System roles
INSERT INTO roles (id, code, name, description, is_system) VALUES
    ('019b0000-0000-7000-8000-000000000001', 'admin',        'Quản trị hệ thống',         'Toàn quyền quản trị hệ thống', true),
    ('019b0000-0000-7000-8000-000000000002', 'leader',       'Lãnh đạo UBND xã',          'Xem báo cáo, duyệt và phân công xử lý phản ánh', true),
    ('019b0000-0000-7000-8000-000000000003', 'officer',      'Công chức chuyên môn',      'Quản lý dân cư, hộ gia đình, cư trú và xử lý phản ánh', true),
    ('019b0000-0000-7000-8000-000000000004', 'receptionist', 'Cán bộ tiếp dân / Một cửa', 'Tiếp nhận phản ánh kiến nghị và tra cứu cơ bản', true)
ON CONFLICT (code) DO NOTHING;

-- Core permissions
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
    ('019b0000-0001-7000-8000-000000000020', 'feedbacks:close',   'feedbacks',   'close',   'Đóng hoặc từ chối hồ sơ phản ánh, kiến nghị')
ON CONFLICT (code) DO NOTHING;

-- Role -> Permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code = 'admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'departments:read', 'users:read', 'roles:read', 'audit_logs:read',
    'catalogs:read', 'residents:read', 'households:read', 'residences:read',
    'feedbacks:read', 'feedbacks:assign', 'feedbacks:close'
) WHERE r.code = 'leader'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'departments:read', 'catalogs:read',
    'residents:read', 'residents:write',
    'households:read', 'households:write',
    'residences:read', 'residences:write',
    'feedbacks:read', 'feedbacks:process'
) WHERE r.code = 'officer'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'departments:read', 'catalogs:read',
    'residents:read', 'households:read',
    'feedbacks:read', 'feedbacks:create'
) WHERE r.code = 'receptionist'
ON CONFLICT DO NOTHING;

-- Basic catalogs: relationship types
INSERT INTO relationship_types (id, code, name, sort_order) VALUES
    ('019b0000-0002-7000-8000-000000000001', 'head',      'Chủ hộ',     1),
    ('019b0000-0002-7000-8000-000000000002', 'spouse',    'Vợ / Chồng', 2),
    ('019b0000-0002-7000-8000-000000000003', 'child',     'Con',        3),
    ('019b0000-0002-7000-8000-000000000004', 'parent',    'Cha / Mẹ',   4),
    ('019b0000-0002-7000-8000-000000000005', 'sibling',   'Anh / Chị / Em', 5),
    ('019b0000-0002-7000-8000-000000000006', 'grandchild','Cháu',       6),
    ('019b0000-0002-7000-8000-000000000007', 'other',     'Khác',       99)
ON CONFLICT (code) DO NOTHING;

-- Basic catalogs: common ethnicities (can be extended via UI/catalog)
INSERT INTO ethnicities (id, code, name) VALUES
    ('019b0000-0003-7000-8000-000000000001', 'kinh',  'Kinh'),
    ('019b0000-0003-7000-8000-000000000002', 'tay',   'Tày'),
    ('019b0000-0003-7000-8000-000000000003', 'thai',  'Thái'),
    ('019b0000-0003-7000-8000-000000000004', 'muong', 'Mường'),
    ('019b0000-0003-7000-8000-000000000005', 'khmer', 'Khmer'),
    ('019b0000-0003-7000-8000-000000000006', 'hoa',   'Hoa'),
    ('019b0000-0003-7000-8000-000000000007', 'nung',  'Nùng'),
    ('019b0000-0003-7000-8000-000000000008', 'hmong', 'H''Mông'),
    ('019b0000-0003-7000-8000-000000000009', 'dao',   'Dao'),
    ('019b0000-0003-7000-8000-000000000010', 'cham',  'Chăm')
ON CONFLICT (code) DO NOTHING;

-- Basic catalogs: common religions
INSERT INTO religions (id, code, name) VALUES
    ('019b0000-0004-7000-8000-000000000001', 'none',         'Không'),
    ('019b0000-0004-7000-8000-000000000002', 'buddhism',     'Phật giáo'),
    ('019b0000-0004-7000-8000-000000000003', 'catholicism',  'Công giáo'),
    ('019b0000-0004-7000-8000-000000000004', 'protestantism','Tin Lành'),
    ('019b0000-0004-7000-8000-000000000005', 'caodaism',     'Cao Đài'),
    ('019b0000-0004-7000-8000-000000000006', 'hoahao',       'Phật giáo Hoà Hảo'),
    ('019b0000-0004-7000-8000-000000000007', 'islam',        'Hồi giáo')
ON CONFLICT (code) DO NOTHING;

-- Basic catalogs: feedback categories
INSERT INTO feedback_categories (id, code, name, default_due_days) VALUES
    ('019b0000-0005-7000-8000-000000000001', 'infrastructure',  'Hạ tầng giao thông, điện, nước', 7),
    ('019b0000-0005-7000-8000-000000000002', 'environment',     'Vệ sinh môi trường',             5),
    ('019b0000-0005-7000-8000-000000000003', 'security',        'An ninh trật tự',                3),
    ('019b0000-0005-7000-8000-000000000004', 'admin_procedure', 'Thủ tục hành chính',             5),
    ('019b0000-0005-7000-8000-000000000005', 'social_welfare',  'Chính sách xã hội, y tế, giáo dục', 7),
    ('019b0000-0005-7000-8000-000000000006', 'other',           'Lĩnh vực khác',                  7)
ON CONFLICT (code) DO NOTHING;

COMMIT;
