import type { Booking, BookingView, Doctor } from "./types";

const minutesBetween = (from: Date, to: Date) => (to.getTime() - from.getTime()) / 60000;

/** Queue order: the time the booking was made, earliest first (ref breaks ties). */
export function byBookedAt(a: Booking, b: Booking): number {
  return a.bookedAt.localeCompare(b.bookedAt) || a.ref.localeCompare(b.ref);
}

/** Today's queue for one doctor, in order, without cancelled bookings. */
export function orderedQueue(all: Booking[], doctorId: string, queueDate: string): Booking[] {
  return all
    .filter((b) => b.doctorId === doctorId && b.queueDate === queueDate && b.status !== "cancelled")
    .sort(byBookedAt);
}

/** Next waiting patient for a doctor, or undefined. */
export function nextWaiting(all: Booking[], doctorId: string, queueDate: string): Booking | undefined {
  return orderedQueue(all, doctorId, queueDate).find((b) => b.status === "waiting");
}

export function buildView(target: Booking, all: Booking[], doctor: Doctor, now: Date): BookingView {
  const queue = orderedQueue(all, doctor.id, target.queueDate);
  const index = queue.findIndex((b) => b.ref === target.ref);
  const current = queue.find((b) => b.status === "in_consultation");
  const doctorStarted =
    now.getTime() >= new Date(doctor.sessionStart).getTime() ||
    queue.some((b) => b.checkedInAt !== null);

  let patientsAhead = 0;
  let estimateMinutes: number | null = null;

  if (target.status === "waiting") {
    const waitingAhead = queue.filter(
      (b) => b.status === "waiting" && byBookedAt(b, target) < 0,
    ).length;
    patientsAhead = waitingAhead + (current ? 1 : 0);
    const avg = doctor.avgConsultMinutes;

    if (!doctorStarted) {
      const untilStart = Math.max(minutesBetween(now, new Date(doctor.sessionStart)), 0);
      estimateMinutes = untilStart + waitingAhead * avg;
    } else if (current && current.checkedInAt) {
      const remaining = Math.max(avg - minutesBetween(new Date(current.checkedInAt), now), 0);
      estimateMinutes = remaining + waitingAhead * avg;
    } else {
      estimateMinutes = waitingAhead * avg;
    }
    estimateMinutes = Math.round(estimateMinutes);
  }

  return {
    found: true,
    ref: target.ref,
    status: target.status,
    queueNumber: index >= 0 ? index + 1 : null,
    patientsAhead,
    estimateMinutes,
    doctorStarted,
    doctor: { name: doctor.name, room: doctor.room, sessionStart: doctor.sessionStart },
    doctorId: doctor.id,
    serverTime: now.toISOString(),
  };
}

/** Booking references: 6 characters, no look-alikes (0/O, 1/I/L). */
export const REF_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function normaliseRef(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidRefFormat(ref: string): boolean {
  return ref.length === 6 && [...ref].every((c) => REF_ALPHABET.includes(c));
}
