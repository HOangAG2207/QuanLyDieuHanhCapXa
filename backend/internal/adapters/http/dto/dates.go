package dto

import (
	"errors"
	"strings"
	"time"
)

// DateLayout is the API date format (calendar dates without time zone).
const DateLayout = "2006-01-02"

// ErrBadDate is returned when a date field is not in YYYY-MM-DD format.
var ErrBadDate = errors.New("date must be YYYY-MM-DD")

// ParseDate parses a required YYYY-MM-DD date.
func ParseDate(s string) (time.Time, error) {
	t, err := time.Parse(DateLayout, strings.TrimSpace(s))
	if err != nil {
		return time.Time{}, ErrBadDate
	}
	return t, nil
}

// ParseOptionalDate parses an optional YYYY-MM-DD date; nil or blank yields nil.
func ParseOptionalDate(s *string) (*time.Time, error) {
	if s == nil || strings.TrimSpace(*s) == "" {
		return nil, nil
	}
	t, err := ParseDate(*s)
	if err != nil {
		return nil, err
	}
	return &t, nil
}

// FormatDate formats a date as YYYY-MM-DD.
func FormatDate(t time.Time) string { return t.Format(DateLayout) }

// FormatOptionalDate formats an optional date; nil yields nil.
func FormatOptionalDate(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := t.Format(DateLayout)
	return &s
}
