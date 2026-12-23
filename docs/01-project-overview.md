# Project overview

## The problem

Expense approvals go wrong in ordinary ways. A manager approves a hotel bill without noticing it is over the limit. Two people act on the same claim. Someone finds out in December that the team spent its budget in October. An employee waits two weeks to hear that a receipt was missing.

The information to prevent each of these exists. It is just not on screen at the moment of the decision.

## The product idea

**Put the policy, the budget and the history next to the button.** SpendWise shows a reviewer what is wrong with a claim and what approving it does to the budget, before they decide. It shows an employee the same policy problems while they type, before anyone has to send the claim back.

## Who uses it

| Person                | What they need                                      | What they get                                                                               |
| --------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Employee** (Ananya) | To be paid back without a second round of questions | A form that checks the policy live, keeps drafts, and shows where each claim is             |
| **Manager** (Vikram)  | To clear a queue quickly without missing problems   | A keyboard-friendly review screen with flags and budget impact                              |
| **Finance** (Farah)   | To look closely at the few claims that matter       | A second approval step for large claims and policy problems, and a view of every department |

## The rules

- A claim goes to a manager of its cost centre.
- It also needs finance if it totals ₹50,000 or more, or breaks a rule.
- **Problems** (send the claim to finance): no receipt from ₹500, an expense older than 60 days, a possible duplicate.
- **Warnings** (ask the approver to look): meals over ₹1,500 a person, lodging over ₹8,000 a night.
- Own-vehicle travel is paid at ₹12 a km and needs no receipt.
- Nobody can review their own claim.
- Rejecting a claim or sending it back needs a written reason.

These limits are invented for the demo. They live in one object in [`src/domain/policy.ts`](../src/domain/policy.ts).

## The life of a claim

```mermaid
stateDiagram-v2
    [*] --> With_manager: submit
    With_manager --> Approved: approve (small, no problems)
    With_manager --> With_finance: approve (large or has a problem)
    With_finance --> Approved: approve
    With_manager --> Changes_requested: request changes
    With_finance --> Changes_requested: request changes
    Changes_requested --> With_manager: edit and resubmit
    With_manager --> Rejected: reject
    With_finance --> Rejected: reject
    With_manager --> Withdrawn: withdraw
    With_finance --> Withdrawn: withdraw
    Changes_requested --> Withdrawn: withdraw
```

## Scope

**In:** the four jobs above, three roles, six expense types, five currencies, failure handling, phones, dark theme, keyboard and screen-reader use.

**Left out on purpose:** sign-in, a real server, receipt upload and scanning, email, translations, and settings screens for the policy. Each would add size without adding a new kind of frontend problem.

## What makes it more than a CRUD app

A CRUD app reads and writes one record at a time and assumes the server says yes. Here the interesting work is in what happens around the record: rules that depend on role and state, updates shown before they are confirmed, two people changing the same thing, lists too long to draw, and forms whose fields depend on each other.
