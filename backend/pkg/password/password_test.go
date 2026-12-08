package password

import "testing"

func TestHasher_HashAndVerify(t *testing.T) {
	h := NewHasher()
	hash, err := h.Hash("Secret@123")
	if err != nil {
		t.Fatalf("Hash failed: %v", err)
	}
	if !h.Verify(hash, "Secret@123") {
		t.Fatalf("expected Verify to succeed for matching password")
	}
	if h.Verify(hash, "WrongPassword") {
		t.Fatalf("expected Verify to fail for wrong password")
	}
}
