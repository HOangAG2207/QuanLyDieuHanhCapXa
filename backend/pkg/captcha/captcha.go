// Package captcha generates and verifies one-time dot-matrix image captchas
// using only the Go standard library.
package captcha

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"image"
	"image/color"
	"image/png"
	"math/big"
	"strings"
	"sync"
	"time"
)

const (
	// Unambiguous uppercase letters (matching typical Vietnamese gov portal captchas).
	alphabet   = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	codeLength = 6
	defaultTTL = 5 * time.Minute
	maxEntries = 10000
)

type entry struct {
	code      string
	expiresAt time.Time
}

// Store is a thread-safe in-memory one-time captcha store.
type Store struct {
	mu      sync.Mutex
	ttl     time.Duration
	entries map[string]entry
}

// NewStore creates a Store with the given TTL (defaults to 5 minutes if <= 0).
func NewStore(ttl time.Duration) *Store {
	if ttl <= 0 {
		ttl = defaultTTL
	}
	return &Store{
		ttl:     ttl,
		entries: make(map[string]entry),
	}
}

// Generate creates a new 6-character dot-matrix captcha, stores it, and returns
// its ID and a PNG data URI ("data:image/png;base64,...").
func (s *Store) Generate() (id string, imageDataURI string, err error) {
	code, err := randomCode(codeLength)
	if err != nil {
		return "", "", err
	}
	id, err = randomHexID(16)
	if err != nil {
		return "", "", err
	}
	imgURI, err := renderDotMatrixPNG(code)
	if err != nil {
		return "", "", err
	}

	now := time.Now()
	s.mu.Lock()
	defer s.mu.Unlock()

	// Evict expired entries opportunistically to keep memory bounded.
	if len(s.entries) >= maxEntries {
		for k, v := range s.entries {
			if now.After(v.expiresAt) {
				delete(s.entries, k)
			}
		}
	}

	s.entries[id] = entry{
		code:      code,
		expiresAt: now.Add(s.ttl),
	}
	return id, imgURI, nil
}

// Verify checks the answer case-insensitively and consumes the captcha (one-time use).
func (s *Store) Verify(id, answer string) bool {
	id = strings.TrimSpace(id)
	answer = strings.TrimSpace(answer)
	if id == "" || answer == "" {
		return false
	}

	s.mu.Lock()
	e, ok := s.entries[id]
	if ok {
		delete(s.entries, id)
	}
	s.mu.Unlock()

	if !ok || time.Now().After(e.expiresAt) {
		return false
	}
	return strings.EqualFold(e.code, answer)
}

func randomCode(n int) (string, error) {
	buf := make([]byte, n)
	max := big.NewInt(int64(len(alphabet)))
	for i := range n {
		idx, err := rand.Int(rand.Reader, max)
		if err != nil {
			return "", err
		}
		buf[i] = alphabet[idx.Int64()]
	}
	return string(buf), nil
}

func randomHexID(numBytes int) (string, error) {
	b := make([]byte, numBytes)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func randInt(limit int) int {
	if limit <= 1 {
		return 0
	}
	n, err := rand.Int(rand.Reader, big.NewInt(int64(limit)))
	if err != nil {
		return 0
	}
	return int(n.Int64())
}

// renderDotMatrixPNG draws a 156x40 light-gray PNG with stippled dot-matrix glyphs.
func renderDotMatrixPNG(code string) (string, error) {
	const (
		width    = 156
		height   = 40
		dotPitch = 3 // 2px dot + 1px gap creates the crisp dot-matrix texture
	)

	img := image.NewRGBA(image.Rect(0, 0, width, height))
	bg := color.RGBA{R: 238, G: 241, B: 245, A: 255}
	fgDark := color.RGBA{R: 35, G: 43, B: 56, A: 255}
	fgMid := color.RGBA{R: 71, G: 85, B: 105, A: 255}
	noiseColor := color.RGBA{R: 203, G: 213, B: 225, A: 255}

	for y := range height {
		for x := range width {
			img.SetRGBA(x, y, bg)
		}
	}

	// Subtle background stipple noise.
	for range 45 {
		nx := randInt(width - 1)
		ny := randInt(height - 1)
		img.SetRGBA(nx, ny, noiseColor)
	}

	// Draw 6 glyphs evenly spaced across the canvas.
	startX := 12
	charStep := 22
	baseY := 9

	for i, ch := range code {
		glyph, ok := dotMatrixFont[ch]
		if !ok {
			continue
		}
		jitterY := randInt(5) - 2 // -2..+2 px vertical jitter
		ox := startX + i*charStep
		oy := baseY + jitterY

		for rowIdx, row := range glyph {
			for colIdx, cell := range row {
				if cell != '#' {
					continue
				}
				px := ox + colIdx*dotPitch
				py := oy + rowIdx*dotPitch
				c := fgDark
				if (rowIdx+colIdx)%3 == 0 {
					c = fgMid
				}
				// 2x2 dot with 1px gap between adjacent cells
				for dy := range 2 {
					for dx := range 2 {
						x, y := px+dx, py+dy
						if x >= 0 && x < width && y >= 0 && y < height {
							img.SetRGBA(x, y, c)
						}
					}
				}
			}
		}
	}

	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return "", err
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes()), nil
}

// 5x7 dot-matrix glyphs for unambiguous uppercase letters and digits 2..9.
var dotMatrixFont = map[rune][7]string{
	'A': {"..#..", ".#.#.", "#...#", "#####", "#...#", "#...#", "#...#"},
	'B': {"####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."},
	'C': {".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."},
	'D': {"####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."},
	'E': {"#####", "#....", "#....", "####.", "#....", "#....", "#####"},
	'F': {"#####", "#....", "#....", "####.", "#....", "#....", "#...."},
	'G': {".###.", "#...#", "#....", "#..##", "#...#", "#...#", ".####"},
	'H': {"#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"},
	'J': {"..###", "...#.", "...#.", "...#.", "#..#.", "#..#.", ".##.."},
	'K': {"#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"},
	'L': {"#....", "#....", "#....", "#....", "#....", "#....", "#####"},
	'M': {"#...#", "##.##", "#.#.#", "#...#", "#...#", "#...#", "#...#"},
	'N': {"#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"},
	'P': {"####.", "#...#", "#...#", "####.", "#....", "#....", "#...."},
	'Q': {".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"},
	'R': {"####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"},
	'S': {".####", "#....", "#....", ".###.", "....#", "....#", "####."},
	'T': {"#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."},
	'U': {"#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."},
	'V': {"#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."},
	'W': {"#...#", "#...#", "#...#", "#...#", "#.#.#", "##.##", "#...#"},
	'X': {"#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"},
	'Y': {"#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."},
	'Z': {"#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"},
	'2': {".###.", "#...#", "....#", "..##.", ".#...", "#....", "#####"},
	'3': {"####.", "....#", "....#", ".###.", "....#", "....#", "####."},
	'4': {"...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."},
	'5': {"#####", "#....", "####.", "....#", "....#", "#...#", ".###."},
	'6': {".###.", "#....", "####.", "#...#", "#...#", "#...#", ".###."},
	'7': {"#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."},
	'8': {".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."},
	'9': {".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."},
}
