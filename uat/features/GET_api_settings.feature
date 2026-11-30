@settings
Feature: GET /api/settings
  One file per route: every scenario here calls GET /api/settings.

  Scenario: The settings payload carries the owner and the locked pair
    Given the instance password is "uat-password-1234"
    And a running API
    When I send a GET to "/api/settings"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_settings__the_settings_payload"

  Scenario: A renamed owner is what the settings answer carries
    Given a running API
    When I send a PATCH to "/api/settings" with:
      """json
      {"name":"Ucup"}
      """
    Then the response status is 200
    When I send a GET to "/api/settings"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_settings__a_renamed_owner"

  Scenario: A capture-only token cannot read the settings
    Given a running API
    When I send a POST to "/api/tokens" with:
      """json
      {"name":"shortcut","scopes":["captures:write"]}
      """
    Then the response status is 201
    And the issued token is the bearer credential
    When I send a GET to "/api/settings"
    Then the response status is 403
    And the response JSON matches the snapshot "get_api_settings__a_capture_only_token_is_refused"

  Scenario: A stranger reads nothing
    Given a running API
    When the browser session is cleared
    And I send a GET to "/api/settings"
    Then the response status is 401
    And the response JSON matches the snapshot "get_api_settings__a_stranger_is_refused"
