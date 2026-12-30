import { sync } from "@/lib/billing";
import { isMessageSigned } from "@/lib/razorpay";

/**
 * Razorpay reports changes here: a renewal, a failed charge, a cancellation. The message only says which subscription to look at,
 * and the app asks Razorpay for its current state. So a repeated or late message does no harm.
 * Razorpay waits 5 seconds, and sends the message again for a day if this fails.
 */
export async function POST(request: Request) {
  const body = await request.text();
  if (!isMessageSigned(body, request.headers.get("x-razorpay-signature") ?? "")) return new Response(null, { status: 401 });
  const message = JSON.parse(body) as { payload?: { subscription?: { entity?: { id?: string } } } };
  const id = message.payload?.subscription?.entity?.id;
  if (id) {
    try {
      await sync(id, 3500);
    } catch (error) {
      console.error("A message from Razorpay couldn't be handled:", error instanceof Error ? error.message : error);
      return new Response(null, { status: 503 });
    }
  }
  return new Response(null, { status: 204 });
}
