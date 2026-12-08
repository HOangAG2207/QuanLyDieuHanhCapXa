package captcha

import (
	"strings"
	"testing"
	"time"
)

func TestStoreGenerateAndVerify(t *testing.T) {
	store := NewStore(time.Minute)

	id, imgURI, err := store.Generate()
	if err != nil {
		t.Fatalf("Generate failed: %v", err)
	}
	if id == "" {
		t.Fatalf("expected non-empty captcha id")
	}
	if !strings.HasPrefix(imgURI, "data:image/png;base64,") {
		t.Fatalf("expected PNG data URI, got prefix %q", imgURI[:min(30, len(imgURI))])
	}

	// Read generated answer from internal map for verification test.
	store.mu.Lock()
	answer := store.entries[id].code
	store.mu.Unlock()

	// Case-insensitive match should succeed.
	if !store.Verify(id, strings.ToLower(answer)) {
		t.Fatalf("expected lowercase answer %q to verify", strings.ToLower(answer))
	}

	// One-time use: second verify with same id must fail.
	if store.Verify(id, answer) {
		t.Fatalf("expected second verification of same captcha to fail")
	}
}

func TestStoreVerifyExpiredOrWrong(t *testing.T) {
	store := NewStore(10 * time.Millisecond)

	id1, _, err := store.Generate()
	if err != nil {
		t.Fatalf("Generate failed: %v", err)
	}
	if store.Verify(id1, "WRONG1") {
		t.Fatalf("expected wrong answer to fail")
	}

	id2, _, err := store.Generate()
	if err != nil {
		t.Fatalf("Generate failed: %v", err)
	}
	store.mu.Lock()
	answer2 := store.entries[id2].code
	store.mu.Unlock()

	time.Sleep(25 * time.Millisecond)
	if store.Verify(id2, answer2) {
		t.Fatalf("expected expired captcha to fail")
	}
}
