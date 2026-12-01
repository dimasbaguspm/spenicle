Feature: POST /api/auth/sign-in
  One file per route: every scenario here signs in, and the credential is a cookie.

  Scenario: The password buys a session cookie, and nothing else
    Given the instance password is "Uat-password-1234"
    And a running API
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Uat-password-1234"}
      """
    Then the response status is 200
    And the response JSON matches the snapshot "post_api_auth_sign_in__the_password_buys_a_session"
    And the response header "Set-Cookie" contains "spenicle_session="
    And the response header "Set-Cookie" contains "HttpOnly"
    And the response header "Set-Cookie" contains "SameSite=Lax"
    And the response header "Set-Cookie" contains "Path=/"

  Scenario: A wrong password is refused and starts nothing
    Given the instance password is "Uat-password-1234"
    And a running API
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"not-the-password-1"}
      """
    Then the response status is 401
    And the response JSON matches the snapshot "post_api_auth_sign_in__a_wrong_password"

  Scenario: A bearer outranks the session cookie
    Given a running API
    When I send a GET to "/api/entries" with headers/query:
      | type   | key           | value          |
      | header | Authorization | Bearer nothing |
    Then the response status is 401
    And the response JSON matches the snapshot "post_api_auth_sign_in__a_bearer_outranks_the_cookie"

  Scenario: The session alone reaches the ledger
    Given a running API
    When the browser session is cleared
    And I send a GET to "/api/entries"
    Then the response status is 401
    When I sign in with the instance password
    And I send a GET to "/api/entries"
    Then the response status is 200

  Scenario Outline: A malformed request is refused before the password is read
    Given the instance password is "Uat-password-1234"
    And a running API
    When I send a POST to "/api/auth/sign-in" with:
      """json
      <body>
      """
    Then the response status is <status>
    And the response JSON matches the snapshot "post_api_auth_sign_in__a_malformed_request"

    Examples:
      | body             | status |
      | {}               | 422    |
      | {"password":""}  | 422    |

  Scenario: The cookie alone reaches a root route
    Given the instance password is "Uat-password-1234"
    And a running API
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Uat-password-1234"}
      """
    Then the response status is 200
    When I send a GET to "/api/sessions"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_sessions__one_device"

  Scenario: Signing out revokes the session the cookie names
    Given the instance password is "Uat-password-1234"
    And a running API
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Uat-password-1234"}
      """
    Then the response status is 200
    When I send a POST to "/api/auth/sign-out"
    Then the response status is 204
    When I send a GET to "/api/sessions"
    Then the response status is 401
    And the response JSON matches the snapshot "post_api_auth_sign_out__the_cookie_is_gone"

  Scenario: Every sign-in is its own device
    Given the instance password is "Uat-password-1234"
    And a running API
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Uat-password-1234"}
      """
    Then the response status is 200
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Uat-password-1234"}
      """
    Then the response status is 200
    When I send a GET to "/api/sessions"
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_sessions__two_devices"

  Scenario: The cursor pages back through the devices
    Given the instance password is "Uat-password-1234"
    And a running API
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Uat-password-1234"}
      """
    Then the response status is 200
    When I send a POST to "/api/auth/sign-in" with:
      """json
      {"password":"Uat-password-1234"}
      """
    Then the response status is 200
    When I send a GET to "/api/sessions" with headers/query:
      | type  | key   | value |
      | query | limit | 1     |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_sessions__the_first_page"
    And the first session ref is remembered
    When I send a GET to "/api/sessions" with headers/query:
      | type  | key    | value      |
      | query | limit  | 1          |
      | query | cursor | {{ref}}    |
    Then the response status is 200
    And the response JSON matches the snapshot "get_api_sessions__the_second_page"
