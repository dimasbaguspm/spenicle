Feature: POST /api/budgets
  One file per route: every scenario here calls POST /api/budgets.

  Scenario: A monthly budget is created for the current month
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    When I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000"}
      """
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_budgets__a_monthly_budget_is_created_for_the_current_month"

  Scenario: A category already has a live budget
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Food" exists as "expense"
    And I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"1500000"}
      """
    When I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"900000"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_budgets__a_category_already_has_a_live_budget"

  Scenario: Unsorted cannot be budgeted
    Given the API clock is "2026-02-15"
    And a running API
    When I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Unsorted}}","amount_minor":"1500000"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_budgets__unsorted_cannot_be_budgeted"

  Scenario: A budget needs an expense category and a positive amount
    Given the API clock is "2026-02-15"
    And a running API
    And the account "Salary" exists as "income"
    And the account "Food" exists as "expense"
    When I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Salary}}","amount_minor":"1500000"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_budgets__a_budget_needs_an_expense_category_and_a_positive_amount"
    When I send a POST to "/api/budgets" with:
      """json
      {"account_ref":"{{account:Food}}","amount_minor":"0"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_budgets__a_budget_needs_an_expense_category_and_a_positive_amount_zero"
