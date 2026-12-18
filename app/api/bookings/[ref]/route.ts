import { allow, recordFailure } from "@/lib/rateLimit";
import { isValidRefFormat, normaliseRef } from "@/lib/queue";
import { getStore } from "@/lib/store";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request, ctx: RouteContext<"/api/bookings/[ref]">) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(ip)) {
    return Response.json({ error: "too_many_requests" }, { status: 429, headers: noStore });
  }
  const ref = normaliseRef((await ctx.params).ref);
  if (!isValidRefFormat(ref)) {
    recordFailure(ip);
    return Response.json({ found: false }, { status: 404, headers: noStore });
  }
  try {
    const view = await getStore().findBooking(ref, new Date());
    if (!view.found) recordFailure(ip);
    return Response.json(view, { status: view.found ? 200 : 404, headers: noStore });
  } catch (err) {
    console.error("booking lookup failed", err);
    return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
  }
}
