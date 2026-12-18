Feature: GET /api/analytics/payees
  One file per route: every scenario here calls GET /api/analytics/payees.

  Scenario: Payees carry spend, income, frequency and the prior window
    Given a running API
    And the account "Salary" exists as "income"
    And I send a POST to "/api/payees" with:
      """json
      {"name":"Corner shop"}
      """
    And the last ref is remembered as "shop"
    And I send a POST to "/api/payees" with:
      """json
      {"name":"Employer"}
      """
    And the last ref is remembered as "employer"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-10","currency":"IDR","payee_ref":"{{ref:shop}}","source":"manual","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"10000"},{"account_ref":"{{account:Cash}}","amount_minor":"-10000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-05","currency":"IDR","payee_ref":"{{ref:shop}}","source":"manual","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"},{"account_ref":"{{account:Cash}}","amount_minor":"-15000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-10","currency":"IDR","payee_ref":"{{ref:employer}}","source":"recurring","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"50000"},{"account_ref":"{{account:Salary}}","amount_minor":"-50000"}]}
      """
    When I send a GET to "/api/analytics/payees?from=2026-02-01&to=2026-02-28&compare=previous"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_payees__payees_carry_spend_income_frequency_and_the_prior_window"
