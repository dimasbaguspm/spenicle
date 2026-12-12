Feature: GET /api/intake/messages
  One file per route: every scenario here lists the mail the watchlist brought in.

  Scenario: Nothing polled yet leaves an empty listing
    Given a running API
    When I send a GET to "/api/intake/messages"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_intake_messages__nothing_polled_yet_is_empty"

  Scenario: A poll leaves one captured mail in the listing
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    And I send a POST to "/api/intake/run"
    And the response status is 200
    When I send a GET to "/api/intake/messages?status=captured"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_intake_messages__a_poll_leaves_one_captured_mail"

  Scenario: A malformed status filter is refused
    Given a running API
    When I send a GET to "/api/intake/messages?status=maybe"
    Then the response status is 422
    And the response JSON matches the snapshot "get_api_intake_messages__a_malformed_status_filter_is_refused"

  Scenario: A captured mail names the capture it became
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    And the response status is 200
    And I send a POST to "/api/intake/run"
    Then the response status is 200
    When I send a GET to "/api/intake/messages?status=captured"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_intake_messages__a_captured_mail_names_its_capture"

  Scenario Outline: Searching the mail by its words finds it
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    And I send a POST to "/api/intake/run"
    And the response status is 200
    When I send a GET to "/api/intake/messages?<query>"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_intake_messages__searching_<name>"

    Examples:
      | name         | query            |
      | subject      | q=purchase       |
      | sender       | q=bank           |
      | body         | q=kopi           |
      | no_match     | q=nothing        |
      | after_a_day  | since=2999-01-01 |
