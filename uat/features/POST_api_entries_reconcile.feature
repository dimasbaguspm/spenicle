Feature: POST /api/entries/reconcile
  One file per route: every scenario here calls POST /api/entries/reconcile.

  Scenario: A batch ticks a row off in one call
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"rent","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    When I send a POST to "/api/entries/reconcile" with:
      """json
      {"refs":["{{ref}}"],"reconciled":true}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_entries_reconcile__a_batch_ticks_a_row_off"

  Scenario: An unknown ref refuses the whole batch
    Given a running API
    When I send a POST to "/api/entries/reconcile" with:
      """json
      {"refs":["00000000000000000000000000000000"],"reconciled":true}
      """
    Then the response status is 404
    And the response JSON matches the snapshot "post_api_entries_reconcile__an_unknown_ref_refuses_the_batch"

  Scenario: A row of a reversal pair is not ticked off
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"pair","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    And the last ref is remembered as "original"
    And I send a PATCH to "/api/entries/{{ref:original}}" with:
      """json
      {"reverse":true,"reason":"mistake"}
      """
    When I send a POST to "/api/entries/reconcile" with:
      """json
      {"refs":["{{ref:original}}"],"reconciled":true}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_entries_reconcile__a_pair_is_not_ticked_off"
