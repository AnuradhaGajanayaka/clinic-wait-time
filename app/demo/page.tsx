"use client";

/*
 * Demo controls: a bare stand-in for the future staff app, so the patient
 * screens can be shown updating. Not part of the patient app.
 */
import { useCallback, useEffect, useState } from "react";
import { demoGuide } from "@/lib/demoData";
import { orderedQueue } from "@/lib/queue";
import type { Booking, DemoAction, Doctor } from "@/lib/types";

type Data = { doctors: Doctor[]; bookings: Booking[]; store: string };

const s = {
  main: { maxWidth: 900, margin: "0 auto", padding: 16, fontSize: 16 } as const,
  btn: { minHeight: 44, padding: "8px 14px", marginRight: 8, marginBottom: 8, fontSize: 16, cursor: "pointer" } as const,
  table: { borderCollapse: "collapse", width: "100%", marginBottom: 16 } as const,
  cell: { borderBottom: "1px solid #ccc", padding: "6px 8px", textAlign: "left" } as const,
};

export default function Demo() {
  const [data, setData] = useState<Data | null>(null);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const headers = useCallback(
    () => ({ "content-type": "application/json", "x-demo-password": password }),
    [password],
  );

  const refresh = useCallback(async () => {
    const res = await fetch("/api/demo", { headers: headers(), cache: "no-store" });
    if (res.status === 401) { setMessage("Enter the demo password."); setData(null); return; }
    setData(await res.json());
  }, [headers]);

  // Load the queue once when the page opens.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void refresh(); }, [refresh]);

  async function act(action: DemoAction, doctorId = "") {
    setMessage("Working…");
    const res = await fetch("/api/demo", { method: "POST", headers: headers(), body: JSON.stringify({ action, doctorId }) });
    setMessage(res.ok ? "Done." : `Failed (${res.status}).`);
    await refresh();
  }

  return (
    <main style={s.main}>
      <h1 style={{ fontSize: 26 }}>Demo controls</h1>
      <p>Stand-in for the staff app. Open a patient screen on a phone, then use these buttons and watch it update.</p>
      <p>
        <label>Demo password (if set): <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ fontSize: 16 }} /></label>{" "}
        <button style={s.btn} onClick={() => void refresh()}>Load</button>
      </p>
      <p role="status">{message}</p>

      <h2>Try these references</h2>
      <table style={s.table}>
        <tbody>
          {demoGuide.map((g) => (
            <tr key={g.ref}>
              <td style={s.cell}><a href={`/b/${g.ref}`} target="_blank" rel="noreferrer"><code>{g.ref}</code></a></td>
              <td style={s.cell}>{g.shows}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {data && (
        <>
          <p>Data store: <strong>{data.store}</strong>{" "}
            <button style={s.btn} onClick={() => void act("reset")}>Reset demo data</button>
          </p>
          {data.doctors.map((d) => {
            const day = data.bookings.find((b) => b.doctorId === d.id)?.queueDate ?? "";
            const queue = orderedQueue(data.bookings, d.id, day);
            const cancelled = data.bookings.filter((b) => b.doctorId === d.id && b.status === "cancelled");
            return (
              <section key={d.id} style={{ marginBottom: 24 }}>
                <h2>{d.name} · {d.room}</h2>
                <p>Session start: {new Date(d.sessionStart).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {d.avgConsultMinutes} min per patient</p>
                <button style={s.btn} onClick={() => void act("check_out_and_next", d.id)}>Check out current &amp; call next</button>
                <button style={s.btn} onClick={() => void act("check_in_next", d.id)}>Check in next</button>
                <button style={s.btn} onClick={() => void act("check_out", d.id)}>Check out current</button>
                <table style={s.table}>
                  <thead><tr><th style={s.cell}>#</th><th style={s.cell}>Ref</th><th style={s.cell}>Name</th><th style={s.cell}>Booked</th><th style={s.cell}>Status</th></tr></thead>
                  <tbody>
                    {[...queue, ...cancelled].map((b, i) => (
                      <tr key={b.ref} style={{ fontWeight: b.status === "in_consultation" ? 700 : 400 }}>
                        <td style={s.cell}>{b.status === "cancelled" ? "–" : i + 1}</td>
                        <td style={s.cell}><a href={`/b/${b.ref}`} target="_blank" rel="noreferrer"><code>{b.ref}</code></a></td>
                        <td style={s.cell}>{b.firstName}</td>
                        <td style={s.cell}>{new Date(b.bookedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</td>
                        <td style={s.cell}>{b.status.replace("_", " ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })}
        </>
      )}
    </main>
  );
}
