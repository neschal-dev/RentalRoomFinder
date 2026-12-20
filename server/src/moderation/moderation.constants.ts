// Three different people reporting a listing hides it until an admin has looked at it.
export const REPORT_HIDE_THRESHOLD = 3;

// The reasons shown to the owner when a listing is hidden for these causes.
// (An admin's own reason is shown as typed.)
export const AUTO_HIDDEN_REASON =
  'Hidden automatically after several reports. An admin will review it.';
export const BAN_HIDDEN_REASON =
  'Hidden because the owner account is suspended.';
