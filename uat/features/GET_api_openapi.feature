Feature: GET /api/openapi.json
  One file per route: every scenario here calls GET /api/openapi.json.

  Scenario: The published schema is public and names its own route
    Given a running API
    And the browser session is cleared
    When I send a GET to "/api/openapi.json"
    Then the response status is 200
    And the response header "Content-Type" is "application/json; charset=utf-8"
    And the response header "Cache-Control" is "no-cache"
    And the response carries a request id
    And the response body contains '"openapi": "3.1.0"'
    And the response body contains '"/api/openapi.json"'
