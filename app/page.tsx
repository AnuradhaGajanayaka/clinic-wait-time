"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ClinicHeader } from "@/components/ClinicHeader";
import { ClinicWarning } from "@/components/ClinicWarning";
import { lookup, saveLast } from "@/lib/client";
import { isValidRefFormat, normaliseRef } from "@/lib/queue";

type Problem = null | "not_found" | "too_many" | "error";

export default function FindMyWait() {
  const router = useRouter();
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [triedRef, setTriedRef] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = normaliseRef(ref);
    setTriedRef(clean);
    if (!isValidRefFormat(clean)) {
      setProblem("not_found");
      return;
    }
    setBusy(true);
    const result = await lookup(clean);
    if (result.kind === "ok") {
      saveLast(result.view, Date.now());
      router.push(`/b/${clean}`);
      return;
    }
    setBusy(false);
    setProblem(result.kind);
  }

  return (
    <main>
      <ClinicHeader />
      <h1>Check your waiting time</h1>
      <form className="card" onSubmit={onSubmit} noValidate>
        <label htmlFor="ref">Booking reference</label>
        <input
          id="ref"
          name="ref"
          className="ref-input"
          value={ref}
          onChange={(e) => setRef(e.target.value.toUpperCase())}
          maxLength={8}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-describedby="ref-hint"
        />
        <p id="ref-hint" className="hint">6 letters and numbers, for example AB7K29. It is on your booking message or card.</p>
        <button className="btn primary" type="submit" aria-busy={busy} disabled={busy}>
          {busy ? <><span className="spin" aria-hidden="true" /> Checking…</> : "Show my wait"}
        </button>
      </form>

      {problem === "not_found" && (
        <ClinicWarning title="We can't find that booking">
          <p>
            {triedRef ? <>We have no booking with reference <strong>{triedRef}</strong>. </> : null}
            Please check the reference and try again, or call the clinic.
          </p>
        </ClinicWarning>
      )}
      {problem === "too_many" && (
        <ClinicWarning title="Too many tries">
          <p>Please wait a minute and try again, or call the clinic.</p>
        </ClinicWarning>
      )}
      {problem === "error" && (
        <ClinicWarning title="We can't check right now">
          <p>Please check your internet connection and try again, or call the clinic.</p>
        </ClinicWarning>
      )}

      <p className="foot">No account needed. If this is an emergency, call your local emergency number or go to the nearest emergency department.</p>
    </main>
  );
}
