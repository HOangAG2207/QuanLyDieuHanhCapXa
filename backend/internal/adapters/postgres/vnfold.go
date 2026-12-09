package postgres

import "strings"

// vnFoldGroups maps each base letter to its Vietnamese accented lowercase forms.
var vnFoldGroups = map[rune]string{
	'a': "àáạảãâầấậẩẫăằắặẳẵ",
	'e': "èéẹẻẽêềếệểễ",
	'i': "ìíịỉĩ",
	'o': "òóọỏõôồốộổỗơờớợởỡ",
	'u': "ùúụủũưừứựửữ",
	'y': "ỳýỵỷỹ",
	'd': "đ",
}

var (
	vnFoldFrom string
	vnFoldTo   string
	vnFolder   *strings.Replacer
)

func init() {
	var from, to strings.Builder
	pairs := make([]string, 0, 140)
	for base, accented := range vnFoldGroups {
		for _, r := range accented {
			from.WriteRune(r)
			to.WriteRune(base)
			pairs = append(pairs, string(r), string(base))
		}
	}
	vnFoldFrom, vnFoldTo = from.String(), to.String()
	vnFolder = strings.NewReplacer(pairs...)
}

// vnFold lowercases s and strips Vietnamese diacritics ("Long Xuyên" -> "long xuyen").
func vnFold(s string) string {
	return vnFolder.Replace(strings.ToLower(strings.TrimSpace(s)))
}

// vnFoldSQL returns a SQL expression that folds column the same way vnFold does,
// so an accent-free search term matches accented data without the unaccent extension.
func vnFoldSQL(column string) string {
	return "translate(lower(" + column + "), '" + vnFoldFrom + "', '" + vnFoldTo + "')"
}
