import { queueDateOf } from "./demoData";
import { nextWaiting } from "./queue";
import type { Booking, DemoAction } from "./types";

/** Applies a staff action to one doctor's queue and returns the rows that changed. */
export function applyAction(bookings: Booking[], action: Exclude<DemoAction, "reset">, doctorId: string, now: Date): Booking[] {
  const day = queueDateOf(now);
  const changed: Booking[] = [];
  const iso = now.toISOString();
  const current = bookings.find((b) => b.doctorId === doctorId && b.queueDate === day && b.status === "in_consultation");

  if ((action === "check_out" || action === "check_out_and_next") && current) {
    changed.push({ ...current, status: "completed", checkedOutAt: iso });
  }
  if (action === "check_in_next" || action === "check_out_and_next") {
    // One patient in the room at a time: check-in alone does nothing while someone is in.
    if (action === "check_in_next" && current) return changed;
    const next = nextWaiting(bookings, doctorId, day);
    if (next) changed.push({ ...next, status: "in_consultation", checkedInAt: iso });
  }
  return changed;
}
