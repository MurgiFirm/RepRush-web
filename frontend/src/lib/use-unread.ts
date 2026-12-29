/**
 * How many notifications are unread, for the bell.
 *
 * Why its own file: the top bar belongs to squad A and the inbox to squad E,
 * who fills this in (F-E10) without touching the bar.
 */

// SAMPLE: GET /notifications/unread
export function useUnread(): number {
  return 0;
}
