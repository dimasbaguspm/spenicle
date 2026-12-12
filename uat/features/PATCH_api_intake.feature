Feature: PATCH /api/intake
  One file per route: every scenario here writes the intake configuration.

  Scenario: Turning intake on stores a sealed watchlist
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_intake__turning_intake_on_stores_the_watchlist"
    When I send a GET to "/api/intake"
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_intake__the_configuration_reads_back"

  Scenario: Enabling without a watch polls nothing, so it is refused
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[]}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "patch_api_intake__enabling_without_a_watch_is_refused"

  Scenario: A watch of an unknown kind is refused
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"label","pattern":"receipts"}]}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "patch_api_intake__an_unknown_watch_kind_is_refused"
