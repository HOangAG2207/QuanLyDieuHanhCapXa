-- =============================================================================
-- Hệ thống quản lý điều hành cấp xã - Schema giai đoạn 1 (PostgreSQL 17)
-- Gồm 26 bảng:
--   A. Tổ chức, Người dùng & Phân quyền (10 bảng, gồm system_settings, user_hamlets)
--   B. Danh mục dùng chung (7 bảng, gồm hamlets đa cấp và trường học)
--   C. Cư dân - Hộ gia đình - Cư trú - Biến động (7 bảng, gồm welfare_types, resident_welfares)
--   E. Tư pháp - Hộ tịch (2 bảng: civil_registrations, civil_registration_parties)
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

CREATE TABLE IF NOT EXISTS system_settings (
    key        varchar(100) PRIMARY KEY,
    value      text         NOT NULL,
    updated_at timestamptz  NOT NULL DEFAULT now(),
    updated_by uuid         REFERENCES users (id)
);

-- -----------------------------------------------------------------------------
-- B. DANH MỤC DÙNG CHUNG
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS hamlets (
    id           uuid         PRIMARY KEY,
    parent_id    uuid         REFERENCES hamlets (id),
    level        smallint     NOT NULL DEFAULT 3 CHECK (level >= 1),
    unit_type    varchar(50)  NOT NULL DEFAULT 'hamlet',
    code         varchar(50)  NOT NULL,
    name         varchar(200) NOT NULL,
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

CREATE INDEX IF NOT EXISTS idx_hamlets_parent_id
    ON hamlets (parent_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_hamlets_level
    ON hamlets (level)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS user_hamlets (
    user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    hamlet_id   uuid        NOT NULL REFERENCES hamlets (id) ON DELETE CASCADE,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    assigned_by uuid        REFERENCES users (id),
    PRIMARY KEY (user_id, hamlet_id)
);

CREATE INDEX IF NOT EXISTS idx_user_hamlets_hamlet_id
    ON user_hamlets (hamlet_id);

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

CREATE TABLE IF NOT EXISTS school_levels (
    id         uuid         PRIMARY KEY,
    code       varchar(50)  NOT NULL UNIQUE,
    name       varchar(150) NOT NULL,
    sort_order int          NOT NULL DEFAULT 0,
    is_active  boolean      NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS school_types (
    id         uuid         PRIMARY KEY,
    code       varchar(50)  NOT NULL UNIQUE,
    name       varchar(150) NOT NULL,
    sort_order int          NOT NULL DEFAULT 0,
    is_active  boolean      NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS schools (
    id             uuid         PRIMARY KEY,
    hamlet_id      uuid         REFERENCES hamlets (id),
    code           varchar(50)  NOT NULL,
    name           varchar(250) NOT NULL,
    school_level   varchar(50)  NOT NULL,
    school_type    varchar(50)  NOT NULL DEFAULT 'public',
    address_detail varchar(300),
    principal_name varchar(150),
    phone          varchar(20),
    email          varchar(150),
    is_active      boolean      NOT NULL DEFAULT true,
    note           text,
    created_at     timestamptz  NOT NULL DEFAULT now(),
    updated_at     timestamptz  NOT NULL DEFAULT now(),
    created_by     uuid         REFERENCES users (id),
    updated_by     uuid         REFERENCES users (id),
    deleted_at     timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_schools_code_active
    ON schools (code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_schools_hamlet_id ON schools (hamlet_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_schools_level ON schools (school_level) WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- C. CƯ DÂN - HỘ GIA ĐÌNH - CƯ TRÚ - BIẾN ĐỘNG
-- -----------------------------------------------------------------------------

-- Danh mục diện an sinh xã hội (người có công, khuyết tật, người cao tuổi, bảo trợ xã hội...)
CREATE TABLE IF NOT EXISTS welfare_types (
    id         uuid         PRIMARY KEY,
    code       varchar(50)  NOT NULL UNIQUE,
    name       varchar(150) NOT NULL,
    has_level  boolean      NOT NULL DEFAULT false, -- true: cần ghi mức độ (vd: khuyết tật nặng / đặc biệt nặng)
    sort_order int          NOT NULL DEFAULT 0,
    is_active  boolean      NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS residents (
    id                      uuid         PRIMARY KEY,
    hamlet_id               uuid         REFERENCES hamlets (id),

    -- Thông tin cơ bản
    full_name               varchar(200) NOT NULL,
    other_name              varchar(200),
    date_of_birth           date         NOT NULL,
    gender                  varchar(10)  NOT NULL CHECK (gender IN ('male', 'female')),
    ethnicity_id            uuid         REFERENCES ethnicities (id),
    religion_id             uuid         REFERENCES religions (id),
    nationality             varchar(100) NOT NULL DEFAULT 'Việt Nam',
    birth_place             varchar(300),
    hometown                varchar(300),
    father_resident_id      uuid         REFERENCES residents (id),
    mother_resident_id      uuid         REFERENCES residents (id),

    -- Giấy tờ & liên hệ
    personal_id             varchar(12),
    id_issued_date          date,
    id_issued_place         varchar(200),
    phone                   varchar(20),
    email                   varchar(200),
    occupation              varchar(150),
    workplace               varchar(300),

    -- Học vấn
    education_level         varchar(30)  CHECK (education_level IN ('none', 'primary', 'lower_secondary', 'upper_secondary', 'vocational', 'college', 'university', 'postgraduate')),
    qualification           varchar(150),
    school_id               uuid         REFERENCES schools (id),
    class_name              varchar(50),

    -- Nghĩa vụ & hôn nhân
    marital_status          varchar(20)  NOT NULL DEFAULT 'single' CHECK (marital_status IN ('single', 'married', 'divorced', 'widowed')),
    military_status         varchar(20)  CHECK (military_status IN ('not_applicable', 'registered', 'serving', 'completed', 'exempted', 'deferred')),
    is_party_member         boolean      NOT NULL DEFAULT false,
    party_joined_date       date,
    is_youth_union_member   boolean      NOT NULL DEFAULT false,
    youth_union_joined_date date,

    -- Bảo hiểm y tế
    health_insurance_no     varchar(20),
    health_insurance_expiry date,

    -- Trạng thái
    status                  varchar(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deceased', 'moved_out')),
    date_of_death           date,
    note                    text,

    created_at              timestamptz  NOT NULL DEFAULT now(),
    updated_at              timestamptz  NOT NULL DEFAULT now(),
    created_by              uuid,
    updated_by              uuid,
    deleted_at              timestamptz,
    CONSTRAINT chk_residents_personal_id CHECK (personal_id IS NULL OR personal_id ~ '^[0-9]{12}$'),
    CONSTRAINT chk_residents_not_own_parent CHECK (father_resident_id IS DISTINCT FROM id AND mother_resident_id IS DISTINCT FROM id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_residents_personal_id_active
    ON residents (personal_id)
    WHERE deleted_at IS NULL AND personal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_residents_full_name ON residents (full_name);
CREATE INDEX IF NOT EXISTS idx_residents_status_active ON residents (status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_residents_hamlet_id ON residents (hamlet_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_residents_date_of_birth ON residents (date_of_birth) WHERE deleted_at IS NULL;

-- Diện an sinh của từng nhân khẩu (1 người có thể thuộc nhiều diện)
CREATE TABLE IF NOT EXISTS resident_welfares (
    id              uuid         PRIMARY KEY,
    resident_id     uuid         NOT NULL REFERENCES residents (id),
    welfare_type_id uuid         NOT NULL REFERENCES welfare_types (id),
    level           varchar(100),
    decision_no     varchar(100),
    start_date      date         NOT NULL,
    end_date        date,
    note            text,
    created_at      timestamptz  NOT NULL DEFAULT now(),
    updated_at      timestamptz  NOT NULL DEFAULT now(),
    created_by      uuid,
    updated_by      uuid,
    deleted_at      timestamptz,
    CONSTRAINT chk_resident_welfares_dates CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_resident_welfares_resident ON resident_welfares (resident_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resident_welfares_type ON resident_welfares (welfare_type_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS households (
    id               uuid         PRIMARY KEY,
    household_code   varchar(50)  NOT NULL,
    hamlet_id        uuid         NOT NULL REFERENCES hamlets (id),
    address_detail   varchar(300) NOT NULL,
    head_resident_id uuid         REFERENCES residents (id),
    poverty_status   varchar(20)  NOT NULL DEFAULT 'none' CHECK (poverty_status IN ('none', 'near_poor', 'poor')),
    poverty_year     smallint     CHECK (poverty_year IS NULL OR poverty_year BETWEEN 2000 AND 2100),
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
CREATE UNIQUE INDEX IF NOT EXISTS uq_residences_resident_permanent_active
    ON residences (resident_id)
    WHERE residence_type = 'permanent' AND status = 'active' AND deleted_at IS NULL;

-- Biến động dân cư: chuyển đến, chuyển đi, tách hộ, nhập hộ.
-- (Khai sinh / khai tử thuộc phân hệ Tư pháp - Hộ tịch.)
CREATE TABLE IF NOT EXISTS population_changes (
    id             uuid         PRIMARY KEY,
    resident_id    uuid         NOT NULL REFERENCES residents (id),
    household_id   uuid         REFERENCES households (id),
    change_type    varchar(30)  NOT NULL CHECK (change_type IN ('move_in', 'move_out', 'split_household', 'merge_household')),
    effective_date date         NOT NULL,
    place          varchar(300), -- nơi chuyển đến / chuyển đi
    reference_no   varchar(100),
    note           text,
    created_at     timestamptz  NOT NULL DEFAULT now(),
    created_by     uuid
);

CREATE INDEX IF NOT EXISTS idx_population_changes_resident_id ON population_changes (resident_id);
CREATE INDEX IF NOT EXISTS idx_population_changes_effective_date ON population_changes (effective_date DESC);

-- -----------------------------------------------------------------------------
-- E. TƯ PHÁP - HỘ TỊCH
-- -----------------------------------------------------------------------------
-- Sổ hộ tịch: khai sinh, khai tử, kết hôn, xác nhận tình trạng hôn nhân,
-- nhận cha mẹ con, giám hộ, thay đổi / cải chính / bổ sung hộ tịch.
-- Thông tin riêng theo từng loại lưu trong details (JSONB).
CREATE TABLE IF NOT EXISTS civil_registrations (
    id                uuid         PRIMARY KEY,
    registration_type varchar(30)  NOT NULL CHECK (registration_type IN (
                          'birth', 'death', 'marriage', 'marital_status',
                          'parent_child', 'guardianship', 'civil_status_change')),
    registration_no   varchar(50)  NOT NULL,  -- số đăng ký
    book_no           varchar(50),            -- quyển số
    registered_date   date         NOT NULL,
    hamlet_id         uuid         REFERENCES hamlets (id), -- đơn vị hành chính (phạm vi quản lý)
    signer_name       varchar(150),
    signer_position   varchar(150),
    note              text,
    details           jsonb        NOT NULL DEFAULT '{}'::jsonb,
    created_at        timestamptz  NOT NULL DEFAULT now(),
    updated_at        timestamptz  NOT NULL DEFAULT now(),
    created_by        uuid,
    updated_by        uuid,
    deleted_at        timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_civil_registrations_no_active
    ON civil_registrations (registration_type, registration_no)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_civil_registrations_type_date ON civil_registrations (registration_type, registered_date DESC);
CREATE INDEX IF NOT EXISTS idx_civil_registrations_hamlet_id ON civil_registrations (hamlet_id);

-- Người liên quan trong một việc hộ tịch (mỗi vai trò tối đa 1 người).
-- Thông tin cá nhân là bản ghi tại thời điểm đăng ký; resident_id liên kết nhân khẩu nếu có.
CREATE TABLE IF NOT EXISTS civil_registration_parties (
    id               uuid         PRIMARY KEY,
    registration_id  uuid         NOT NULL REFERENCES civil_registrations (id) ON DELETE CASCADE,
    role             varchar(20)  NOT NULL CHECK (role IN (
                         'child', 'father', 'mother', 'declarant', 'deceased', 'husband', 'wife',
                         'requester', 'parent', 'guardian', 'ward', 'subject')),
    resident_id      uuid         REFERENCES residents (id),
    full_name        varchar(150) NOT NULL,
    date_of_birth    date,
    gender           varchar(10)  CHECK (gender IN ('male', 'female')),
    personal_id      varchar(12)  CHECK (personal_id IS NULL OR personal_id ~ '^[0-9]{12}$'),
    ethnicity_id     uuid         REFERENCES ethnicities (id),
    nationality      varchar(100),
    address          varchar(300),
    relationship     varchar(100), -- quan hệ với người được đăng ký
    previous_status  varchar(20),  -- trạng thái trước khi đăng ký, dùng để hoàn tác khi xoá
    created_resident boolean      NOT NULL DEFAULT false, -- nhân khẩu được tạo từ khai sinh
    sort_order       smallint     NOT NULL DEFAULT 0,
    CONSTRAINT uq_civil_party_role UNIQUE (registration_id, role)
);

CREATE INDEX IF NOT EXISTS idx_civil_parties_resident_id ON civil_registration_parties (resident_id);

-- -----------------------------------------------------------------------------
-- D. DỮ LIỆU KHỞI TẠO (SEED CƠ BẢN)
-- -----------------------------------------------------------------------------

-- System roles
INSERT INTO roles (id, code, name, description, is_system) VALUES
    ('019b0000-0000-7000-8000-000000000001', 'superAdmin', 'Quản trị tổng',          'Toàn quyền quản trị hệ thống', true),
    ('019b0000-0000-7000-8000-000000000002', 'leader',  'Lãnh đạo UBND xã',     'Xem báo cáo và tra cứu toàn bộ dữ liệu dân cư', true),
    ('019b0000-0000-7000-8000-000000000003', 'officer', 'Công chức chuyên môn', 'Quản lý dân cư, hộ gia đình và cư trú', true)
ON CONFLICT (code) DO NOTHING;

-- Core permissions (granular CRUD per resource, aligned 1:1 with sidebar modules)
INSERT INTO permissions (id, code, resource, action, description) VALUES
    ('019b0000-0001-7000-8000-000000000003', 'users:read',                 'users',              'read',           'Xem danh sách tài khoản cán bộ'),
    ('019b0000-0001-7000-8000-000000000019', 'users:create',               'users',              'create',         'Tạo tài khoản cán bộ mới'),
    ('019b0000-0001-7000-8000-000000000020', 'users:update',               'users',              'update',         'Cập nhật thông tin, vai trò và đơn vị quản lý cán bộ'),
    ('019b0000-0001-7000-8000-000000000021', 'users:reset_password',       'users',              'reset_password', 'Đặt lại mật khẩu cán bộ'),
    ('019b0000-0001-7000-8000-000000000022', 'users:delete',               'users',              'delete',         'Xoá tài khoản cán bộ'),

    ('019b0000-0001-7000-8000-000000000005', 'roles:read',                 'roles',              'read',           'Xem vai trò và phân quyền'),
    ('019b0000-0001-7000-8000-000000000023', 'roles:create',               'roles',              'create',         'Tạo mới vai trò tuỳ biến'),
    ('019b0000-0001-7000-8000-000000000024', 'roles:update',               'roles',              'update',         'Sửa thông tin và phân quyền vai trò'),
    ('019b0000-0001-7000-8000-000000000025', 'roles:delete',               'roles',              'delete',         'Xoá vai trò tuỳ biến'),

    ('019b0000-0001-7000-8000-000000000007', 'audit_logs:read',            'audit_logs',         'read',           'Xem nhật ký hoạt động hệ thống'),
    ('019b0000-0001-7000-8000-000000000049', 'settings:update',            'settings',           'update',         'Cấu hình giao diện đăng nhập và thông tin hệ thống'),

    ('019b0000-0001-7000-8000-000000000038', 'areas:read',                 'areas',              'read',           'Xem danh mục đơn vị hành chính'),
    ('019b0000-0001-7000-8000-000000000039', 'areas:create',               'areas',              'create',         'Thêm mới đơn vị hành chính'),
    ('019b0000-0001-7000-8000-000000000040', 'areas:update',               'areas',              'update',         'Cập nhật đơn vị hành chính'),
    ('019b0000-0001-7000-8000-000000000041', 'areas:delete',               'areas',              'delete',         'Xoá đơn vị hành chính'),

    ('019b0000-0001-7000-8000-000000000042', 'ethnicities:read',           'ethnicities',        'read',           'Xem danh mục dân tộc'),
    ('019b0000-0001-7000-8000-000000000043', 'ethnicities:create',         'ethnicities',        'create',         'Thêm mới dân tộc'),
    ('019b0000-0001-7000-8000-000000000044', 'ethnicities:update',         'ethnicities',        'update',         'Cập nhật dân tộc'),
    ('019b0000-0001-7000-8000-000000000045', 'ethnicities:delete',         'ethnicities',        'delete',         'Xoá dân tộc'),

    ('019b0000-0001-7000-8000-000000000046', 'religions:read',             'religions',          'read',           'Xem danh mục tôn giáo'),
    ('019b0000-0001-7000-8000-000000000047', 'religions:create',           'religions',          'create',         'Thêm mới tôn giáo'),
    ('019b0000-0001-7000-8000-000000000048', 'religions:update',           'religions',          'update',         'Cập nhật tôn giáo'),
    ('019b0000-0001-7000-8000-000000000050', 'religions:delete',           'religions',          'delete',         'Xoá tôn giáo'),

    ('019b0000-0001-7000-8000-000000000055', 'schools:read',               'schools',            'read',           'Xem danh sách trường học trong tỉnh'),
    ('019b0000-0001-7000-8000-000000000056', 'schools:create',             'schools',            'create',         'Thêm mới trường học'),
    ('019b0000-0001-7000-8000-000000000057', 'schools:update',             'schools',            'update',         'Cập nhật thông tin trường học'),
    ('019b0000-0001-7000-8000-000000000058', 'schools:delete',             'schools',            'delete',         'Xoá trường học'),

    ('019b0000-0001-7000-8000-000000000059', 'school_levels:read',         'school_levels',      'read',           'Xem danh mục cấp học'),
    ('019b0000-0001-7000-8000-000000000060', 'school_levels:create',       'school_levels',      'create',         'Thêm mới cấp học'),
    ('019b0000-0001-7000-8000-000000000061', 'school_levels:update',       'school_levels',      'update',         'Cập nhật cấp học'),
    ('019b0000-0001-7000-8000-000000000062', 'school_levels:delete',       'school_levels',      'delete',         'Xoá cấp học'),

    ('019b0000-0001-7000-8000-000000000063', 'school_types:read',          'school_types',       'read',           'Xem danh mục loại hình trường'),
    ('019b0000-0001-7000-8000-000000000064', 'school_types:create',        'school_types',       'create',         'Thêm mới loại hình trường'),
    ('019b0000-0001-7000-8000-000000000065', 'school_types:update',        'school_types',       'update',         'Cập nhật loại hình trường'),
    ('019b0000-0001-7000-8000-000000000066', 'school_types:delete',        'school_types',       'delete',         'Xoá loại hình trường'),

    ('019b0000-0001-7000-8000-000000000010', 'residents:read',             'residents',          'read',           'Xem thông tin nhân khẩu'),
    ('019b0000-0001-7000-8000-000000000029', 'residents:create',           'residents',          'create',         'Thêm mới nhân khẩu'),
    ('019b0000-0001-7000-8000-000000000030', 'residents:update',           'residents',          'update',         'Cập nhật thông tin nhân khẩu'),
    ('019b0000-0001-7000-8000-000000000031', 'residents:delete',           'residents',          'delete',         'Xoá nhân khẩu'),

    ('019b0000-0001-7000-8000-000000000012', 'households:read',            'households',         'read',           'Xem thông tin hộ gia đình và thành viên'),
    ('019b0000-0001-7000-8000-000000000032', 'households:create',          'households',         'create',         'Tạo mới hộ gia đình'),
    ('019b0000-0001-7000-8000-000000000033', 'households:update',          'households',         'update',         'Cập nhật hộ và quản lý thành viên vào/rời hộ'),
    ('019b0000-0001-7000-8000-000000000034', 'households:delete',          'households',         'delete',         'Xoá hộ gia đình'),

    ('019b0000-0001-7000-8000-000000000051', 'population_changes:read',    'population_changes', 'read',           'Xem biến động dân cư (chuyển đến/đi, tách/nhập hộ)'),
    ('019b0000-0001-7000-8000-000000000052', 'population_changes:create',  'population_changes', 'create',         'Ghi nhận biến động dân cư'),
    ('019b0000-0001-7000-8000-000000000053', 'population_changes:update',  'population_changes', 'update',         'Cập nhật biến động dân cư'),
    ('019b0000-0001-7000-8000-000000000054', 'population_changes:delete',  'population_changes', 'delete',         'Xoá biến động dân cư'),

    ('019b0000-0001-7000-8000-000000000067', 'welfare_types:read',         'welfare_types',      'read',           'Xem danh mục diện an sinh xã hội'),
    ('019b0000-0001-7000-8000-000000000068', 'welfare_types:create',       'welfare_types',      'create',         'Thêm mới diện an sinh xã hội'),
    ('019b0000-0001-7000-8000-000000000069', 'welfare_types:update',       'welfare_types',      'update',         'Cập nhật diện an sinh xã hội'),
    ('019b0000-0001-7000-8000-000000000070', 'welfare_types:delete',       'welfare_types',      'delete',         'Xoá diện an sinh xã hội'),

    ('019b0000-0001-7000-8000-000000000075', 'relationship_types:read',    'relationship_types', 'read',           'Xem danh mục quan hệ với chủ hộ'),
    ('019b0000-0001-7000-8000-000000000076', 'relationship_types:create',  'relationship_types', 'create',         'Thêm mới quan hệ với chủ hộ'),
    ('019b0000-0001-7000-8000-000000000077', 'relationship_types:update',  'relationship_types', 'update',         'Cập nhật quan hệ với chủ hộ'),
    ('019b0000-0001-7000-8000-000000000078', 'relationship_types:delete',  'relationship_types', 'delete',         'Xoá quan hệ với chủ hộ'),

    ('019b0000-0001-7000-8000-000000000071', 'civil_registrations:read',   'civil_registrations', 'read',           'Xem sổ hộ tịch (khai sinh, khai tử, kết hôn, ...)'),
    ('019b0000-0001-7000-8000-000000000072', 'civil_registrations:create', 'civil_registrations', 'create',         'Đăng ký hộ tịch mới'),
    ('019b0000-0001-7000-8000-000000000073', 'civil_registrations:update', 'civil_registrations', 'update',         'Cập nhật thông tin đăng ký hộ tịch'),
    ('019b0000-0001-7000-8000-000000000074', 'civil_registrations:delete', 'civil_registrations', 'delete',         'Xoá đăng ký hộ tịch'),

    ('019b0000-0001-7000-8000-000000000014', 'residences:read',            'residences',         'read',           'Xem đăng ký thường trú / tạm trú / tạm vắng'),
    ('019b0000-0001-7000-8000-000000000035', 'residences:create',          'residences',         'create',         'Đăng ký mới thường trú / tạm trú / tạm vắng'),
    ('019b0000-0001-7000-8000-000000000036', 'residences:update',          'residences',         'update',         'Cập nhật thông tin cư trú'),
    ('019b0000-0001-7000-8000-000000000037', 'residences:delete',          'residences',         'delete',         'Xoá đăng ký cư trú')
ON CONFLICT (code) DO NOTHING;

-- Role -> Permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code = 'superAdmin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'users:read', 'roles:read', 'audit_logs:read',
    'areas:read', 'ethnicities:read', 'religions:read',
    'schools:read', 'school_levels:read', 'school_types:read',
    'welfare_types:read', 'relationship_types:read',
    'residents:read', 'households:read', 'population_changes:read', 'residences:read',
    'civil_registrations:read'
) WHERE r.code = 'leader'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'areas:read', 'ethnicities:read', 'religions:read', 'welfare_types:read', 'relationship_types:read',
    'schools:read', 'schools:create', 'schools:update', 'schools:delete',
    'school_levels:read', 'school_levels:create', 'school_levels:update', 'school_levels:delete',
    'school_types:read', 'school_types:create', 'school_types:update', 'school_types:delete',
    'residents:read', 'residents:create', 'residents:update', 'residents:delete',
    'households:read', 'households:create', 'households:update', 'households:delete',
    'population_changes:read', 'population_changes:create', 'population_changes:update', 'population_changes:delete',
    'residences:read', 'residences:create', 'residences:update', 'residences:delete',
    'civil_registrations:read', 'civil_registrations:create', 'civil_registrations:update', 'civil_registrations:delete'
) WHERE r.code = 'officer'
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

-- Basic catalogs: social welfare categories (diện an sinh xã hội)
INSERT INTO welfare_types (id, code, name, has_level, sort_order) VALUES
    ('019b0000-000c-7000-8000-000000000001', 'meritorious',        'Người có công với cách mạng',     false, 1),
    ('019b0000-000c-7000-8000-000000000002', 'martyr_relative',    'Thân nhân liệt sĩ',               false, 2),
    ('019b0000-000c-7000-8000-000000000003', 'disability',         'Người khuyết tật',                true,  3),
    ('019b0000-000c-7000-8000-000000000004', 'elderly',            'Người cao tuổi hưởng trợ cấp',    false, 4),
    ('019b0000-000c-7000-8000-000000000005', 'orphan',             'Trẻ em mồ côi, không nơi nương tựa', false, 5),
    ('019b0000-000c-7000-8000-000000000006', 'single_parent_poor', 'Người đơn thân nuôi con thuộc hộ nghèo', false, 6),
    ('019b0000-000c-7000-8000-000000000007', 'social_protection',  'Đối tượng bảo trợ xã hội khác',   false, 7)
ON CONFLICT (code) DO NOTHING;

-- Basic catalogs: school levels & school types
INSERT INTO school_levels (id, code, name, sort_order, is_active) VALUES
    ('019b0000-000a-7000-8000-000000000001', 'preschool',   'Mầm non',     1, true),
    ('019b0000-000a-7000-8000-000000000002', 'primary',     'Tiểu học',    2, true),
    ('019b0000-000a-7000-8000-000000000003', 'secondary',   'THCS',        3, true),
    ('019b0000-000a-7000-8000-000000000004', 'high_school', 'THPT',        4, true),
    ('019b0000-000a-7000-8000-000000000005', 'continuing',  'GDTX / Khác', 5, true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO school_types (id, code, name, sort_order, is_active) VALUES
    ('019b0000-000b-7000-8000-000000000001', 'public',  'Công lập', 1, true),
    ('019b0000-000b-7000-8000-000000000002', 'private', 'Tư thục',  2, true)
ON CONFLICT (code) DO NOTHING;

-- Default system branding & login background settings
INSERT INTO system_settings (key, value) VALUES
    ('site_title',       'Hệ thống quản lý điều hành cấp xã'),
    ('site_subtitle',    'Ủy ban nhân dân cấp xã — Cổng điều hành nội bộ'),
    ('site_description', 'Hỗ trợ quản lý dân cư, hộ gia đình, đăng ký cư trú theo Luật Cư trú 2020 và quản lý tổ chức bộ máy, phân quyền cán bộ cấp xã.'),
    ('login_bg_mode',    'fixed'),
    ('login_bg_image',   '/api/v1/storage/image/default-login-bg.svg'),
    ('commune_name',     'UBND cấp xã'),
    ('commune_address',  'Trụ sở UBND xã (cập nhật trong Cấu hình giao diện)'),
    ('commune_phone',    '0297 000 0000'),
    ('commune_email',    'ubnd@xa.gov.vn'),
    ('company_name',     'Trung tâm Chuyển đổi số An Giang'),
    ('company_hotline',  '1900 0000'),
    ('company_website',  'https://example.vn'),
    ('company_logo',     '/api/v1/storage/company/aggdxcenter-logo.png')
ON CONFLICT (key) DO NOTHING;

COMMIT;
