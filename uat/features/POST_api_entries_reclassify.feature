Feature: POST /api/entries/reclassify
  One file per route: every scenario here calls POST /api/entries/reclassify.

  Scenario: A batch of entries moves to one category
    Given a running API
    And I send a POST to "/api/accounts" with:
      """json
      {"name":"Groceries","kind":"expense"}
      """
    And the last ref is remembered as "groceries"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"bread","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    And the last ref is remembered as "entry"
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:entry}}"],"category_ref":"{{ref:groceries}}"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_batch_moves_to_one_category"
    And the store holds:
      | table          | count |
      | entries | 1     |
      | postings | 2    |

  Scenario: A reversal pair refuses the whole batch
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
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:original}}"],"category_ref":"{{account:Unsorted}}"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_reversal_pair_is_refused"
