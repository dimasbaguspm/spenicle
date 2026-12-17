Feature: GET /api/notifications
  One file per route: the configuration read carries the VAPID public key and the registered actions.

  Scenario: A fresh instance lists the registered notification actions, all off by default
    Given a running API
    When I send a GET to "/api/notifications"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_notifications__a_fresh_instance_lists_registered_actions"
