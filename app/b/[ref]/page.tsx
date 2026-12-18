"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ClinicHeader } from "@/components/ClinicHeader";
import { ClinicWarning } from "@/components/ClinicWarning";
import { loadLast, lookup, saveLast } from "@/lib/client";
import { clinic, telHref } from "@/lib/config";
import { formatAgo, formatClock, formatWait } from "@/lib/format";
import { listenForQueueChanges } from "@/lib/live";
import { normaliseRef } from "@/lib/queue";
import type { BookingView } from "@/lib/types";

type View = Extract<BookingView, { found: true }>;
type Phase = "loading" | "ok" | "not_found" | "too_many" | "error";

const AUTO_REFRESH_MS = 5 * 60_000;
const MIN_SPIN_MS = 700;

function headline(v: View): string {
  if (v.status === "in_consultation") return "It's your turn";
  if (v.status === "completed") return "All done";
  return formatWait(v.estimateMinutes ?? 0);
}

export default function MyWait() {
  const ref = normaliseRef(String(useParams<{ ref: string }>().ref ?? ""));
  const [phase, setPhase] = useState<Phase>("loading");
  const [view, setView] = useState<View | null>(null);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusLine, setStatusLine] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [pulse, setPulse] = useState(0);
  const viewRef = useRef<View | null>(null);

  const apply = useCallback((v: View) => {
    const before = viewRef.current;
    viewRef.current = v;
    setView(v);
    setPhase("ok");
    setOffline(false);
    const at = Date.now();
    setUpdatedAt(at);
    saveLast(v, at);
    if (before && headline(before) !== headline(v)) setPulse((p) => p + 1);
    return before;
  }, []);

  /** Fetch the latest wait. Keeps the last known answer on screen if the network fails. */
  const load = useCallback(async () => {
    const result = await lookup(ref);
    if (result.kind === "ok") return { before: apply(result.view), after: result.view };
    if (result.kind === "error" && viewRef.current) {
      setOffline(true);
      return null;
    }
    viewRef.current = null;
    setPhase(result.kind);
    return null;
  }, [ref, apply]);

  // First load: show the remembered answer at once, then check.
  useEffect(() => {
    const last = loadLast(ref);
    if (last) {
      viewRef.current = last.view;
      // Restoring from sessionStorage, which only exists in the browser, so it can't be initial state.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setView(last.view);
      setUpdatedAt(last.at);
      setPhase("ok");
    }
    void load();
  }, [ref, load]);

  // Every 5 minutes, and whenever the patient comes back to the page.
  useEffect(() => {
    const id = setInterval(load, AUTO_REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [load]);

  // Live: re-check as soon as staff check a patient in or out.
  const doctorId = view?.doctorId;
  useEffect(() => {
    if (!doctorId) return;
    return listenForQueueChanges(doctorId, () => void load());
  }, [doctorId, load]);

  // Keep "Updated x min ago" honest.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  async function onRefresh() {
    if (busy) return;
    setBusy(true);
    setStatusLine("");
    try { navigator.vibrate?.(20); } catch {}
    const started = Date.now();
    const result = await load();
    const wait = MIN_SPIN_MS - (Date.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    setNow(Date.now());
    setBusy(false);
    if (!result) {
      setStatusLine(viewRef.current ? "Couldn't connect. Showing the last update." : "");
      return;
    }
    const { before, after } = result;
    const text = headline(after);
    const sameAsBefore = before && headline(before) === text && before.status === after.status;
    setStatusLine(
      after.status !== "waiting"
        ? "Checked just now."
        : sameAsBefore
          ? `Checked just now: still ${text.charAt(0).toLowerCase()}${text.slice(1)}.`
          : `Updated just now: ${text.charAt(0).toLowerCase()}${text.slice(1)}.`,
    );
  }

  const actions = (
    <>
      <button className="btn primary" type="button" onClick={onRefresh} aria-busy={busy}>
        {busy ? <><span className="spin" aria-hidden="true" /> Checking…</> : "Refresh"}
      </button>
      <p className="status-line" role="status" aria-live="polite">{statusLine}</p>
      <a className="btn secondary" href={telHref(clinic.phone)}>Call clinic · {clinic.phone}</a>
    </>
  );

  let body: React.ReactNode;
  if (phase === "loading") {
    body = <div className="card" aria-busy="true"><p className="sub">Checking your booking…</p></div>;
  } else if (phase === "not_found") {
    body = (
      <ClinicWarning title="We can't find that booking">
        <p>We have no booking with reference <strong>{ref || "—"}</strong>. Please check the reference, or call the clinic.</p>
      </ClinicWarning>
    );
  } else if (phase === "too_many") {
    body = <ClinicWarning title="Too many tries"><p>Please wait a minute and try again, or call the clinic.</p></ClinicWarning>;
  } else if (phase === "error" || !view) {
    body = <ClinicWarning title="We can't check right now"><p>Please check your internet connection and try again, or call the clinic.</p></ClinicWarning>;
  } else if (view.status === "cancelled") {
    body = (
      <ClinicWarning title="This booking has been cancelled">
        <p>Booking <strong>{view.ref}</strong> with {view.doctor.name} is cancelled. If you think this is a mistake, please call the clinic.</p>
      </ClinicWarning>
    );
  } else {
    const v = view;
    let sub: React.ReactNode = null;
    let extra: React.ReactNode = null;
    if (v.status === "in_consultation") {
      sub = `Please go to ${v.doctor.room}.`;
    } else if (v.status === "completed") {
      sub = "Your consultation is complete.";
    } else if (!v.doctorStarted) {
      sub = `Doctor starts at ${formatClock(v.doctor.sessionStart)}`;
      extra = `You are number ${v.queueNumber}`;
    } else {
      sub = v.patientsAhead === 0 ? "No one before you" : v.patientsAhead === 1 ? "1 patient before you" : `${v.patientsAhead} patients before you`;
      extra = `Your number: ${v.queueNumber}`;
    }
    body = (
      <>
        <section className="card" aria-labelledby="wait-big">
          <p className="meta">Booking {v.ref} · {v.doctor.name} · {v.doctor.room}</p>
          <p id="wait-big" key={pulse} className={`big${pulse ? " pulse" : ""}`}>{headline(v)}</p>
          <p className="sub">{sub}</p>
          {extra && <p className="meta">{extra}</p>}
          <p className="fresh">
            <span className={`dot${offline ? " off" : ""}`} aria-hidden="true" />
            {offline
              ? `You're offline. Last updated ${formatAgo(now - updatedAt)}.`
              : `Live · updated ${formatAgo(now - updatedAt)}`}
          </p>
        </section>
        {actions}
      </>
    );
  }

  return (
    <main>
      <ClinicHeader />
      {body}
      <Link className="link" href="/">Check another booking</Link>
      <p className="foot">If this is an emergency, call your local emergency number or go to the nearest emergency department.</p>
    </main>
  );
}
