package sqlite_test

import (
	"slices"
	"strconv"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func postCashEntry(
	t *testing.T,
	store *sqlite.Store,
	day time.Time,
	amount int64,
	asset, expense entity.Account,
) entity.Entry {
	t.Helper()

	entry, err := entity.NewEntry(entity.Entry{
		OccurredOn: day,
		Currency:   "IDR",
		Source:     constant.EntrySourceManual,
		Postings: []entity.Posting{
			{AccountRef: asset.Ref, AmountMinor: -amount, BaseAmountMinor: -amount},
			{AccountRef: expense.Ref, AmountMinor: amount, BaseAmountMinor: amount},
		},
	})
	if err != nil {
		t.Fatalf("new entry: %v", err)
	}

	saved, err := store.InsertEntry(t.Context(), entry)
	if err != nil {
		t.Fatalf("insert entry: %v", err)
	}

	return saved
}

// balanceLabel renders one listed entry as "day=balance", and as the bare day when
// the field was left out, so a table can state both at once.
func balanceLabel(entry entity.Entry) string {
	label := entry.OccurredOn.Format(constant.DateLayout)

	if entry.RunningBalanceMinor == nil {
		return label
	}

	return label + "=" + strconv.FormatInt(*entry.RunningBalanceMinor, 10)
}

func labelsOf(entries []entity.Entry) []string {
	out := make([]string, 0, len(entries))

	for _, entry := range entries {
		out = append(out, balanceLabel(entry))
	}

	return out
}

func TestListEntriesRunningBalance(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, expense := baseline(t, store)

	first := time.Date(2026, time.February, 1, 0, 0, 0, 0, time.UTC)
	second := first.AddDate(0, 0, 1)
	third := second.AddDate(0, 0, 1)

	postCashEntry(t, store, first, 100, asset, expense)
	postCashEntry(t, store, second, 200, asset, expense)
	postCashEntry(t, store, third, 300, asset, expense)
	postCashEntry(t, store, third, 400, asset, expense)

	tests := []struct {
		name   string
		filter entity.EntryFilter
		want   []string
	}{
		{
			name: "one account walks its own balance, newest first",
			filter: entity.EntryFilter{
				AccountRefs: []string{asset.Ref},
				WithBalance: true,
				Limit:       10,
			},
			want: []string{"2026-02-03=-1000", "2026-02-03=-600", "2026-02-02=-300", "2026-02-01=-100"},
		},
		{
			name:   "no account filter leaves the balance out",
			filter: entity.EntryFilter{WithBalance: true, Limit: 10},
			want:   []string{"2026-02-03", "2026-02-03", "2026-02-02", "2026-02-01"},
		},
		{
			name: "two accounts leave the balance out",
			filter: entity.EntryFilter{
				AccountRefs: []string{asset.Ref, expense.Ref},
				WithBalance: true,
				Limit:       10,
			},
			want: []string{"2026-02-03", "2026-02-03", "2026-02-02", "2026-02-01"},
		},
		{
			name: "the flag is opt-in",
			filter: entity.EntryFilter{
				AccountRefs: []string{asset.Ref},
				Limit:       10,
			},
			want: []string{"2026-02-03", "2026-02-03", "2026-02-02", "2026-02-01"},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			entries, err := store.ListEntries(t.Context(), tc.filter)
			if err != nil {
				t.Fatalf("list entries: %v", err)
			}

			if got := labelsOf(entries); !slices.Equal(got, tc.want) {
				t.Fatalf("entries = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestListEntriesRunningBalanceContinuesAcrossPages(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, expense := baseline(t, store)
	ctx := t.Context()

	first := time.Date(2026, time.February, 1, 0, 0, 0, 0, time.UTC)
	second := first.AddDate(0, 0, 1)

	postCashEntry(t, store, first, 100, asset, expense)
	postCashEntry(t, store, second, 200, asset, expense)
	last := postCashEntry(t, store, second, 300, asset, expense)

	pageSize := 2

	page, err := store.ListEntries(ctx, entity.EntryFilter{
		AccountRefs: []string{asset.Ref},
		WithBalance: true,
		Limit:       pageSize,
	})
	if err != nil {
		t.Fatalf("first page: %v", err)
	}

	if len(page) != pageSize+1 {
		t.Fatalf("first page rows = %d, want limit + 1", len(page))
	}

	kept := page[:pageSize]
	if got := labelsOf(kept); !slices.Equal(got, []string{"2026-02-02=-600", "2026-02-02=-300"}) {
		t.Fatalf("first page = %v", got)
	}

	if kept[0].ID != last.ID {
		t.Fatal("the page did not start at the newest entry")
	}

	next, err := store.ListEntries(ctx, entity.EntryFilter{
		AccountRefs: []string{asset.Ref},
		WithBalance: true,
		Cursor:      kept[len(kept)-1].Ref,
		Limit:       pageSize,
	})
	if err != nil {
		t.Fatalf("second page: %v", err)
	}

	if got := labelsOf(next); !slices.Equal(got, []string{"2026-02-01=-100"}) {
		t.Fatalf("second page = %v", got)
	}
}

func TestRunningBalanceShiftsBackdatedEntry(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, expense := baseline(t, store)

	first := time.Date(2026, time.February, 1, 0, 0, 0, 0, time.UTC)
	postCashEntry(t, store, first, 100, asset, expense)
	postCashEntry(t, store, first.AddDate(0, 0, 2), 200, asset, expense)
	postCashEntry(t, store, first.AddDate(0, 0, 1), 50, asset, expense)

	entries, err := store.ListEntries(t.Context(), entity.EntryFilter{
		AccountRefs: []string{asset.Ref},
		WithBalance: true,
		Limit:       10,
	})
	if err != nil {
		t.Fatalf("list entries: %v", err)
	}

	// the register reads in the order the days happened, not the order the rows arrived
	want := []string{"2026-02-03=-350", "2026-02-02=-150", "2026-02-01=-100"}
	if got := labelsOf(entries); !slices.Equal(got, want) {
		t.Fatalf("entries = %v, want %v", got, want)
	}
}

func TestRunningBalanceIncludesReverseReversal(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, expense := baseline(t, store)

	first := time.Date(2026, time.February, 1, 0, 0, 0, 0, time.UTC)
	original := postCashEntry(t, store, first, 100, asset, expense)
	postCashEntry(t, store, first.AddDate(0, 0, 1), 200, asset, expense)

	if _, err := store.ReverseEntry(t.Context(), original.Ref, "corrected",
		first.AddDate(0, 0, 3)); err != nil {
		t.Fatalf("reverse entry: %v", err)
	}

	entries, err := store.ListEntries(t.Context(), entity.EntryFilter{
		AccountRefs: []string{asset.Ref},
		WithBalance: true,
		Limit:       10,
	})
	if err != nil {
		t.Fatalf("list entries: %v", err)
	}

	// the days descend, and two rows on the same day fall back to insertion order
	want := []string{
		"2026-02-02=-200",
		"2026-02-01=0",
		"2026-02-01=-100",
	}
	if got := labelsOf(entries); !slices.Equal(got, want) {
		t.Fatalf("entries = %v, want %v", got, want)
	}
}

func TestReconciledRunningBalanceOmitsReversedPairs(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, expense := baseline(t, store)

	first := time.Date(2026, time.February, 1, 0, 0, 0, 0, time.UTC)
	counted := postCashEntry(t, store, first, 100, asset, expense)
	undone := postCashEntry(t, store, first.AddDate(0, 0, 1), 200, asset, expense)

	if _, err := store.SetEntryReconciled(t.Context(), counted.Ref, true,
		first.AddDate(0, 0, 1)); err != nil {
		t.Fatalf("reconcile counted entry: %v", err)
	}

	if _, err := store.ReverseEntry(t.Context(), undone.Ref, "corrected",
		first.AddDate(0, 0, 3)); err != nil {
		t.Fatalf("reverse undone entry: %v", err)
	}

	entries, err := store.ListEntries(t.Context(), entity.EntryFilter{
		AccountRefs: []string{asset.Ref},
		WithBalance: true,
		Limit:       10,
	})
	if err != nil {
		t.Fatalf("list entries: %v", err)
	}

	for _, entry := range entries {
		if entry.RunningBalanceMinor == nil {
			t.Fatalf("entry %s has no running balance", entry.Ref)
		}

		if entry.Ref != counted.Ref {
			if entry.ReconciledBalanceMinor != nil {
				t.Fatalf("reversed pair %s carries reconciled balance %d",
					entry.Ref, *entry.ReconciledBalanceMinor)
			}

			continue
		}

		if *entry.RunningBalanceMinor != -100 {
			t.Fatalf("counted book balance = %d, want -100", *entry.RunningBalanceMinor)
		}

		if entry.ReconciledBalanceMinor == nil || *entry.ReconciledBalanceMinor != -100 {
			t.Fatalf("counted reconciled balance = %v, want -100", entry.ReconciledBalanceMinor)
		}
	}
}

func TestAPostedEntryKeepsTheRateItWasPostedWith(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()

	cash, err := store.CreateAccountWithParent(ctx, "Cash", constant.AccountKindAsset, "USD", "", "")
	if err != nil {
		t.Fatalf("cash account: %v", err)
	}

	coffee, err := store.CreateAccountWithParent(ctx, "Coffee", constant.AccountKindExpense, "IDR", "", "")
	if err != nil {
		t.Fatalf("coffee account: %v", err)
	}

	day := time.Date(2026, 2, 14, 0, 0, 0, 0, time.UTC)

	entry, err := entity.NewEntry(entity.Entry{
		OccurredOn: day,
		Currency:   "USD",
		Source:     constant.EntrySourceManual,
		Postings: []entity.Posting{
			{
				AccountRef: cash.Ref, AmountMinor: -1, BaseAmountMinor: -16200,
				FXRate: "16200", FXRateDate: "2026-02-14", FXSource: constant.FXSourceManual,
			},
			{AccountRef: coffee.Ref, AmountMinor: 1, BaseAmountMinor: 16200},
		},
	})
	if err != nil {
		t.Fatalf("new entry: %v", err)
	}

	posted, err := store.InsertEntry(ctx, entry)
	if err != nil {
		t.Fatalf("insert entry: %v", err)
	}

	republishTheSheet(t, store)
	assertStoredRate(t, store, posted.Ref, cash.Ref)
}

func republishTheSheet(t *testing.T, store *sqlite.Store) {
	t.Helper()

	// The sheet moves the next day at a different rate. A locked entry must not move.
	if _, err := store.DB().ExecContext(t.Context(), `
		INSERT INTO fx_rates (ref, base, quote, on_date, rate, source, fetched_at)
		VALUES (?, 'EUR', 'USD', '2026-02-14', '1.2000', 'ecb', ?)`,
		"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", time.Now().UTC().Format(constant.TimestampLayout),
	); err != nil {
		t.Fatalf("publish the sheet: %v", err)
	}
}

func assertStoredRate(t *testing.T, store *sqlite.Store, entryRef, accountRef string) {
	t.Helper()

	reloaded, found, err := store.EntryByRef(t.Context(), entryRef)
	if err != nil || !found {
		t.Fatalf("read entry: found=%v err=%v", found, err)
	}

	for _, posting := range reloaded.Postings {
		if posting.AccountRef != accountRef {
			continue
		}

		if posting.FXRate != "16200" || posting.FXSource != constant.FXSourceManual {
			t.Fatalf("stored rate = %q/%q, want 16200/manual: the entry is the source of truth",
				posting.FXRate, posting.FXSource)
		}

		if posting.FXRateDate != "2026-02-14" {
			t.Fatalf("stored fx_rate_date = %q, want the posting day", posting.FXRateDate)
		}

		return
	}

	t.Fatalf("no posting for account %s", accountRef)
}

func TestClashCandidatesSkipBothHalvesOfAReversal(t *testing.T) {
	store := newStore(t)
	cash := createAccountNamed(t, store, "Cash", "asset")
	food := createAccountNamed(t, store, "Food", "expense")
	day := time.Date(2026, time.January, 10, 0, 0, 0, 0, time.UTC)

	live := postCashEntry(t, store, day, 30_000, cash, food)
	reversed := postCashEntry(t, store, day, 90_000, cash, food)

	if _, err := store.ReverseEntry(t.Context(), reversed.Ref, "test", reversed.CreatedAt); err != nil {
		t.Fatalf("reverse entry: %v", err)
	}

	candidates, err := store.ClashCandidates(t.Context(), cash.Ref,
		day.AddDate(0, 0, -3), day.AddDate(0, 0, 3))
	if err != nil {
		t.Fatalf("clash candidates: %v", err)
	}

	if len(candidates) != 1 {
		t.Fatalf("candidates = %v, want only the live entry", candidates)
	}

	if candidates[0].Ref != live.Ref || candidates[0].AmountMinor != 30_000 {
		t.Fatalf("candidate = %v, want the 30000 that still stands", candidates[0])
	}
}

func postNotedEntry(
	t *testing.T,
	store *sqlite.Store,
	day time.Time,
	note string,
	amount int64,
	asset, expense entity.Account,
) entity.Entry {
	t.Helper()

	entry, err := entity.NewEntry(entity.Entry{
		OccurredOn: day,
		Note:       note,
		Currency:   "IDR",
		Source:     constant.EntrySourceManual,
		Postings: []entity.Posting{
			{AccountRef: asset.Ref, AmountMinor: -amount, BaseAmountMinor: -amount},
			{AccountRef: expense.Ref, AmountMinor: amount, BaseAmountMinor: amount},
		},
	})
	if err != nil {
		t.Fatalf("new entry: %v", err)
	}

	saved, err := store.InsertEntry(t.Context(), entry)
	if err != nil {
		t.Fatalf("insert entry: %v", err)
	}

	return saved
}

func TestSuggestNotes(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, expense := baseline(t, store)
	day := func(offset int) time.Time {
		return time.Date(2026, time.March, 1+offset, 0, 0, 0, 0, time.UTC)
	}

	postNotedEntry(t, store, day(0), "flat white", 100, asset, expense)
	postNotedEntry(t, store, day(2), "flat white", 100, asset, expense)
	postNotedEntry(t, store, day(1), "Flat White", 100, asset, expense)
	postNotedEntry(t, store, day(1), "kopi susu", 100, asset, expense)
	postNotedEntry(t, store, day(1), "kopi susu", 200, asset, expense)
	postNotedEntry(t, store, day(0), "100% juice", 100, asset, expense)
	postNotedEntry(t, store, day(0), "1000 juice", 100, asset, expense)
	postNotedEntry(t, store, day(0), "   ", 100, asset, expense)
	postNotedEntry(t, store, day(0), "", 100, asset, expense)

	reversed := postNotedEntry(t, store, day(0), "old note", 100, asset, expense)
	if _, err := store.ReverseEntry(t.Context(), reversed.Ref, "test", reversed.CreatedAt); err != nil {
		t.Fatalf("reverse entry: %v", err)
	}

	format := func(rows []entity.NoteSuggestion) []string {
		out := make([]string, 0, len(rows))
		for _, row := range rows {
			out = append(out, row.Note+"|"+strconv.Itoa(row.Uses)+"|"+row.LastOn.Format(constant.DateLayout))
		}

		return out
	}

	tests := []struct {
		name  string
		query string
		limit int
		want  []string
	}{
		{
			name:  "an empty query ranks by uses then recency",
			query: "",
			limit: 8,
			want: []string{
				"flat white|2|2026-03-03",
				"kopi susu|2|2026-03-02",
				"Flat White|1|2026-03-02",
				"100% juice|1|2026-03-01",
				"1000 juice|1|2026-03-01",
			},
		},
		{
			name:  "a substring matches case-insensitively",
			query: "FLAT",
			limit: 8,
			want:  []string{"flat white|2|2026-03-03", "Flat White|1|2026-03-02"},
		},
		{
			name:  "wildcard characters are literal",
			query: "%",
			limit: 8,
			want:  []string{"100% juice|1|2026-03-01"},
		},
		{
			name:  "the limit trims the list",
			query: "",
			limit: 2,
			want:  []string{"flat white|2|2026-03-03", "kopi susu|2|2026-03-02"},
		},
		{
			name:  "reversed entries and empty notes are skipped",
			query: "old",
			limit: 8,
			want:  []string{},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := store.SuggestNotes(t.Context(), tc.query, tc.limit)
			if err != nil {
				t.Fatalf("suggest notes: %v", err)
			}

			if rows := format(got); !slices.Equal(rows, tc.want) {
				t.Fatalf("notes = %v, want %v", rows, tc.want)
			}
		})
	}
}

func TestReversingAReversalRestoresTheOriginal(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, expense := baseline(t, store)
	day := time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC)

	original := postCashEntry(t, store, day, 100, asset, expense)
	reversal, err := store.ReverseEntry(t.Context(), original.Ref, "wrong entry", day)
	if err != nil {
		t.Fatalf("reverse original: %v", err)
	}

	mirror, err := store.ReverseEntry(t.Context(), reversal.Ref, "undo reversal", day)
	if err != nil {
		t.Fatalf("reverse reversal: %v", err)
	}

	if mirror.ReversalOfRef != reversal.Ref {
		t.Fatalf("mirror reversal_of_ref = %q, want %q", mirror.ReversalOfRef, reversal.Ref)
	}

	requireEntryReversed(t, store, original.Ref, false)
	requireEntryReversed(t, store, reversal.Ref, true)

	balances, err := store.BalancesByAccount(t.Context(), day)
	if err != nil {
		t.Fatalf("balances: %v", err)
	}

	if balances[asset.Ref] != -100 || balances[expense.Ref] != 100 {
		t.Fatalf("balances = %v, want asset -100 and expense 100", balances)
	}
}

func requireEntryReversed(t *testing.T, store *sqlite.Store, ref string, want bool) {
	t.Helper()

	entry, found, err := store.EntryByRef(t.Context(), ref)
	if err != nil || !found {
		t.Fatalf("read %s: found=%v err=%v", ref, found, err)
	}

	if (entry.ReversedAt != nil) != want {
		t.Fatalf("entry %s reversed = %v, want %v", ref, entry.ReversedAt != nil, want)
	}
}

func TestReclassifyEntriesMovesCategoryPostings(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, coffee := baseline(t, store)
	food := createAccountNamed(t, store, "Food", constant.AccountKindExpense)
	day := time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC)

	first := postCashEntry(t, store, day, 100, asset, coffee)
	second := postCashEntry(t, store, day, 200, asset, coffee)

	updated, err := store.ReclassifyEntries(t.Context(), []string{first.Ref, second.Ref}, food.Ref)
	if err != nil {
		t.Fatalf("reclassify: %v", err)
	}

	if updated != 2 {
		t.Fatalf("updated = %d, want 2", updated)
	}

	for _, ref := range []string{first.Ref, second.Ref} {
		entry, found, readErr := store.EntryByRef(t.Context(), ref)
		if readErr != nil || !found {
			t.Fatalf("read %s: found=%v err=%v", ref, found, readErr)
		}

		for _, posting := range entry.Postings {
			if posting.AccountRef == coffee.Ref {
				t.Fatalf("entry %s still posts to old category", ref)
			}
		}

		foundFood := false
		for _, posting := range entry.Postings {
			if posting.AccountRef == food.Ref {
				foundFood = true
			}
		}

		if !foundFood {
			t.Fatalf("entry %s has no posting on the new category", ref)
		}
	}
}

func TestReclassifyRefusesReversalPairAtomically(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	asset, coffee := baseline(t, store)
	food := createAccountNamed(t, store, "Food", constant.AccountKindExpense)
	day := time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC)

	live := postCashEntry(t, store, day, 100, asset, coffee)
	reversed := postCashEntry(t, store, day, 200, asset, coffee)
	reversal, err := store.ReverseEntry(t.Context(), reversed.Ref, "duplicate", day)
	if err != nil {
		t.Fatalf("reverse: %v", err)
	}

	_, err = store.ReclassifyEntries(t.Context(), []string{live.Ref, reversal.Ref}, food.Ref)
	requireError(t, err, entity.ErrInvalidState)

	entry, _, err := store.EntryByRef(t.Context(), live.Ref)
	if err != nil {
		t.Fatalf("read live: %v", err)
	}

	for _, posting := range entry.Postings {
		if posting.AccountRef == food.Ref {
			t.Fatalf("failed batch changed the live entry")
		}
	}
}
