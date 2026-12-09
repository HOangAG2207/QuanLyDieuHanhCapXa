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

type residentService struct {
	repo  ports.ResidentRepository
	audit ports.AuditRepository
}

// NewResidentService creates a ResidentService.
func NewResidentService(repo ports.ResidentRepository, audit ports.AuditRepository) ports.ResidentService {
	return &residentService{repo: repo, audit: audit}
}

func (s *residentService) List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *residentService) GetByID(ctx context.Context, id uuid.UUID) (domain.Resident, error) {
	res, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}
	if res.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(res.HamletID) {
		return domain.Resident{}, domain.ErrForbidden
	}
	return res, nil
}

func (s *residentService) Create(ctx context.Context, input domain.CreateResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error) {
	fullName := strings.TrimSpace(input.FullName)
	personalID := trimPtr(input.PersonalID)
	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = domain.ResidentStatusActive
	}

	if fullName == "" || input.DateOfBirth.IsZero() || !isValidGender(input.Gender) || !isValidResidentStatus(status) || !isValidPersonalID(personalID) {
		return domain.Resident{}, domain.ErrInvalidInput
	}
	if input.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(input.HamletID) {
		return domain.Resident{}, domain.ErrForbidden
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Resident{}, fmt.Errorf("generate resident id: %w", err)
	}
	now := time.Now().UTC()
	res := domain.Resident{
		ID:          id,
		HamletID:    input.HamletID,
		PersonalID:  personalID,
		FullName:    fullName,
		DateOfBirth: input.DateOfBirth,
		Gender:      input.Gender,
		EthnicityID: input.EthnicityID,
		ReligionID:  input.ReligionID,
		Hometown:    trimPtr(input.Hometown),
		Phone:       trimPtr(input.Phone),
		Occupation:       trimPtr(input.Occupation),
		Status:           status,
		FatherResidentID: input.FatherResidentID,
		MotherResidentID: input.MotherResidentID,
		Note:             trimPtr(input.Note),
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	if err := s.repo.Create(ctx, res, actorID); err != nil {
		return domain.Resident{}, err
	}

	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "resident",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *residentService) Update(ctx context.Context, id uuid.UUID, input domain.UpdateResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error) {
	fullName := strings.TrimSpace(input.FullName)
	personalID := trimPtr(input.PersonalID)
	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = domain.ResidentStatusActive
	}

	if fullName == "" || input.DateOfBirth.IsZero() || !isValidGender(input.Gender) || !isValidResidentStatus(status) || !isValidPersonalID(personalID) {
		return domain.Resident{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}
	scope := domain.AreaScopeFromContext(ctx)
	if existing.HamletID != nil && !scope.AllowsPtr(existing.HamletID) {
		return domain.Resident{}, domain.ErrForbidden
	}
	if input.HamletID != nil && !scope.AllowsPtr(input.HamletID) {
		return domain.Resident{}, domain.ErrForbidden
	}

	updated := existing
	if input.HamletID != nil {
		updated.HamletID = input.HamletID
	}
	updated.PersonalID = personalID
	updated.FullName = fullName
	updated.DateOfBirth = input.DateOfBirth
	updated.Gender = input.Gender
	updated.EthnicityID = input.EthnicityID
	updated.ReligionID = input.ReligionID
	updated.Hometown = trimPtr(input.Hometown)
	updated.Phone = trimPtr(input.Phone)
	if (input.FatherResidentID != nil && *input.FatherResidentID == id) ||
		(input.MotherResidentID != nil && *input.MotherResidentID == id) {
		return domain.Resident{}, domain.ErrInvalidInput
	}
	updated.Occupation = trimPtr(input.Occupation)
	updated.Status = status
	updated.FatherResidentID = input.FatherResidentID
	updated.MotherResidentID = input.MotherResidentID
	updated.Note = trimPtr(input.Note)
	updated.UpdatedAt = time.Now().UTC()

	if err := s.repo.Update(ctx, updated, actorID); err != nil {
		return domain.Resident{}, err
	}

	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "resident",
		ResourceID:   &reloaded.ID,
		OldData:      existing,
		NewData:      reloaded,
		IPAddress:    ip,
	})
	return reloaded, nil
}

func (s *residentService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}
	if !domain.AreaScopeFromContext(ctx).AllowsPtr(existing.HamletID) {
		return domain.ErrForbidden
	}
	if err := s.repo.SoftDelete(ctx, id, actorID, time.Now().UTC()); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "resident",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func isValidPersonalID(pid *string) bool {
	if pid == nil {
		return true
	}
	if len(*pid) != 12 {
		return false
	}
	for i := 0; i < len(*pid); i++ {
		if (*pid)[i] < '0' || (*pid)[i] > '9' {
			return false
		}
	}
	return true
}

func isValidGender(g string) bool {
	return g == domain.GenderMale || g == domain.GenderFemale
}

func isValidResidentStatus(st string) bool {
	return st == domain.ResidentStatusActive || st == domain.ResidentStatusDeceased || st == domain.ResidentStatusMovedOut
}
