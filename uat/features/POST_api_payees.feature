Feature: POST /api/payees
  One file per route: every scenario here calls POST /api/payees.

  Scenario: A payee remembers its default account
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Kopi Kenangan","default_category_ref":"{{account:Unsorted}}"}
      """
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_payees__a_payee_remembers_its_default_account"

  Scenario: An unknown default account is refused
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Nobody","default_account_ref":"00000000000000000000000000000000"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_payees__an_unknown_default_account_is_refused"

  Scenario: A missing name is refused
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_payees__a_missing_name_is_refused"

  Scenario: A default category must name a category
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Wrong default","default_category_ref":"{{account:Cash}}"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_payees__a_default_category_must_name_a_category"

  Scenario: A payee remembers where it is
    Given a running API
    When the request body is:
      """json
      {"name":"Kopi Kenangan","lat_e6":-6175400,"lng_e6":106827200}
      """
    And I send a POST to "/api/payees" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_payees__a_payee_remembers_where_it_is"

  Scenario: Half a place is refused
    Given a running API
    When the request body is:
      """json
      {"name":"Halfway","lat_e6":-6175400}
      """
    And I send a POST to "/api/payees" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_payees__half_a_place_is_refused"

  Scenario: A payee keeps its free-form metadata
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Kopi Kenangan","metadata":{"appearance":{"icon":"coffee","color":"#b23a3f"},"other":true}}
      """
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_payees__a_payee_keeps_its_free_form_metadata"

  Scenario: A payee name is trimmed
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"  Zukaria  "}
      """
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_payees__a_payee_name_is_trimmed"
