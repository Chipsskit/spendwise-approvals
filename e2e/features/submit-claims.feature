Feature: Submitting expense claims
  Employees claim back what they paid for work.
  The policy is checked while they type, so there are no surprises later.

  Scenario: An employee submits a claim and her manager receives it
    Given Ananya is writing a new claim called "Design review lunch"
    When she adds a meal for 3 people that cost "2400" with a receipt
    Then the total is "₹2,400.00" and no problems are found
    When she submits the claim
    Then she is told the claim was "submitted"
    When Vikram opens his review list
    Then "Design review lunch" is waiting for him

  Scenario Outline: The form warns about the expense policy
    Given Ananya is writing a new claim called "Policy check"
    When she adds a meal for <people> people that cost "<amount>" <receipt> a receipt
    Then the form warns "<warning>"

    Examples:
      | people | amount | receipt | warning                                   |
      | 2      | 3500   | with    | ₹1,750 per person. The limit is ₹1,500.   |
      | 1      | 900    | without | No receipt. One is needed from ₹500.      |

  Scenario: Unfinished work survives a closed tab
    Given Ananya is writing a new claim called "Half finished"
    When her draft is saved and she reloads the page
    Then the title is still "Half finished"

  Scenario: Correcting a claim that was sent back
    Given Ananya is editing "Frontend workshop, Pune", which was sent back
    When she attaches a receipt to expense 2
    And she submits the claim
    Then she is told the claim was "resubmitted"
    When Vikram opens his review list
    Then "Frontend workshop, Pune" is waiting for him
