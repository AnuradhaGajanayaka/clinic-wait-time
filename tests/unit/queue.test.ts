import { describe, expect, it } from "vitest";
import { applyAction } from "@/lib/actions";
import { buildDemoData } from "@/lib/demoData";
import { formatWait } from "@/lib/format";
import { buildView, isValidRefFormat, normaliseRef, orderedQueue } from "@/lib/queue";
import type { Booking } from "@/lib/types";

const now = new Date("2026-12-18T10:00:00Z");
const demo = () => buildDemoData(now);
const view = (ref: string, bookings = demo().bookings) => {
  const { doctors } = demo();
  const target = bookings.find((b) => b.ref === ref)!;
  const v = buildView(target, bookings, doctors.find((d) => d.id === target.doctorId)!, now);
  if (!v.found) throw new Error("not found");
  return v;
};

describe("queue order (acceptance test 7)", () => {
  it("orders patients by the time they booked, not by the order rows were added", () => {
    const { bookings } = demo();
    const shuffled = [...bookings].reverse();
    const refs = orderedQueue(shuffled, "dr-fernando", bookings[0].queueDate).map((b) => b.ref);
    expect(refs).toEqual(["KTB4MX", "PQR7WD", "HCF3NV", "JMX9RT", "AB7K29", "DW4PHE", "TN6RGQ", "MV2HKF", "RS5JBW"]);
  });

  it("leaves cancelled bookings out of the queue and numbering", () => {
    expect(view("TN6RGQ").queueNumber).toBe(7);
    expect(view("XY8CNR").queueNumber).toBeNull();
  });

  it("puts a newly booked patient at the end", () => {
    const { bookings } = demo();
    const late: Booking = { ...bookings[4], ref: "NEW222", bookedAt: now.toISOString(), status: "waiting" };
    expect(view("NEW222", [...bookings, late]).queueNumber).toBe(10);
  });
});

describe("wait estimate (15 min per patient)", () => {
  it("next in line waits for the rest of the current consultation", () => {
    const v = view("AB7K29"); // current patient started 6 min ago
    expect(v.patientsAhead).toBe(1);
    expect(v.estimateMinutes).toBe(9);
  });

  it("adds 15 minutes for each waiting patient ahead", () => {
    const v = view("MV2HKF"); // 3 waiting ahead + current
    expect(v.patientsAhead).toBe(4);
    expect(v.estimateMinutes).toBe(9 + 45);
  });

  it("counts time until the doctor starts", () => {
    const v = view("FG3TYK"); // Dr. Silva starts in 2 h, 1 patient ahead
    expect(v.doctorStarted).toBe(false);
    expect(v.estimateMinutes).toBe(120 + 15);
  });

  it("shows friendly rounded text", () => {
    expect(formatWait(0)).toBe("You're next");
    expect(formatWait(3)).toBe("Less than 5 min");
    expect(formatWait(9)).toBe("About 10 min");
    expect(formatWait(54)).toBe("About 55 min");
    expect(formatWait(135)).toBe("About 2 hr 15 min");
  });
});

describe("staff actions (stand-ins for tests 4 and 5)", () => {
  const apply = (bookings: Booking[], changed: Booking[]) =>
    bookings.map((b) => changed.find((c) => c.ref === b.ref) ?? b);

  it("check out & call next moves the queue on by one", () => {
    const { bookings } = demo();
    const after = apply(bookings, applyAction(bookings, "check_out_and_next", "dr-fernando", now));
    expect(after.find((b) => b.ref === "JMX9RT")!.status).toBe("completed");
    expect(after.find((b) => b.ref === "AB7K29")!.status).toBe("in_consultation");
    expect(view("MV2HKF", after).patientsAhead).toBe(3);
  });

  it("check in does nothing while someone is still in the room", () => {
    const { bookings } = demo();
    expect(applyAction(bookings, "check_in_next", "dr-fernando", now)).toEqual([]);
  });

  it("check out alone leaves the room empty", () => {
    const { bookings } = demo();
    const after = apply(bookings, applyAction(bookings, "check_out", "dr-fernando", now));
    expect(after.some((b) => b.doctorId === "dr-fernando" && b.status === "in_consultation")).toBe(false);
    expect(view("AB7K29", after).estimateMinutes).toBe(0);
  });
});

describe("booking references", () => {
  it("accepts lower case and spaces, rejects look-alike characters", () => {
    expect(normaliseRef(" ab7 k29 ")).toBe("AB7K29");
    expect(isValidRefFormat("AB7K29")).toBe(true);
    expect(isValidRefFormat("AB0K29")).toBe(false);
    expect(isValidRefFormat("AB7K2")).toBe(false);
  });
});
