// Command seed creates the initial administrator account if it does not already exist.
// Credentials are read from environment variables (ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_FULL_NAME).
package main

import (
	"context"
	"errors"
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
	logger := slog.New(slog.NewTextHandler(os.Stdout, nil))
	if err := run(logger); err != nil {
		logger.Error("seed failed", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		return errors.New("DATABASE_URL is required")
	}

	username := strings.TrimSpace(os.Getenv("ADMIN_USERNAME"))
	if username == "" {
		username = "admin"
	}
	rawPassword := os.Getenv("ADMIN_PASSWORD")
	if len(rawPassword) < 8 {
		return errors.New("ADMIN_PASSWORD is required and must be at least 8 characters")
	}
	fullName := strings.TrimSpace(os.Getenv("ADMIN_FULL_NAME"))
	if fullName == "" {
		fullName = "Quản trị hệ thống"
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	db, err := postgres.NewDB(ctx, dbURL)
	if err != nil {
		return err
	}
	defer db.Close()

	var existing models.UserModel
	err = db.Gorm.WithContext(ctx).
		Where("username = ? AND deleted_at IS NULL", username).
		First(&existing).Error
	if err == nil {
		logger.Info("admin user already exists, skipping", "username", username, "user_id", existing.ID)
		return nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return fmt.Errorf("check existing admin: %w", err)
	}

	var adminRole models.RoleModel
	if err := db.Gorm.WithContext(ctx).Where("code = ?", "admin").First(&adminRole).Error; err != nil {
		return fmt.Errorf("find admin role (did you run backend/db/init.sql?): %w", err)
	}

	hash, err := password.NewHasher().Hash(rawPassword)
	if err != nil {
		return err
	}
	userID, err := uuid.NewV7()
	if err != nil {
		return fmt.Errorf("generate uuid v7: %w", err)
	}

	now := time.Now().UTC()
	err = db.Gorm.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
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
		return err
	}

	logger.Info("created initial admin user", "username", username, "user_id", userID)
	return nil
}
