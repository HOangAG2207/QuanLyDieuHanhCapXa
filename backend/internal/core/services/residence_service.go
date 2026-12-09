package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type residenceService struct {
	repo  ports.ResidenceRepository
	audit ports.AuditRepository
}

// NewResidenceService creates a ResidenceService.
func NewResidenceService(repo ports.ResidenceRepository, audit ports.AuditRepository) ports.ResidenceService {
	return &residenceService{repo: repo, audit: audit}
}

func (s *residenceService) List(ctx context.Context, filter domain.ResidenceFilter) ([]domain.Residence, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *residenceService) Create(ctx context.Context, input domain.CreateResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error) {
	addr := strings.TrimSpace(input.AddressDetail)
	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = domain.ResidenceStatusActive
	}
	if input.ResidentID == uuid.Nil || input.HamletID == uuid.Nil || addr == "" || input.StartDate.IsZero() ||
		!isValidResidenceType(input.ResidenceType) || !isValidResidenceStatus(status) {
		return domain.Residence{}, domain.ErrInvalidInput
	}
	endDate, err := validateResidenceBusinessRules(input.ResidenceType, status, input.StartDate, input.EndDate)
	if err != nil {
		return domain.Residence{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(input.HamletID) {
		return domain.Residence{}, domain.ErrForbidden
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Residence{}, fmt.Errorf("generate residence id: %w", err)
	}
	now := time.Now().UTC()
	res := domain.Residence{
		ID:            id,
		ResidentID:    input.ResidentID,
		HouseholdID:   input.HouseholdID,
		HamletID:      input.HamletID,
		ResidenceType: input.ResidenceType,
		AddressDetail: addr,
		StartDate:     input.StartDate,
		EndDate:       endDate,
		Status:        status,
		Reason:        trimPtr(input.Reason),
		CreatedAt:     now,
		UpdatedAt:     now,
	}

	if err := s.repo.Create(ctx, res, actorID); err != nil {
		return domain.Residence{}, err
	}
	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Residence{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "residence",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *residenceService) Update(ctx context.Context, id uuid.UUID, input domain.UpdateResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error) {
	addr := strings.TrimSpace(input.AddressDetail)
	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = domain.ResidenceStatusActive
	}
	if input.HamletID == uuid.Nil || addr == "" || input.StartDate.IsZero() ||
		!isValidResidenceType(input.ResidenceType) || !isValidResidenceStatus(status) {
		return domain.Residence{}, domain.ErrInvalidInput
	}
	endDate, err := validateResidenceBusinessRules(input.ResidenceType, status, input.StartDate, input.EndDate)
	if err != nil {
		return domain.Residence{}, err
	}

	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Residence{}, err
	}
	scope := domain.AreaScopeFromContext(ctx)
	if !scope.Allows(existing.HamletID) || !scope.Allows(input.HamletID) {
		return domain.Residence{}, domain.ErrForbidden
	}

	updated := existing
	updated.HouseholdID = input.HouseholdID
	updated.HamletID = input.HamletID
	updated.ResidenceType = input.ResidenceType
	updated.AddressDetail = addr
	updated.StartDate = input.StartDate
	updated.EndDate = endDate
	updated.Status = status
	updated.Reason = trimPtr(input.Reason)
	updated.UpdatedAt = time.Now().UTC()

	if err := s.repo.Update(ctx, updated, actorID); err != nil {
		return domain.Residence{}, err
	}
	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Residence{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "residence",
		ResourceID:   &reloaded.ID,
		OldData:      existing,
		NewData:      reloaded,
		IPAddress:    ip,
	})
	return reloaded, nil
}

func (s *residenceService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(existing.HamletID) {
		return domain.ErrForbidden
	}
	if err := s.repo.SoftDelete(ctx, id, actorID, time.Now().UTC()); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "residence",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func (s *residenceService) ListPopulationChanges(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error) {
	return s.repo.ListPopulationChanges(ctx, filter)
}

func (s *residenceService) CreatePopulationChange(ctx context.Context, input domain.CreatePopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error) {
	if input.EffectiveDate.IsZero() || !isValidChangeType(input.ChangeType) {
		return domain.PopulationChange{}, domain.ErrInvalidInput
	}

	now := time.Now().UTC()
	residentID := input.ResidentID
	var newRes *domain.Resident

	if input.ChangeType == domain.ChangeTypeBirth && input.NewResident != nil {
		nr := input.NewResident
		fullName := strings.TrimSpace(nr.FullName)
		personalID := trimPtr(nr.PersonalID)
		dob := nr.DateOfBirth
		if dob.IsZero() {
			dob = input.EffectiveDate
		}
		if fullName == "" || !isValidGender(nr.Gender) || !isValidPersonalID(personalID) {
			return domain.PopulationChange{}, domain.ErrInvalidInput
		}
		if !domain.AreaScopeFromContext(ctx).AllowsPtr(nr.HamletID) {
			return domain.PopulationChange{}, domain.ErrForbidden
		}
		newResID, err := uuid.NewV7()
		if err != nil {
			return domain.PopulationChange{}, fmt.Errorf("generate resident id: %w", err)
		}
		residentID = newResID
		occ := trimPtr(nr.Occupation)
		if occ == nil {
			defaultOcc := "Trẻ sơ sinh"
			occ = &defaultOcc
		}
		newRes = &domain.Resident{
			ID:               newResID,
			HamletID:         nr.HamletID,
			PersonalID:       personalID,
			FullName:         fullName,
			DateOfBirth:      dob,
			Gender:           nr.Gender,
			EthnicityID:      nr.EthnicityID,
			ReligionID:       nr.ReligionID,
			Hometown:         trimPtr(nr.Hometown),
			Phone:            trimPtr(nr.Phone),
			Occupation:       occ,
			Status:           domain.ResidentStatusActive,
			FatherResidentID: nr.FatherResidentID,
			MotherResidentID: nr.MotherResidentID,
			Note:             trimPtr(nr.Note),
			CreatedAt:        now,
			UpdatedAt:        now,
		}
	} else if residentID == uuid.Nil {
		return domain.PopulationChange{}, domain.ErrInvalidInput
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.PopulationChange{}, fmt.Errorf("generate change id: %w", err)
	}
	ch := domain.PopulationChange{
		ID:                id,
		ResidentID:        residentID,
		HouseholdID:       input.HouseholdID,
		ChangeType:        input.ChangeType,
		EffectiveDate:     input.EffectiveDate,
		ReferenceNo:       trimPtr(input.ReferenceNo),
		Note:              trimPtr(input.Note),
		NewResident:       newRes,
		RegisterPermanent: input.RegisterPermanent,
		NewHeadResidentID: input.NewHeadResidentID,
		CreatedAt:         now,
	}

	if err := s.repo.CreatePopulationChange(ctx, ch, actorID); err != nil {
		return domain.PopulationChange{}, err
	}
	created, err := s.repo.FindPopulationChangeByID(ctx, id)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "population_change",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *residenceService) UpdatePopulationChange(ctx context.Context, id uuid.UUID, input domain.UpdatePopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error) {
	if input.EffectiveDate.IsZero() || !isValidChangeType(input.ChangeType) {
		return domain.PopulationChange{}, domain.ErrInvalidInput
	}
	existing, err := s.repo.FindPopulationChangeByID(ctx, id)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	updated := existing
	updated.HouseholdID = input.HouseholdID
	updated.ChangeType = input.ChangeType
	updated.EffectiveDate = input.EffectiveDate
	updated.ReferenceNo = trimPtr(input.ReferenceNo)
	updated.Note = trimPtr(input.Note)

	if err := s.repo.UpdatePopulationChange(ctx, updated); err != nil {
		return domain.PopulationChange{}, err
	}
	reloaded, err := s.repo.FindPopulationChangeByID(ctx, id)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "population_change",
		ResourceID:   &reloaded.ID,
		OldData:      existing,
		NewData:      reloaded,
		IPAddress:    ip,
	})
	return reloaded, nil
}

func (s *residenceService) DeletePopulationChange(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindPopulationChangeByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.DeletePopulationChange(ctx, id); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "population_change",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func isValidResidenceType(t string) bool {
	return t == domain.ResidenceTypePermanent || t == domain.ResidenceTypeTemporary || t == domain.ResidenceTypeTemporaryAbsence
}

func isValidResidenceStatus(st string) bool {
	return st == domain.ResidenceStatusActive || st == domain.ResidenceStatusExpired || st == domain.ResidenceStatusCancelled
}

// validateResidenceBusinessRules enforces Vietnamese Residence Law rules:
// - Permanent residence has no expiration date and cannot be marked expired.
// - Temporary residence requires an end date between 30 days and 2 years from start date.
// - Temporary absence allows an optional end date on or after start date.
func validateResidenceBusinessRules(residenceType, status string, startDate time.Time, endDate *time.Time) (*time.Time, error) {
	switch residenceType {
	case domain.ResidenceTypePermanent:
		if status == domain.ResidenceStatusExpired {
			return nil, domain.ErrInvalidInput
		}
		return nil, nil
	case domain.ResidenceTypeTemporary:
		if endDate == nil {
			return nil, domain.ErrInvalidInput
		}
		minEnd := startDate.AddDate(0, 0, 30)
		maxEnd := startDate.AddDate(2, 0, 0)
		if endDate.Before(minEnd) || endDate.After(maxEnd) {
			return nil, domain.ErrInvalidInput
		}
		return endDate, nil
	default:
		if endDate != nil && endDate.Before(startDate) {
			return nil, domain.ErrInvalidInput
		}
		return endDate, nil
	}
}

func isValidChangeType(t string) bool {
	switch t {
	case domain.ChangeTypeBirth, domain.ChangeTypeDeath, domain.ChangeTypeMoveIn,
		domain.ChangeTypeMoveOut, domain.ChangeTypeSplitHousehold, domain.ChangeTypeMergeHousehold:
		return true
	default:
		return false
	}
}
