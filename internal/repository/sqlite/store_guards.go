package sqlite

import (
	"context"
	"database/sql"
)

func recurringRulesUsingAccount(ctx context.Context, tx *sql.Tx, ref string) ([]string, error) {
	return scanRows(ctx, tx, "recurring rules using account", `
		SELECT ref FROM recurring_rules
		WHERE (account_ref = ? OR category_ref = ?)
		  AND state IN ('active', 'paused', 'suggested')
		ORDER BY ref`, []any{ref, ref}, func(row rowScanner) (string, error) {
		var ruleRef string

		err := row.Scan(&ruleRef)

		return ruleRef, err
	})
}

func recurringRulesUsingPayee(ctx context.Context, tx *sql.Tx, ref string) ([]string, error) {
	return scanRows(ctx, tx, "recurring rules using payee", `
		SELECT ref FROM recurring_rules
		WHERE payee_ref = ?
		  AND state IN ('active', 'paused', 'suggested')
		ORDER BY ref`, []any{ref}, func(row rowScanner) (string, error) {
		var ruleRef string

		err := row.Scan(&ruleRef)

		return ruleRef, err
	})
}
