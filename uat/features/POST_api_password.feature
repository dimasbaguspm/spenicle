Feature: POST /api/password
  One file per route: every scenario here calls POST /api/password.

  Scenario: Changing the instance password succeeds
    Given the instance password is "Generated-pass-123"
    And a running API
    And I sign in with the instance password
    When I send a POST to "/api/password" with:
      """json
      {"current_password":"Generated-pass-123","new_password":"Chosen-pass-456"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_password__changing_the_instance_password_succeeds"
    When the browser session is cleared
    And I send a GET to "/api/meta"
    Then the response status is 401
    When the bearer credential is "Chosen-pass-456"
    And I send a GET to "/api/meta"
    Then the response status is 401
    When the bearer credential is ""
    And I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Chosen-pass-456"}
      """
    Then the response status is 200
    When I send a GET to "/api/meta"
    Then the response status is 200

  Scenario: The change mints the browser credential in the same call
    Given the instance password is "Generated-pass-123"
    And a running API
    And I sign in with the instance password
    When I send a POST to "/api/password" with:
      """json
      {"current_password":"Generated-pass-123","new_password":"Chosen-pass-456","token":{"name":"spenicle web","scopes":["admin"]}}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_password__the_change_mints_the_browser_token"

  Scenario: A weak replacement is refused
    Given the instance password is "Generated-pass-123"
    And a running API
    And I sign in with the instance password
    When I send a POST to "/api/password" with:
      """json
      {"current_password":"Generated-pass-123","new_password":"weak-pass    "}
      """
    Then the response status is 422
    And the response JSON matches the snapshot "post_api_password__a_weak_replacement_is_refused"

  Scenario: The shortest password the rule allows is accepted
    Given the instance password is "Generated-pass-123"
    And a running API
    And I sign in with the instance password
    When I send a POST to "/api/password" with:
      """json
      {"current_password":"Generated-pass-123","new_password":"Ab3!efgh"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_password__the_shortest_allowed_password_is_accepted"
    When the browser session is cleared
    And the bearer credential is ""
    And I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Ab3!efgh"}
      """
    Then the response status is 200
