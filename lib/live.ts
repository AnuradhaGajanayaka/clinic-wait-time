import { supabasePublic } from "./config";

/**
 * Calls onChange whenever the doctor's queue changes.
 * Uses Supabase Realtime when configured; otherwise (local runs) polls every 15 seconds.
 * Returns a function that stops listening.
 */
export function listenForQueueChanges(doctorId: string, onChange: () => void): () => void {
  if (!supabasePublic.url || !supabasePublic.anonKey) {
    const id = setInterval(onChange, 15_000);
    return () => clearInterval(id);
  }
  let stopped = false;
  let cleanup = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const debounced = () => {
    clearTimeout(timer);
    timer = setTimeout(onChange, 400);
  };
  import("@supabase/supabase-js").then(({ createClient }) => {
    if (stopped) return;
    const client = createClient(supabasePublic.url, supabasePublic.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const channel = client
      .channel(`queue-${doctorId}`)
      .on("broadcast", { event: "queue_changed" }, debounced)
      .subscribe((status) => {
        // After a dropped connection comes back, catch up on anything missed.
        if (status === "SUBSCRIBED") onChange();
      });
    cleanup = () => { client.removeChannel(channel); };
  });
  return () => {
    stopped = true;
    clearTimeout(timer);
    cleanup();
  };
}
