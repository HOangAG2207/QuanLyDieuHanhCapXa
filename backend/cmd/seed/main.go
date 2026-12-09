// Command seed creates the initial administrator account (idempotent).
// Pass -demo to also populate realistic synthetic data for exploring the UI.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/password"
)

func main() {
	withDemo := flag.Bool("demo", false, "also seed synthetic demo data (departments, hamlets, residents, households, residences)")
	resetDemo := flag.Bool("reset-demo", false, "clear resident/household/residence/population_change tables before seeding demo data")
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stdout, nil))
	if err := run(logger, *withDemo, *resetDemo); err != nil {
		logger.Error("seed failed", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger, withDemo, resetDemo bool) error {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		return errors.New("DATABASE_URL is required")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	db, err := postgres.NewDB(ctx, dbURL)
	if err != nil {
		return err
	}
	defer db.Close()

	adminID, err := ensureAdmin(ctx, logger, db.Gorm)
	if err != nil {
		return err
	}

	if withDemo {
		if resetDemo {
			if err := resetDemoResidentTables(ctx, logger, db.Gorm); err != nil {
				return err
			}
		}
		if err := seedDemoData(ctx, logger, db.Gorm, adminID); err != nil {
			return err
		}
	}
	return nil
}

func ensureAdmin(ctx context.Context, logger *slog.Logger, db *gorm.DB) (uuid.UUID, error) {
	username := strings.TrimSpace(os.Getenv("ADMIN_USERNAME"))
	if username == "" {
		username = "superAdmin"
	}

	var existing models.UserModel
	err := db.WithContext(ctx).
		Where("username = ? AND deleted_at IS NULL", username).
		First(&existing).Error
	if err == nil {
		logger.Info("admin user already exists, skipping", "username", username, "user_id", existing.ID)
		return existing.ID, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return uuid.Nil, fmt.Errorf("check existing admin: %w", err)
	}

	rawPassword := os.Getenv("ADMIN_PASSWORD")
	if len(rawPassword) < 8 {
		return uuid.Nil, errors.New("ADMIN_PASSWORD is required and must be at least 8 characters")
	}
	fullName := strings.TrimSpace(os.Getenv("ADMIN_FULL_NAME"))
	if fullName == "" {
		fullName = "Quản trị hệ thống"
	}

	var adminRole models.RoleModel
	if err := db.WithContext(ctx).Where("code = ?", "superAdmin").First(&adminRole).Error; err != nil {
		return uuid.Nil, fmt.Errorf("find admin role (did you run backend/db/init.sql?): %w", err)
	}

	hash, err := password.NewHasher().Hash(rawPassword)
	if err != nil {
		return uuid.Nil, err
	}
	userID, err := uuid.NewV7()
	if err != nil {
		return uuid.Nil, fmt.Errorf("generate uuid v7: %w", err)
	}

	now := time.Now().UTC()
	err = db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		u := models.UserModel{
			ID:           userID,
			Username:     username,
			PasswordHash: hash,
			FullName:     fullName,
			IsActive:     true,
			CreatedAt:    now,
			UpdatedAt:    now,
		}
		if err := tx.Create(&u).Error; err != nil {
			return fmt.Errorf("create admin user: %w", err)
		}
		ur := models.UserRoleModel{
			UserID:     userID,
			RoleID:     adminRole.ID,
			AssignedAt: now,
		}
		if err := tx.Create(&ur).Error; err != nil {
			return fmt.Errorf("assign admin role: %w", err)
		}
		return nil
	})
	if err != nil {
		return uuid.Nil, err
	}

	logger.Info("created initial admin user", "username", username, "user_id", userID)
	return userID, nil
}
