# POST /api/assistant/proposals/{ref}/apply

**Auth.** **The root credential only.**

## Purpose

Apply a pending proposal through the ordinary modules. For `import_fixes`, each fix calls `Module.Imports.PatchRow` (category ref and/or `accepted`/`skipped`), and `commit: true` then commits the batch through `Module.Imports.Review`. Import events and transaction/audit rules are unchanged.

## Response

**200** the proposal with `status: "applied"` and `result_ref` set to the batch ref.

## Errors

- `404 not_found`, `409 assistant_proposal_closed` (already applied or rejected), `422 invalid_request` (bad category/status or closed import batch), `401`, `403`, `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant I as Imports module
    participant DB as SQLite
    UI->>H: POST /api/assistant/proposals/{ref}/apply
    H->>M: ApplyProposal(ref)
    M->>I: PatchRow(...)*
    opt commit
        M->>I: Review(commit)
    end
    M->>DB: UPDATE assistant_proposals status=applied
    H-->>UI: 200 proposal
```
