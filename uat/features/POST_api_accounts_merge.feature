Feature: POST /api/accounts/merge
  One file per route: every scenario here calls POST /api/accounts/merge.

  Scenario: An account absorbs another and keeps the history apart
    Given a running API
    And the account "Old wallet" exists as "asset"
    And the account "Cash" exists as "asset"
    And I send a POST to "/api/accounts/merge" with:
      """json
      {"from_ref":"{{account:Old wallet}}","to_ref":"{{account:Cash}}"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_accounts_merge__an_account_absorbs_another"

  Scenario: Different kinds never merge
    Given a running API
    And the account "Cash" exists as "asset"
    And the account "Card" exists as "liability"
    When I send a POST to "/api/accounts/merge" with:
      """json
      {"from_ref":"{{account:Card}}","to_ref":"{{account:Cash}}"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_accounts_merge__different_kinds_never_merge"
