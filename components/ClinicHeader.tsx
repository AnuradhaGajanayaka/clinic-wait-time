import { clinic } from "@/lib/config";

export function ClinicHeader() {
  return (
    <header className="top">
      <span className="mark" aria-hidden="true">+</span>
      <span className="name">{clinic.name}</span>
    </header>
  );
}
