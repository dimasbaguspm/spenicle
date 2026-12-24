Feature: DELETE /api/settings/snaptojson
  Clearing receipt reading returns it to the disabled default.

  Scenario: Removing the key turns receipt reading off
    Given a running API
    When I send a PATCH to "/api/settings/snaptojson" with:
      """json
      {"api_key":"s2j_super_secret_key","schema_id":"0123456789abcdef0123456789abcdef"}
      """
    Then the response status is 200
    When I send a DELETE to "/api/settings/snaptojson"
    Then the response status is 200
    And the response JSON matches the snapshot "delete_api_settings_snaptojson__removed"
    When I send a GET to "/api/settings"
    Then the response status is 200
    And the response JSON matches the snapshot "delete_api_settings_snaptojson__extraction_is_off"

  Scenario: A scoped token cannot clear the key
    Given a running API
    When I send a POST to "/api/tokens" with:
      """json
      {"name":"agent","scopes":["settings:read"]}
      """
    Then the response status is 201
    And the issued token is the bearer credential
    When I send a DELETE to "/api/settings/snaptojson"
    Then the response status is 403
    And the response JSON matches the snapshot "delete_api_settings_snaptojson__a_token_is_refused"
