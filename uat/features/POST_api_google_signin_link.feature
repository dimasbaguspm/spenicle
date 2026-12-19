Feature: POST /api/google/signin/link
  One file per route: every scenario here starts linking the owner Google account.

  Scenario: A stored client answers with a sign-in authorisation url
    Given a running API
    And I send a POST to "/api/google/client" with:
      """json
      {"client_id":"client-id.apps.googleusercontent.com","client_secret":"client-secret"}
      """
    And the response status is 200
    When I send a POST to "/api/google/signin/link"
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_google_signin_link__a_stored_client_answers_with_a_sign_in_url"

  Scenario: Linking without a stored client is refused
    Given a running API
    When I send a POST to "/api/google/signin/link"
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_google_signin_link__linking_without_a_client_is_refused"
