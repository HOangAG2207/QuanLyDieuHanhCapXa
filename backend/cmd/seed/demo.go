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

func seedDemoData(ctx context.Context, logger *slog.Logger, db *gorm.DB, actorID uuid.UUID) error {
	now := time.Now().UTC()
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

	// 3. Administrative Units (3 levels: Level 1 Province -> Level 2 Commune/Ward -> Level 3 Hamlets)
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
		code, name, leader, phone string
		order                     int
	}{
		{"THON-1", "Thôn 1 (Đông Hoà)", "Nguyễn Văn Hùng", "0900001001", 1},
		{"THON-2", "Thôn 2 (Tây An)", "Phạm Thị Lan", "0900001002", 2},
		{"THON-3", "Thôn 3 (Nam Sơn)", "Hoàng Văn Dũng", "0900001003", 3},
		{"TDP-TT", "Tổ dân phố Trung tâm", "Đặng Thị Mai", "0900001004", 4},
	}
	hamletIDs := make(map[string]uuid.UUID, len(hamletDefs))
	for _, h := range hamletDefs {
		var m models.HamletModel
		err := db.WithContext(ctx).Where("code = ? AND deleted_at IS NULL", h.code).First(&m).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			id, _ := uuid.NewV7()
			m = models.HamletModel{
				ID: id, ParentID: &communeModel.ID, Level: 3, UnitType: "hamlet",
				Code: h.code, Name: h.name, LeaderName: strPtr(h.leader), LeaderPhone: strPtr(h.phone),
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
	var ethKinh, ethTay models.EthnicityModel
	_ = db.WithContext(ctx).Where("code = ?", "kinh").First(&ethKinh).Error
	_ = db.WithContext(ctx).Where("code = ?", "tay").First(&ethTay).Error

	var relNone, relBuddha models.ReligionModel
	_ = db.WithContext(ctx).Where("code = ?", "none").First(&relNone).Error
	_ = db.WithContext(ctx).Where("code = ?", "buddhism").First(&relBuddha).Error

	relTypes := map[string]uuid.UUID{}
	var rtRows []models.RelationshipTypeModel
	if err := db.WithContext(ctx).Find(&rtRows).Error; err != nil {
		return err
	}
	for _, rt := range rtRows {
		relTypes[rt.Code] = rt.ID
	}

	// 4. Synthetic Residents (12 fake citizens, prefix 099...)
	type resDef struct {
		key        string
		pid        *string
		fullName   string
		dob        time.Time
		gender     string
		ethID      *uuid.UUID
		relID      *uuid.UUID
		phone      *string
		occupation string
		status     string
	}
	resDefs := []resDef{
		{"r1", strPtr("099075000101"), "Nguyễn Văn An", dateUTC(1975, 3, 14), "male", &ethKinh.ID, &relNone.ID, strPtr("0900002001"), "Nông dân", "active"},
		{"r2", strPtr("099178000102"), "Trần Thị Bình", dateUTC(1978, 8, 22), "female", &ethKinh.ID, &relBuddha.ID, strPtr("0900002002"), "Buôn bán nhỏ", "active"},
		{"r3", strPtr("099203000103"), "Nguyễn Minh Khôi", dateUTC(2003, 11, 5), "male", &ethKinh.ID, &relNone.ID, strPtr("0900002003"), "Sinh viên", "active"},
		{"r4", strPtr("099082000201"), "Lê Hoàng Nam", dateUTC(1982, 1, 19), "male", &ethKinh.ID, &relNone.ID, strPtr("0900002004"), "Kỹ sư cơ khí", "active"},
		{"r5", strPtr("099185000202"), "Phạm Thu Hà", dateUTC(1985, 6, 30), "female", &ethKinh.ID, &relNone.ID, strPtr("0900002005"), "Giáo viên tiểu học", "active"},
		{"r6", nil, "Lê Bảo Ngọc", dateUTC(2026, 2, 10), "female", &ethKinh.ID, &relNone.ID, nil, "Trẻ nhỏ", "active"},
		{"r7", strPtr("099068000301"), "Hoàng Văn Long", dateUTC(1968, 9, 12), "male", &ethTay.ID, &relNone.ID, strPtr("0900002007"), "Thợ mộc", "active"},
		{"r8", strPtr("099170000302"), "Đỗ Thị Kim Oanh", dateUTC(1970, 4, 3), "female", &ethKinh.ID, &relBuddha.ID, strPtr("0900002008"), "Nội trợ", "active"},
		{"r9", strPtr("099094000401"), "Vũ Đức Thành", dateUTC(1994, 7, 17), "male", &ethKinh.ID, &relNone.ID, strPtr("0900002009"), "Nhân viên kỹ thuật", "active"},
		{"r10", strPtr("099196000402"), "Bùi Thị Ngọc Ánh", dateUTC(1996, 12, 28), "female", &ethKinh.ID, &relNone.ID, strPtr("0900002010"), "Kế toán", "active"},
		{"r11", strPtr("099099000501"), "Ngô Quang Huy", dateUTC(1999, 5, 9), "male", &ethKinh.ID, &relNone.ID, strPtr("0900002011"), "Công nhân khu công nghiệp", "active"},
		{"r12", strPtr("099091000502"), "Đinh Thị Tuyết", dateUTC(1991, 10, 15), "female", &ethKinh.ID, &relNone.ID, strPtr("0900002012"), "Chuyển nơi ở", "moved_out"},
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
			m = models.ResidentModel{
				ID: id, PersonalID: rd.pid, FullName: rd.fullName, DateOfBirth: rd.dob, Gender: rd.gender,
				EthnicityID: rd.ethID, ReligionID: rd.relID, Hometown: strPtr("Xã Mẫu (Dữ liệu ảo)"),
				Phone: rd.phone, Occupation: strPtr(rd.occupation), Status: rd.status,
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

	// 5. Households (4 households)
	hhDefs := []struct {
		code, hamletCode, addr, headKey string
	}{
		{"HO-001", "THON-1", "Số 12, Đội 1, Thôn 1", "r1"},
		{"HO-002", "THON-2", "Số 45, Đường Liên Thôn, Thôn 2", "r4"},
		{"HO-003", "THON-3", "Xóm Đồi, Thôn 3", "r7"},
		{"HO-004", "TDP-TT", "Số 08, Phố Chợ, Tổ dân phố Trung tâm", "r9"},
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
				HeadResidentID: &headID, Status: "active",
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

	// 6. Household Members (10 members)
	memberDefs := []struct {
		hhCode, resKey, relCode string
		joined                  time.Time
	}{
		{"HO-001", "r1", "head", dateUTC(2000, 1, 1)},
		{"HO-001", "r2", "spouse", dateUTC(2000, 1, 1)},
		{"HO-001", "r3", "child", dateUTC(2003, 11, 5)},
		{"HO-002", "r4", "head", dateUTC(2012, 5, 10)},
		{"HO-002", "r5", "spouse", dateUTC(2012, 5, 10)},
		{"HO-002", "r6", "child", dateUTC(2026, 2, 10)},
		{"HO-003", "r7", "head", dateUTC(1998, 3, 15)},
		{"HO-003", "r8", "spouse", dateUTC(1998, 3, 15)},
		{"HO-004", "r9", "head", dateUTC(2020, 8, 1)},
		{"HO-004", "r10", "spouse", dateUTC(2020, 8, 1)},
	}
	for _, md := range memberDefs {
		var cnt int64
		db.WithContext(ctx).Model(&models.HouseholdMemberModel{}).
			Where("resident_id = ? AND is_current = true", resIDs[md.resKey]).
			Count(&cnt)
		if cnt == 0 {
			id, _ := uuid.NewV7()
			m := models.HouseholdMemberModel{
				ID: id, HouseholdID: hhIDs[md.hhCode], ResidentID: resIDs[md.resKey],
				RelationshipID: relTypes[md.relCode], JoinedAt: md.joined, IsCurrent: true,
				CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
			}
			if err := db.WithContext(ctx).Create(&m).Error; err != nil {
				return fmt.Errorf("seed household member %s: %w", md.resKey, err)
			}
		}
	}

	// 7. Residences (8 records: 5 permanent, 2 temporary expiring in 10-15 days, 1 temporary_absence)
	var existingResidences int64
	db.WithContext(ctx).Model(&models.ResidenceModel{}).Where("deleted_at IS NULL").Count(&existingResidences)
	if existingResidences == 0 {
		in10Days := now.AddDate(0, 0, 10)
		in15Days := now.AddDate(0, 0, 15)
		in60Days := now.AddDate(0, 0, 60)

		hh1, hh2, hh3, hh4 := hhIDs["HO-001"], hhIDs["HO-002"], hhIDs["HO-003"], hhIDs["HO-004"]
		residences := []models.ResidenceModel{
			{ResidentID: resIDs["r1"], HouseholdID: &hh1, HamletID: hamletIDs["THON-1"], ResidenceType: "permanent", AddressDetail: "Số 12, Đội 1, Thôn 1", StartDate: dateUTC(2000, 1, 1), Status: "active"},
			{ResidentID: resIDs["r2"], HouseholdID: &hh1, HamletID: hamletIDs["THON-1"], ResidenceType: "permanent", AddressDetail: "Số 12, Đội 1, Thôn 1", StartDate: dateUTC(2000, 1, 1), Status: "active"},
			{ResidentID: resIDs["r4"], HouseholdID: &hh2, HamletID: hamletIDs["THON-2"], ResidenceType: "permanent", AddressDetail: "Số 45, Đường Liên Thôn, Thôn 2", StartDate: dateUTC(2012, 5, 10), Status: "active"},
			{ResidentID: resIDs["r7"], HouseholdID: &hh3, HamletID: hamletIDs["THON-3"], ResidenceType: "permanent", AddressDetail: "Xóm Đồi, Thôn 3", StartDate: dateUTC(1998, 3, 15), Status: "active"},
			{ResidentID: resIDs["r9"], HouseholdID: &hh4, HamletID: hamletIDs["TDP-TT"], ResidenceType: "permanent", AddressDetail: "Số 08, Phố Chợ, TDP Trung tâm", StartDate: dateUTC(2020, 8, 1), Status: "active"},
			// 2 temporary residences expiring soon (triggers Dashboard warning highlight!)
			{ResidentID: resIDs["r11"], HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary", AddressDetail: "Nhà trọ số 5, TDP Trung tâm", StartDate: now.AddDate(0, -6, 0), EndDate: &in10Days, Status: "active", Reason: strPtr("Làm việc tại khu công nghiệp")},
			{ResidentID: resIDs["r10"], HouseholdID: &hh4, HamletID: hamletIDs["TDP-TT"], ResidenceType: "temporary", AddressDetail: "Số 08, Phố Chợ, TDP Trung tâm", StartDate: now.AddDate(0, -3, 0), EndDate: &in15Days, Status: "active", Reason: strPtr("Tạm trú gia hạn định kỳ")},
			// 1 temporary absence
			{ResidentID: resIDs["r3"], HouseholdID: &hh1, HamletID: hamletIDs["THON-1"], ResidenceType: "temporary_absence", AddressDetail: "Ký túc xá Đại học (TP.HCM)", StartDate: now.AddDate(0, -2, 0), EndDate: &in60Days, Status: "active", Reason: strPtr("Đi học đại học")},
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

	// 8. Population Changes (4 records)
	var existingChanges int64
	db.WithContext(ctx).Model(&models.PopulationChangeModel{}).Count(&existingChanges)
	if existingChanges == 0 {
		hh2, hh4 := hhIDs["HO-002"], hhIDs["HO-004"]
		changes := []models.PopulationChangeModel{
			{ResidentID: resIDs["r6"], HouseholdID: &hh2, ChangeType: "birth", EffectiveDate: dateUTC(2026, 2, 10), ReferenceNo: strPtr("KS-2026-001"), Note: strPtr("Đăng ký khai sinh mới")},
			{ResidentID: resIDs["r11"], ChangeType: "move_in", EffectiveDate: now.AddDate(0, -6, 0), ReferenceNo: strPtr("TT-2026-014"), Note: strPtr("Chuyển đến làm việc và đăng ký tạm trú")},
			{ResidentID: resIDs["r9"], HouseholdID: &hh4, ChangeType: "split_household", EffectiveDate: dateUTC(2020, 8, 1), ReferenceNo: strPtr("TH-2020-009"), Note: strPtr("Tách hộ lập gia đình riêng")},
			{ResidentID: resIDs["r12"], ChangeType: "move_out", EffectiveDate: now.AddDate(0, -1, 0), ReferenceNo: strPtr("CD-2026-003"), Note: strPtr("Chuyển cư trú sang địa phương khác")},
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
