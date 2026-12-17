Feature: POST /api/notifications/subscriptions/{ref}/revoke
  Revoking a subscription stamps the row and keeps it.

  Scenario: A registered subscription is revoked and the row stays
    Given a running API
    When I send a POST to "/api/notifications/subscriptions" with:
      """json
      {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-revoke","keys":{"p256dh":"BFoz1l7cVDtR2mz7CvIcpMqURUpX3qh6QGSwEAWv8zUMLBkSwOcj9HbUoU5ikWNi-aylb22H6z8WB4ChJvL20X8","auth":"hsvATZiHEVQH0j2S3DT87g"}}
      """
    Then the response status is 201
    And the last ref is remembered as "push"
    When I send a POST to "/api/notifications/subscriptions/{{ref:push}}/revoke"
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_notifications_subscriptions_ref_revoke__a_revoked_subscription_keeps_its_row"

  Scenario: An unknown subscription is not found
    Given a running API
    When I send a POST to "/api/notifications/subscriptions/00000000000000000000000000000000/revoke"
    Then the response status is 404
    And the response JSON matches the snapshot "post_api_notifications_subscriptions_ref_revoke__an_unknown_subscription_is_not_found"
