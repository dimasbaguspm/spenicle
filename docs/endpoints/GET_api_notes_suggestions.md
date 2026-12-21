# GET /api/notes/suggestions

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Offer the notes already written in live entries, most used first, so an entry form can suggest
one instead of asking for the same words again. It writes nothing and posts nothing.

## Upstream

The note field of the entry composer: the new entry form, the capture review form and the entry
edit form, all through the same combobox primitive.

## Downstream

`Module.Ledger.SuggestNotes` -> `Repository.Sqlite.SuggestNotes`: one grouped read over
`entries.note`. Reversed entries, their reversals and empty notes are left out; the match is a
case-insensitive substring of the note.

## Path / query params

| name | type | default | notes |
| --- | --- | --- | --- |
| `q` | string | - | substring of a note, max 200 characters; empty lists the notes used most |
| `limit` | int | 8 | max 20 - a larger or smaller value is `422 invalid_request`, never clamped |

## Body

None.

## Response

```json
{"notes":[{"note":"flat white","uses":2,"last_on":"2026-03-03"},{"note":"kopi susu","uses":1,"last_on":"2026-03-02"}]}
```

`uses` is how many live entries carry exactly that note; `last_on` is the latest `occurred_on`
among them. Rows rank by `uses` descending, then `last_on` descending, then `note` ascending,
so the same ledger always answers the same order.

## Errors

`422 invalid_request` when `q` is over 200 characters or `limit` is outside 1-20;
`500 internal_error` with the generic message `internal error`.

## Limitations

A plain `LIKE` scan over the ledger: there is no notes index and no learning. Case folding is
ASCII. A note that exists only on a reversed entry is not offered, and a suggestion is only
advice - `POST /api/entries` and `PATCH /api/entries/{ref}` still decide what the note is.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Entries handler
    participant M as Ledger module
    participant DB as SQLite
    C->>H: GET /api/notes/suggestions?q&limit
    H->>H: bind, validate q and limit, apply the default 8
    H->>M: SuggestNotes(q, limit)
    M->>DB: SELECT note, COUNT(*), MAX(occurred_on) FROM entries WHERE note LIKE ? GROUP BY note ORDER BY uses DESC, last_on DESC, note LIMIT ?
    DB-->>M: note suggestions
    M-->>H: notes
    H-->>C: 200 notes
```
