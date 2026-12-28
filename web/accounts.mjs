import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { base64url } from "jose";
import { digest } from "../billing.mjs";
const random = () =>
  base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
const now = () => Math.floor(Date.now() / 1000);
const cookie = (name, val, age) =>
  "__Host-noetica-" +
  name +
  "=" +
  val +
  "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" +
  age;
function respond(obj, status = 200, set) {
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (set) headers["Set-Cookie"] = set;
  return Response.json(obj, { status, headers });
}
export async function account(req, env) {
  const url = new URL(req.url),
    rpID = url.hostname,
    db = env.DB;
  if (!db || url.protocol !== "https:")
    return respond({ error: "Accounts require the hosted website." }, 503);
  const get = (name) =>
    (req.headers.get("cookie") || "")
      .split(/;\s*/)
      .find((x) => x.startsWith("__Host-noetica-" + name + "="))
      ?.split("=")[1] || "";
  const sql = (s, ...params) => db.prepare(s).bind(...params);
  const session = await digest(get("session"));
  const me = () =>
    sql(
      "SELECT profiles.id, name, profiles.created, max_requests.created AS requested FROM sessions JOIN profiles ON profiles.id=sessions.owner LEFT JOIN max_requests ON profiles.id=max_requests.owner WHERE hash=? AND expires>?",
      session,
      now(),
    ).first();
  if (req.method === "GET" && url.pathname === "/account/me")
    return respond({ user: await me() });
  if (
    req.method !== "POST" ||
    req.headers.get("origin") !== url.origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return respond({}, 403);
  if (Number(req.headers.get("content-length")) > 32768)
    return respond({}, 413);
  try {
    const raw = await req.text();
    if (raw.length > 32768) return respond({}, 413);
    const data = JSON.parse(raw);
    switch (url.pathname) {
      case "/account/options": {
        const register = data.action === "register",
          name = String(data.name || "")
            .trim()
            .slice(0, 55);
        if (register && !name)
          return respond({ error: "Enter a display name." }, 400);
        const id = random(),
          challengeToken = random();
        const options = register
          ? await generateRegistrationOptions({
              rpID,
              rpName: "noetica",
              userID: base64url.decode(id),
              userName: name + " · " + id.slice(0, 6),
              userDisplayName: name,
              attestationType: "none",
              supportedAlgorithmIDs: [-7, -257],
              authenticatorSelection: {
                residentKey: "required",
                userVerification: "required",
              },
            })
          : await generateAuthenticationOptions({
              rpID,
              userVerification: "required",
            });
        await db.batch([
          sql("DELETE FROM challenges WHERE expires<=?", now()),
          sql("DELETE FROM sessions WHERE expires<=?", now()),
          sql(
            "INSERT INTO challenges VALUES (?,?,?)",
            await digest(challengeToken),
            JSON.stringify({
              register,
              name,
              id,
              challenge: options.challenge,
            }),
            now() + 300,
          ),
        ]);
        return respond(options, 200, cookie("challenge", challengeToken, 300));
      }
      case "/account/verify": {
        const saved = await sql(
          "DELETE FROM challenges WHERE hash=? AND expires>? RETURNING payload",
          await digest(get("challenge")),
          now(),
        ).first();
        if (!saved)
          return respond({ error: "Sign-in expired. Try again." }, 401);
        const { register, id, name, challenge } = JSON.parse(saved.payload);
        const opts = {
          response: data,
          expectedOrigin: url.origin,
          expectedRPID: rpID,
          expectedChallenge: challenge,
          requireUserVerification: true,
        };
        let owner = id;
        if (register) {
          const result = await verifyRegistrationResponse(opts);
          if (!result.verified) throw Error();
          const { credential } = result.registrationInfo;
          await db.batch([
            sql("INSERT INTO profiles VALUES (?,?,?)", id, name, now()),
            sql(
              "INSERT INTO credentials VALUES (?,?,?,?)",
              credential.id,
              id,
              base64url.encode(credential.publicKey),
              credential.counter,
            ),
          ]);
        } else {
          const cred = await sql(
            "SELECT * FROM credentials WHERE id=?",
            data.id,
          ).first();
          if (!cred) throw Error();
          const result = await verifyAuthenticationResponse({
            ...opts,
            credential: {
              id: data.id,
              publicKey: base64url.decode(cred.key),
              counter: cred.counter,
            },
          });
          if (!result.verified) throw Error();
          await sql(
            "UPDATE credentials SET counter=max(counter,?) WHERE id=?",
            result.authenticationInfo.newCounter,
            data.id,
          ).run();
          owner = cred.owner;
        }
        const token = random();
        await db.batch([
          sql("DELETE FROM sessions WHERE hash=?", session),
          sql(
            "INSERT INTO sessions VALUES(?,?,?)",
            await digest(token),
            owner,
            now() + 604800,
          ),
        ]);
        return respond({ ok: true }, 200, cookie("session", token, 604800));
      }
      case "/account/logout":
        await sql("DELETE FROM sessions WHERE hash=?", session).run();
        return respond({ ok: true }, 200, cookie("session", "", 0));
      case "/account/max": {
        const user = await me();
        if (!user) return respond({}, 401);
        const email = String(data.email || "").trim(),
          org = String(data.org || "").trim();
        if (
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          email.length > 254 ||
          !org ||
          org.length > 120
        )
          return respond({ error: "Check your organization and email." }, 400);
        await sql(
          "INSERT OR IGNORE INTO max_requests VALUES(?,?,?,?)",
          user.id,
          email,
          org,
          now(),
        ).run();
        return respond({ ok: true });
      }
      default:
        return respond({}, 404);
    }
  } catch {
    return respond(
      { error: "Could not verify this request. Please try again." },
      400,
    );
  }
}
