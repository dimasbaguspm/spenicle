@vendors
Feature: GET /api/google/callback
  One file per route: every scenario here finishes a Google OAuth callback.

  Scenario: Completing the mailbox authorisation stores the sealed grant
    Given a running API
    And I send a POST to "/api/google/client" with:
      """json
      {"client_id":"client-id.apps.googleusercontent.com","client_secret":"client-secret"}
      """
    And the response status is 200
    And I send a POST to "/api/google/mailbox/authorize"
    And the response status is 201
    When I complete the google authorisation with the code "code-1"
    Then the response status is 302
    And the response header "Location" is "/manage/access/google?google=mailbox-linked"
    When I send a GET to "/api/google"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_google__a_completed_mailbox_authorisation_is_active"

  Scenario: A forged state is refused
    Given a running API
    When I send a GET to "/api/google/callback?code=code-1&state=forged"
    Then the response status is 302
    And the response header "Location" is "/?google=failed"
