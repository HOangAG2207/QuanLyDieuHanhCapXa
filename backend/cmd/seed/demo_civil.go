package main

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// demoCivilParty is a party of a demo registration: either a demo resident (key) or a
// person who is not a resident (name only).
type demoCivilParty struct {
	role         string
	key          string
	name         string
	gender       string
	dob          *time.Time
	relationship string
	prevStatus   string
}

type demoCivilReg struct {
	regType    string
	no         string
	registered time.Time
	areaKey    string // resident whose area the registration belongs to
	details    domain.CivilDetails
	parties    []demoCivilParty
	note       string
}

// seedDemoCivil fills the civil status book with registrations matching the demo residents:
// khai sinh of the 5 young children, khai tử of the 4 deceased elders, 2 kết hôn, and one
// registration of each other type. Parents recorded by khai sinh / nhận cha are linked on
// the residents' records, as the API would do.
func seedDemoCivil(ctx context.Context, db *gorm.DB, resIDs map[string]uuid.UUID, today, now time.Time, actorID uuid.UUID) error {
	var existing int64
	if err := db.WithContext(ctx).Model(&models.CivilRegistrationModel{}).Count(&existing).Error; err != nil {
		return err
	}
	if existing > 0 {
		return nil
	}

	residents := map[string]models.ResidentModel{}
	for key, id := range resIDs {
		var m models.ResidentModel
		if err := db.WithContext(ctx).Where("id = ?", id).First(&m).Error; err != nil {
			return fmt.Errorf("load demo resident %s: %w", key, err)
		}
		residents[key] = m
	}
	dob := func(key string) time.Time { return residents[key].DateOfBirth }
	deathDate := func(key string) time.Time { return *residents[key].DateOfDeath }
	d := func(t time.Time) *time.Time { return &t }

	births := []struct{ child, father, mother, declarant, rel string }{
		{"r01", "", "", "r12", "Bà nội"},
		{"r02", "r14", "r15", "r14", "Cha"},
		{"r03", "", "", "r22", "Cha"}, // father recognised later by nhận cha
		{"r04", "r18", "r19", "r19", "Mẹ"},
		{"r05", "r24", "", "r24", "Cha"},
	}
	var regs []demoCivilReg
	for i, b := range births {
		reg := demoCivilReg{
			regType:    domain.CivilTypeBirth,
			no:         fmt.Sprintf("%02d/%d", i+1, dob(b.child).Year()),
			registered: dob(b.child).AddDate(0, 0, 20),
			areaKey:    b.child,
			details:    domain.CivilDetails{BirthPlace: residents[b.child].BirthPlace},
			parties:    []demoCivilParty{{role: domain.PartyChild, key: b.child}},
		}
		if b.father != "" {
			reg.parties = append(reg.parties, demoCivilParty{role: domain.PartyFather, key: b.father})
		}
		if b.mother != "" {
			reg.parties = append(reg.parties, demoCivilParty{role: domain.PartyMother, key: b.mother})
		}
		reg.parties = append(reg.parties, demoCivilParty{role: domain.PartyDeclarant, key: b.declarant, relationship: b.rel})
		regs = append(regs, reg)
	}

	deaths := []struct{ key, place, cause, declarant, rel string }{
		{"r29", "Tại nhà riêng, Khóm Đông An 1", "Già yếu", "Nguyễn Văn Hùng", "Con trai"},
		{"r30", "Bệnh viện Đa khoa Kiên Giang", "Bệnh tim mạch", "Lê Thị Lan", "Con dâu"},
		{"r31", "Tại nhà riêng, Khóm Bình Khánh 1", "Già yếu", "Châu Văn Sóc", "Cháu nội"},
		{"r32", "Bệnh viện Đa khoa Trung tâm An Giang", "Tai biến mạch máu não", "Võ Thị Sáu", "Con gái"},
	}
	for i, x := range deaths {
		regs = append(regs, demoCivilReg{
			regType:    domain.CivilTypeDeath,
			no:         fmt.Sprintf("%02d/%d", i+1, deathDate(x.key).Year()),
			registered: deathDate(x.key).AddDate(0, 0, 5),
			areaKey:    x.key,
			details:    domain.CivilDetails{DeathDate: d(deathDate(x.key)), DeathPlace: strPtr(x.place), DeathCause: strPtr(x.cause)},
			parties: []demoCivilParty{
				{role: domain.PartyDeceased, key: x.key, prevStatus: domain.ResidentStatusActive},
				{role: domain.PartyDeclarant, name: x.declarant, relationship: x.rel},
			},
		})
	}

	regs = append(regs,
		demoCivilReg{
			regType: domain.CivilTypeMarriage, no: "12/2010", registered: dateUTC(2010, 5, 20), areaKey: "r14",
			parties: []demoCivilParty{
				{role: domain.PartyHusband, key: "r14", prevStatus: domain.MaritalSingle},
				{role: domain.PartyWife, key: "r15", prevStatus: domain.MaritalSingle},
			},
		},
		demoCivilReg{
			regType: domain.CivilTypeMarriage, no: "08/2020", registered: dateUTC(2020, 7, 15), areaKey: "r18",
			parties: []demoCivilParty{
				{role: domain.PartyHusband, key: "r18", prevStatus: domain.MaritalSingle},
				{role: domain.PartyWife, key: "r19", prevStatus: domain.MaritalSingle},
			},
		},
		demoCivilReg{
			regType: domain.CivilTypeMaritalStatus, no: "21/2026", registered: today.AddDate(0, -1, 0), areaKey: "r20",
			details: domain.CivilDetails{
				Purpose:         strPtr("Đăng ký kết hôn tại UBND Đặc khu Phú Quốc"),
				ConfirmedStatus: strPtr(domain.MaritalSingle),
				ValidUntil:      d(today.AddDate(0, 5, 0)),
			},
			parties: []demoCivilParty{{role: domain.PartyRequester, key: "r20"}},
		},
		demoCivilReg{
			regType: domain.CivilTypeParentChild, no: "02/2024", registered: dateUTC(2024, 3, 12), areaKey: "r03",
			details: domain.CivilDetails{RecognitionType: strPtr(domain.RecognitionFather)},
			parties: []demoCivilParty{
				{role: domain.PartyParent, key: "r22"},
				{role: domain.PartyChild, key: "r03"},
			},
			note: "Nhận cha cho con sau khi bổ sung chứng cứ ADN",
		},
		demoCivilReg{
			regType: domain.CivilTypeGuardianship, no: "01/2024", registered: dateUTC(2024, 9, 5), areaKey: "r09",
			details: domain.CivilDetails{GuardianshipType: strPtr(domain.GuardianshipLegal)},
			parties: []demoCivilParty{
				{role: domain.PartyGuardian, key: "r28", relationship: "Bà ngoại"},
				{role: domain.PartyWard, key: "r09"},
			},
		},
		demoCivilReg{
			regType: domain.CivilTypeCivilStatusChange, no: "05/2025", registered: dateUTC(2025, 6, 18), areaKey: "r10",
			details: domain.CivilDetails{
				ChangeKind:   strPtr(domain.StatusChangeCorrection),
				ChangedField: strPtr("Họ, chữ đệm, tên"),
				OldValue:     strPtr("Đặng Phương Nhị"),
				NewValue:     strPtr("Đặng Phương Nhi"),
				Reason:       strPtr("Sai sót của cán bộ khi ghi sổ khai sinh"),
			},
			parties: []demoCivilParty{
				{role: domain.PartySubject, key: "r10"},
				{role: domain.PartyDeclarant, name: "Đặng Văn Long", relationship: "Cha"},
			},
		},
	)

	for _, r := range regs {
		if err := insertDemoCivil(ctx, db, r, residents, now, actorID); err != nil {
			return err
		}
	}

	// Parents recorded by the registrations are linked on the residents' records.
	links := []struct{ child, column, parent string }{
		{"r02", "father_resident_id", "r14"}, {"r02", "mother_resident_id", "r15"},
		{"r04", "father_resident_id", "r18"}, {"r04", "mother_resident_id", "r19"},
		{"r05", "father_resident_id", "r24"},
		{"r03", "father_resident_id", "r22"},
	}
	for _, l := range links {
		if err := db.WithContext(ctx).Model(&models.ResidentModel{}).Where("id = ?", resIDs[l.child]).
			Update(l.column, resIDs[l.parent]).Error; err != nil {
			return fmt.Errorf("link parent of %s: %w", l.child, err)
		}
	}
	return nil
}

func insertDemoCivil(ctx context.Context, db *gorm.DB, r demoCivilReg, residents map[string]models.ResidentModel, now time.Time, actorID uuid.UUID) error {
	details, err := json.Marshal(r.details)
	if err != nil {
		return err
	}
	id, _ := uuid.NewV7()
	reg := models.CivilRegistrationModel{
		ID:               id,
		RegistrationType: r.regType,
		RegistrationNo:   r.no,
		BookNo:           strPtr(fmt.Sprintf("01/%d", r.registered.Year())),
		RegisteredDate:   r.registered,
		HamletID:         residents[r.areaKey].HamletID,
		SignerName:       strPtr("Nguyễn Hoàng Phúc"),
		SignerPosition:   strPtr("Phó Chủ tịch UBND"),
		Details:          string(details),
		CreatedAt:        now,
		UpdatedAt:        now,
		CreatedBy:        &actorID,
		UpdatedBy:        &actorID,
	}
	if r.note != "" {
		reg.Note = strPtr(r.note)
	}
	if err := db.WithContext(ctx).Omit("Parties", "Hamlet").Create(&reg).Error; err != nil {
		return fmt.Errorf("seed civil registration %s %s: %w", r.regType, r.no, err)
	}

	for i, p := range r.parties {
		pid, _ := uuid.NewV7()
		row := models.CivilRegistrationPartyModel{ID: pid, RegistrationID: id, Role: p.role, SortOrder: i}
		if p.key != "" {
			res := residents[p.key]
			rid, nat, gender, birth := res.ID, res.Nationality, res.Gender, res.DateOfBirth
			row.ResidentID = &rid
			row.FullName = res.FullName
			row.DateOfBirth = &birth
			row.Gender = &gender
			row.PersonalID = res.PersonalID
			row.EthnicityID = res.EthnicityID
			row.Nationality = &nat
		} else {
			row.FullName = p.name
			row.DateOfBirth = p.dob
			if p.gender != "" {
				row.Gender = strPtr(p.gender)
			}
		}
		if p.relationship != "" {
			row.Relationship = strPtr(p.relationship)
		}
		if p.prevStatus != "" {
			row.PreviousStatus = strPtr(p.prevStatus)
		}
		if err := db.WithContext(ctx).Omit("Ethnicity").Create(&row).Error; err != nil {
			return fmt.Errorf("seed civil party %s of %s: %w", p.role, r.no, err)
		}
	}
	return nil
}
