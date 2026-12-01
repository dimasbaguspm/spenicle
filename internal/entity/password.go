package entity

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

const (
	hashScheme     = "pbkdf2-sha256"
	hashIterations = 600_000
	hashSaltBytes  = 16
	hashKeyBytes   = 32
	hashFields     = 4

	passwordMin = 8
	passwordMax = 200
)

// PasswordHash is the stored form of a password: one self-describing string
// (`pbkdf2-sha256$iterations$salt$key`), so the scheme and its cost live with
// the row and a second scheme can be added without a migration. PBKDF2-SHA256 at
// 600k rounds is the OWASP baseline; argon2id is the next scheme, not a reason to
// rewrite the rows that are already here.
type PasswordHash string

// ValidatePassword is the one rule the API states about a password, enforced
// everywhere a hash is made so a weak one cannot reach a row: eight characters at
// least, and all four of a lower case letter, an upper case letter, a digit and a
// symbol. The classes are what a person is told, and what the SPA checks before it
// sends, so a rejected password is never a surprise.
func ValidatePassword(password string) error {
	trimmed := strings.TrimSpace(password)
	count := utf8.RuneCountInString(trimmed)

	if count < passwordMin || count > passwordMax {
		return ErrWeakPassword
	}

	if !hasEveryClass(trimmed) {
		return ErrWeakPassword
	}

	return nil
}

// hasEveryClass answers the four questions a password has to pass: lower case, upper case, a
// digit and a symbol. A letter that carries no case (a Han character, say) counts as lower, so a
// passphrase is never refused for being in the wrong script.
func hasEveryClass(password string) bool {
	var lower, upper, digit, symbol bool

	for _, char := range password {
		switch {
		case unicode.IsUpper(char):
			upper = true
		case unicode.IsLetter(char):
			lower = true
		case unicode.IsDigit(char):
			digit = true
		case !unicode.IsSpace(char):
			symbol = true
		}
	}

	return lower && upper && digit && symbol
}

func NewPasswordHash(password string) (PasswordHash, error) {
	if err := ValidatePassword(password); err != nil {
		return "", err
	}

	salt := make([]byte, hashSaltBytes)
	if _, err := rand.Read(salt); err != nil {
		return "", fmt.Errorf("password salt: %w", err)
	}

	key, err := pbkdf2.Key(sha256.New, password, salt, hashIterations, hashKeyBytes)
	if err != nil {
		return "", fmt.Errorf("password hash: %w", err)
	}

	return PasswordHash(strings.Join([]string{
		hashScheme,
		strconv.Itoa(hashIterations),
		base64.RawStdEncoding.EncodeToString(salt),
		base64.RawStdEncoding.EncodeToString(key),
	}, "$")), nil
}

func (h PasswordHash) Verify(password string) error {
	parts := strings.Split(string(h), "$")
	if len(parts) != hashFields || parts[0] != hashScheme {
		return fmt.Errorf("%w: unsupported password hash", ErrPasswordMismatch)
	}

	iterations, err := strconv.Atoi(parts[1])
	if err != nil || iterations <= 0 {
		return fmt.Errorf("%w: bad iteration count", ErrPasswordMismatch)
	}

	salt, err := base64.RawStdEncoding.DecodeString(parts[2])
	if err != nil {
		return fmt.Errorf("%w: bad salt", ErrPasswordMismatch)
	}

	want, err := base64.RawStdEncoding.DecodeString(parts[3])
	if err != nil {
		return fmt.Errorf("%w: bad digest", ErrPasswordMismatch)
	}

	got, err := pbkdf2.Key(sha256.New, password, salt, iterations, len(want))
	if err != nil {
		return fmt.Errorf("password hash: %w", err)
	}

	if subtle.ConstantTimeCompare(got, want) != 1 {
		return ErrPasswordMismatch
	}

	return nil
}
