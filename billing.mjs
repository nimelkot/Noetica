const encode = (s) => new TextEncoder().encode(s);
const hex = (b) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
export const digest = async (key) =>
  hex(await crypto.subtle.digest("SHA-256", encode(key)));
const json = (value, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
const now = () => Math.floor(Date.now() / 1000);
async function verified(req, secret) {
  const parts = (req.headers.get("stripe-signature") || "").split(",");
  const timestamp = Number(parts.find((p) => p.startsWith("t="))?.slice(2));
  if (!Number.isSafeInteger(timestamp) || Math.abs(now() - timestamp) > 300)
    return;
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > 524288) return;
  const key = await crypto.subtle.importKey(
    "raw",
    encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  for (const part of parts) {
    if (!/^v1=[a-f0-9]{64}$/.test(part)) continue;
    const signature = Uint8Array.from(part.slice(3).match(/../g), (h) =>
      parseInt(h, 16),
    );
    if (
      await crypto.subtle.verify(
        "HMAC",
        key,
        signature,
        encode(timestamp + "." + raw),
      )
    )
      return JSON.parse(raw);
  }
}
export async function webhook(req, env) {
  if (req.method !== "POST") return json({}, 405);
  if (!env.DB || !env.STRIPE_WEBHOOK_SECRET) return json({}, 503);
  let event;
  try {
    event = await verified(req, env.STRIPE_WEBHOOK_SECRET);
  } catch {}
  if (
    !event ||
    event.livemode !== false ||
    !event.data?.object ||
    !Number.isSafeInteger(event.created)
  )
    return json({}, 400);
  const obj = event.data.object;
  if (obj.livemode !== false || !obj.customer) return json({ ignored: true });
  if (
    [
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
    ].includes(event.type)
  ) {
    if (
      !env.PRO_LINK_ID ||
      obj.payment_link !== env.PRO_LINK_ID ||
      obj.mode !== "subscription" ||
      !obj.subscription ||
      obj.payment_status !== "paid" ||
      !/^[a-f0-9]{64}$/.test(obj.client_reference_id)
    )
      return json({ ignored: true });
    await env.DB.prepare(
      "INSERT INTO access(subscription,reference,customer,paid) VALUES(?,?,?,1) ON CONFLICT(subscription) DO UPDATE SET reference=excluded.reference,customer=excluded.customer,paid=1 WHERE access.reference IS NULL",
    )
      .bind(obj.subscription, obj.client_reference_id, obj.customer)
      .run();
  } else if (
    [
      "customer.subscription.created",
      "customer.subscription.updated",
      "customer.subscription.deleted",
    ].includes(event.type)
  ) {
    const item = obj.items?.data?.find(
      (i) => env.PRO_PRICE_ID && i.price?.id === env.PRO_PRICE_ID,
    );
    const canceled = Number(
      event.type === "customer.subscription.deleted" ||
        obj.status === "canceled",
    );
    const enabled = Number(!canceled && obj.status === "active" && !!item);
    const expires = Number(
      item?.current_period_end || obj.current_period_end || 0,
    );
    await env.DB.prepare(
      "INSERT INTO access(subscription,subscriber,enabled,expires,updated,canceled) VALUES(?,?,?,?,?,?) ON CONFLICT(subscription) DO UPDATE SET subscriber=excluded.subscriber,enabled=excluded.enabled,expires=excluded.expires,updated=excluded.updated,canceled=excluded.canceled WHERE access.canceled=0 AND (excluded.canceled=1 OR excluded.updated>access.updated OR (excluded.updated=access.updated AND excluded.enabled<=access.enabled))",
    )
      .bind(obj.id, obj.customer, enabled, expires, event.created, canceled)
      .run();
  }
  return json({ received: true });
}
export async function pro(req, env) {
  const token = req.headers
    .get("authorization")
    ?.match(/^Bearer (noe_test_[0-9a-f]{64})$/)?.[1];
  if (!token || !env.DB) return false;
  return !!(await env.DB.prepare(
    "SELECT 1 FROM access WHERE reference=? AND customer=subscriber AND enabled=1 AND paid=1 AND canceled=0 AND expires>? LIMIT 1",
  )
    .bind(await digest(token), now())
    .first());
}
export function billing(req, env, path) {
  const link = env.STRIPE_PAYMENT_LINK || "";
  const enabled = /^https:\/\/buy\.stripe\.com\/test_[a-zA-Z0-9_-]+$/.test(
    link,
  );
  const ready = !!(
    enabled &&
    env.DB &&
    env.PRO_PRICE_ID &&
    env.PRO_LINK_ID &&
    env.STRIPE_WEBHOOK_SECRET
  );
  if (path === "/billing") return json({ enabled, test: enabled, ready });
  if (!enabled) return json({ error: "Checkout offline" }, 503);
  if (!ready)
    return env.DB
      ? json({ error: "Webhook setup pending" }, 503)
      : Response.redirect(link, 303);
  const ref = new URL(req.url).searchParams.get("ref");
  if (!/^[a-f0-9]{64}$/.test(ref))
    return json({ error: "Start from the pricing section" }, 400);
  return new Response(null, {
    status: 303,
    headers: {
      Location: link + "?client_reference_id=" + ref,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
export const compareTool = {
  name: "compare_claims",
  description:
    "Pro. Group extracted claims by topic and scope. Compare values and cite every source. Different values need review.",
  inputSchema: {
    type: "object",
    required: ["claims"],
    properties: {
      claims: {
        type: "array",
        minItems: 2,
        maxItems: 100,
        items: {
          type: "object",
          required: ["topic", "scope", "value", "source", "locator"],
          properties: Object.fromEntries(
            ["topic", "scope", "value", "source", "locator"].map((k) => [
              k,
              { type: "string", minLength: 1, maxLength: 500 },
            ]),
          ),
        },
      },
    },
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
};
export function compare({ claims }) {
  if (!Array.isArray(claims) || claims.length < 2 || claims.length > 100)
    throw Error();
  const groups = new Map();
  for (const c of claims) {
    if (
      compareTool.inputSchema.properties.claims.items.required.some(
        (k) => typeof c[k] !== "string" || !c[k].trim() || c[k].length > 500,
      )
    )
      throw Error();
    const { topic, scope, value, source, locator } = c,
      key = JSON.stringify([
        topic.trim().toLowerCase(),
        scope.trim().toLowerCase(),
      ]);
    if (!groups.has(key)) groups.set(key, { topic, scope, values: new Map() });
    const { values } = groups.get(key),
      v = value.trim();
    if (!values.has(v)) values.set(v, []);
    values.get(v).push({ source, locator });
  }
  return [...groups.values()].map(({ topic, scope, values }) => ({
    topic,
    scope,
    review: values.size > 1,
    variants: [...values].map(([value, citations]) => ({ value, citations })),
  }));
}
