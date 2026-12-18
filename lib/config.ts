/** One deployment serves one clinic, so its details live in settings, not the database. */
export const clinic = {
  name: process.env.NEXT_PUBLIC_CLINIC_NAME ?? "Sunrise Family Clinic",
  phone: process.env.NEXT_PUBLIC_CLINIC_PHONE ?? "011 555 0100",
  address: process.env.NEXT_PUBLIC_CLINIC_ADDRESS ?? "12 Lake Road, Springfield",
};

export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;

/** Patients' browsers get live updates from Supabase when these are set. */
export const supabasePublic = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
};
