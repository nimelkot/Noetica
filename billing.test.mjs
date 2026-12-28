import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import worker from "./worker.mjs";
import { digest } from "./billing.mjs";
test("Stripe sandbox checkout to MCP and revocation", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./billing.sql", import.meta.url), "utf8"));
  const env = {
    DB: {
      prepare(sql) {
        const st = db.prepare(sql);
        return {
          bind(...values) {
            return {
              run: () => st.run(...values),
              first: () => st.get(...values),
            };
          },
        };
      },
    },
    STRIPE_PAYMENT_LINK: "https://buy.stripe.com/test_mock",
    PRO_LINK_ID: "plink_test",
    PRO_PRICE_ID: "price_test",
    STRIPE_WEBHOOK_SECRET: randomBytes(32).toString("hex"),
  };
  const req = (path, args) =>
    worker.fetch(new Request("https://example.org" + path, args), env);
  const key = "noe_test_" + randomBytes(32).toString("hex"),
    ref = await digest(key);
  const url = (await req("/checkout?ref=" + ref)).headers.get("location");
  assert.equal(url, env.STRIPE_PAYMENT_LINK + "?client_reference_id=" + ref);
  const now = Math.floor(Date.now() / 1000);
  async function send(
    type,
    obj,
    created = now,
    t = now,
    live = false,
    secret = env.STRIPE_WEBHOOK_SECRET,
  ) {
    const body = JSON.stringify({
      type,
      created,
      livemode: live,
      data: { object: { livemode: live, customer: "cus", ...obj } },
    });
    const sig = createHmac("sha256", secret)
      .update(t + "." + body)
      .digest("hex");
    return (
      await req("/stripe/webhook", {
        method: "POST",
        headers: { "stripe-signature": "t=" + t + ",v1=" + sig },
        body,
      })
    ).status;
  }
  const session = {
    mode: "subscription",
    payment_link: "plink_test",
    subscription: "sub",
    payment_status: "paid",
    client_reference_id: ref,
  };
  const sub = {
    id: "sub",
    status: "active",
    items: {
      data: [{ price: { id: "price_test" }, current_period_end: now + 3600 }],
    },
  };
  const checkout = "checkout.session.completed",
    update = "customer.subscription.updated";
  const call = async (token = key) =>
    (
      await req("/mcp", {
        method: "POST",
        headers: {
          authorization: "Bearer " + token,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "compare_claims",
            arguments: {
              claims: ["14", "21"].map((value) => ({
                value,
                scope: "US",
                topic: "Release",
                source: "plan",
                locator: value,
              })),
            },
          },
        }),
      })
    ).json();
  assert.equal(await send(checkout, session, now, now, false, "invalid"), 400);
  assert.equal(await send(checkout, session, now, now - 400), 400);
  assert.equal(await send(checkout, session, now, now, true), 400);
  await send("customer.subscription.created", sub);
  await send(checkout, { ...session, payment_link: "wrong" });
  assert.ok((await call()).error);
  await send(checkout, session);
  await send(checkout, session);
  assert.equal(
    JSON.parse((await call()).result.content[0].text)[0].review,
    true,
  );
  assert.ok((await call(key + "1")).error);
  await send(update, { ...sub, status: "past_due" }, now + 1);
  assert.ok((await call()).error);
  await send(update, sub, now + 2);
  assert.ok((await call()).result);
  await send("customer.subscription.deleted", sub, now + 3);
  await send(update, sub, now + 4);
  assert.ok((await call()).error);
  db.close();
});
