export type BookingStatus = "waiting" | "in_consultation" | "completed" | "cancelled";

export interface Doctor {
  id: string;
  name: string;
  room: string;
  /** When today's session starts (ISO timestamp). */
  sessionStart: string;
  /** Minutes assumed per consultation. */
  avgConsultMinutes: number;
}

export interface Booking {
  ref: string;
  doctorId: string;
  firstName: string;
  queueDate: string; // YYYY-MM-DD
  bookedAt: string; // ISO: decides queue order
  status: BookingStatus;
  checkedInAt: string | null;
  checkedOutAt: string | null;
}

/** What the patient app receives. Holds no personal details. */
export type BookingView =
  | { found: false }
  | {
      found: true;
      ref: string;
      status: BookingStatus;
      /** Position in today's queue for this doctor; null when cancelled. */
      queueNumber: number | null;
      /** Patients before this one, including anyone now in consultation. */
      patientsAhead: number;
      /** Estimated minutes until called; null unless waiting. */
      estimateMinutes: number | null;
      doctorStarted: boolean;
      doctor: { name: string; room: string; sessionStart: string };
      doctorId: string;
      serverTime: string;
    };

export type DemoAction = "check_in_next" | "check_out" | "check_out_and_next" | "reset";
