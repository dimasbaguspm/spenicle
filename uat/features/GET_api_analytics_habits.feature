Feature: GET /api/analytics/habits
  One file per route: every scenario here calls GET /api/analytics/habits.

  Scenario: Habits group weekdays, days, sources and outliers
    Given a running API
    And the account "Salary" exists as "income"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-05","currency":"IDR","source":"manual","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"10000"},{"account_ref":"{{account:Cash}}","amount_minor":"-10000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-05","currency":"IDR","source":"recurring","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"5000"},{"account_ref":"{{account:Cash}}","amount_minor":"-5000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-06","currency":"IDR","source":"statement","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"7000"},{"account_ref":"{{account:Cash}}","amount_minor":"-7000"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-01-06","currency":"IDR","source":"recurring","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"50000"},{"account_ref":"{{account:Salary}}","amount_minor":"-50000"}]}
      """
    When I send a GET to "/api/analytics/habits?from=2026-01-01&to=2026-01-31"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_analytics_habits__habits_group_weekdays_days_sources_and_outliers"
