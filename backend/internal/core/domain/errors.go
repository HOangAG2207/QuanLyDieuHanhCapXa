// Package domain contains business entities and rules. It must not depend on
// any infrastructure package (Gin, GORM...).
package domain

import "errors"

// Common business errors. Adapters map them to transport-specific codes.
var (
	ErrNotFound           = errors.New("not found")
	ErrConflict           = errors.New("conflict")
	ErrInvalidInput       = errors.New("invalid input")
	ErrUnauthorized       = errors.New("unauthorized")
	ErrForbidden          = errors.New("forbidden")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrAccountDisabled    = errors.New("account disabled")
	ErrInvalidToken       = errors.New("invalid token")
)

// RuleError is a business-rule violation that carries a user-facing message.
// It wraps one of the sentinel errors above, so errors.Is keeps working.
type RuleError struct {
	Err     error
	Message string
}

func (e *RuleError) Error() string { return e.Message }
func (e *RuleError) Unwrap() error { return e.Err }

// Invalid returns an ErrInvalidInput with a user-facing message.
func Invalid(msg string) error { return &RuleError{Err: ErrInvalidInput, Message: msg} }

// Conflict returns an ErrConflict with a user-facing message.
func Conflict(msg string) error { return &RuleError{Err: ErrConflict, Message: msg} }
