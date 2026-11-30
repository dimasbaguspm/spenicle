Feature: POST /api/captures
  One file per route: every scenario here calls POST /api/captures.

  Scenario: The same payload twice stays one queue item
    Given a running API
    When I send a POST to "/api/captures" with:
      """json
      {"kind":"share","raw_text":"same receipt"}
      """
    Then the response status is 202
    When I send a POST to "/api/captures" with:
      """json
      {"kind":"share","raw_text":"same receipt"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_captures__the_same_payload_twice_stays_one_queue_item"
    And the store holds:
      | table    | count |
      | captures | 1     |

  Scenario: An unknown capture kind is refused
    Given a running API
    When I send a POST to "/api/captures" with:
      """json
      {"kind":"telepathy","raw_text":"hi"}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_captures__an_unknown_capture_kind_is_refused"

  Scenario: A capture and its approval are snapshotted
    Given a running API
    And the request body is:
      """json
      {"kind":"share","raw_text":"BCA: Transaksi Rp25.000 di KOPI KENANGAN"}
      """
    When I send a POST to "/api/captures" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 202
    And the response JSON matches the snapshot "capture_pending"
    And the database matches the snapshot "capture_pending"

  Scenario Outline: Every capture kind is accepted
    Given a running API
    And the request body is:
      """json
      {"kind":"<kind>","raw_text":"<kind> capture"}
      """
    When I send a POST to "/api/captures" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is 202
    And the response JSON matches the snapshot "post_api_captures__every_capture_kind_is_accepted_{{bodyhash}}"

    Examples:
      | kind      |
      | share     |
      | image     |
      | email     |
      | statement |
      | recurring |
      | manual    |

  Scenario Outline: An unusable capture answers with a stable error code
    Given a running API
    And the request body is:
      """json
      {"kind":"<kind>","raw_text":"x"}
      """
    When I send a POST to "/api/captures" with headers/query:
      | type   | key          | value            |
      | header | Content-Type | application/json |
    Then the response status is <status>
    And the response JSON matches the snapshot "post_api_captures__an_unusable_capture_answers_with_a_stable_error_code_{{bodyhash}}"

    Examples:
      | kind     | status | code                 |
      | telepathy | 422   | unknown_capture_kind |
      |           | 422   | unknown_capture_kind |
  @vendors
  Scenario: SnapToJSON reads the file in the request that stores it
    Given the extraction rail is "snaptojson"
    And a running API
    When I send a POST to "/api/captures" with the artifact "receipt.jpg"
    Then the response status is 202
    And the response JSON matches the snapshot "post_api_captures__snaptojson_reads_the_file_in_the_request"
    And the store holds:
      | table          | count |
      | captures       | 1     |
      | artifacts      | 1     |
      | entries | 0     |

  @vendors
  Scenario: A capture the rail never saw cannot be polled
    Given the extraction rail is "snaptojson"
    And the extraction vendor is down
    And a running API
    When I send a POST to "/api/captures" with the artifact "receipt.jpg"
    And the last ref is remembered as "capture"
    And I send a PATCH to "/api/captures/{{ref:capture}}" with:
      """json
      {"action":"retry"}
      """
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_captures__a_capture_the_rail_never_saw_cannot_be_polled"
