Feature: POST /api/intake/run
  One file per route: every scenario here runs one poll.

  Scenario: Polling a switched-off intake is refused
    Given a running API
    When I send a POST to "/api/intake/run"
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_intake_run__a_switched_off_intake_is_refused"

  Scenario: One poll stores the watched mail and turns it into a capture
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    And the response status is 200
    When I send a POST to "/api/intake/run"
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_intake_run__one_poll_indexes_and_captures"

  Scenario: A second poll changes nothing
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    And I send a POST to "/api/intake/run"
    And the response status is 200
    When I send a POST to "/api/intake/run"
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_intake_run__a_second_poll_changes_nothing"
