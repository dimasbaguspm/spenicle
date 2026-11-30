// Package binding copies raw strings from a query string or a path value onto a
// struct's fields, then hands it to the caller's validator.
package binding

import (
	"errors"
	"fmt"
	"reflect"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/validating"
)

const (
	kindStruct = reflect.Struct
	kindString = reflect.String
	kindInt64  = reflect.Int64
)

var timeType = reflect.TypeOf(time.Time{})

func Fill(target any, tag string, lookup func(string) (string, bool)) error {
	inspect := reflect.ValueOf(target)
	if inspect.Kind() != reflect.Pointer || inspect.Elem().Kind() != kindStruct {
		return errors.New("bind target must be a pointer to a struct")
	}

	return fill(inspect.Elem(), tag, lookup)
}

func fill(element reflect.Value, tag string, lookup func(string) (string, bool)) error {
	typ := element.Type()

	for index := range element.NumField() {
		field := typ.Field(index)
		value := element.Field(index)
		name := field.Tag.Get(tag)

		if field.Anonymous && value.Kind() == kindStruct {
			if name != "" {
				return fmt.Errorf("%s: an embedded struct is bound by its fields, not by one parameter", name)
			}

			if err := fill(value, tag, lookup); err != nil {
				return err
			}

			continue
		}

		if name == "" {
			continue
		}

		raw, ok := lookup(name)
		if !ok {
			continue
		}

		if err := setField(value, name, raw); err != nil {
			return err
		}
	}

	return nil
}

func setField(field reflect.Value, name, raw string) error {
	if !field.CanSet() {
		return fmt.Errorf("%s: field is not settable", name)
	}

	switch {
	case field.Kind() == kindString:
		field.SetString(raw)
	case field.Kind() == kindInt64:
		parsed, err := validating.Money(raw, name)
		if err != nil {
			return err
		}

		field.SetInt(parsed)
	case field.Type() == timeType:
		parsed, err := validating.Day(raw, name)
		if err != nil {
			return err
		}

		field.Set(reflect.ValueOf(parsed))
	default:
		return fmt.Errorf("%s: unsupported field type %s", name, field.Type())
	}

	return nil
}
