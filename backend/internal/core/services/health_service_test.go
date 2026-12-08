package services

import (
	"context"
	"errors"
	"testing"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakePinger struct{ err error }

func (f fakePinger) Ping(context.Context) error { return f.err }

func TestHealthService_Check(t *testing.T) {
	tests := []struct {
		name   string
		pinger fakePinger
		want   string
	}{
		{name: "database up", pinger: fakePinger{}, want: domain.HealthUp},
		{name: "database down", pinger: fakePinger{err: errors.New("boom")}, want: domain.HealthDown},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := NewHealthService(tt.pinger).Check(context.Background())
			if got.Status != tt.want || got.Database != tt.want {
				t.Fatalf("got %+v, want status=%s", got, tt.want)
			}
		})
	}
}
