import type { AuditEvent, Category, ClaimAction, ClaimStatus, Role } from './schemas.ts'

/** `Record<Union, string>` makes the compiler reject a missing label when a new status or category is added. */

export const STATUS_LABELS: Record<ClaimStatus, string> = {
  pending_manager: 'With manager',
  pending_finance: 'With finance',
  changes_requested: 'Changes requested',
  approved: 'Approved',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

export const CATEGORY_LABELS: Record<Category, string> = {
  travel: 'Travel',
  lodging: 'Lodging',
  meals: 'Meals',
  mileage: 'Own vehicle',
  software: 'Software',
  other: 'Other',
}

export const ROLE_LABELS: Record<Role, string> = {
  employee: 'Employee',
  manager: 'Manager',
  finance: 'Finance',
}

export const ACTION_LABELS: Record<ClaimAction, string> = {
  approve: 'Approve',
  reject: 'Reject',
  request_changes: 'Request changes',
  resubmit: 'Edit and resubmit',
  withdraw: 'Withdraw',
}

export const EVENT_LABELS: Record<AuditEvent['action'], string> = {
  submit: 'submitted the claim',
  approve: 'approved',
  reject: 'rejected the claim',
  request_changes: 'asked for changes',
  resubmit: 'resubmitted the claim',
  withdraw: 'withdrew the claim',
}
