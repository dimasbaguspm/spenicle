Feature: PATCH /api/notifications/preferences
  One registered action preference at a time.

  Scenario: A registered action can be turned on
    Given a running API
    When I send a PATCH to "/api/notifications/preferences" with:
      """json
      {"kind":"capture_ready","enabled":true}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "patch_api_notifications_preferences__a_registered_action_is_turned_on"

  Scenario: An unregistered action is refused
    Given a running API
    When I send a PATCH to "/api/notifications/preferences" with:
      """json
      {"kind":"spend.limit","enabled":true}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "patch_api_notifications_preferences__an_unregistered_action_is_refused"
