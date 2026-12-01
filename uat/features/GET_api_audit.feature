Feature: GET /api/audit
  One file per route: every scenario here calls GET /api/audit. The journal is
  append-only and filtered by kind, ref, action, actor and a day range.

  Scenario: The journal lists what changed, newest first
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Kopi Kenangan"}
      """
    Then the response status is 201
    When the request body is:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","payee_ref":"{{ref}}","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"25000"},{"account_ref":"{{account:Cash}}","amount_minor":"-25000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 201
    When I send a GET to "/api/audit"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_audit__the_journal_lists_what_changed"

  Scenario: The kind filter narrows the journal to one table
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Kopi Kenangan"}
      """
    Then the response status is 201
    When the request body is:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"25000"},{"account_ref":"{{account:Cash}}","amount_minor":"-25000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 201
    When I send a GET to "/api/audit" with headers/query:
      | type  | key         | value        |
      | query | entity_kind | ledger_entry |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_audit__the_kind_filter_keeps_the_ledger_rows"
    And the journal holds 1 "ledger_entry" rows

  Scenario: An unknown kind is refused before the query runs
    Given a running API
    When I send a GET to "/api/audit" with headers/query:
      | type  | key         | value |
      | query | entity_kind | nope  |
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_audit__an_unknown_kind_is_refused"

  Scenario: The journal records the running build
    Given a running API
    When I send a GET to "/api/audit" with headers/query:
      | type  | key         | value  |
      | query | entity_kind | system |
      | query | action      | start  |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_audit__the_journal_records_the_running_build"

  Scenario: The credential filter answers what one token wrote
    Given a running API
    When the request body is:
      """json
      {"name":"ledger-agent","scopes":["entries:write"]}
      """
    And I send a POST to "/api/tokens" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 201
    And the last ref is remembered as "agent"
    When the issued token is the bearer credential
    And the request body is:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"25000"},{"account_ref":"{{account:Cash}}","amount_minor":"-25000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 201
    When only the root credential is used
    And I send a GET to "/api/audit" with headers/query:
      | type  | key       | value         |
      | query | actor_ref | {{ref:agent}} |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_audit__the_credential_filter_names_one_token"
    And the journal holds 1 "ledger_entry" rows
