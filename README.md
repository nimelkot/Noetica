# Noetica

Explore how evidence for a claim changes as new records arrive. Noetica implements a local pilot of Contextual Concept Fields. A query produces a temporary set of claims, the observations behind them, and separate support and contradiction scores.

## Try it in a minute

Download [the source zip](https://github.com/nimelkot/Noetica/archive/refs/heads/main.zip), extract it and open **index.html**. Keep the JavaScript files beside it. The explorer works offline.

* **SQLite checks** opens a capture from six real queries against an in-memory SQLite 3.54.1 database in Node v24.22.3. Expand a result for its SQL and actual output. JSON extraction, FTS5, RTree and median worked. Soundex and REGEXP were unavailable on this connection. These results describe one build and its loaded extensions. Run `node probe.js` and reload to replace the capture with your machine's results.
* **Practice replay** uses fictional records. Click First log → Conflict → Correction. The date of practice stays fixed. A copied digest does not count twice. The corrected log retracts both the original and its copy. Change Known at to replay the earlier disagreement.
* **My evidence** accepts one assertion per line. Record the example, then change the sign to minus and give the second report a different source and lineage. Record again to see the dispute. Replace M1 with a correction by entering M1 under Replaces IDs. Export a JSON trace before refreshing. Custom entries are in memory only.

## Persistent local API

Use Node 24 or later. No package installation or external model keys required.

```sh
node --test test.js
node service.js
```

The service binds to 127.0.0.1:8787 and prints a temporary bearer token unless NOETICA_TOKEN is set. Use a separate NOETICA_READER token to enable read-only clients. The offline explorer and the API share field.js but have separate storage.

In another terminal, start `node` and paste these lines, replacing TOKEN with your local token.

```js
const post = async (route, data) => (await fetch('http://127.0.0.1:8787/v1/'+route, {
  method:'POST', headers:{Authorization:'Bearer TOKEN','Content-Type':'application/json'},
  body:JSON.stringify(data)
})).json()
const log = {source:'build-42', group:'pipeline', body:'Atlas | passed | smoke tests | +'}
const first = await post('sources',log)
const q = {query:'Atlas passed smoke tests'}
console.log((await post('query',q)).answer)
await post('corrections',{...log,body:'Atlas | passed | smoke tests | -',reason:'Runner reported stale build',retract:[first.id]})
console.log((await post('query',q)).answer)
console.log((await post('query',{...q,snapshot:first.snapshot})).answer)
```

On a fresh database the sequence is supported, refuted, supported.

| Route under /v1 | Contract |
| --- | --- |
| POST /sources | One immutable UTF-8 body per revision. Supply source, group and body. Optional quality (0–1), acl (defaults to ["owner"], add "reader" to share), from, to, unknown. Optional Idempotency-Key header. Returns id and snapshot. |
| POST /corrections | Same fields plus reason and retract, an array of active revision IDs. Include affected copies explicitly. One append records replacement and retractions together. |
| POST /query | query, optional task, valid_at, known_at, snapshot, strict_time. Defaults to current time or snapshot coverage for known_at. Fixed budgets. |
| GET /evidence/{id} | Permitted source, SHA-256 digest, half-open byte range, recording time and current retraction state. |
| GET /jobs/{id} | Synchronous ingestion receipt status. |
| GET /views/{view_id} | Saved query result for the same principal, readable for 24 hours. Expired rows are purged on subsequent queries. |

Use UTC timestamps such as 2026-06-10T14:00:00Z. Validity includes from and excludes to. Missing bounds are open. Set unknown to true with both bounds null for undated evidence. A body is either four pipe-separated fields or a JSON string encoding subject, predicate, object and sign. Signs are +, - and 0. Source names identify documents. Group names identify common origins.

## How the pilot works

1. SQLite stores append-only source events in noetica.db. Keep this private and back it up with the service stopped. Use one service process. Views contain excerpts. The local database is unencrypted.
2. Filter tenant, role, snapshot, recording time, retractions and validity before retrieval. Build normalized 384-dimensional hashed word vectors and BM25 statistics over this slice. Cluster by exact subject at cosine ≥ 0.75. Three distinct lineages activate a mode.
3. Combine lexical, vector and active centroid routes. Require lexical overlap for display. Rank up to 40 observations using 65% transformed cosine and 35% normalized BM25. Propose up to 20 exact directional tuples. Seek up to ten additional opposing observations per tuple. Incomplete verification abstains.
4. Treat the structured sign as the source's explicit stance. Multiply quality, relevance and verification strength. Take the highest weight per lineage per side, then compute 1 − product(1 − weight). Below 0.55 on both sides is insufficient. A side reaching 0.55 with opposition of at least 0.35 is disputed. Otherwise the stronger side determines supported or refuted.

The golden test uses the paper's supplied strengths and relevance values and reproduces 0.7695 support and 0.7047 contradiction. The explorer computes its own relevance and uses strength 1 for explicit signs. Scores are indices, not calibrated probabilities. Search is topical. Check the exact tuple displayed before using a result.

## Scope

This is a small-corpus research pilot. Use canonical names and put scope or units in the literal. No free-form semantic extraction, independent language-model verification, learned identity resolution or inference across claims is performed. Synchronous scans rebuild modes on demand. The local service uses one tenant and fixed roles. It lacks dynamic policy revocation, production rate limits, background indexing, and held-out accuracy or scalability evaluation. Keep it on loopback. No private documents or runtime database are needed to reproduce the examples.
