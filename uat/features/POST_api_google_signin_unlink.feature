Feature: POST /api/google/signin/unlink
  One file per route: every scenario here unlinks Google sign-in from the owner.

  Scenario: Unlinking an unlinked instance answers the combined Google status
    Given a running API
    When I send a POST to "/api/google/signin/unlink"
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_google_signin_unlink__unlinking_answers_the_status"
