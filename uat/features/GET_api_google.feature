Feature: GET /api/google
  One file per route: every scenario here reads the combined Google status.

  Scenario: A fresh instance has no Google client, sign-in link or mailbox
    Given a running API
    When I send a GET to "/api/google"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_google__a_fresh_instance_has_no_google_client_signin_or_mailbox"
