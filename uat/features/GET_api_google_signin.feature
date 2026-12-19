Feature: GET /api/google/signin
  One file per route: every scenario here starts Google sign-in from the login screen.

  Scenario: An instance without a linked Google account returns to the login screen
    Given a running API
    When I send a GET to "/api/google/signin"
    Then the response status is 302
    And the response header "Location" is "/?google=unlinked"
