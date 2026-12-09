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
		"schools",
		"user_hamlets",
		"hamlets",
	}
	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, t := range tables {
			if err := tx.Exec("DELETE FROM " + t).Error; err != nil {
				return fmt.Errorf("clear table %s: %w", t, err)
			}
		}
		logger.Info("cleared demo tables", "tables", tables)
		return nil
	})
}

func seedDemoData(ctx context.Context, logger *slog.Logger, db *gorm.DB, actorID uuid.UUID) error {
	now := time.Now().UTC()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	hasher := password.NewHasher()

	// 1. Departments (kept for legacy FK compatibility)
	deptDefs := []struct {
		code, name, desc string
	}{
		{"VP-UBND", "Văn phòng HĐND và UBND", "Tham mưu tổng hợp, hành chính, quản trị văn phòng"},
		{"PKT", "Phòng Kinh tế", "Quản lý nông nghiệp, xây dựng, hạ tầng địa phương"},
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
		{"lanhdao", "Trần Văn Minh", "lanhdao@angiang.gov.vn", "02963841101", "Phó Chủ tịch UBND phường", "VP-UBND", "leader"},
		{"congchuc", "Lê Thị Hạnh", "congchuc@angiang.gov.vn", "02963841102", "Công chức Tư pháp - Hộ tịch", "PVH-XH", "officer"},
	}
	demoUserIDs := make(map[string]uuid.UUID, len(userDefs))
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
			demoUserIDs[u.username] = uid
		} else if err != nil {
			return err
		} else {
			demoUserIDs[u.username] = existing.ID
		}
	}

	// 3. Administrative Units — Realistic An Giang Province (2-tier local government + Khóm/Ấp)
	type areaDef struct {
		code, name, unitType, parentCode string
		level, order                     int
	}
	areaDefs := []areaDef{
		// Level 1: Province
		{"TINH-AG", "Tỉnh An Giang", "province", "", 1, 1},

		// Level 2: Wards, Communes & Special Zone in An Giang
		{"PHUONG-LX", "Phường Long Xuyên", "ward", "TINH-AG", 2, 1},
		{"PHUONG-RG", "Phường Rạch Giá", "ward", "TINH-AG", 2, 2},
		{"PHUONG-CD", "Phường Châu Đốc", "ward", "TINH-AG", 2, 3},
		{"DK-PQ", "Đặc khu Phú Quốc", "special_zone", "TINH-AG", 2, 4},
		{"XA-CM", "Xã Chợ Mới", "commune", "TINH-AG", 2, 5},

		// Level 3: Khóm (Wards) & Ấp (Communes)
		{"LX-DA1", "Khóm Đông An 1", "quarter", "PHUONG-LX", 3, 1},
		{"LX-DT5", "Khóm Đông Thịnh 5", "quarter", "PHUONG-LX", 3, 2},
		{"LX-BK1", "Khóm Bình Khánh 1", "quarter", "PHUONG-LX", 3, 3},
		{"LX-MT", "Khóm Mỹ Thạnh", "quarter", "PHUONG-LX", 3, 4},

		{"RG-NTT", "Khóm Nguyễn Trung Trực", "quarter", "PHUONG-RG", 3, 5},
		{"RG-VTV", "Khóm Vĩnh Thanh Vân", "quarter", "PHUONG-RG", 3, 6},

		{"CM-MH", "Ấp Mỹ Hoà", "hamlet", "XA-CM", 3, 7},
		{"CM-LH", "Ấp Long Hoà", "hamlet", "XA-CM", 3, 8},
	}

	hamletIDs := make(map[string]uuid.UUID, len(areaDefs))
	for _, a := range areaDefs {
		var m models.HamletModel
		err := db.WithContext(ctx).Where("code = ? AND deleted_at IS NULL", a.code).First(&m).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			id, _ := uuid.NewV7()
			var parentID *uuid.UUID
			if a.parentCode != "" {
				pid := hamletIDs[a.parentCode]
				parentID = &pid
			}
			m = models.HamletModel{
				ID: id, ParentID: parentID, Level: a.level, UnitType: a.unitType,
				Code: a.code, Name: a.name, SortOrder: a.order, IsActive: true,
				CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed area %s: %w", a.code, err)
			}
		} else if err != nil {
			return err
		}
		hamletIDs[a.code] = m.ID
	}

	// Assign demo staff users to Phường Long Xuyên if they have no area scope yet
	if lxID, ok := hamletIDs["PHUONG-LX"]; ok {
		for _, uid := range demoUserIDs {
			var cnt int64
			db.WithContext(ctx).Model(&models.UserHamletModel{}).Where("user_id = ?", uid).Count(&cnt)
			if cnt == 0 {
				_ = db.WithContext(ctx).Create(&models.UserHamletModel{
					UserID: uid, HamletID: lxID, AssignedAt: now, AssignedBy: &actorID,
				}).Error
			}
		}
	}

	// 4. Schools across An Giang Province (12 realistic schools across all 5 levels & 2 types)
	type schoolDef struct {
		code, name, level, sType, hamletCode, addr, note string
	}
	schoolDefs := []schoolDef{
		{"THPT-TNH", "Trường THPT Chuyên Thoại Ngọc Hầu", "high_school", "public", "PHUONG-LX", "Số 19, Đường Tôn Đức Thắng, Phường Long Xuyên", "Trường THPT chuyên trọng điểm của tỉnh An Giang"},
		{"THPT-LX", "Trường THPT Long Xuyên", "high_school", "public", "PHUONG-LX", "Số 240, Đường Trần Hưng Đạo, Phường Long Xuyên", "Trường chuẩn quốc gia"},
		{"THPT-HMD", "Trường THPT Chuyên Huỳnh Mẫn Đạt", "high_school", "public", "PHUONG-RG", "Số 01, Đường Nguyễn Trung Trực, Phường Rạch Giá", "Trường THPT chuyên khu vực Rạch Giá"},
		{"THPT-TKN", "Trường THPT Thủ Khoa Nghĩa", "high_school", "public", "PHUONG-CD", "Đường Lê Lợi, Phường Châu Đốc", "Trường THPT trọng điểm khu vực Châu Đốc"},
		{"THCS-NT", "Trường THCS Nguyễn Trãi", "secondary", "public", "LX-DA1", "Đường Hùng Vương, Khóm Đông An 1, Phường Long Xuyên", "Trường THCS đạt chuẩn quốc gia"},
		{"THCS-LTK", "Trường THCS Lý Thường Kiệt", "secondary", "public", "LX-BK1", "Đường Hàm Nghi, Khóm Bình Khánh 1, Phường Long Xuyên", "Cơ sở giáo dục THCS công lập"},
		{"TH-LL", "Trường Tiểu học Lê Lợi", "primary", "public", "LX-DT5", "Đường Hà Hoàng Hổ, Khóm Đông Thịnh 5, Phường Long Xuyên", "Trường Tiểu học tổ chức bán trú"},
		{"TH-ND", "Trường Tiểu học Nguyễn Du", "primary", "public", "RG-VTV", "Đường Mạc Cửu, Khóm Vĩnh Thanh Vân, Phường Rạch Giá", "Trường Tiểu học công lập"},
		{"MN-HS", "Trường Mầm non Hoa Sen", "preschool", "public", "LX-DA1", "Đường Nguyễn Trãi, Khóm Đông An 1, Phường Long Xuyên", "Trường Mầm non công lập đạt chuẩn"},
		{"MN-NSN", "Trường Mầm non Tư thục Ngôi Sao Nhỏ", "preschool", "private", "LX-MT", "Quốc lộ 91, Khóm Mỹ Thạnh, Phường Long Xuyên", "Cơ sở giáo dục mầm non tư thục"},
		{"GDTX-AG", "Trung tâm Giáo dục thường xuyên tỉnh An Giang", "continuing", "public", "PHUONG-LX", "Số 25, Đường Ung Văn Khiêm, Phường Long Xuyên", "Đào tạo GDTX và bồi dưỡng tin học - ngoại ngữ"},
		{"PTTH-SP", "Trường Phổ thông Thực hành Sư phạm", "continuing", "public", "PHUONG-LX", "Số 18, Đường Ung Văn Khiêm, Phường Long Xuyên", "Trường liên cấp trực thuộc Đại học An Giang"},
	}
	for _, sd := range schoolDefs {
		var m models.SchoolModel
		err := db.WithContext(ctx).Where("code = ? AND deleted_at IS NULL", sd.code).First(&m).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			id, _ := uuid.NewV7()
			hid := hamletIDs[sd.hamletCode]
			m = models.SchoolModel{
				ID: id, HamletID: &hid, Code: sd.code, Name: sd.name,
				SchoolLevel: sd.level, SchoolType: sd.sType,
				AddressDetail: strPtr(sd.addr), IsActive: true, Note: strPtr(sd.note),
				CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed school %s: %w", sd.code, err)
			}
		} else if err != nil {
			return err
		}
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

	// 5. Synthetic Residents (32 realistic citizens in An Giang, 089... CCCD prefix, age 0–85)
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
		{"r01", "LX-DA1", nil, "Nguyễn Gia Huy", today.AddDate(-1, -2, 0), "male", "kinh", "none", "Phường Long Xuyên, An Giang", nil, "Trẻ nhỏ", "active", strPtr("Đăng ký khai sinh tại UBND Phường Long Xuyên")},
		{"r02", "LX-DT5", nil, "Lê Bảo Ngọc", today.AddDate(0, -10, 0), "female", "kinh", "hoahao", "Phường Long Xuyên, An Giang", nil, "Trẻ nhỏ", "active", strPtr("Trẻ sơ sinh mới khai sinh")},
		{"r03", "LX-BK1", strPtr("089223000103"), "Châu Minh Khang", today.AddDate(-3, -4, 0), "male", "khmer", "buddhism", "Xã Tri Tôn, An Giang", nil, "Trẻ mầm non", "active", nil},
		{"r04", "LX-MT", strPtr("089222000104"), "Võ Thiên An", today.AddDate(-4, -6, 0), "female", "kinh", "catholicism", "Phường Long Xuyên, An Giang", nil, "Trẻ mầm non", "active", nil},
		{"r05", "CM-MH", nil, "Trần Nhật Minh", today.AddDate(-2, -1, 0), "male", "kinh", "hoahao", "Xã Chợ Mới, An Giang", nil, "Trẻ nhỏ", "active", nil},

		// --- Age 6–17 (5 students) ---
		{"r06", "LX-DA1", strPtr("089217000201"), "Nguyễn Thảo Vy", today.AddDate(-9, -3, 0), "female", "kinh", "none", "Phường Long Xuyên, An Giang", nil, "Học sinh tiểu học", "active", nil},
		{"r07", "LX-DT5", strPtr("089214000202"), "Lê Quốc Bảo", today.AddDate(-12, -7, 0), "male", "kinh", "buddhism", "Phường Long Xuyên, An Giang", nil, "Học sinh THCS", "active", nil},
		{"r08", "LX-BK1", strPtr("089211000203"), "Sô Phia (Haji) A Mina", today.AddDate(-15, -2, 0), "female", "cham", "islam", "Phường Châu Đốc, An Giang", nil, "Học sinh THPT", "active", nil},
		{"r09", "LX-MT", strPtr("089210000204"), "Phạm Đức Anh", today.AddDate(-16, -8, 0), "male", "kinh", "buddhism", "Phường Long Xuyên, An Giang", strPtr("0918002104"), "Học sinh THPT", "active", nil},
		{"r10", "RG-NTT", strPtr("089218000205"), "Đặng Phương Nhi", today.AddDate(-8, -5, 0), "female", "hoa", "buddhism", "Phường Rạch Giá, An Giang", nil, "Học sinh tiểu học", "active", nil},

		// --- Age 18–59 (14 working-age adults across Khóm/Ấp) ---
		{"r11", "LX-DA1", strPtr("089075000301"), "Nguyễn Văn An", dateUTC(1975, 3, 14), "male", "kinh", "hoahao", "Phường Long Xuyên, An Giang", strPtr("0918002001"), "Kinh doanh vật tư nông nghiệp", "active", nil},
		{"r12", "LX-DA1", strPtr("089178000302"), "Trần Thị Bình", dateUTC(1978, 8, 22), "female", "kinh", "buddhism", "Phường Long Xuyên, An Giang", strPtr("0918002002"), "Tiểu thương chợ Long Xuyên", "active", nil},
		{"r13", "LX-DA1", strPtr("089203000303"), "Nguyễn Minh Khôi", dateUTC(2003, 11, 5), "male", "kinh", "none", "Phường Long Xuyên, An Giang", strPtr("0918002003"), "Sinh viên Đại học An Giang", "active", nil},
		{"r14", "LX-DT5", strPtr("089082000304"), "Lê Hoàng Nam", dateUTC(1982, 1, 19), "male", "kinh", "hoahao", "Xã Chợ Mới, An Giang", strPtr("0918002004"), "Kỹ sư cơ khí nông nghiệp", "active", nil},
		{"r15", "LX-DT5", strPtr("089185000305"), "Phạm Thu Hà", dateUTC(1985, 6, 30), "female", "kinh", "none", "Phường Long Xuyên, An Giang", strPtr("0918002005"), "Giáo viên Trường TH Lê Lợi", "active", nil},
		{"r16", "LX-BK1", strPtr("089068000306"), "Mohamad Y Sa", dateUTC(1968, 9, 12), "male", "cham", "islam", "Phường Châu Đốc, An Giang", strPtr("0918002006"), "Thợ dệt thổ cẩm & buôn bán", "active", nil},
		{"r17", "LX-BK1", strPtr("089170000307"), "Đỗ Thị Kim Oanh", dateUTC(1970, 4, 3), "female", "kinh", "buddhism", "Phường Long Xuyên, An Giang", strPtr("0918002007"), "Nội trợ", "active", nil},
		{"r18", "LX-MT", strPtr("089094000308"), "Võ Đức Thành", dateUTC(1994, 7, 17), "male", "kinh", "catholicism", "Phường Long Xuyên, An Giang", strPtr("0918002008"), "Kỹ sư CNTT", "active", nil},
		{"r19", "LX-MT", strPtr("089196000309"), "Bùi Thị Ngọc Ánh", dateUTC(1996, 12, 28), "female", "kinh", "catholicism", "Phường Rạch Giá, An Giang", strPtr("0918002009"), "Kế toán doanh nghiệp", "active", nil},
		{"r20", "LX-MT", strPtr("089099000310"), "Ngô Quang Huy", dateUTC(1999, 5, 9), "male", "kinh", "none", "Đặc khu Phú Quốc, An Giang", strPtr("0918002010"), "Công nhân KCN Bình Hoà", "active", nil},
		{"r21", "CM-LH", strPtr("089191000311"), "Đinh Thị Tuyết", dateUTC(1991, 10, 15), "female", "kinh", "caodaism", "Xã Chợ Mới, An Giang", strPtr("0918002011"), "Nhân viên văn phòng", "moved_out", strPtr("Đã chuyển cư trú sang TP. Cần Thơ")},
		{"r22", "LX-BK1", strPtr("089088000312"), "Châu Văn Sóc", dateUTC(1988, 2, 18), "male", "khmer", "buddhism", "Xã Tri Tôn, An Giang", strPtr("0918002012"), "Lái xe tải vận chuyển lúa gạo", "active", nil},
		{"r23", "RG-VTV", strPtr("089097000313"), "Huỳnh Minh Tú", dateUTC(1997, 9, 25), "male", "hoa", "buddhism", "Phường Rạch Giá, An Giang", strPtr("0918002013"), "Thiết kế đồ hoạ", "active", nil},
		{"r24", "CM-MH", strPtr("089090000314"), "Trần Quốc Tuấn", dateUTC(1990, 4, 11), "male", "kinh", "none", "Xã Chợ Mới, An Giang", strPtr("0918002014"), "Bác sĩ Trạm Y tế xã", "active", nil},

		// --- Age 60–85 (8 seniors: 4 active + 4 deceased / Khai tử) ---
		{"r25", "LX-DA1", strPtr("089058000401"), "Nguyễn Văn Hùng", dateUTC(1958, 5, 10), "male", "kinh", "hoahao", "Phường Long Xuyên, An Giang", strPtr("0918002201"), "Hưu trí", "active", nil},
		{"r26", "RG-NTT", strPtr("089161000402"), "Lê Thị Lan", dateUTC(1961, 11, 20), "female", "kinh", "buddhism", "Phường Rạch Giá, An Giang", strPtr("0918002202"), "Hưu trí", "active", nil},
		{"r27", "LX-BK1", strPtr("089055000403"), "Phan Văn Bảy", dateUTC(1955, 7, 8), "male", "kinh", "hoahao", "Phường Châu Đốc, An Giang", strPtr("0918002203"), "Cựu chiến binh", "active", nil},
		{"r28", "LX-MT", strPtr("089163000404"), "Võ Thị Sáu", dateUTC(1963, 2, 14), "female", "kinh", "none", "Phường Long Xuyên, An Giang", strPtr("0918002204"), "Nội trợ", "active", nil},
		{"r29", "LX-DA1", strPtr("089044000405"), "Nguyễn Văn Cư", dateUTC(1944, 6, 12), "male", "kinh", "hoahao", "Phường Long Xuyên, An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2026")},
		{"r30", "RG-NTT", strPtr("089148000406"), "Trần Thị Mười", dateUTC(1948, 3, 25), "female", "kinh", "buddhism", "Phường Rạch Giá, An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2026")},
		{"r31", "LX-BK1", strPtr("089042000407"), "Châu Văn Tư", dateUTC(1942, 12, 1), "male", "khmer", "buddhism", "Xã Tri Tôn, An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2025")},
		{"r32", "LX-MT", strPtr("089150000408"), "Phạm Thị Hoa", dateUTC(1950, 8, 19), "female", "kinh", "catholicism", "Phường Long Xuyên, An Giang", nil, "Hưu trí", "deceased", strPtr("Đã khai tử năm 2026")},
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

	// 6. Households (10 households: 9 active, 1 dissolved)
	hhDefs := []struct {
		code, hamletCode, addr, headKey, status string
	}{
		{"HO-AG001", "LX-DA1", "Số 12, Đường Hùng Vương, Khóm Đông An 1, Phường Long Xuyên", "r11", "active"},
		{"HO-AG002", "CM-MH", "Số 28, Tỉnh lộ 942, Ấp Mỹ Hoà, Xã Chợ Mới", "r24", "active"},
		{"HO-AG003", "LX-DA1", "Số 05, Đường Nguyễn Trãi, Khóm Đông An 1, Phường Long Xuyên", "r25", "active"},
		{"HO-AG004", "LX-DT5", "Số 45, Đường Hà Hoàng Hổ, Khóm Đông Thịnh 5, Phường Long Xuyên", "r14", "active"},
		{"HO-AG005", "RG-NTT", "Số 19, Đường Nguyễn Trung Trực, Khóm Nguyễn Trung Trực, Phường Rạch Giá", "r26", "active"},
		{"HO-AG006", "LX-BK1", "Số 33, Đường Hàm Nghi, Khóm Bình Khánh 1, Phường Long Xuyên", "r16", "active"},
		{"HO-AG007", "LX-BK1", "Số 72, Đường Lê Minh Ngươn, Khóm Bình Khánh 1, Phường Long Xuyên", "r22", "active"},
		{"HO-AG008", "LX-MT", "Số 08, Quốc lộ 91, Khóm Mỹ Thạnh, Phường Long Xuyên", "r18", "active"},
		{"HO-AG009", "LX-MT", "Số 114, Đường Trần Hưng Đạo, Khóm Mỹ Thạnh, Phường Long Xuyên", "r28", "active"},
		{"HO-AG010", "CM-LH", "Số 90, Đường Ven Sông Tiền, Ấp Long Hoà, Xã Chợ Mới", "r21", "dissolved"},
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

	// 7. Household Members (26 current members across households)
	memberDefs := []struct {
		hhCode, resKey, relCode string
		joined                  time.Time
	}{
		{"HO-AG001", "r11", "head", dateUTC(2000, 1, 1)},
		{"HO-AG001", "r12", "spouse", dateUTC(2000, 1, 1)},
		{"HO-AG001", "r13", "child", dateUTC(2003, 11, 5)},
		{"HO-AG001", "r06", "child", dateUTC(2017, 6, 1)},
		{"HO-AG001", "r01", "grandchild", today.AddDate(-1, -2, 0)},

		{"HO-AG002", "r24", "head", dateUTC(2018, 4, 1)},
		{"HO-AG002", "r05", "child", today.AddDate(-2, -1, 0)},

		{"HO-AG003", "r25", "head", dateUTC(1985, 5, 10)},

		{"HO-AG004", "r14", "head", dateUTC(2012, 5, 10)},
		{"HO-AG004", "r15", "spouse", dateUTC(2012, 5, 10)},
		{"HO-AG004", "r07", "child", dateUTC(2014, 5, 1)},
		{"HO-AG004", "r02", "child", today.AddDate(0, -10, 0)},

		{"HO-AG005", "r26", "head", dateUTC(1990, 2, 1)},
		{"HO-AG005", "r10", "grandchild", dateUTC(2018, 7, 1)},

		{"HO-AG006", "r16", "head", dateUTC(1998, 3, 15)},
		{"HO-AG006", "r17", "spouse", dateUTC(1998, 3, 15)},
		{"HO-AG006", "r08", "child", dateUTC(2011, 10, 1)},

		{"HO-AG007", "r22", "head", dateUTC(2015, 6, 1)},
		{"HO-AG007", "r03", "child", today.AddDate(-3, -4, 0)},
		{"HO-AG007", "r27", "parent", dateUTC(2015, 6, 1)},

		{"HO-AG008", "r18", "head", dateUTC(2020, 8, 1)},
		{"HO-AG008", "r19", "spouse", dateUTC(2020, 8, 1)},
		{"HO-AG008", "r04", "child", today.AddDate(-4, -6, 0)},

		{"HO-AG009", "r28", "head", dateUTC(1995, 9, 1)},
		{"HO-AG009", "r09", "grandchild", dateUTC(2010, 4, 1)},

		{"HO-AG010", "r21", "head", dateUTC(2016, 3, 1)},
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

	// 8. Residences (26 records compliant with Vietnamese Residence Law)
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
			{ResidentID: resIDs["r11"], HouseholdID: hhPtr("HO-AG001"), HamletID: hamletIDs["LX-DA1"], ResidenceType: "permanent", AddressDetail: "Số 12, Đường Hùng Vương, Khóm Đông An 1", StartDate: dateUTC(2000, 1, 1), Status: "active"},
			{ResidentID: resIDs["r12"], HouseholdID: hhPtr("HO-AG001"), HamletID: hamletIDs["LX-DA1"], ResidenceType: "permanent", AddressDetail: "Số 12, Đường Hùng Vương, Khóm Đông An 1", StartDate: dateUTC(2000, 1, 1), Status: "active"},
			{ResidentID: resIDs["r24"], HouseholdID: hhPtr("HO-AG002"), HamletID: hamletIDs["CM-MH"], ResidenceType: "permanent", AddressDetail: "Số 28, Tỉnh lộ 942, Ấp Mỹ Hoà", StartDate: dateUTC(2018, 4, 1), Status: "active"},
			{ResidentID: resIDs["r25"], HouseholdID: hhPtr("HO-AG003"), HamletID: hamletIDs["LX-DA1"], ResidenceType: "permanent", AddressDetail: "Số 05, Đường Nguyễn Trãi, Khóm Đông An 1", StartDate: dateUTC(1985, 5, 10), Status: "active"},
			{ResidentID: resIDs["r14"], HouseholdID: hhPtr("HO-AG004"), HamletID: hamletIDs["LX-DT5"], ResidenceType: "permanent", AddressDetail: "Số 45, Đường Hà Hoàng Hổ, Khóm Đông Thịnh 5", StartDate: dateUTC(2012, 5, 10), Status: "active"},
			{ResidentID: resIDs["r15"], HouseholdID: hhPtr("HO-AG004"), HamletID: hamletIDs["LX-DT5"], ResidenceType: "permanent", AddressDetail: "Số 45, Đường Hà Hoàng Hổ, Khóm Đông Thịnh 5", StartDate: dateUTC(2012, 5, 10), Status: "active"},
			{ResidentID: resIDs["r26"], HouseholdID: hhPtr("HO-AG005"), HamletID: hamletIDs["RG-NTT"], ResidenceType: "permanent", AddressDetail: "Số 19, Đường Nguyễn Trung Trực, Khóm Nguyễn Trung Trực", StartDate: dateUTC(1990, 2, 1), Status: "active"},
			{ResidentID: resIDs["r16"], HouseholdID: hhPtr("HO-AG006"), HamletID: hamletIDs["LX-BK1"], ResidenceType: "permanent", AddressDetail: "Số 33, Đường Hàm Nghi, Khóm Bình Khánh 1", StartDate: dateUTC(1998, 3, 15), Status: "active"},
			{ResidentID: resIDs["r22"], HouseholdID: hhPtr("HO-AG007"), HamletID: hamletIDs["LX-BK1"], ResidenceType: "permanent", AddressDetail: "Số 72, Đường Lê Minh Ngươn, Khóm Bình Khánh 1", StartDate: dateUTC(2015, 6, 1), Status: "active"},
			{ResidentID: resIDs["r18"], HouseholdID: hhPtr("HO-AG008"), HamletID: hamletIDs["LX-MT"], ResidenceType: "permanent", AddressDetail: "Số 08, Quốc lộ 91, Khóm Mỹ Thạnh", StartDate: dateUTC(2020, 8, 1), Status: "active"},
			{ResidentID: resIDs["r21"], HouseholdID: hhPtr("HO-AG010"), HamletID: hamletIDs["CM-LH"], ResidenceType: "permanent", AddressDetail: "Số 90, Đường Ven Sông Tiền, Ấp Long Hoà", StartDate: dateUTC(2016, 3, 1), Status: "cancelled", Reason: strPtr("Chuyển thường trú sang TP. Cần Thơ")},
			{ResidentID: resIDs["r29"], HouseholdID: hhPtr("HO-AG003"), HamletID: hamletIDs["LX-DA1"], ResidenceType: "permanent", AddressDetail: "Số 05, Đường Nguyễn Trãi, Khóm Đông An 1", StartDate: dateUTC(1985, 5, 10), Status: "cancelled", Reason: strPtr("Xoá đăng ký thường trú do khai tử")},

			// Temporary (9)
			// 3 active (valid > 15 days)
			{ResidentID: resIDs["r23"], HamletID: hamletIDs["RG-VTV"], ResidenceType: "temporary", AddressDetail: "Căn hộ 2B, Đường Mạc Cửu, Khóm Vĩnh Thanh Vân", StartDate: today.AddDate(0, -2, 0), EndDate: ptrDate(today.AddDate(1, 0, 0)), Status: "active", Reason: strPtr("Thuê nhà làm việc tự do tại Rạch Giá")},
			{ResidentID: resIDs["r19"], HouseholdID: hhPtr("HO-AG008"), HamletID: hamletIDs["LX-MT"], ResidenceType: "temporary", AddressDetail: "Số 08, Quốc lộ 91, Khóm Mỹ Thạnh", StartDate: today.AddDate(0, -1, 0), EndDate: ptrDate(today.AddDate(0, 11, 0)), Status: "active", Reason: strPtr("Tạm trú làm việc tại doanh nghiệp")},
			{ResidentID: resIDs["r17"], HamletID: hamletIDs["LX-BK1"], ResidenceType: "temporary", AddressDetail: "Nhà trọ Minh Phát, Khóm Bình Khánh 1", StartDate: today.AddDate(0, -3, 0), EndDate: ptrDate(today.AddDate(0, 6, 0)), Status: "active", Reason: strPtr("Ở tạm chăm sóc người thân")},
			// 3 expiring soon (3, 8, 14 days left)
			{ResidentID: resIDs["r20"], HamletID: hamletIDs["LX-MT"], ResidenceType: "temporary", AddressDetail: "Nhà trọ số 5, Gần KCN Bình Hoà, Khóm Mỹ Thạnh", StartDate: today.AddDate(0, -6, 0), EndDate: ptrDate(today.AddDate(0, 0, 3)), Status: "active", Reason: strPtr("Làm việc tại KCN Bình Hoà")},
			{ResidentID: resIDs["r13"], HamletID: hamletIDs["LX-DA1"], ResidenceType: "temporary", AddressDetail: "Nhà trọ Sinh Viên, Đường Ung Văn Khiêm, Khóm Đông An 1", StartDate: today.AddDate(-1, 0, 0), EndDate: ptrDate(today.AddDate(0, 0, 8)), Status: "active", Reason: strPtr("Thực tập tốt nghiệp Đại học An Giang")},
			{ResidentID: resIDs["r09"], HouseholdID: hhPtr("HO-AG009"), HamletID: hamletIDs["LX-MT"], ResidenceType: "temporary", AddressDetail: "Số 114, Đường Trần Hưng Đạo, Khóm Mỹ Thạnh", StartDate: today.AddDate(0, -5, 0), EndDate: ptrDate(today.AddDate(0, 0, 14)), Status: "active", Reason: strPtr("Tạm trú đi học Trường THPT Long Xuyên")},
			// 2 expired
			{ResidentID: resIDs["r20"], HamletID: hamletIDs["LX-DT5"], ResidenceType: "temporary", AddressDetail: "Nhà trọ Bình An, Khóm Đông Thịnh 5", StartDate: today.AddDate(-1, -4, 0), EndDate: ptrDate(today.AddDate(0, -2, 0)), Status: "expired", Reason: strPtr("Hết thời hạn hợp đồng thuê trọ")},
			{ResidentID: resIDs["r23"], HamletID: hamletIDs["LX-BK1"], ResidenceType: "temporary", AddressDetail: "Số 18, Đường Hàm Nghi, Khóm Bình Khánh 1", StartDate: today.AddDate(-1, 0, 0), EndDate: ptrDate(today.AddDate(0, 0, -5)), Status: "expired", Reason: strPtr("Quá hạn chưa gia hạn tạm trú")},
			// 1 cancelled
			{ResidentID: resIDs["r21"], HamletID: hamletIDs["LX-MT"], ResidenceType: "temporary", AddressDetail: "Số 40, Quốc lộ 91, Khóm Mỹ Thạnh", StartDate: today.AddDate(-1, -2, 0), EndDate: ptrDate(today.AddDate(0, 2, 0)), Status: "cancelled", Reason: strPtr("Đã chuyển khỏi địa bàn trước hạn")},

			// Temporary Absence (5)
			{ResidentID: resIDs["r13"], HouseholdID: hhPtr("HO-AG001"), HamletID: hamletIDs["LX-DA1"], ResidenceType: "temporary_absence", AddressDetail: "Ký túc xá Đại học Quốc gia (TP.HCM)", StartDate: today.AddDate(0, -2, 0), EndDate: ptrDate(today.AddDate(0, 0, 45)), Status: "active", Reason: strPtr("Trao đổi sinh viên học kỳ 2")},
			{ResidentID: resIDs["r22"], HouseholdID: hhPtr("HO-AG007"), HamletID: hamletIDs["LX-BK1"], ResidenceType: "temporary_absence", AddressDetail: "Công trình tuyến cao tốc Châu Đốc - Cần Thơ - Sóc Trăng", StartDate: today.AddDate(0, -1, 0), EndDate: nil, Status: "active", Reason: strPtr("Lái xe công trình dài ngày, chưa xác định ngày về")},
			{ResidentID: resIDs["r14"], HouseholdID: hhPtr("HO-AG004"), HamletID: hamletIDs["LX-DT5"], ResidenceType: "temporary_absence", AddressDetail: "Chi nhánh công ty tại TP. Cần Thơ", StartDate: today.AddDate(0, -1, -10), EndDate: ptrDate(today.AddDate(0, 0, 5)), Status: "active", Reason: strPtr("Công tác kỹ thuật ngắn hạn")},
			{ResidentID: resIDs["r24"], HouseholdID: hhPtr("HO-AG002"), HamletID: hamletIDs["CM-MH"], ResidenceType: "temporary_absence", AddressDetail: "Bệnh viện Đa khoa Trung tâm An Giang", StartDate: today.AddDate(0, -4, 0), EndDate: ptrDate(today.AddDate(0, -1, 0)), Status: "expired", Reason: strPtr("Đi tập huấn chuyên môn y tế")},
			{ResidentID: resIDs["r18"], HouseholdID: hhPtr("HO-AG008"), HamletID: hamletIDs["LX-MT"], ResidenceType: "temporary_absence", AddressDetail: "TP. Cần Thơ", StartDate: today.AddDate(0, -2, 0), EndDate: ptrDate(today.AddDate(0, 1, 0)), Status: "cancelled", Reason: strPtr("Huỷ kế hoạch công tác, đã trở về địa phương")},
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

	// 9. Vital Events (9 records: 5 birth, 4 death)
	var existingChanges int64
	db.WithContext(ctx).Model(&models.PopulationChangeModel{}).Count(&existingChanges)
	if existingChanges == 0 {
		hhPtr := func(code string) *uuid.UUID { id := hhIDs[code]; return &id }
		changes := []models.PopulationChangeModel{
			// 5 births (Khai sinh)
			{ResidentID: resIDs["r01"], HouseholdID: hhPtr("HO-AG001"), ChangeType: "birth", EffectiveDate: today.AddDate(-1, -2, 0), ReferenceNo: strPtr("KS-LX-2025-012"), Note: strPtr("Đăng ký khai sinh tại UBND Phường Long Xuyên")},
			{ResidentID: resIDs["r02"], HouseholdID: hhPtr("HO-AG004"), ChangeType: "birth", EffectiveDate: today.AddDate(0, -10, 0), ReferenceNo: strPtr("KS-LX-2026-001"), Note: strPtr("Đăng ký khai sinh mới tại Khóm Đông Thịnh 5")},
			{ResidentID: resIDs["r03"], HouseholdID: hhPtr("HO-AG007"), ChangeType: "birth", EffectiveDate: today.AddDate(-3, -4, 0), ReferenceNo: strPtr("KS-LX-2023-045"), Note: strPtr("Đăng ký khai sinh đúng hạn")},
			{ResidentID: resIDs["r04"], HouseholdID: hhPtr("HO-AG008"), ChangeType: "birth", EffectiveDate: today.AddDate(-4, -6, 0), ReferenceNo: strPtr("KS-LX-2022-031"), Note: strPtr("Đăng ký khai sinh tại Khóm Mỹ Thạnh")},
			{ResidentID: resIDs["r05"], HouseholdID: hhPtr("HO-AG002"), ChangeType: "birth", EffectiveDate: today.AddDate(-2, -1, 0), ReferenceNo: strPtr("KS-CM-2024-019"), Note: strPtr("Đăng ký khai sinh tại UBND Xã Chợ Mới")},

			// 4 deaths (Khai tử)
			{ResidentID: resIDs["r29"], HouseholdID: hhPtr("HO-AG003"), ChangeType: "death", EffectiveDate: today.AddDate(0, -3, 0), ReferenceNo: strPtr("KT-LX-2026-004"), Note: strPtr("Khai tử do tuổi cao tại Khóm Đông An 1")},
			{ResidentID: resIDs["r30"], HouseholdID: hhPtr("HO-AG005"), ChangeType: "death", EffectiveDate: today.AddDate(0, -2, 0), ReferenceNo: strPtr("KT-RG-2026-007"), Note: strPtr("Khai tử đúng hạn tại Phường Rạch Giá")},
			{ResidentID: resIDs["r31"], HouseholdID: hhPtr("HO-AG007"), ChangeType: "death", EffectiveDate: today.AddDate(-1, -1, 0), ReferenceNo: strPtr("KT-LX-2025-018"), Note: strPtr("Khai tử tại Khóm Bình Khánh 1")},
			{ResidentID: resIDs["r32"], HouseholdID: hhPtr("HO-AG009"), ChangeType: "death", EffectiveDate: today.AddDate(0, -1, 0), ReferenceNo: strPtr("KT-LX-2026-011"), Note: strPtr("Khai tử tại Khóm Mỹ Thạnh")},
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

	logger.Info("An Giang demo seed completed",
		"areas", len(hamletIDs),
		"schools", len(schoolDefs),
		"residents", len(resIDs),
		"households", len(hhIDs),
	)
	return nil
}
