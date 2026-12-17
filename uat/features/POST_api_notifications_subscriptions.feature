Feature: POST /api/notifications/subscriptions
  A browser subscription is sealed and tied to the calling session.

  Scenario: A browser subscription is registered
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-subscription","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 201
    And the response JSON matches the snapshot "post_api_notifications_subscriptions__a_browser_subscription_is_registered"

  Scenario: An endpoint outside the push providers is refused
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://example.com/push","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_notifications_subscriptions__an_endpoint_outside_the_push_providers_is_refused"
