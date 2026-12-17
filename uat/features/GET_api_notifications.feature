Feature: GET /api/notifications
  One file per route: the configuration read carries a VAPID public key and no seeded actions.

  Scenario: A fresh instance has a public key and no seeded actions
    Given a running API
    When I send a GET to "/api/notifications"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_notifications__a_fresh_instance_has_no_seeded_actions"
