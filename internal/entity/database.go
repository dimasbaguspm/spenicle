package entity

import "errors"

var (
	ErrInvalidDatabaseName = errors.New("database name must be 2 to 32 lowercase letters or digits")
	ErrDatabaseExists      = errors.New("database already exists")
	ErrDatabaseNotFound    = errors.New("database does not exist")
)
