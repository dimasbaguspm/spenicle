Feature: POST /api/notifications/test
  The only push producer in the foundation: one queued test per active session subscription.

  Scenario: A test push is queued for this session's subscription
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-test","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 201
    When I send a POST to "/api/notifications/test"
    Then the response status is 202
    And the response JSON matches the snapshot "post_api_notifications_test__a_test_push_is_queued"

  Scenario: A test push without a subscription is refused
    Given a running API
    When I send a POST to "/api/notifications/test"
    Then the response status is 409
    And the response JSON matches the snapshot "post_api_notifications_test__a_test_push_without_a_subscription_is_refused"

  Scenario: A second test within the window is rate limited
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-rate-limit","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 201
    When I send a POST to "/api/notifications/test"
    Then the response status is 202
    When I send a POST to "/api/notifications/test"
    Then the response status is 429
    And the response JSON matches the snapshot "post_api_notifications_test__a_second_test_within_the_window_is_rate_limited"
