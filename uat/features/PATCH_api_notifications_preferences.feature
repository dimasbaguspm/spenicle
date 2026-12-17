Feature: PATCH /api/notifications/preferences
  The preference store is dormant until a feature registers an action.

  Scenario: An unregistered action is refused
    Given a running API
    When I send a PATCH to "/api/notifications/preferences" with:
      """json
      {"kind":"capture.ready","enabled":true}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "patch_api_notifications_preferences__an_unregistered_action_is_refused"
