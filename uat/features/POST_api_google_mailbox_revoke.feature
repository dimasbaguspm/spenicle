Feature: POST /api/google/mailbox/revoke
  One file per route: every scenario here revokes the Gmail mailbox grant.

  Scenario: Revoking without a mailbox connection is not found
    Given a running API
    When I send a POST to "/api/google/mailbox/revoke"
    Then the response status is 404
    And the response JSON matches the snapshot "post_api_google_mailbox_revoke__revoking_without_a_connection_is_not_found"
