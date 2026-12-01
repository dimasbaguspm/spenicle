Feature: PATCH /api/payees/{ref}
  One file per route: every scenario here calls PATCH /api/payees/{ref}.

  Scenario: A payee is renamed
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Kopi"}
      """
    And the request body is:
      """json
      {"name":"Kopi Kenangan"}
      """
    And I send a PATCH to "/api/payees/{{ref}}" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_payees_:ref__a_payee_is_renamed"

  Scenario: An unknown ref answers 404
    Given a running API
    And the request body is:
      """json
      {"name":"Nothing"}
      """
    When I send a PATCH to "/api/payees/00000000000000000000000000000000" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 404
    And the response JSON matches the snapshot "patch_api_payees_:ref__an_unknown_ref_answers_404"

  Scenario: A place can be cleared, and half a pair is refused
    Given a running API
    When I send a POST to "/api/payees" with:
      """json
      {"name":"Kopi Kenangan","lat_e6":-6175400,"lng_e6":106827200}
      """
    And the last ref is remembered as "placed"
    When I send a PATCH to "/api/payees/{{ref:placed}}" with:
      """json
      {"clear_place":true}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_payees_:ref__a_place_can_be_cleared"
    When I send a PATCH to "/api/payees/{{ref:placed}}" with:
      """json
      {"lat_e6":-6175400}
      """
    Then the response status is 422
