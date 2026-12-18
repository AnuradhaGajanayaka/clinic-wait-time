import { getStore } from "@/lib/store";
import type { DemoAction } from "@/lib/types";

/**
 * Stand-in for the future staff app, used only for demos.
 * Set DEMO_PASSWORD to require it in the x-demo-password header.
 */
const ACTIONS: DemoAction[] = ["check_in_next", "check_out", "check_out_and_next", "reset"];
const noStore = { "Cache-Control": "no-store" };

function authorised(request: Request) {
  const pw = process.env.DEMO_PASSWORD;
  return !pw || request.headers.get("x-demo-password") === pw;
}

export async function GET(request: Request) {
  if (!authorised(request)) return Response.json({ error: "password" }, { status: 401, headers: noStore });
  const store = getStore();
  return Response.json({ ...(await store.listAll()), store: store.kind }, { headers: noStore });
}

export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "password" }, { status: 401, headers: noStore });
  const body = (await request.json().catch(() => ({}))) as { action?: DemoAction; doctorId?: string };
  if (!body.action || !ACTIONS.includes(body.action)) {
    return Response.json({ error: "bad_action" }, { status: 400, headers: noStore });
  }
  try {
    await getStore().demo(body.action, body.doctorId ?? "", new Date());
    return Response.json({ ok: true }, { headers: noStore });
  } catch (err) {
    console.error("demo action failed", err);
    return Response.json({ error: "failed" }, { status: 500, headers: noStore });
  }
}
