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

  Scenario: A batch of two entries moves both in one call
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
    And the last ref is remembered as "first"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-15","currency":"IDR","note":"milk","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-20000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"20000"}]}
      """
    And the last ref is remembered as "second"
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:first}}","{{ref:second}}"],"category_ref":"{{ref:groceries}}"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_batch_of_two_moves_both"
    And the journal holds 4 "ledger_entry" rows

  Scenario: Duplicate refs collapse to one counted entry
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
      {"refs":["{{ref:entry}}","{{ref:entry}}"],"category_ref":"{{ref:groceries}}"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_entries_reclassify__duplicate_refs_collapse"

  Scenario: An entry already in the target category is not counted
    Given a running API
    And I send a POST to "/api/accounts" with:
      """json
      {"name":"Groceries","kind":"expense"}
      """
    And the last ref is remembered as "groceries"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"bread","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{ref:groceries}}","amount_minor":"15000"}]}
      """
    And the last ref is remembered as "entry"
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:entry}}"],"category_ref":"{{ref:groceries}}"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_entries_reclassify__already_in_target_is_not_counted"

  Scenario: A transfer has no category to move
    Given a running API
    And I send a POST to "/api/accounts" with:
      """json
      {"name":"Bank Jago","kind":"asset"}
      """
    And the last ref is remembered as "bank"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"top up","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{ref:bank}}","amount_minor":"15000"}]}
      """
    And the last ref is remembered as "entry"
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:entry}}"],"category_ref":"{{account:Unsorted}}"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_transfer_is_not_counted"

  Scenario: An unknown ref refuses the whole batch
    Given a running API
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["00000000000000000000000000000000"],"category_ref":"{{account:Unsorted}}"}
      """
    Then the response status is 404
    And the response JSON matches the snapshot "post_api_entries_reclassify__an_unknown_ref_refuses_the_batch"

  Scenario: A non-category target is refused even for a known ref
    Given a running API
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"bread","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    And the last ref is remembered as "entry"
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:entry}}"],"category_ref":"{{account:Cash}}"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_non_category_target_for_an_entry_is_refused"

  Scenario: An archived target category is refused
    Given a running API
    And I send a POST to "/api/accounts" with:
      """json
      {"name":"Groceries","kind":"expense"}
      """
    And the last ref is remembered as "groceries"
    And I send a PATCH to "/api/accounts/{{ref:groceries}}" with:
      """json
      {"archived":true}
      """
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"bread","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    And the last ref is remembered as "entry"
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:entry}}"],"category_ref":"{{ref:groceries}}"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_entries_reclassify__an_archived_target_is_refused"

  Scenario: An empty refs list is refused
    Given a running API
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":[],"category_ref":"{{account:Unsorted}}"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_entries_reclassify__an_empty_batch_is_refused"

  Scenario: A malformed ref is refused
    Given a running API
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["not-a-ref"],"category_ref":"{{account:Unsorted}}"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_malformed_ref_is_refused"

  Scenario: A mixed batch with a reversal pair leaves the live entry alone
    Given a running API
    And I send a POST to "/api/accounts" with:
      """json
      {"name":"Groceries","kind":"expense"}
      """
    And the last ref is remembered as "groceries"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"live","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-15000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"15000"}]}
      """
    And the last ref is remembered as "live"
    And I send a POST to "/api/entries" with:
      """json
      {"occurred_on":"2026-02-14","currency":"IDR","note":"pair","postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-20000"},{"account_ref":"{{account:Unsorted}}","amount_minor":"20000"}]}
      """
    And the last ref is remembered as "original"
    And I send a PATCH to "/api/entries/{{ref:original}}" with:
      """json
      {"reverse":true,"reason":"mistake"}
      """
    And the response ref is remembered as "reversal"
    When I send a POST to "/api/entries/reclassify" with:
      """json
      {"refs":["{{ref:live}}","{{ref:reversal}}"],"category_ref":"{{ref:groceries}}"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_mixed_reversal_batch_is_refused"
    And I send a GET to "/api/entries/{{ref:live}}"
    And the response status is 200
    And the response JSON matches the snapshot "post_api_entries_reclassify__a_mixed_reversal_batch_leaves_live_alone"
