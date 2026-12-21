Feature: GET /api/notes/suggestions
  One file per route: every scenario here calls GET /api/notes/suggestions.

  Scenario: Notes are ranked by uses, then by recency
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-01","currency":"IDR","note":"flat white","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-100"},{"account_ref":"{{account:Unsorted}}","amount_minor":"100"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-03","currency":"IDR","note":"flat white","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-100"},{"account_ref":"{{account:Unsorted}}","amount_minor":"100"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-02","currency":"IDR","note":"kopi susu","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-200"},{"account_ref":"{{account:Unsorted}}","amount_minor":"200"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-04","currency":"IDR","note":"Flat White","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-300"},{"account_ref":"{{account:Unsorted}}","amount_minor":"300"}]}
      """
    When I send a GET to "/api/notes/suggestions"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_notes_suggestions__notes_are_ranked_by_uses_then_by_recency"

  Scenario: A query narrows the notes case-insensitively
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-01","currency":"IDR","note":"flat white","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-100"},{"account_ref":"{{account:Unsorted}}","amount_minor":"100"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-02","currency":"IDR","note":"kopi susu","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-200"},{"account_ref":"{{account:Unsorted}}","amount_minor":"200"}]}
      """
    When I send a GET to "/api/notes/suggestions?q=FLAT"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_notes_suggestions__a_query_narrows_the_notes_case_insensitively"

  Scenario: Reversed entries are left out
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-01","currency":"IDR","note":"monthly rent","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-500"},{"account_ref":"{{account:Unsorted}}","amount_minor":"500"}]}
      """
    And the last ref is remembered as "old"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-02","currency":"IDR","note":"kopi susu","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-200"},{"account_ref":"{{account:Unsorted}}","amount_minor":"200"}]}
      """
    And I send a PATCH to "/api/entries/{{ref:old}}" with:
      """json
      {"reverse":true,"reason":"wrong amount"}
      """
    When I send a GET to "/api/notes/suggestions"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_notes_suggestions__reversed_entries_are_left_out"

  Scenario: A limit trims the list
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-01","currency":"IDR","note":"flat white","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-100"},{"account_ref":"{{account:Unsorted}}","amount_minor":"100"}]}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-02","currency":"IDR","note":"kopi susu","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-200"},{"account_ref":"{{account:Unsorted}}","amount_minor":"200"}]}
      """
    When I send a GET to "/api/notes/suggestions?limit=1"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_notes_suggestions__a_limit_trims_the_list"

  Scenario: A limit above the maximum is refused
    Given a running API
    When I send a GET to "/api/notes/suggestions?limit=21"
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_notes_suggestions__a_limit_above_the_maximum_is_refused"
