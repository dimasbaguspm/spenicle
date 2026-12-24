Feature: GET /api/settings/snaptojson
  The safe receipt-reading status never carries the saved key.

  Scenario: A fresh instance is off
    Given a running API
    When I send a GET to "/api/settings/snaptojson"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_settings_snaptojson__off"

  Scenario: A saved key turns the status on without echoing the key
    Given a running API
    When I send a PATCH to "/api/settings/snaptojson" with:
      """json
      {"api_key":"s2j_super_secret_key","schema_id":"0123456789abcdef0123456789abcdef"}
      """
    Then the response status is 200
    When I send a GET to "/api/settings/snaptojson"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_settings_snaptojson__on_without_the_key"

  Scenario: A scoped token cannot read the receipt-reading configuration
    Given a running API
    When I send a POST to "/api/tokens" with:
      """json
      {"name":"agent","scopes":["settings:read"]}
      """
    Then the response status is 201
    And the issued token is the bearer credential
    When I send a GET to "/api/settings/snaptojson"
    Then the response status is 403
    And the response JSON matches the snapshot "get_api_settings_snaptojson__a_token_is_refused"
