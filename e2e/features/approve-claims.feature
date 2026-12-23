Feature: Approving expense claims
  Managers decide the claims of their own teams.
  Large claims, and claims that break the policy, also need finance.

  Scenario: A manager approves an ordinary claim
    Given Vikram is reviewing "Team lunch after the release"
    When he approves it
    Then he is told the claim was "approved"
    And "Team lunch after the release" is no longer waiting for him

  Scenario: A claim with a policy problem goes on to finance
    Given Vikram is reviewing "Testing conference, Berlin"
    Then he sees the problem "No receipt. One is needed from ₹500."
    When he approves it
    Then he is told "It now needs a second approval from finance."
    When Farah opens her review list
    Then "Testing conference, Berlin" is waiting for her

  Scenario: A colleague decides first
    Given a colleague acts on every claim just before Vikram does
    And Vikram is reviewing "Team lunch after the release"
    When he approves it
    Then he is told "Meera Iyer acted on it first. The list now shows the latest version."
    And "Team lunch after the release" is no longer waiting for him

  Scenario: Reviewing without touching the mouse
    Given Vikram is reviewing "Testing conference, Berlin"
    When he presses "j"
    Then "Phones for device testing" is on screen
    When he presses "a"
    Then he is told the claim was "approved"
    And "Phones for device testing" is no longer waiting for him
