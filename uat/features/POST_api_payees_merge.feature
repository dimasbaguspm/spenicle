Feature: POST /api/payees/merge
  One file per route: every scenario here calls POST /api/payees/merge.

  Scenario: A payee absorbs another and the source is archived
    Given a running API
    And I send a POST to "/api/payees" with:
      """json
      {"name":"INDOMARET"}
      """
    And the last ref is remembered as "source"
    And I send a POST to "/api/payees" with:
      """json
      {"name":"Indomaret Point"}
      """
    And the last ref is remembered as "survivor"
    When I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"{{ref:source}}","to_ref":"{{ref:survivor}}"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_payees_merge__a_payee_absorbs_another"

  Scenario: A payee cannot absorb itself
    Given a running API
    And I send a POST to "/api/payees" with:
      """json
      {"name":"Kopi Kenangan"}
      """
    When I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"{{ref}}","to_ref":"{{ref}}"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_payees_merge__a_payee_cannot_absorb_itself"
