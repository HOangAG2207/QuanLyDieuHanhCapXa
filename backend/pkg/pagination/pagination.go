// Package pagination provides query parsing and defaults for paginated list endpoints.
package pagination

import "strconv"

const (
	DefaultPage     = 1
	DefaultPageSize = 20
	MaxPageSize     = 100
)

// Params holds normalized 1-based page and page_size values.
type Params struct {
	Page     int
	PageSize int
}

// Parse converts raw query string values into valid pagination Params.
func Parse(pageStr, pageSizeStr string) Params {
	page := DefaultPage
	if v, err := strconv.Atoi(pageStr); err == nil && v >= 1 {
		page = v
	}

	pageSize := DefaultPageSize
	if v, err := strconv.Atoi(pageSizeStr); err == nil && v >= 1 {
		if v > MaxPageSize {
			v = MaxPageSize
		}
		pageSize = v
	}

	return Params{Page: page, PageSize: pageSize}
}

// Offset returns the SQL OFFSET for the current page.
func (p Params) Offset() int {
	if p.Page <= 1 {
		return 0
	}
	return (p.Page - 1) * p.PageSize
}
