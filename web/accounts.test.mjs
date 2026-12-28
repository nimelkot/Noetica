import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";
import { account } from "./accounts.mjs";
test("passkey registration, challenge replay rejection, Max request, sign-out and signed return", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./accounts.sql", import.meta.url), "utf8"));
  const DB = {
    batch: (ops) => ops.map((op) => op.run()),
    prepare: (s) => ({
      bind: (...params) => ({
        first: () => db.prepare(s).get(...params) || null,
        run: () => db.prepare(s).run(...params),
      }),
    }),
  };
  const origin = "https://example.org",
    cookies = {};
  async function call(path, body, status = 200) {
    const res = await account(
      new Request(origin + "/account/" + path, {
        method: body ? "POST" : "GET",
        body: body && JSON.stringify(body),
        headers: {
          origin,
          "content-type": "application/json",
          cookie: Object.entries(cookies)
            .map((k) => k.join("="))
            .join("; "),
        },
      }),
      { DB },
    );
    const item = res.headers.get("set-cookie");
    if (item) {
      const [key, value] = item.split(";")[0].split("=");
      cookies[key] = value;
    }
    assert.equal(res.status, status, path);
    return res.json();
  }
  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const { x, y } = publicKey.export({ format: "jwk" });
  const encode = (b) => Buffer.from(b).toString("base64url"),
    decode = (s) => Buffer.from(s, "base64url"),
    hash = (b) => createHash("sha256").update(b).digest();
  const pk = isoCBOR.encode(
    new Map([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, decode(x)],
      [-3, decode(y)],
    ]),
  );
  const id = encode(randomBytes(32));
  const reg = await call("options", { action: "register", name: "Example" });
  const client = (type, options) =>
    encode(
      JSON.stringify({
        type: "webauthn." + type,
        challenge: options.challenge,
        origin,
      }),
    );
  const auth = hash("example.org");
  const data = Buffer.concat([
    auth,
    Buffer.from([69, 0, 0, 0, 0]),
    Buffer.alloc(16),
    Buffer.from([0, 32]),
    decode(id),
    pk,
  ]);
  const attestationObject = encode(
    isoCBOR.encode(
      new Map([
        ["fmt", "none"],
        ["attStmt", new Map()],
        ["authData", new Uint8Array(data)],
      ]),
    ),
  );
  const base = {
    id,
    rawId: id,
    type: "public-key",
    clientExtensionResults: {},
  };
  const register = {
    ...base,
    response: {
      clientDataJSON: client("create", reg),
      attestationObject,
      transports: ["internal"],
    },
  };
  await call("verify", register);
  await call("verify", register, 401);
  assert.equal((await call("me")).user.name, "Example");
  await call("max", { org: "Sample", email: "test@example.org" });
  await call("logout", {});
  assert.equal((await call("me")).user, null);
  await call("max", {}, 401);
  const clientDataJSON = client(
    "get",
    await call("options", { action: "signin" }),
  );
  const ad = Buffer.concat([auth, Buffer.from([5, 0, 0, 0, 1])]);
  const signature = encode(
    sign(
      "sha256",
      Buffer.concat([ad, hash(decode(clientDataJSON))]),
      privateKey,
    ),
  );
  await call("verify", {
    ...base,
    response: {
      clientDataJSON,
      authenticatorData: encode(ad),
      signature,
      userHandle: reg.user.id,
    },
  });
  assert.ok((await call("me")).user.requested);
  db.close();
});
