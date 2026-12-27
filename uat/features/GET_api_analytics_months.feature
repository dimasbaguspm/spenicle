Feature: GET /api/analytics/months
  One file per route: every scenario here calls GET /api/analytics/months.

  Scenario: Expense is grouped into the month it happened
    Given a running API
    And the request body is:
      """json
      {"occurred_on":"2026-01-15","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"10000"},{"account_ref":"{{account:Cash}}","amount_minor":"-10000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    And the request body is:
      """json
      {"occurred_on":"2026-02-10","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"25000"},{"account_ref":"{{account:Cash}}","amount_minor":"-25000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    When I send a GET to "/api/analytics/months" with headers/query:
      | type  | key  | value      |
      | query | from | 2026-01-01 |
      | query | to   | 2026-02-28 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_months__expense_is_grouped_into_the_month_it_happened"

  Scenario: A reversed entry leaves no trace in the series
    Given a running API
    And the request body is:
      """json
      {"occurred_on":"2026-03-05","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"5000"},{"account_ref":"{{account:Cash}}","amount_minor":"-5000"}]}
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
    When I send a GET to "/api/analytics/months" with headers/query:
      | type  | key  | value      |
      | query | from | 2026-03-01 |
      | query | to   | 2026-03-31 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_months__a_reversed_entry_leaves_no_trace_in_the_series"

  Scenario: A malformed date is refused
    Given a running API
    When I send a GET to "/api/analytics/months" with headers/query:
      | type  | key  | value      |
      | query | from | 2026-13-01 |
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_analytics_months__a_malformed_date_is_refused"

  Scenario: Opening balance entries stay out of income and spend
    Given a running API
    And the account "Salary" exists as "income"
    And the account "Opening balance" exists as "equity"
    And the request body is:
      """json
      {"occurred_on":"2026-01-05","currency":"IDR","source":"adjustment","postings":[{"account_ref":"{{account:Salary}}","amount_minor":"-50000"},{"account_ref":"{{account:Opening balance}}","amount_minor":"50000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    And the request body is:
      """json
      {"occurred_on":"2026-01-10","currency":"IDR","source":"manual","postings":[{"account_ref":"{{account:Salary}}","amount_minor":"-40000"},{"account_ref":"{{account:Cash}}","amount_minor":"40000"}]}
      """
    And I send a POST to "/api/entries" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    When I send a GET to "/api/analytics/months" with headers/query:
      | type  | key  | value      |
      | query | from | 2026-01-01 |
      | query | to   | 2026-01-31 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_months__opening_balance_entries_stay_out_of_income_and_spend"
