Feature: POST /api/google/client
  One file per route: every scenario here saves the shared Google OAuth client.

  Scenario: Saving a client answers the combined Google status
    Given a running API
    When I send a POST to "/api/google/client" with:
      """json
      {"client_id":"client-id.apps.googleusercontent.com","client_secret":"client-secret"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_google_client__saving_a_client_answers_the_status"

  Scenario: A save without a secret is refused
    Given a running API
    When I send a POST to "/api/google/client" with:
      """json
      {"client_id":"client-id.apps.googleusercontent.com"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_google_client__a_save_without_a_secret_is_refused"
