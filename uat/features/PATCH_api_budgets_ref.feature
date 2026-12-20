Feature: PATCH /api/budgets/{ref}
  One file per route: every scenario here calls PATCH /api/budgets/{ref}.

  Scenario: Changing the amount writes a new version for the current month
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000","starts_on":"2026-01-01"}
      """
    And the last ref is remembered as "budget"
    When I send a PATCH to "/api/budgets/{{ref:budget}}" with:
      """json
      {"amount_minor":"2000000"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_budgets_ref__changing_the_amount_writes_a_new_version_for_the_current_month"

  Scenario: Past months keep the old amount while the current month uses the new one
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000","starts_on":"2026-01-01"}
      """
    And the last ref is remembered as "budget"
    And I send a PATCH to "/api/budgets/{{ref:budget}}" with:
      """json
      {"amount_minor":"2000000"}
      """
    When I send a GET to "/api/budgets/{{ref:budget}}" with headers/query:
      | type  | key    | value |
      | query | months | 12    |
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_budgets_ref__past_months_keep_the_old_amount_while_the_current_month_uses_the_new_one"

  Scenario: Archiving keeps the row readable
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000"}
      """
    When I send a PATCH to "/api/budgets/{{ref}}" with:
      """json
      {"archived":true}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_budgets_ref__archiving_keeps_the_row_readable"

  Scenario: An archived version refuses a new amount
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000"}
      """
    And the last ref is remembered as "budget"
    And I send a PATCH to "/api/budgets/{{ref:budget}}" with:
      """json
      {"archived":true}
      """
    When I send a PATCH to "/api/budgets/{{ref:budget}}" with:
      """json
      {"amount_minor":"2000000"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "patch_api_budgets_ref__an_archived_version_refuses_a_new_amount"

  Scenario: An unknown budget ref answers 404
    Given a running API
    When I send a PATCH to "/api/budgets/00000000000000000000000000000000" with:
      """json
      {"archived":true}
      """
    Then the response status is 404
    And the response JSON matches the snapshot "patch_api_budgets_ref__an_unknown_budget_ref_answers_404"
