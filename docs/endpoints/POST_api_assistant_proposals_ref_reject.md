# POST /api/assistant/proposals/{ref}/reject

**Auth.** **The root credential only.**

## Purpose

Close a pending proposal as rejected. Nothing is changed in the ledger or imports.

## Response

**200** the proposal with `status: "rejected"`.

## Errors

- `404 not_found`, `409 assistant_proposal_closed`, `401`, `403`, `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant DB as SQLite
    UI->>H: POST /api/assistant/proposals/{ref}/reject
    H->>M: RejectProposal(ref)
    M->>DB: UPDATE assistant_proposals status=rejected
    H-->>UI: 200 proposal
```
