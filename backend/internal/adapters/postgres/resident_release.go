package postgres

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// residentRelease describes a resident leaving the area for good (chuyển đi, khai tử).
type residentRelease struct {
	ResidentID    uuid.UUID
	Status        string     // new resident status
	Date          time.Time  // date the resident left / died
	DateOfDeath   *time.Time // set for khai tử
	ResidenceNote string     // reason written on cancelled residence registrations
	HeadConflict  string     // message when the resident heads a household with other members
	At            time.Time
	ActorID       uuid.UUID
}

// releaseResident updates the resident's status, cancels their active residence
// registrations and ends their household membership. A household whose head is the only
// member is dissolved; a head with other members is rejected so a new head is chosen first.
func releaseResident(tx *gorm.DB, rel residentRelease) error {
	var headed []models.HouseholdModel
	if err := tx.Where("head_resident_id = ? AND deleted_at IS NULL", rel.ResidentID).Find(&headed).Error; err != nil {
		return mapDBError(err)
	}
	for _, hh := range headed {
		var others int64
		if err := tx.Model(&models.HouseholdMemberModel{}).
			Where("household_id = ? AND resident_id <> ? AND is_current = true", hh.ID, rel.ResidentID).
			Count(&others).Error; err != nil {
			return mapDBError(err)
		}
		if others > 0 {
			return domain.Conflict(rel.HeadConflict)
		}
		if err := tx.Model(&models.HouseholdModel{}).Where("id = ?", hh.ID).
			Updates(map[string]any{"head_resident_id": nil, "status": domain.HouseholdStatusDissolved,
				"updated_at": rel.At, "updated_by": rel.ActorID}).Error; err != nil {
			return mapDBError(err)
		}
	}

	updates := map[string]any{"status": rel.Status, "updated_at": rel.At, "updated_by": rel.ActorID}
	if rel.DateOfDeath != nil {
		updates["date_of_death"] = *rel.DateOfDeath
	}
	if err := tx.Model(&models.ResidentModel{}).
		Where("id = ? AND deleted_at IS NULL", rel.ResidentID).
		Updates(updates).Error; err != nil {
		return mapDBError(err)
	}
	if err := tx.Model(&models.ResidenceModel{}).
		Where("resident_id = ? AND status = ? AND deleted_at IS NULL", rel.ResidentID, domain.ResidenceStatusActive).
		Updates(map[string]any{
			"status":     domain.ResidenceStatusCancelled,
			"end_date":   rel.Date,
			"reason":     rel.ResidenceNote,
			"updated_at": rel.At,
			"updated_by": rel.ActorID,
		}).Error; err != nil {
		return mapDBError(err)
	}
	return mapDBError(tx.Model(&models.HouseholdMemberModel{}).
		Where("resident_id = ? AND is_current = true", rel.ResidentID).
		Updates(map[string]any{"is_current": false, "left_at": rel.Date, "updated_at": rel.At, "updated_by": rel.ActorID}).Error)
}
