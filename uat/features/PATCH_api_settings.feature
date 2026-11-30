@settings
Feature: PATCH /api/settings
  One file per route: every scenario here calls PATCH /api/settings.

  Scenario: The owner's name is the one patchable field
    Given a running API
    When I send a PATCH to "/api/settings" with:
      """json
      {"name":"Dimas"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_settings__the_owner_is_renamed"

  Scenario Outline: A body that names nothing is refused
    Given a running API
    When I send a PATCH to "/api/settings" with:
      """json
      <body>
      """
    Then the response status is 422
    And the response JSON matches the snapshot "patch_api_settings__an_empty_patch_is_refused_{{bodyhash}}"

    Examples:
      | body           |
      | {}             |
      | {"name":""}    |
      | {"name":"   "} |

  Scenario Outline: A field the route cannot change is an unknown field
    Given a running API
    When I send a PATCH to "/api/settings" with:
      """json
      <body>
      """
    Then the response status is 400
    And the response JSON matches the snapshot "patch_api_settings__a_locked_field_is_an_unknown_field_{{bodyhash}}"

    Examples:
      | body                        |
      | {"base_currency":"USD"}     |
      | {"timezone":"Asia/Jakarta"} |

  Scenario: A token cannot rename the owner
    Given a running API
    When I send a POST to "/api/tokens" with:
      """json
      {"name":"agent","scopes":["admin"]}
      """
    Then the response status is 201
    And the issued token is the bearer credential
    When I send a PATCH to "/api/settings" with:
      """json
      {"name":"Renamed by an agent"}
      """
    Then the response status is 403
    And the response JSON matches the snapshot "patch_api_settings__a_token_cannot_rename_the_owner"

  Scenario: A malformed body is refused before the name is read
    Given a running API
    When I send a PATCH to "/api/settings" with:
      """json
      {"name": 42}
      """
    Then the response status is 400
    And the response JSON matches the snapshot "patch_api_settings__a_malformed_body_is_refused"
