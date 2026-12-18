import { clinic, telHref } from "@/lib/config";

/** A warning that stays on screen and always gives the clinic's contact details. */
export function ClinicWarning({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="warning" role="alert" aria-live="assertive">
      <h2>{title}</h2>
      {children}
      <p>Call {clinic.name}:</p>
      <p className="phone">{clinic.phone}</p>
      <p className="meta">{clinic.address}</p>
      <a className="btn primary" href={telHref(clinic.phone)}>Call clinic</a>
    </section>
  );
}
