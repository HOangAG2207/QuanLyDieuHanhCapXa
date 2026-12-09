package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/password"
)

func strPtr(s string) *string { return &s }

func dateUTC(y, m, d int) time.Time {
	return time.Date(y, time.Month(m), d, 0, 0, 0, 0, time.UTC)
}

func resetDemoResidentTables(ctx context.Context, logger *slog.Logger, db *gorm.DB) error {
	tables := []string{
		"population_changes",
		"residences",
		"household_members",
		"households",
		"residents",
	}
	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, t := range tables {
			if err := tx.Exec("DELETE FROM " + t).Error; err != nil {
				return fmt.Errorf("clear table %s: %w", t, err)
			}
		}
		logger.Info("cleared resident demo tables", "tables", tables)
		return nil
	})
}

func seedDemoData(ctx context.Context, logger *slog.Logger, db *gorm.DB, actorID uuid.UUID) error {
	now := time.Now().UTC()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	hasher := password.NewHasher()

	// 1. Departments
	deptDefs := []struct {
		code, name, desc string
	}{
		{"VP-UBND", "Văn phòng HĐND và UBND", "Tham mưu tổng hợp, hành chính, quản trị văn phòng xã"},
		{"PKT", "Phòng Kinh tế", "Quản lý nông nghiệp, xây dựng, hạ tầng nông thôn"},
		{"PVH-XH", "Phòng Văn hoá - Xã hội", "Quản lý dân cư, giáo dục, y tế, lao động thương binh xã hội"},
	}
	deptIDs := make(map[string]uuid.UUID, len(deptDefs))
	for _, d := range deptDefs {
		var m models.DepartmentModel
		err := db.WithContext(ctx).Where("code = ? AND deleted_at IS NULL", d.code).First(&m).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			id, _ := uuid.NewV7()
			m = models.DepartmentModel{
				ID: id, Code: d.code, Name: d.name, Description: strPtr(d.desc),
				IsActive: true, CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed department %s: %w", d.code, err)
			}
		} else if err != nil {
			return err
		}
		deptIDs[d.code] = m.ID
	}

	// 2. Demo staff users (lanhdao / congchuc, password: Demo@1234)
	demoHash, err := hasher.Hash("Demo@1234")
	if err != nil {
		return err
	}
	userDefs := []struct {
		username, fullName, email, phone, position, deptCode, roleCode string
	}{
		{"lanhdao", "Trần Văn Minh (Demo)", "lanhdao@demo.xa.local", "0900000101", "Phó Chủ tịch UBND xã", "VP-UBND", "leader"},
		{"congchuc", "Lê Thị Hạnh (Demo)", "congchuc@demo.xa.local", "0900000102", "Công chức Văn hoá - Xã hội", "PVH-XH", "officer"},
	}
	for _, u := range userDefs {
		var existing models.UserModel
		err := db.WithContext(ctx).Where("username = ? AND deleted_at IS NULL", u.username).First(&existing).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			var role models.RoleModel
			if err := db.WithContext(ctx).Where("code = ?", u.roleCode).First(&role).Error; err != nil {
				return fmt.Errorf("find role %s: %w", u.roleCode, err)
			}
			uid, _ := uuid.NewV7()
			did := deptIDs[u.deptCode]
			newUser := models.UserModel{
				ID: uid, Username: u.username, PasswordHash: demoHash, FullName: u.fullName,
				Email: strPtr(u.email), Phone: strPtr(u.phone), Position: strPtr(u.position),
				DepartmentID: &did, IsActive: true, CreatedAt: now, UpdatedAt: now,
				CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&newUser).Error; err != nil {
				return fmt.Errorf("seed user %s: %w", u.username, err)
			}
			if err := db.WithContext(ctx).Create(&models.UserRoleModel{
				UserID: uid, RoleID: role.ID, AssignedAt: now, AssignedBy: &actorID,
			}).Error; err != nil {
				return fmt.Errorf("assign role for %s: %w", u.username, err)
			}
		} else if err != nil {
			return err
		}
	}

	// 3. Administrative Units (3 levels: Province -> Commune/Ward -> Hamlets)
	var provModel models.HamletModel
	if err := db.WithContext(ctx).Where("code = ? AND deleted_at IS NULL", "TINH-AG").First(&provModel).Error; errors.Is(err, gorm.ErrRecordNotFound) {
		id, _ := uuid.NewV7()
		provModel = models.HamletModel{
			ID: id, Level: 1, UnitType: "province", Code: "TINH-AG", Name: "Tỉnh An Giang",
			SortOrder: 1, IsActive: true, CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
		}
		if err := db.WithContext(ctx).Create(&provModel).Error; err != nil {
			return fmt.Errorf("seed province: %w", err)
		}
	} else if err != nil {
		return err
	}

	var communeModel models.HamletModel
	if err := db.WithContext(ctx).Where("code = ? AND deleted_at IS NULL", "PHUONG-LX").First(&communeModel).Error; errors.Is(err, gorm.ErrRecordNotFound) {
		id, _ := uuid.NewV7()
		communeModel = models.HamletModel{
			ID: id, ParentID: &provModel.ID, Level: 2, UnitType: "ward", Code: "PHUONG-LX", Name: "Phường Long Xuyên",
			SortOrder: 1, IsActive: true, CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
		}
		if err := db.WithContext(ctx).Create(&communeModel).Error; err != nil {
			return fmt.Errorf("seed commune: %w", err)
		}
	} else if err != nil {
		return err
	}

	hamletDefs := []struct {
		code, name string
		order      int
	}{
		{"THON-1", "Thôn 1 (Đông Hoà)", 1},
		{"THON-2", "Thôn 2 (Tây An)", 2},
		{"THON-3", "Thôn 3 (Nam Sơn)", 3},
		{"TDP-TT", "Tổ dân phố Trung tâm", 4},
	}
	hamletIDs := make(map[string]uuid.UUID, len(hamletDefs))
	for _, h := range hamletDefs {
		var m models.HamletModel
		err := db.WithContext(ctx).Where("code = ? AND deleted_at IS NULL", h.code).First(&m).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			id, _ := uuid.NewV7()
			m = models.HamletModel{
				ID: id, ParentID: &communeModel.ID, Level: 3, UnitType: "hamlet",
				Code: h.code, Name: h.name,
				SortOrder: h.order, IsActive: true, CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed hamlet %s: %w", h.code, err)
			}
		} else if err != nil {
			return err
		}
		hamletIDs[h.code] = m.ID
	}

	// Load reference catalogs
	ethByCode := map[string]*uuid.UUID{}
	var ethRows []models.EthnicityModel
	if err := db.WithContext(ctx).Find(&ethRows).Error; err != nil {
		return err
	}
	for i := range ethRows {
		id := ethRows[i].ID
		ethByCode[ethRows[i].Code] = &id
	}
	pickEth := func(code string) *uuid.UUID {
		if id, ok := ethByCode[code]; ok {
			return id
		}
		return ethByCode["kinh"]
	}

	relByCode := map[string]*uuid.UUID{}
	var relRows []models.ReligionModel
	if err := db.WithContext(ctx).Find(&relRows).Error; err != nil {
		return err
	}
	for i := range relRows {
		id := relRows[i].ID
		relByCode[relRows[i].Code] = &id
	}
	pickRel := func(code string) *uuid.UUID {
		if id, ok := relByCode[code]; ok {
			return id
		}
		return relByCode["none"]
	}

	relTypes := map[string]uuid.UUID{}
	var rtRows []models.RelationshipTypeModel
	if err := db.WithContext(ctx).Find(&rtRows).Error; err != nil {
		return err
	}
	for _, rt := range rtRows {
		relTypes[rt.Code] = rt.ID
	}

	// 4. Synthetic Residents (32 fake citizens across all 4 hamlets, age brackets 0-85, male/female/other, births & deaths)
	type resDef struct {
		key        string
		hamletCode string
		pid        *string
		fullName   string
		dob        time.Time
		gender     string
		ethCode    string
		relCode    string
		hometown   string
		phone      *string
		occupation string
		status     string
		note       *string
	}
	resDefs := []resDef{
		// --- Age 0–5 (5 children, all have birth records / Khai sinh) ---
		{"r01", "THON-1", nil, "Nguyễn Gia Huy", today.AddDate(-1, -2, 0), "male", "kinh", "none", "Phường Long Xuyên, An Giang", nil, "Trẻ nhỏ", "active", strPtr("Đăng ký khai sinh tại UBND")},
		{"r02", "THON-2", nil, "Lê Bảo Ngọc", today.AddDate(0, -10, 0), "female", "kinh", "none", "Phường Long Xuyên, An Giang", nil, "Trẻ nhỏ", "active", strPtr("Trẻ sơ sinh mới khai sinh")},
		{"r03", "THON-3", strPtr("099223000103"), "Châu Minh Khang", today.AddDate(-3, -4, 0), "male", "khmer", "buddhism", "Phường Long Xuyên, An Giang", nil, "Trẻ mầm non", "active", nil},
		{"r04", "TDP-TT", strPtr("099222000104"), "Vũ Thiên An", today.AddDate(-4, -6, 0), "female", "kinh", "catholicism", "Phường Long Xuyên, An Giang", nil, "Trẻ mầm non", "active", nil},
		{"r05", "THON-1", nil, "Trần Nhật Minh", today.AddDate(-2, -1, 0), "male", "kinh", "none", "Phường Long Xuyên, An Giang", nil, "Trẻ nhỏ", "active", nil},

		// --- Age 6–17 (5 students) ---
		{"r06", "THON-1", strPtr("099217000201"), "Nguyễn Thảo Vy", today.AddDate(-9, -3, 0), "female", "kinh", "none", "Phường Long Xuyên, An Giang", nil, "Học sinh tiểu học", "active", nil},
		{"r07", "THON-2", strPtr("099214000202"), "Lê Quốc Bảo", today.AddDate(-12, -7, 0), "male", "kinh", "none", "Phường Long Xuyên, An Giang", nil, "Học sinh THCS", "active", nil},
		{"r08", "THON-3", strPtr("099211000203"), "Hoàng Gia Linh", today.AddDate(-15, -2, 0), "female", "tay", "none", "Phường Long Xuyên, An Giang", nil, "Học sinh THPT", "active", nil},
		{"r09", "TDP-TT", strPtr("099210000204"), "Phạm Đức Anh", today.AddDate(-16, -8, 0), "male", "kinh", "buddhism", "Phường Long Xuyên, An Giang", strPtr("0900002104"), "Học sinh THPT", "active", nil},
		{"r10", "THON-2", strPtr("099218000205"), "Đặng Phương Nhi", today.AddDate(-8, -5, 0), "female", "hoa", "buddhism", "Phường Long Xuyên, An Giang", nil, "Học sinh tiểu học", "active", nil},

		// --- Age 18–59 (14 working-age adults across hamlets, genders & occupations) ---
		{"r11", "THON-1", strPtr("099075000301"), "Nguyễn Văn An", dateUTC(1975, 3, 14), "male", "kinh", "none", "An Giang", strPtr("0900002001"), "Nông dân", "active", nil},
		{"r12", "THON-1", strPtr("099178000302"), "Trần Thị Bình", dateUTC(1978, 8, 22), "female", "kinh", "buddhism", "An Giang", strPtr("0900002002"), "Buôn bán nhỏ", "active", nil},
		{"r13", "THON-1", strPtr("099203000303"), "Nguyễn Minh Khôi", dateUTC(2003, 11, 5), "male", "kinh", "none", "An Giang", strPtr("0900002003"), "Sinh viên đại học", "active", nil},
		{"r14", "THON-2", strPtr("099082000304"), "Lê Hoàng Nam", dateUTC(1982, 1, 19), "male", "kinh", "none", "An Giang", strPtr("0900002004"), "Kỹ sư cơ khí", "active", nil},
		{"r15", "THON-2", strPtr("099185000305"), "Phạm Thu Hà", dateUTC(1985, 6, 30), "female", "kinh", "none", "Đồng Tháp", strPtr("0900002005"), "Giáo viên tiểu học", "active", nil},
		{"r16", "THON-3", strPtr("099068000306"), "Hoàng Văn Long", dateUTC(1968, 9, 12), "male", "tay", "none", "An Giang", strPtr("0900002006"), "Thợ mộc", "active", nil},
		{"r17", "THON-3", strPtr("099170000307"), "Đỗ Thị Kim Oanh", dateUTC(1970, 4, 3), "female", "kinh", "buddhism", "An Giang", strPtr("0900002007"), "Nội trợ", "active", nil},
		{"r18", "TDP-TT", strPtr("099094000308"), "Vũ Đức Thành", dateUTC(1994, 7, 17), "male", "kinh", "catholicism", "Cần Thơ", strPtr("0900002008"), "Kỹ thuật viên CNTT", "active", nil},
		{"r19", "TDP-TT", strPtr("099196000309"), "Bùi Thị Ngọc Ánh", dateUTC(1996, 12, 28), "female", "kinh", "catholicism", "An Giang", strPtr("0900002009"), "Kế toán", "active", nil},
		{"r20", "TDP-TT", strPtr("099099000310"), "Ngô Quang Huy", dateUTC(1999, 5, 9), "male", "kinh", "none", "Kiên Giang", strPtr("0900002010"), "Công nhân khu công nghiệp", "active", nil},
		{"r21", "THON-2", strPtr("099091000311"), "Đinh Thị Tuyết", dateUTC(1991, 10, 15), "female", "kinh", "none", "An Giang", strPtr("0900002011"), "Nhân viên văn phòng", "moved_out", strPtr("Đã chuyển cư trú sang địa phương khác")},
		{"r22", "THON-3", strPtr("099088000312"), "Châu Văn Sóc", dateUTC(1988, 2, 18), "male", "khmer", "buddhism", "An Giang", strPtr("0900002012"), "Lái xe tải", "active", nil},
		{"r23", "TDP-TT", strPtr("099097000313"), "Huỳnh Minh Tú", dateUTC(1997, 9, 25), "other", "hoa", "none", "TP.HCM", strPtr("0900002013"), "Thiết kế đồ hoạ", "active", nil},
		{"r24", "THON-1", strPtr("099090000314"), "Trần Quốc Tuấn", dateUTC(1990, 4, 11), "male", "kinh", "none", "An Giang", strPtr("0900002014"), "Bác sĩ trạm y tế", "active", nil},

		// --- Age 60–85 (8 seniors: 4 active + 4 deceased / Khai tử) ---
		{"r25", "THON-1", strPtr("099058000401"), "Nguyễn Văn Hùng", dateUTC(1958, 5, 10), "male", "kinh", "buddhism", "An Giang", strPtr("0900002201"), "Hưu trí", "active", nil},
		{"r26", "THON-2", strPtr("099161000402"), "Lê Thị Lan", dateUTC(1961, 11, 20), "female", "kinh", "buddhism", "An Giang", strPtr("0900002202"), "Hưu trí", "active", nil},
		{"r27", "THON-3", strPtr("099055000403"), "Phan Văn Bảy", dateUTC(1955, 7, 8), "male", "kinh", "hoa_hao", "An Giang", strPtr("0900002203"), "Cựu chiến binh", "active", nil},
		{"r28", "TDP-TT", strPtr("099163000404"), "Võ Thị Sáu", dateUTC(1963, 2, 14), "female", "kinh", "none", "An Giang", strPtr("0900002204"), "Nội trợ", "active", nil},
		{"r29", "THON-1", strPtr("099044000405"), "Nguyễn Văn Cư", dateUTC(1944, 6, 12), "male", "kinh", "buddhism", "An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2026")},
		{"r30", "THON-2", strPtr("099148000406"), "Trần Thị Mười", dateUTC(1948, 3, 25), "female", "kinh", "none", "An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2026")},
		{"r31", "THON-3", strPtr("099042000407"), "Châu Văn Tư", dateUTC(1942, 12, 1), "male", "khmer", "buddhism", "An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2025")},
		{"r32", "TDP-TT", strPtr("099150000408"), "Phạm Thị Hoa", dateUTC(1950, 8, 19), "female", "kinh", "catholicism", "An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2026")},
	}

	resIDs := make(map[string]uuid.UUID, len(resDefs))
	for _, rd := range resDefs {
		var m models.ResidentModel
		var err error
		if rd.pid != nil {
			err = db.WithContext(ctx).Where("personal_id = ? AND deleted_at IS NULL", *rd.pid).First(&m).Error
		} else {
			err = db.WithContext(ctx).Where("full_name = ? AND personal_id IS NULL AND deleted_at IS NULL", rd.fullName).First(&m).Error
		}
		if errors.Is(err, gorm.ErrRecordNotFound) {
			id, _ := uuid.NewV7()
			hid := hamletIDs[rd.hamletCode]
			m = models.ResidentModel{
				ID: id, HamletID: &hid, PersonalID: rd.pid, FullName: rd.fullName, DateOfBirth: rd.dob,
				Gender: rd.gender, EthnicityID: pickEth(rd.ethCode), ReligionID: pickRel(rd.relCode),
				Hometown: strPtr(rd.hometown), Phone: rd.phone, Occupation: strPtr(rd.occupation),
				Status: rd.status, Note: rd.note,
				CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed resident %s: %w", rd.fullName, err)
			}
		} else if err != nil {
			return err
		}
		resIDs[rd.key] = m.ID
	}

	// 5. Households (10 households: 9 active, 1 dissolved)
	hhDefs := []struct {
		code, hamletCode, addr, headKey, status string
	}{
		{"HO-001", "THON-1", "Số 12, Đội 1, Thôn 1 (Đông Hoà)", "r11", "active"},
		{"HO-002", "THON-1", "Số 28, Đường Kênh Đào, Thôn 1 (Đông Hoà)", "r24", "active"},
		{"HO-003", "THON-1", "Số 05, Ấp Đông, Thôn 1 (Đông Hoà)", "r25", "active"},
		{"HO-004", "THON-2", "Số 45, Đường Liên Thôn, Thôn 2 (Tây An)", "r14", "active"},
		{"HO-005", "THON-2", "Số 19, Xóm Cầu, Thôn 2 (Tây An)", "r26", "active"},
		{"HO-006", "THON-3", "Số 33, Xóm Đồi, Thôn 3 (Nam Sơn)", "r16", "active"},
		{"HO-007", "THON-3", "Số 72, Đường Nam Sơn, Thôn 3 (Nam Sơn)", "r22", "active"},
		{"HO-008", "TDP-TT", "Số 08, Phố Chợ, Tổ dân phố Trung tâm", "r18", "active"},
		{"HO-009", "TDP-TT", "Số 114, Đường Trần Hưng Đạo, TDP Trung tâm", "r28", "active"},
		{"HO-010", "THON-2", "Số 90, Đường Cũ, Thôn 2 (Tây An)", "r21", "dissolved"},
	}
	hhIDs := make(map[string]uuid.UUID, len(hhDefs))
	for _, hd := range hhDefs {
		var m models.HouseholdModel
		err := db.WithContext(ctx).Where("household_code = ? AND deleted_at IS NULL", hd.code).First(&m).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			id, _ := uuid.NewV7()
			headID := resIDs[hd.headKey]
			m = models.HouseholdModel{
				ID: id, HouseholdCode: hd.code, HamletID: hamletIDs[hd.hamletCode], AddressDetail: hd.addr,
				HeadResidentID: &headID, Status: hd.status,
				CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed household %s: %w", hd.code, err)
			}
		} else if err != nil {
			return err
		}
		hhIDs[hd.code] = m.ID
	}

	// 6. Household Members (25 current members across active households)
	memberDefs := []struct {
		hhCode, resKey, relCode string
		joined                  time.Time
	}{
		{"HO-001", "r11", "head", dateUTC(2000, 1, 1)},
		{"HO-001", "r12", "spouse", dateUTC(2000, 1, 1)},
		{"HO-001", "r13", "child", dateUTC(2003, 11, 5)},
		{"HO-001", "r06", "child", dateUTC(2017, 6, 1)},
		{"HO-001", "r01", "grandchild", today.AddDate(-1, -2, 0)},

		{"HO-002", "r24", "head", dateUTC(2018, 4, 1)},
		{"HO-002", "r05", "child", today.AddDate(-2, -1, 0)},

		{"HO-003", "r25", "head", dateUTC(1985, 5, 10)},

		{"HO-004", "r14", "head", dateUTC(2012, 5, 10)},
		{"HO-004", "r15", "spouse", dateUTC(2012, 5, 10)},
		{"HO-004", "r07", "child", dateUTC(2014, 5, 1)},
		{"HO-004", "r02", "child", today.AddDate(0, -10, 0)},

		{"HO-005", "r26", "head", dateUTC(1990, 2, 1)},
		{"HO-005", "r10", "grandchild", dateUTC(2018, 7, 1)},

		{"HO-006", "r16", "head", dateUTC(1998, 3, 15)},
		{"HO-006", "r17", "spouse", dateUTC(1998, 3, 15)},
		{"HO-006", "r08", "child", dateUTC(2011, 10, 1)},

		{"HO-007", "r22", "head", dateUTC(2015, 6, 1)},
		{"HO-007", "r03", "child", today.AddDate(-3, -4, 0)},
		{"HO-007", "r27", "parent", dateUTC(2015, 6, 1)},

		{"HO-008", "r18", "head", dateUTC(2020, 8, 1)},
		{"HO-008", "r19", "spouse", dateUTC(2020, 8, 1)},
		{"HO-008", "r04", "child", today.AddDate(-4, -6, 0)},

		{"HO-009", "r28", "head", dateUTC(1995, 9, 1)},
		{"HO-009", "r09", "grandchild", dateUTC(2010, 4, 1)},
	}
	for _, md := range memberDefs {
		var cnt int64
		db.WithContext(ctx).Model(&models.HouseholdMemberModel{}).
			Where("resident_id = ? AND is_current = true", resIDs[md.resKey]).
			Count(&cnt)
		if cnt == 0 {
			id, _ := uuid.NewV7()
			relID := relTypes[md.relCode]
			if relID == uuid.Nil {
				relID = relTypes["other"]
			}
			m := models.HouseholdMemberModel{
				ID: id, HouseholdID: hhIDs[md.hhCode], ResidentID: resIDs[md.resKey],
				RelationshipID: relID, JoinedAt: md.joined, IsCurrent: true,
				CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed household member %s: %w", md.resKey, err)
			}
		}
	}

	// 7. Residences (26 records compliant with Vietnamese Residence Law)
	// - 12 permanent (no end_date): 10 active, 2 cancelled
	// - 9 temporary (30d–2y duration): 3 active, 3 expiring soon (3d/8d/14d), 2 expired, 1 cancelled
	// - 5 temporary_absence: 2 active (1 with end_date, 1 open), 1 expiring soon (5d), 1 expired, 1 cancelled
	var existingResidences int64
	db.WithContext(ctx).Model(&models.ResidenceModel{}).Where("deleted_at IS NULL").Count(&existingResidences)
	if existingResidences == 0 {
		ptrDate := func(t time.Time) *time.Time { return &t }
		hhPtr := func(code string) *uuid.UUID { id := hhIDs[code]; return &id }

		residences := []models.ResidenceModel{
			// Permanent (12)
			{ResidentID: resIDs["r11"], HouseholdID: hhPtr("HO-001"), HamletID: hamletIDs["THON-1"], ResidenceType: "permanent", AddressDetail: "Số 12, Đội 1, Thôn 1 (Đông Hoà)", StartDate: dateUTC(2000, 1, 1), Status: "active"},
			{ResidentID: resIDs["r12"], HouseholdID: hhPtr("HO-001"), HamletID: hamletIDs["THON-1"], ResidenceType: "permanent", AddressDetail: "Số 12, Đội 1, Thôn 1 (Đông Hoà)", StartDate: dateUTC(2000, 1, 1), Status: "active"},
			{ResidentID: resIDs["r24"], HouseholdID: hhPtr("HO-002"), HamletID: hamletIDs["THON-1"], ResidenceType: "permanent", AddressDetail: "Số 28, Đường Kênh Đào, Thôn 1", StartDate: dateUTC(2018, 4, 1), Status: "active"},
			{ResidentID: resIDs["r25"], HouseholdID: hhPtr("HO-003"), HamletID: hamletIDs["THON-1"], ResidenceType: "permanent", AddressDetail: "Số 05, Ấp Đông, Thôn 1", StartDate: dateUTC(1985, 5, 10), Status: "active"},
			{ResidentID: resIDs["r14"], HouseholdID: hhPtr("HO-004"), HamletID: hamletIDs["THON-2"], ResidenceType: "permanent", AddressDetail: "Số 45, Đường Liên Thôn, Thôn 2", StartDate: dateUTC(2012, 5, 10), Status: "active"},
			{ResidentID: resIDs["r15"], HouseholdID: hhPtr("HO-004"), HamletID: hamletIDs["THON-2"], ResidenceType: "permanent", AddressDetail: "Số 45, Đường Liên Thôn, Thôn 2", StartDate: dateUTC(2012, 5, 10), Status: "active"},
			{ResidentID: resIDs["r26"], HouseholdID: hhPtr("HO-005"), HamletID: hamletIDs["THON-2"], ResidenceType: "permanent", AddressDetail: "Số 19, Xóm Cầu, Thôn 2", StartDate: dateUTC(1990, 2, 1), Status: "active"},
			{ResidentID: resIDs["r16"], HouseholdID: hhPtr("HO-006"), HamletID: hamletIDs["THON-3"], ResidenceType: "permanent", AddressDetail: "Số 33, Xóm Đồi, Thôn 3", StartDate: dateUTC(1998, 3, 15), Status: "active"},
			{ResidentID: resIDs["r22"], HouseholdID: hhPtr("HO-007"), HamletID: hamletIDs["THON-3"], ResidenceType: "permanent", AddressDetail: "Số 72, Đường Nam Sơn, Thôn 3", StartDate: dateUTC(2015, 6, 1), Status: "active"},
			{ResidentID: resIDs["r18"], HouseholdID: hhPtr("HO-008"), HamletID: hamletIDs["TDP-TT"], ResidenceType: "permanent", AddressDetail: "Số 08, Phố Chợ, TDP Trung tâm", StartDate: dateUTC(2020, 8, 1), Status: "active"},
			{ResidentID: resIDs["r21"], HouseholdID: hhPtr("HO-010"), HamletID: hamletIDs["THON-2"], ResidenceType: "permanent", AddressDetail: "Số 90, Đường Cũ, Thôn 2", StartDate: dateUTC(2016, 3, 1), Status: "cancelled", Reason: strPtr("Chuyển thường trú sang địa phương khác")},
			{ResidentID: resIDs["r29"], HouseholdID: hhPtr("HO-003"), HamletID: hamletIDs["THON-1"], ResidenceType: "permanent", AddressDetail: "Số 05, Ấp Đông, Thôn 1", StartDate: dateUTC(1985, 5, 10), Status: "cancelled", Reason: strPtr("Xoá đăng ký thường trú do khai tử")},

			// Temporary (9)
			// 3 active (valid > 15 days)
			{ResidentID: resIDs["r23"], HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary", AddressDetail: "Căn hộ 2B, Đường Nguyễn Trãi, TDP Trung tâm", StartDate: today.AddDate(0, -2, 0), EndDate: ptrDate(today.AddDate(1, 0, 0)), Status: "active", Reason: strPtr("Thuê nhà làm việc tự do")},
			{ResidentID: resIDs["r19"], HouseholdID: hhPtr("HO-008"), HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary", AddressDetail: "Số 08, Phố Chợ, TDP Trung tâm", StartDate: today.AddDate(0, -1, 0), EndDate: ptrDate(today.AddDate(0, 11, 0)), Status: "active", Reason: strPtr("Tạm trú làm việc tại doanh nghiệp")},
			{ResidentID: resIDs["r17"], HamletID: hamletIDs["THON-3"], ResidenceType: "temporary", AddressDetail: "Nhà trọ Minh Phát, Thôn 3", StartDate: today.AddDate(0, -3, 0), EndDate: ptrDate(today.AddDate(0, 6, 0)), Status: "active", Reason: strPtr("Ở tạm chăm sóc người thân")},
			// 3 expiring soon (3, 8, 14 days left)
			{ResidentID: resIDs["r20"], HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary", AddressDetail: "Nhà trọ số 5, TDP Trung tâm", StartDate: today.AddDate(0, -6, 0), EndDate: ptrDate(today.AddDate(0, 0, 3)), Status: "active", Reason: strPtr("Làm việc tại khu công nghiệp")},
			{ResidentID: resIDs["r13"], HamletID: hamletIDs["THON-1"], ResidenceType: "temporary", AddressDetail: "Nhà trọ Sinh Viên, Thôn 1", StartDate: today.AddDate(-1, 0, 0), EndDate: ptrDate(today.AddDate(0, 0, 8)), Status: "active", Reason: strPtr("Thực tập tốt nghiệp tại địa phương")},
			{ResidentID: resIDs["r09"], HouseholdID: hhPtr("HO-009"), HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary", AddressDetail: "Số 114, Đường Trần Hưng Đạo, TDP Trung tâm", StartDate: today.AddDate(0, -5, 0), EndDate: ptrDate(today.AddDate(0, 0, 14)), Status: "active", Reason: strPtr("Tạm trú đi học THPT")},
			// 2 expired
			{ResidentID: resIDs["r20"], HamletID: hamletIDs["THON-2"], ResidenceType: "temporary", AddressDetail: "Nhà trọ Bình An, Thôn 2", StartDate: today.AddDate(-1, -4, 0), EndDate: ptrDate(today.AddDate(0, -2, 0)), Status: "expired", Reason: strPtr("Hết thời hạn hợp đồng thuê trọ")},
			{ResidentID: resIDs["r23"], HamletID: hamletIDs["THON-3"], ResidenceType: "temporary", AddressDetail: "Số 18, Đường Nam Sơn, Thôn 3", StartDate: today.AddDate(-1, 0, 0), EndDate: ptrDate(today.AddDate(0, 0, -5)), Status: "active", Reason: strPtr("Quá hạn chưa gia hạn")},
			// 1 cancelled
			{ResidentID: resIDs["r21"], HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary", AddressDetail: "Số 40, Phố Chợ, TDP Trung tâm", StartDate: today.AddDate(-1, -2, 0), EndDate: ptrDate(today.AddDate(0, 2, 0)), Status: "cancelled", Reason: strPtr("Đã chuyển khỏi địa bàn trước hạn")},

			// Temporary Absence (5)
			{ResidentID: resIDs["r13"], HouseholdID: hhPtr("HO-001"), HamletID: hamletIDs["THON-1"], ResidenceType: "temporary_absence", AddressDetail: "Ký túc xá Đại học Quốc gia (TP.HCM)", StartDate: today.AddDate(0, -2, 0), EndDate: ptrDate(today.AddDate(0, 0, 45)), Status: "active", Reason: strPtr("Đi học đại học học kỳ 2")},
			{ResidentID: resIDs["r22"], HouseholdID: hhPtr("HO-007"), HamletID: hamletIDs["THON-3"], ResidenceType: "temporary_absence", AddressDetail: "Công trình cầu Mỹ Thuận (Vĩnh Long)", StartDate: today.AddDate(0, -1, 0), EndDate: nil, Status: "active", Reason: strPtr("Đi làm công trình dài ngày, chưa xác định ngày về")},
			{ResidentID: resIDs["r14"], HouseholdID: hhPtr("HO-004"), HamletID: hamletIDs["THON-2"], ResidenceType: "temporary_absence", AddressDetail: "Chi nhánh công ty tại Bình Dương", StartDate: today.AddDate(0, -1, -10), EndDate: ptrDate(today.AddDate(0, 0, 5)), Status: "active", Reason: strPtr("Công tác kỹ thuật ngắn hạn")},
			{ResidentID: resIDs["r24"], HouseholdID: hhPtr("HO-002"), HamletID: hamletIDs["THON-1"], ResidenceType: "temporary_absence", AddressDetail: "Bệnh viện Đa khoa Trung ương Cần Thơ", StartDate: today.AddDate(0, -4, 0), EndDate: ptrDate(today.AddDate(0, -1, 0)), Status: "expired", Reason: strPtr("Đi tập huấn chuyên môn y tế")},
			{ResidentID: resIDs["r18"], HouseholdID: hhPtr("HO-008"), HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary_absence", AddressDetail: "TP. Cần Thơ", StartDate: today.AddDate(0, -2, 0), EndDate: ptrDate(today.AddDate(0, 1, 0)), Status: "cancelled", Reason: strPtr("Huỷ kế hoạch công tác, đã trở về địa phương")},
		}
		for i := range residences {
			id, _ := uuid.NewV7()
			residences[i].ID = id
			residences[i].CreatedAt = now
			residences[i].UpdatedAt = now
			residences[i].CreatedBy = &actorID
			residences[i].UpdatedBy = &actorID
			if err := db.WithContext(ctx).Create(&residences[i]).Error; err != nil {
				return fmt.Errorf("seed residence %d: %w", i, err)
			}
		}
	}

	// 8. Population Changes (14 records: 5 birth, 4 death, 2 move_in, 1 move_out, 1 split_household, 1 merge_household)
	var existingChanges int64
	db.WithContext(ctx).Model(&models.PopulationChangeModel{}).Count(&existingChanges)
	if existingChanges == 0 {
		hhPtr := func(code string) *uuid.UUID { id := hhIDs[code]; return &id }
		changes := []models.PopulationChangeModel{
			// 5 births (Khai sinh)
			{ResidentID: resIDs["r01"], HouseholdID: hhPtr("HO-001"), ChangeType: "birth", EffectiveDate: today.AddDate(-1, -2, 0), ReferenceNo: strPtr("KS-2025-012"), Note: strPtr("Đăng ký khai sinh tại UBND xã")},
			{ResidentID: resIDs["r02"], HouseholdID: hhPtr("HO-004"), ChangeType: "birth", EffectiveDate: today.AddDate(0, -10, 0), ReferenceNo: strPtr("KS-2026-001"), Note: strPtr("Đăng ký khai sinh mới")},
			{ResidentID: resIDs["r03"], HouseholdID: hhPtr("HO-007"), ChangeType: "birth", EffectiveDate: today.AddDate(-3, -4, 0), ReferenceNo: strPtr("KS-2023-045"), Note: strPtr("Đăng ký khai sinh đúng hạn")},
			{ResidentID: resIDs["r04"], HouseholdID: hhPtr("HO-008"), ChangeType: "birth", EffectiveDate: today.AddDate(-4, -6, 0), ReferenceNo: strPtr("KS-2022-031"), Note: strPtr("Đăng ký khai sinh tại TDP Trung tâm")},
			{ResidentID: resIDs["r05"], HouseholdID: hhPtr("HO-002"), ChangeType: "birth", EffectiveDate: today.AddDate(-2, -1, 0), ReferenceNo: strPtr("KS-2024-019"), Note: strPtr("Đăng ký khai sinh mới")},

			// 4 deaths (Khai tử)
			{ResidentID: resIDs["r29"], HouseholdID: hhPtr("HO-003"), ChangeType: "death", EffectiveDate: today.AddDate(0, -3, 0), ReferenceNo: strPtr("KT-2026-004"), Note: strPtr("Khai tử do tuổi cao")},
			{ResidentID: resIDs["r30"], HouseholdID: hhPtr("HO-005"), ChangeType: "death", EffectiveDate: today.AddDate(0, -2, 0), ReferenceNo: strPtr("KT-2026-007"), Note: strPtr("Khai tử đúng hạn")},
			{ResidentID: resIDs["r31"], HouseholdID: hhPtr("HO-007"), ChangeType: "death", EffectiveDate: today.AddDate(-1, -1, 0), ReferenceNo: strPtr("KT-2025-018"), Note: strPtr("Khai tử tại Thôn 3")},
			{ResidentID: resIDs["r32"], HouseholdID: hhPtr("HO-009"), ChangeType: "death", EffectiveDate: today.AddDate(0, -1, 0), ReferenceNo: strPtr("KT-2026-011"), Note: strPtr("Khai tử tại TDP Trung tâm")},

			// Other changes
			{ResidentID: resIDs["r20"], ChangeType: "move_in", EffectiveDate: today.AddDate(0, -6, 0), ReferenceNo: strPtr("CD-2026-014"), Note: strPtr("Chuyển đến làm việc và đăng ký tạm trú")},
			{ResidentID: resIDs["r23"], ChangeType: "move_in", EffectiveDate: today.AddDate(0, -2, 0), ReferenceNo: strPtr("CD-2026-022"), Note: strPtr("Chuyển đến thuê nhà tại TDP Trung tâm")},
			{ResidentID: resIDs["r21"], HouseholdID: hhPtr("HO-010"), ChangeType: "move_out", EffectiveDate: today.AddDate(0, -1, 0), ReferenceNo: strPtr("DI-2026-003"), Note: strPtr("Chuyển cư trú sang địa phương khác")},
			{ResidentID: resIDs["r18"], HouseholdID: hhPtr("HO-008"), ChangeType: "split_household", EffectiveDate: dateUTC(2020, 8, 1), ReferenceNo: strPtr("TH-2020-009"), Note: strPtr("Tách hộ lập gia đình riêng")},
			{ResidentID: resIDs["r27"], HouseholdID: hhPtr("HO-007"), ChangeType: "merge_household", EffectiveDate: dateUTC(2015, 6, 1), ReferenceNo: strPtr("NH-2015-005"), Note: strPtr("Nhập hộ sống cùng con trai")},
		}
		for i := range changes {
			id, _ := uuid.NewV7()
			changes[i].ID = id
			changes[i].CreatedAt = now
			changes[i].CreatedBy = &actorID
			if err := db.WithContext(ctx).Create(&changes[i]).Error; err != nil {
				return fmt.Errorf("seed population change %d: %w", i, err)
			}
		}
	}

	logger.Info("demo seed completed", "departments", len(deptIDs), "hamlets", len(hamletIDs), "residents", len(resIDs), "households", len(hhIDs))
	return nil
}
