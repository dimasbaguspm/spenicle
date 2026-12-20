Feature: GET /api/budgets
  One file per route: every scenario here calls GET /api/budgets.

  Scenario: Spend is derived from postings for the month
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And the account "Cash" exists as "asset"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000"}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-10","currency":"IDR","postings":[{"account_ref":"{{account:Food}}","amount_minor":"1200000"},{"account_ref":"{{account:Cash}}","amount_minor":"-1200000"}]}
      """
    When I send a GET to "/api/budgets" with headers/query:
      | type  | key   | value  |
      | query | month | 2026-02 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_budgets__spend_is_derived_from_postings_for_the_month"

  Scenario: A reversal removes the spend from the budget
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And the account "Cash" exists as "asset"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000"}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-10","currency":"IDR","postings":[{"account_ref":"{{account:Food}}","amount_minor":"1200000"},{"account_ref":"{{account:Cash}}","amount_minor":"-1200000"}]}
      """
    And the last ref is remembered as "entry"
    And I send a PATCH to "/api/entries/{{ref:entry}}" with:
      """json
      {"reverse":true,"reason":"mistake"}
      """
    When I send a GET to "/api/budgets" with headers/query:
      | type  | key   | value  |
      | query | month | 2026-02 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_budgets__a_reversal_removes_the_spend_from_the_budget"

  Scenario: An empty month answers an empty list
    Given a running API
    When I send a GET to "/api/budgets" with headers/query:
      | type  | key   | value  |
      | query | month | 2026-02 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_budgets__an_empty_month_answers_an_empty_list"

  Scenario: A malformed month is refused
    Given a running API
    When I send a GET to "/api/budgets" with headers/query:
      | type  | key   | value  |
      | query | month | 2026-13 |
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_budgets__a_malformed_month_is_refused"
