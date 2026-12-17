Feature: Notification triggers
  The two action triggers enqueue an outbox row only when their action is on and a device is subscribed.

  Scenario: A new pending capture queues one capture-ready notification
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-trigger-capture","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 201
    When I send a PATCH to "/api/notifications/preferences" with:
      """json
      {"kind":"capture_ready","enabled":true}
      """
    Then the response status is 200
    When I send a POST to "/api/captures" with:
      """json
      {"kind":"manual","idempotency_key":"trigger-capture","raw_text":"coffee"}
      """
    Then the response status is 202
    And the notification outbox holds 1 "capture_ready" row
    When I send a POST to "/api/captures" with:
      """json
      {"kind":"manual","idempotency_key":"trigger-capture","raw_text":"coffee"}
      """
    Then the response status is 200
    And the notification outbox holds 1 "capture_ready" row

  Scenario: A posted entry queues one entry-posted notification
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-trigger-entry","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 201
    When I send a PATCH to "/api/notifications/preferences" with:
      """json
      {"kind":"entry_posted","enabled":true}
      """
    Then the response status is 200
    When I send a POST to "/api/entries" with:
      """json
      {"idempotency_key":"trigger-entry","occurred_on":"2026-02-14","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"25000"},{"account_ref":"{{account:Cash}}","amount_minor":"-25000"}]}
      """
    Then the response status is 201
    And the notification outbox holds 1 "entry_posted" row
    When I send a POST to "/api/entries" with:
      """json
      {"idempotency_key":"trigger-entry","occurred_on":"2026-02-14","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"25000"},{"account_ref":"{{account:Cash}}","amount_minor":"-25000"}]}
      """
    Then the response status is 200
    And the notification outbox holds 1 "entry_posted" row

  Scenario: Actions are off by default
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-trigger-off","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 201
    When I send a POST to "/api/entries" with:
      """json
      {"idempotency_key":"trigger-off","occurred_on":"2026-02-14","currency":"IDR","postings":[{"account_ref":"{{account:Unsorted}}","amount_minor":"25000"},{"account_ref":"{{account:Cash}}","amount_minor":"-25000"}]}
      """
    Then the response status is 201
    And the notification outbox holds 0 "entry_posted" rows
