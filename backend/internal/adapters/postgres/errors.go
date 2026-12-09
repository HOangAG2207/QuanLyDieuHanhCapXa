package postgres

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func mapDBError(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return domain.ErrNotFound
	}
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		return domain.ErrConflict
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505": // unique_violation
			return domain.ErrConflict
		case "23503": // foreign_key_violation
			return domain.ErrInvalidInput
		}
	}
	return err
}

// withConflictMessage replaces a bare unique-violation ErrConflict with a user-facing message.
func withConflictMessage(err error, msg string) error {
	if errors.Is(err, domain.ErrConflict) {
		var rule *domain.RuleError
		if !errors.As(err, &rule) {
			return domain.Conflict(msg)
		}
	}
	return err
}
