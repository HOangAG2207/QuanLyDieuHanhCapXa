package main

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
)

// demoProfile holds the extended resident fields seeded for one demo resident key.
type demoProfile struct {
	marital   string
	education string
	military  string
	school    string // school code
	class     string
	workplace string
	email     string
	party     *time.Time
	youth     *time.Time
	deathAgo  int // months before today (deceased residents only)
	hiExpired bool
}

func d(y, m, day int) *time.Time { t := dateUTC(y, m, day); return &t }

// demoProfiles are hand-written so the UI shows every education level, marital status,
// military status, Party/Youth Union membership and health-insurance state.
var demoProfiles = map[string]demoProfile{
	"r01": {marital: "single", military: "not_applicable"},
	"r02": {marital: "single"},
	"r03": {marital: "single", military: "not_applicable", school: "MN-HS", class: "Mầm 2"},
	"r04": {marital: "single", school: "MN-NSN", class: "Lá 1"},
	"r05": {marital: "single", military: "not_applicable"},
	"r06": {marital: "single", education: "primary", school: "TH-LL", class: "Lớp 4A"},
	"r07": {marital: "single", education: "lower_secondary", military: "not_applicable", school: "THCS-NT", class: "Lớp 7A2"},
	"r08": {marital: "single", education: "upper_secondary", school: "THPT-LX", class: "Lớp 10A1", youth: d(2025, 3, 26)},
	"r09": {marital: "single", education: "upper_secondary", military: "not_applicable", school: "THPT-TNH", class: "Lớp 11 Toán", youth: d(2025, 3, 26)},
	"r10": {marital: "single", education: "primary", school: "TH-ND", class: "Lớp 3B"},
	"r11": {marital: "married", education: "upper_secondary", party: d(2005, 3, 2)},
	"r12": {marital: "married", education: "lower_secondary"},
	"r13": {marital: "single", education: "upper_secondary", military: "registered", workplace: "Trường Đại học An Giang", youth: d(2018, 3, 26)},
	"r14": {marital: "married", education: "university", military: "completed", workplace: "Công ty CP Cơ khí An Giang"},
	"r15": {marital: "married", education: "university", workplace: "Trường Tiểu học Lê Lợi", party: d(2012, 5, 19)},
	"r16": {marital: "married", education: "lower_secondary"},
	"r17": {marital: "married", education: "primary"},
	"r18": {marital: "married", education: "university", military: "completed", workplace: "VNPT An Giang", email: "thanh.vo@example.vn"},
	"r19": {marital: "married", education: "college", workplace: "Công ty TNHH Lúa gạo Mekong", email: "anh.bui@example.vn"},
	"r20": {marital: "single", education: "vocational", military: "completed", workplace: "KCN Bình Hoà", youth: d(2014, 3, 26), hiExpired: true},
	"r21": {marital: "divorced", education: "college"},
	"r22": {marital: "married", education: "lower_secondary", military: "exempted"},
	"r23": {marital: "single", education: "college", military: "deferred", email: "tu.huynh@example.vn"},
	"r24": {marital: "married", education: "postgraduate", military: "completed", workplace: "Trạm Y tế xã Chợ Mới", party: d(2015, 5, 19)},
	"r25": {marital: "widowed", education: "upper_secondary", military: "completed", party: d(1985, 9, 2)},
	"r26": {marital: "widowed", education: "primary"},
	"r27": {marital: "married", education: "lower_secondary", military: "completed", party: d(1975, 4, 30)},
	"r28": {marital: "widowed", education: "none"},
	"r29": {marital: "married", education: "primary", deathAgo: 3},
	"r30": {marital: "widowed", education: "none", deathAgo: 2},
	"r31": {marital: "married", education: "none", deathAgo: 13},
	"r32": {marital: "widowed", education: "primary", deathAgo: 1},
}

// applyDemoProfile fills the extended fields of a demo resident before it is inserted.
func applyDemoProfile(m *models.ResidentModel, key string, today time.Time, schools map[string]uuid.UUID) {
	p := demoProfiles[key]
	m.Nationality = "Việt Nam"
	m.BirthPlace = m.Hometown
	m.MaritalStatus = p.marital
	if m.MaritalStatus == "" {
		m.MaritalStatus = "single"
	}
	if p.education != "" {
		m.EducationLevel = strPtr(p.education)
	}
	if p.military != "" {
		m.MilitaryStatus = strPtr(p.military)
	}
	if id, ok := schools[p.school]; ok {
		m.SchoolID = &id
		m.ClassName = strPtr(p.class)
	}
	if p.workplace != "" {
		m.Workplace = strPtr(p.workplace)
	}
	if p.email != "" {
		m.Email = strPtr(p.email)
	}
	m.IsPartyMember, m.PartyJoinedDate = p.party != nil, p.party
	m.IsYouthUnionMember, m.YouthUnionJoinedDate = p.youth != nil, p.youth

	// CCCD issue date: the 2021 nationwide issuance, or the 14th birthday if later.
	if m.PersonalID != nil {
		issued := dateUTC(2021, 6, 15)
		if at14 := m.DateOfBirth.AddDate(14, 0, 0); at14.After(issued) {
			issued = at14
		}
		if !issued.After(today) {
			m.IDIssuedDate = &issued
			m.IDIssuedPlace = strPtr("Cục Cảnh sát QLHC về TTXH")
		}
	}

	if m.Status == "deceased" {
		death := today.AddDate(0, -p.deathAgo, 0)
		m.DateOfDeath = &death
		return
	}
	// Health insurance card: prefix by beneficiary group, digits from the resident key.
	prefix := "GD4"
	switch age := today.Year() - m.DateOfBirth.Year(); {
	case age < 6:
		prefix = "TE1"
	case age < 18:
		prefix = "HS4"
	case age >= 60:
		prefix = "HT2"
	}
	m.HealthInsuranceNo = strPtr(fmt.Sprintf("%s89%010s", prefix, key[1:]))
	expiry := dateUTC(today.Year(), 12, 31)
	if p.hiExpired {
		expiry = today.AddDate(0, -1, 0)
	}
	m.HealthInsuranceExpiry = &expiry
}

// demoPoverty marks a few households as poor / near-poor for the current year.
var demoPoverty = map[string]string{
	"HO-AG007": "near_poor",
	"HO-AG009": "poor",
}

// loadSchoolIDs maps school code to id.
func loadSchoolIDs(ctx context.Context, db *gorm.DB) (map[string]uuid.UUID, error) {
	var rows []models.SchoolModel
	if err := db.WithContext(ctx).Where("deleted_at IS NULL").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("load schools: %w", err)
	}
	out := make(map[string]uuid.UUID, len(rows))
	for _, r := range rows {
		out[r.Code] = r.ID
	}
	return out, nil
}

// seedDemoWelfares adds social welfare entitlements when none exist yet.
func seedDemoWelfares(ctx context.Context, db *gorm.DB, resIDs map[string]uuid.UUID, now time.Time, actorID uuid.UUID) error {
	var existing int64
	if err := db.WithContext(ctx).Model(&models.ResidentWelfareModel{}).Count(&existing).Error; err != nil {
		return err
	}
	if existing > 0 {
		return nil
	}
	defs := []struct {
		resKey, typeCode string
		level, decision  *string
		start            time.Time
	}{
		{"r27", "meritorious", nil, strPtr("QĐ 125/QĐ-UBND"), dateUTC(2010, 7, 27)},
		{"r28", "disability", strPtr("Nặng"), strPtr("QĐ 48/QĐ-UBND"), dateUTC(2019, 1, 1)},
		{"r26", "social_protection", nil, strPtr("QĐ 312/QĐ-UBND"), dateUTC(2022, 1, 1)},
		{"r09", "orphan", nil, strPtr("QĐ 77/QĐ-UBND"), dateUTC(2016, 9, 1)},
	}
	for _, w := range defs {
		var wt models.WelfareTypeModel
		if err := db.WithContext(ctx).Where("code = ?", w.typeCode).First(&wt).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				continue // catalog customized: skip silently
			}
			return err
		}
		id, _ := uuid.NewV7()
		if err := db.WithContext(ctx).Create(&models.ResidentWelfareModel{
			ID: id, ResidentID: resIDs[w.resKey], WelfareTypeID: wt.ID, Level: w.level, DecisionNo: w.decision,
			StartDate: w.start, CreatedAt: now, UpdatedAt: now, CreatedBy: &actorID, UpdatedBy: &actorID,
		}).Error; err != nil {
			return fmt.Errorf("seed welfare %s/%s: %w", w.resKey, w.typeCode, err)
		}
	}
	return nil
}

// seedDemoChanges adds population changes (move in/out, split/merge) when none exist yet.
func seedDemoChanges(ctx context.Context, db *gorm.DB, resIDs, hhIDs map[string]uuid.UUID, today, now time.Time, actorID uuid.UUID) error {
	var existing int64
	if err := db.WithContext(ctx).Model(&models.PopulationChangeModel{}).Count(&existing).Error; err != nil {
		return err
	}
	if existing > 0 {
		return nil
	}
	hh := func(code string) *uuid.UUID { id := hhIDs[code]; return &id }
	changes := []models.PopulationChangeModel{
		{ResidentID: resIDs["r21"], HouseholdID: hh("HO-AG010"), ChangeType: "move_out", EffectiveDate: today.AddDate(0, -8, 0),
			Place: strPtr("Phường Ninh Kiều, TP. Cần Thơ"), ReferenceNo: strPtr("CĐ-CM-2026-031"), Note: strPtr("Chuyển thường trú theo nơi làm việc mới")},
		{ResidentID: resIDs["r20"], ChangeType: "move_in", EffectiveDate: today.AddDate(0, -6, 0),
			Place: strPtr("Đặc khu Phú Quốc, An Giang"), Note: strPtr("Đến làm việc tại KCN Bình Hoà")},
		{ResidentID: resIDs["r23"], ChangeType: "move_in", EffectiveDate: today.AddDate(0, -2, 0),
			Place: strPtr("Phường Bến Thành, TP. Hồ Chí Minh"), Note: strPtr("Về quê làm việc tự do")},
		{ResidentID: resIDs["r18"], HouseholdID: hh("HO-AG008"), ChangeType: "split_household", EffectiveDate: dateUTC(2020, 8, 1),
			ReferenceNo: strPtr("TH-LX-2020-015"), Note: strPtr("Tách hộ lập hộ mới sau khi kết hôn")},
		{ResidentID: resIDs["r19"], HouseholdID: hh("HO-AG008"), ChangeType: "merge_household", EffectiveDate: dateUTC(2020, 8, 1),
			Note: strPtr("Nhập hộ chồng")},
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
	return nil
}
