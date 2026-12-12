Feature: GET /api/intake/messages/{ref}
  One file per route: every scenario here reads one polled mail.

  Scenario: An unknown reference is not found
    Given a running API
    When I send a GET to "/api/intake/messages/0123456789abcdef0123456789abcdef"
    Then the response status is 404
    And the response JSON matches the snapshot "get_api_intake_messages_ref__an_unknown_reference_is_not_found"

  Scenario: A polled mail answers with its body and what it became
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    And I send a POST to "/api/intake/run"
    When I send a GET to "/api/intake/messages"
    Then the response status is 200
    And the first mail ref is remembered as "mail"
    When I send a GET to "/api/intake/messages/{{ref}}"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_intake_messages_ref__a_polled_mail_answers_with_its_body"
