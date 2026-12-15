Feature: GET /api/captures
  One file per route: every scenario here calls GET /api/captures.

  Scenario: A share capture waits in the queue
    Given a running API
    When I send a POST to "/api/captures" with:
      """json
      {"kind":"share","raw_text":"BCA: Transaksi Rp25.000 di KOPI KENANGAN"}
      """
    Then the response status is 202
    And the response JSON matches the snapshot "get_api_captures__a_share_capture_waits_in_the_queue"
    When I send a GET to "/api/captures"
    Then the response status is 200
    And the store holds:
      | table          | count |
      | captures       | 1     |
      | entries | 0     |

  Scenario: The status filter narrows the queue
    Given a running API
    And I send a POST to "/api/captures" with:
      """json
      {"kind":"share","raw_text":"BCA: Transaksi Rp25.000 di KOPI KENANGAN"}
      """
    And the response status is 202
    When I send a GET to "/api/captures?status=approved"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_captures__the_status_filter_narrows_the_queue"

  Scenario: A comma-separated status filter keeps every listed state
    Given a running API
    And I send a POST to "/api/captures" with:
      """json
      {"kind":"share","raw_text":"BCA: Transaksi Rp25.000 di KOPI KENANGAN"}
      """
    And the response status is 202
    When I send a GET to "/api/captures?status=pending,approved"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_captures__a_status_list_keeps_the_pending_capture"
