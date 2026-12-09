package postgres

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func TestVNFold(t *testing.T) {
	cases := map[string]string{
		"Phường Long Xuyên":   "phuong long xuyen",
		"  Đặc khu Phú Quốc ": "dac khu phu quoc",
		"Khóm Mỹ Thới":        "khom my thoi",
		"ẤP 3":                "ap 3",
	}
	for in, want := range cases {
		if got := vnFold(in); got != want {
			t.Errorf("vnFold(%q) = %q, want %q", in, got, want)
		}
	}
	if utf8.RuneCountInString(vnFoldFrom) != utf8.RuneCountInString(vnFoldTo) {
		t.Fatal("translate() needs from/to strings of equal length")
	}
	if strings.ContainsAny(vnFoldFrom, "'") {
		t.Fatal("fold map must not contain quotes")
	}
}
