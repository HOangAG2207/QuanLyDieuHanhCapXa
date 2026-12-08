// Package domain contains business entities and rules. It must not depend on
// any infrastructure package (Gin, pgx, sqlc...).
package domain

import "errors"

// Common business errors. Adapters map them to transport-specific codes.
var (
	ErrNotFound     = errors.New("not found")
	ErrConflict     = errors.New("conflict")
	ErrInvalidInput = errors.New("invalid input")
	ErrUnauthorized = errors.New("unauthorized")
	ErrForbidden    = errors.New("forbidden")
)
