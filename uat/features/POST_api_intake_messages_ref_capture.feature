Feature: POST /api/intake/messages/{ref}/capture
  One file per route: every scenario here turns a stored mail into a capture.

  Scenario: An unknown reference is not found
    Given a running API
    When I send a POST to "/api/intake/messages/0123456789abcdef0123456789abcdef/capture"
    Then the response status is 404
    And the response JSON matches the snapshot "post_api_intake_messages_ref_capture__an_unknown_reference_is_not_found"

  Scenario: A mail that already became a capture answers the same one
    Given a running API
    And I send a PATCH to "/api/intake" with:
      """json
      {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}
      """
    And I send a POST to "/api/intake/run"
    When I send a GET to "/api/intake/messages"
    Then the response status is 200
    And the first mail ref is remembered as "mail"
    When I send a POST to "/api/intake/messages/{{ref}}/capture"
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_intake_messages_ref_capture__a_captured_mail_answers_itself"
