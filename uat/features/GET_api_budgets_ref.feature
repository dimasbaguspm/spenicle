Feature: GET /api/budgets/{ref}
  One file per route: every scenario here calls GET /api/budgets/{ref}.

  Scenario: One budget carries its trailing monthly history
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And the account "Cash" exists as "asset"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000","starts_on":"2026-01-01"}
      """
    And the last ref is remembered as "budget"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-20","currency":"IDR","postings":[{"account_ref":"{{account:Food}}","amount_minor":"500000"},{"account_ref":"{{account:Cash}}","amount_minor":"-500000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-10","currency":"IDR","postings":[{"account_ref":"{{account:Food}}","amount_minor":"1200000"},{"account_ref":"{{account:Cash}}","amount_minor":"-1200000"}]}
      """
    When I send a GET to "/api/budgets/{{ref:budget}}" with headers/query:
      | type  | key    | value |
      | query | months | 12    |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_budgets_ref__one_budget_carries_its_trailing_monthly_history"

  Scenario: An unknown budget ref answers 404
    Given a running API
    When I send a GET to "/api/budgets/00000000000000000000000000000000"
    Then the response status is 404
    And the response JSON matches the snapshot "get_api_budgets_ref__an_unknown_budget_ref_answers_404"

  Scenario: The history window is capped
    Given a running API
    When I send a GET to "/api/budgets/00000000000000000000000000000000" with headers/query:
      | type  | key    | value |
      | query | months | 61    |
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_budgets_ref__the_history_window_is_capped"
