import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildDemoData } from "./demoData";
import { applyAction } from "./actions";
import { buildView } from "./queue";
import type { Booking, BookingView, DemoAction, Doctor } from "./types";

export interface Store {
  readonly kind: "memory" | "supabase";
  findBooking(ref: string, now: Date): Promise<BookingView>;
  listAll(): Promise<{ doctors: Doctor[]; bookings: Booking[] }>;
  demo(action: DemoAction, doctorId: string, now: Date): Promise<void>;
}

/* ---------- In-memory store: local development and automated tests ---------- */

const g = globalThis as unknown as { __clinicMemory?: { doctors: Doctor[]; bookings: Booking[] } };

class MemoryStore implements Store {
  readonly kind = "memory" as const;
  private get data() {
    return (g.__clinicMemory ??= buildDemoData(new Date()));
  }
  async findBooking(ref: string, now: Date): Promise<BookingView> {
    const { bookings, doctors } = this.data;
    const target = bookings.find((b) => b.ref === ref);
    const doctor = target && doctors.find((d) => d.id === target.doctorId);
    return target && doctor ? buildView(target, bookings, doctor, now) : { found: false };
  }
  async listAll() {
    return structuredClone(this.data);
  }
  async demo(action: DemoAction, doctorId: string, now: Date) {
    if (action === "reset") {
      g.__clinicMemory = buildDemoData(now);
      return;
    }
    const data = this.data;
    for (const row of applyAction(data.bookings, action, doctorId, now)) {
      data.bookings = data.bookings.map((b) => (b.ref === row.ref ? row : b));
    }
  }
}

/* ---------- Supabase store: deployed app ---------- */

type DoctorRow = { id: string; name: string; room: string; session_start: string; avg_consult_minutes: number };
type BookingRow = {
  ref: string; doctor_id: string; first_name: string; queue_date: string; booked_at: string;
  status: Booking["status"]; checked_in_at: string | null; checked_out_at: string | null;
};

const toDoctor = (r: DoctorRow): Doctor => ({
  id: r.id, name: r.name, room: r.room, sessionStart: r.session_start, avgConsultMinutes: r.avg_consult_minutes,
});
const toBooking = (r: BookingRow): Booking => ({
  ref: r.ref, doctorId: r.doctor_id, firstName: r.first_name, queueDate: r.queue_date, bookedAt: r.booked_at,
  status: r.status, checkedInAt: r.checked_in_at, checkedOutAt: r.checked_out_at,
});
const fromDoctor = (d: Doctor): DoctorRow => ({
  id: d.id, name: d.name, room: d.room, session_start: d.sessionStart, avg_consult_minutes: d.avgConsultMinutes,
});
const fromBooking = (b: Booking): BookingRow => ({
  ref: b.ref, doctor_id: b.doctorId, first_name: b.firstName, queue_date: b.queueDate, booked_at: b.bookedAt,
  status: b.status, checked_in_at: b.checkedInAt, checked_out_at: b.checkedOutAt,
});

class SupabaseStore implements Store {
  readonly kind = "supabase" as const;
  constructor(private db: SupabaseClient) {}

  private check<T>(res: { data: T | null; error: { message: string } | null }): T {
    if (res.error) throw new Error(res.error.message);
    return res.data as T;
  }

  async findBooking(ref: string, now: Date): Promise<BookingView> {
    const row = this.check(await this.db.from("bookings").select("*").eq("ref", ref).maybeSingle()) as BookingRow | null;
    if (!row) return { found: false };
    const [doctorRow, rows] = await Promise.all([
      this.db.from("doctors").select("*").eq("id", row.doctor_id).single().then((r) => this.check(r) as DoctorRow),
      this.db.from("bookings").select("*").eq("doctor_id", row.doctor_id).eq("queue_date", row.queue_date)
        .then((r) => this.check(r) as BookingRow[]),
    ]);
    return buildView(toBooking(row), rows.map(toBooking), toDoctor(doctorRow), now);
  }

  async listAll() {
    const [d, b] = await Promise.all([
      this.db.from("doctors").select("*").order("id"),
      this.db.from("bookings").select("*").order("booked_at"),
    ]);
    return { doctors: (this.check(d) as DoctorRow[]).map(toDoctor), bookings: (this.check(b) as BookingRow[]).map(toBooking) };
  }

  async demo(action: DemoAction, doctorId: string, now: Date) {
    if (action === "reset") {
      const { doctors, bookings } = buildDemoData(now);
      this.check(await this.db.from("bookings").delete().neq("ref", ""));
      this.check(await this.db.from("doctors").upsert(doctors.map(fromDoctor)));
      this.check(await this.db.from("bookings").insert(bookings.map(fromBooking)));
      return;
    }
    const { bookings } = await this.listAll();
    for (const row of applyAction(bookings, action, doctorId, now)) {
      this.check(await this.db.from("bookings").update(fromBooking(row)).eq("ref", row.ref));
    }
  }
}

/* ---------- Choose the store ---------- */

let store: Store | undefined;

export function getStore(): Store {
  if (store) return store;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  store = url && key
    ? new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }))
    : new MemoryStore();
  return store;
}
