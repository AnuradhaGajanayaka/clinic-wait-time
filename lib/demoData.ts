import type { Booking, Doctor } from "./types";

const at = (now: Date, minutes: number) => new Date(now.getTime() + minutes * 60000).toISOString();

/** Today's date (UTC) as the queue day. One clinic, one timezone, reset daily. */
export const queueDateOf = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Test data for demos, built relative to "now" so every state can be shown
 * whenever the demo is reset.
 */
export function buildDemoData(now: Date): { doctors: Doctor[]; bookings: Booking[] } {
  const day = queueDateOf(now);
  const doctors: Doctor[] = [
    { id: "dr-fernando", name: "Dr. Sam Fernando", room: "Room 1", sessionStart: at(now, -60), avgConsultMinutes: 15 },
    { id: "dr-silva", name: "Dr. Alex Silva", room: "Room 2", sessionStart: at(now, 120), avgConsultMinutes: 15 },
  ];

  type Row = [ref: string, doctorId: string, firstName: string, bookedMinAgo: number, status: Booking["status"], inMinAgo?: number, outMinAgo?: number];
  const rows: Row[] = [
    ["KTB4MX", "dr-fernando", "Nadia", 300, "completed", 60, 46],
    ["PQR7WD", "dr-fernando", "Ravi", 290, "completed", 46, 33],
    ["HCF3NV", "dr-fernando", "Maya", 280, "completed", 33, 19],
    ["JMX9RT", "dr-fernando", "Tom", 270, "in_consultation", 6],
    ["AB7K29", "dr-fernando", "Leah", 260, "waiting"],
    ["DW4PHE", "dr-fernando", "Omar", 250, "waiting"],
    ["XY8CNR", "dr-fernando", "Priya", 240, "cancelled"],
    ["TN6RGQ", "dr-fernando", "Ben", 230, "waiting"],
    ["MV2HKF", "dr-fernando", "Sara", 220, "waiting"],
    ["RS5JBW", "dr-fernando", "Kumar", 210, "waiting"],
    ["GH8QWZ", "dr-silva", "Anna", 200, "waiting"],
    ["FG3TYK", "dr-silva", "Ishan", 190, "waiting"],
  ];

  const bookings: Booking[] = rows.map(([ref, doctorId, firstName, bookedMinAgo, status, inAgo, outAgo]) => ({
    ref,
    doctorId,
    firstName,
    queueDate: day,
    bookedAt: at(now, -bookedMinAgo),
    status,
    checkedInAt: inAgo === undefined ? null : at(now, -inAgo),
    checkedOutAt: outAgo === undefined ? null : at(now, -outAgo),
  }));

  return { doctors, bookings };
}

/** Which reference shows which screen, for the demo page and the README. */
export const demoGuide: { ref: string; shows: string }[] = [
  { ref: "AB7K29", shows: "Next in line (one patient in consultation)" },
  { ref: "MV2HKF", shows: "Waiting further back (4 before you)" },
  { ref: "JMX9RT", shows: "It's your turn" },
  { ref: "KTB4MX", shows: "Consultation complete" },
  { ref: "XY8CNR", shows: "Cancelled warning" },
  { ref: "GH8QWZ", shows: "Doctor not started yet (Dr. Silva)" },
  { ref: "ZZZZ22", shows: "Not found warning" },
];
