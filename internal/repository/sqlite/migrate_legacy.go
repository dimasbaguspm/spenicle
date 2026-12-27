package sqlite

import (
	"context"
	"database/sql"
	"fmt"
)

func repairLegacyOpeningAccounts(ctx context.Context, db *sql.DB) error {
	_, err := db.ExecContext(ctx, `
		UPDATE accounts
		SET kind = 'equity'
		WHERE kind IN ('income', 'expense')
		  AND lower(trim(name)) IN ('penyesuaian saldo', 'balance setup', 'balance adjustment', 'saldo awal')
		  AND NOT EXISTS (
		    SELECT 1 FROM accounts a2 WHERE a2.name = accounts.name AND a2.kind = 'equity'
		  )`)
	if err != nil {
		return fmt.Errorf("repair legacy opening accounts: %w", err)
	}

	return nil
}
