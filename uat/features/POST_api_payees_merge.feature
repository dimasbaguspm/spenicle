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

  Scenario: Relabelling moves existing entries to the survivor
    Given a running API
    And I send a POST to "/api/payees" with:
      """json
      {"name":"Indomaret"}
      """
    And the last ref is remembered as "source"
    And I send a POST to "/api/payees" with:
      """json
      {"name":"INDOMARET"}
      """
    And the last ref is remembered as "survivor"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","payee_ref":"{{ref:source}}","note":"bread","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    When I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"{{ref:source}}","to_ref":"{{ref:survivor}}","relabel_entries":true}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_payees_merge__relabelling_moves_existing_entries"
