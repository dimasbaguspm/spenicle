Feature: POST /api/google/mailbox/authorize
  One file per route: every scenario here starts a Gmail mailbox authorisation.

  Scenario: A stored client answers with an authorisation url
    Given a running API
    And I send a POST to "/api/google/client" with:
      """json
      {"client_id":"client-id.apps.googleusercontent.com","client_secret":"client-secret"}
      """
    And the response status is 200
    When I send a POST to "/api/google/mailbox/authorize"
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_google_mailbox_authorize__a_stored_client_answers_with_an_authorisation_url"

  Scenario: Starting without a stored client is refused
    Given a running API
    When I send a POST to "/api/google/mailbox/authorize"
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_google_mailbox_authorize__starting_without_a_client_is_refused"
