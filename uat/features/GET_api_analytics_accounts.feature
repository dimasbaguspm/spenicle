Feature: GET /api/analytics/accounts
  One file per route: every scenario here calls GET /api/analytics/accounts.

  Scenario: Account flows split transfers and build a net-worth series
    Given a running API
    And the account "Salary" exists as "income"
    And I send a POST to "/api/accounts" with:
      """json
      {"name":"Savings","kind":"asset"}
      """
    And the last ref is remembered as "savings"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-05","currency":"IDR","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"100000"},{"account_ref":"{{account:Salary}}","amount_minor":"-100000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-10","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"10000"},{"account_ref":"{{account:Cash}}","amount_minor":"-10000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-15","currency":"IDR","source":"adjustment","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-20000"},{"account_ref":"{{ref:savings}}","amount_minor":"20000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-05","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"5000"},{"account_ref":"{{account:Cash}}","amount_minor":"-5000"}]}
      """
    When I send a GET to "/api/analytics/accounts?from=2026-01-01&to=2026-02-28"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_accounts__account_flows_split_transfers_and_build_a_net_worth_series"
