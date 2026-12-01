Feature: GET /api/analytics/focus
  One file per route: every scenario here calls GET /api/analytics/focus.

  Scenario: One account is read month by month
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"rent","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    When I send a GET to "/api/analytics/focus" with headers/query:
      | type  | key  | value            |
      | query | ref  | {{account:Cash}} |
      | query | from | 2026-01-01       |
      | query | to   | 2026-12-31       |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_focus__one_account_is_read_month_by_month"

  Scenario: A ref that matches nothing is an empty read, not a 404
    Given a running API
    When I send a GET to "/api/analytics/focus" with headers/query:
      | type  | key  | value                            |
      | query | ref  | 00000000000000000000000000000000 |
      | query | from | 2026-01-01                       |
      | query | to   | 2026-12-31                       |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_focus__a_ref_that_matches_nothing_is_empty"

  Scenario: A reversed entry leaves no month behind
    Given a running API
    And the request body is:
      """json
      {"occurred_on":"2026-01-10","currency":"IDR","note":"kept","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-30000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"30000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    And the request body is:
      """json
      {"occurred_on":"2026-02-04","currency":"IDR","note":"mistake","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-90000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"90000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    And the request body is:
      """json
      {"reverse":true,"reason":"mistake"}
      """
    And I send a PATCH to "/api/entries/{{ref}}" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    When I send a GET to "/api/analytics/focus" with headers/query:
      | type  | key  | value            |
      | query | ref  | {{account:Cash}} |
      | query | from | 2026-01-01       |
      | query | to   | 2026-12-31       |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_focus__a_reversed_entry_leaves_no_month_behind"

  Scenario: A malformed ref is refused before the store is read
    Given a running API
    When I send a GET to "/api/analytics/focus" with headers/query:
      | type  | key | value |
      | query | ref | cash  |
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_analytics_focus__a_malformed_ref_is_refused"
