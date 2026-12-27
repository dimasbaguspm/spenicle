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

  Scenario: By default existing entries keep the source payee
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
    And the last ref is remembered as "entry"
    And I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"{{ref:source}}","to_ref":"{{ref:survivor}}"}
      """
    When I send a GET to "/api/entries/{{ref:entry}}"
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_payees_merge__default_keeps_source_on_entries"

  Scenario: Relabel false explicitly keeps the source payee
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
    And the last ref is remembered as "entry"
    And I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"{{ref:source}}","to_ref":"{{ref:survivor}}","relabel_entries":false}
      """
    When I send a GET to "/api/entries/{{ref:entry}}"
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_payees_merge__relabel_false_keeps_source_on_entries"

  Scenario: An unknown source payee answers 404
    Given a running API
    And I send a POST to "/api/payees" with:
      """json
      {"name":"INDOMARET"}
      """
    When I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"00000000000000000000000000000000","to_ref":"{{ref}}"}
      """
    Then the response status is 404
    And the response JSON matches the snapshot "post_api_payees_merge__an_unknown_source_payee_answers_404"

  Scenario: An unknown target payee answers 404
    Given a running API
    And I send a POST to "/api/payees" with:
      """json
      {"name":"Indomaret"}
      """
    And the last ref is remembered as "source"
    When I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"{{ref:source}}","to_ref":"00000000000000000000000000000000"}
      """
    Then the response status is 404
    And the response JSON matches the snapshot "post_api_payees_merge__an_unknown_target_payee_answers_404"

  Scenario: An archived source payee cannot be merged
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
    And I send a PATCH to "/api/payees/{{ref:source}}" with:
      """json
      {"archived":true}
      """
    When I send a POST to "/api/payees/merge" with:
      """json
      {"from_ref":"{{ref:source}}","to_ref":"{{ref:survivor}}"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_payees_merge__an_archived_source_cannot_be_merged"
