Feature: PATCH /api/settings/snaptojson
  Save the SnapToJSON key and schema id, never echoing the key back.

  Scenario: Saving a key and schema id turns receipt reading on
    Given a running API
    When I send a PATCH to "/api/settings/snaptojson" with:
      """json
      {"api_key":"s2j_super_secret_key","schema_id":"0123456789abcdef0123456789abcdef"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_settings_snaptojson__a_key_is_saved"

  Scenario: A saved key is reported as extraction_enabled on settings and bootstrap
    Given a running API
    When I send a PATCH to "/api/settings/snaptojson" with:
      """json
      {"api_key":"s2j_super_secret_key","schema_id":"0123456789abcdef0123456789abcdef"}
      """
    Then the response status is 200
    When I send a GET to "/api/settings"
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_settings_snaptojson__settings_reports_extraction_on"
    When I send a GET to "/api/bootstrap"
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_settings_snaptojson__bootstrap_reports_extraction_on"

  Scenario: A request that tries to configure the endpoint is refused
    Given a running API
    When I send a PATCH to "/api/settings/snaptojson" with:
      """json
      {"api_key":"s2j_super_secret_key","schema_id":"0123456789abcdef0123456789abcdef","endpoint":"https://proxy.example/snaps"}
      """
    Then the response status is 400
    And the response JSON matches the snapshot "patch_api_settings_snaptojson__an_endpoint_field_is_refused"

  Scenario Outline: An unusable configuration is refused
    Given a running API
    When I send a PATCH to "/api/settings/snaptojson" with:
      """json
      <body>
      """
    Then the response status is <status>
    And the response JSON matches the snapshot "patch_api_settings_snaptojson__unusable_config_refused_{{bodyhash}}"

    Examples:
      | body                                                  | status |
      | {}                                                    | 422    |
      | {"api_key":""}                                        | 422    |
      | {"api_key":"   ","schema_id":"0123456789abcdef0123456789abcdef"} | 422 |
      | {"api_key":"s2j_super_secret_key"}                    | 422    |
      | {"api_key":"s2j_super_secret_key","schema_id":"   "}   | 422    |

  Scenario: A scoped token cannot save the key
    Given a running API
    When I send a POST to "/api/tokens" with:
      """json
      {"name":"agent","scopes":["settings:read"]}
      """
    Then the response status is 201
    And the issued token is the bearer credential
    When I send a PATCH to "/api/settings/snaptojson" with:
      """json
      {"api_key":"s2j_super_secret_key","schema_id":"0123456789abcdef0123456789abcdef"}
      """
    Then the response status is 403
    And the response JSON matches the snapshot "patch_api_settings_snaptojson__a_token_is_refused"
