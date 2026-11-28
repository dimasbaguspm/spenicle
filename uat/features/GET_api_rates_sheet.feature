Feature: GET /api/rates/sheet
  One file per route: every scenario here calls GET /api/rates/sheet.

  Scenario: The sheet of the seeded day lists every pair
    Given a running API
    When I send a GET to "/api/rates/sheet" with headers/query:
      | type  | key | value      |
      | query | on  | 2026-11-20 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_rates_sheet__the_sheet_of_the_seeded_day_lists_every_pair"

  Scenario: A day the sheet skipped answers the nearest earlier sheet
    Given a running API
    When I send a GET to "/api/rates/sheet" with headers/query:
      | type  | key | value      |
      | query | on  | 2026-11-22 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_rates_sheet__a_day_the_sheet_skipped_answers_the_nearest_earlier_sheet"

  Scenario: A day before the first sheet lists nothing and still names the days it has
    Given a running API
    When I send a GET to "/api/rates/sheet" with headers/query:
      | type  | key | value      |
      | query | on  | 2020-01-01 |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_rates_sheet__a_day_before_the_first_sheet_lists_nothing"

  Scenario: A malformed day is refused before the store is read
    Given a running API
    When I send a GET to "/api/rates/sheet" with headers/query:
      | type  | key | value      |
      | query | on  | 20-11-2026 |
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_rates_sheet__a_malformed_day_is_refused"
