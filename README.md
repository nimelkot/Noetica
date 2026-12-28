<img src="mark.svg" width="54" alt="Noetica">

# Noetica

A local MCP connector for building a cited context field across the tools your agent already uses. Noetica needs no direct database login. Use the existing agent for discovery, access checks and synthesis.

**[Download ZIP](https://github.com/nimelkot/Noetica/archive/refs/heads/main.zip)** · [Connector setup and example prompts](connector/README.md) · [Interactive sample HTML](site/example.html)

## Pick up a project in another agent

[Try the handoff](https://noetica-context.noetica.workers.dev/#handoff) or [set up local memory](connector/README.md#switch-agents-with-local-memory). The local connector can save authorized turns, evidence, decisions and next steps across clients. The public MCP endpoint remains stateless for evidence.

## Hosted accounts

Passkeys require HTTPS. Use `npm ci --prefix web` before building the Worker and apply [the accounts migration](web/accounts.sql) to the DB binding alongside the billing tables. Run `node --test web/accounts.test.mjs` for a synthetic passkey ceremony. D1 holds profile names, public credentials, expiring challenges and sessions, and Max requests with a contact email and organization. Review max_requests privately. There is no automatic approval, email verification or passkey recovery. Keep access to your passkey. The browser holds configuration paths and the separate Pro billing key. Signing out leaves them in browser storage.

[Provider settings](web/providers.example.json) reserve issuers, environment names and callback paths for future Google, Microsoft and company sign-in. These providers still need registrations and callback implementation.

## Quick start

Use Node 24. Run `npm ci --prefix connector` at the repository root. Launch `node preview.mjs` and visit [Connect MCP](http://127.0.0.1:8792/#connect). Or open site/example.html directly. The local stdio connector runs independently of the website and only needs the connector directory for standard tools.

Run `node --test connector/test.mjs connector/continuity.test.mjs` for the connector suite. Set NOETICA_MODELS=1 to include the local model checks after installing the optional workspace below. Run `node example.mjs` to rebuild the example.

## Live site and remote MCP

[Website](https://noetica-context.noetica.workers.dev/) · [Interactive comparison](https://noetica-context.noetica.workers.dev/#compare) · [Connect](https://noetica-context.noetica.workers.dev/#connect)

Use `https://noetica-context.noetica.workers.dev/mcp` as a Streamable HTTP endpoint. The free map_context tool ranks submitted excerpts and links common terms. Only submit evidence approved for remote processing. The application does not persist passages. The 96 KiB limit applies to each MCP request. Consider client, hosting and model-provider logs.

The comparison uses a fictional trail guide, seven records and a deliberately small set of prewritten relations. Click a question, inspect citations and enable the additional relations. The field calls map_context on the same sample passages. The date question adds release, review, target and May as search terms. Interpretations are authored examples. This demonstrates the difference between extracting a known relationship and exploring free text. It is not an accuracy or speed benchmark against a production ontology. See [OWL 2](https://www.w3.org/TR/owl2-primer/) and [PROV-O](https://www.w3.org/TR/prov-o/) for formal modeling and provenance.

## Sandbox Pro

At Pricing, choose Try sandbox. Use only [Stripe test data](https://docs.stripe.com/testing). Finish checkout in the same browser. After Stripe confirms the subscription, try the comparison and copy the private key to your MCP client as an Authorization header with value `Bearer YOUR_KEY`. The compare_claims tool takes 2–100 claims with topic, scope, value, source and locator. It groups identical topics and scopes, preserves citations and flags distinct literal values for review. Normalize dates and units before comparing.

The random key is local to the browser profile. Treat it as a secret. Clearing browser storage loses access unless you saved the key for use in a client. No account recovery or live billing is enabled. Cloudflare D1 stores the hashed reference, Stripe customer and subscription IDs, status flags and timing. A signed paid Checkout session from the configured link and an active matching subscription with the configured price are both required. Cancellation revokes the tool, and access expires at the end of the confirmed period unless renewed.

### Self-hosting

Use Node 24 and Wrangler. The checked-in wrangler.jsonc deploys a free-only instance. Use a separate ignored .local-deploy.json for your own bindings and sandbox identifiers. Never commit signing secrets or keys.

1. Copy the config as strict JSON, choose a Worker name and create a D1 database with `npx wrangler d1 create noetica-sandbox-access`. Add its d1_databases binding named DB. Run `npx wrangler d1 execute DB --remote --file=billing.sql --config .local-deploy.json`.
2. Set vars STRIPE_PAYMENT_LINK (test URL), PRO_LINK_ID and PRO_PRICE_ID from your sandbox $10/month payment link. Run `npx wrangler deploy --config .local-deploy.json`.
3. Set Stripe’s after-completion redirect to your origin plus `/?checkout=complete#pricing`. Configure a sandbox snapshot webhook at `/stripe/webhook` for checkout.session.completed, checkout.session.async_payment_succeeded and customer.subscription.created, updated and deleted. Use `npx wrangler secret put STRIPE_WEBHOOK_SECRET --config .local-deploy.json` for the endpoint signing secret.
4. Test with `node --test billing.test.mjs connector/test.mjs`. Monitor webhook failures and apply usage limits before broad distribution. The preview server does not supply a D1 binding.


## Optional local AI studio

Use Node 24 and npm. The first setup downloads five quantized models (about 1.4 GB in total). The model files are verified against SHA-256 checksums before use.

```sh
npm ci --ignore-scripts
npm run models
npm test
npm start
```

Open [127.0.0.1:8793](http://127.0.0.1:8793). Drop in PDF, Office, Markdown, HTML, JSON or text files, or preload them with `node studio.mjs "report.pdf" "minutes.txt"`. The server must be running for inference. After setup, document processing and model inference work offline.

For a quick reproducible conflict, import two separate text files containing “The bridge is open to traffic.” and “The bridge is not open to traffic.” Ask **Is the bridge open to traffic?** The result is disputed. Deselect the first file and ask again to see the refutation. Automated tests cover this case.

## Explore an actual mission

Run **npm run demo** after model setup. This fetches the public NASA reports into the ignored .local directory on first use. Open the workspace and select **Compare the DART mission reports**. No document text is sent to an AI service.

The sources cover [the impact](https://www.nasa.gov/news-release/nasas-dart-mission-hits-asteroid-in-first-ever-planetary-defense-test/), [the first estimate](https://www.nasa.gov/news-release/nasa-confirms-dart-mission-impact-changed-asteroids-motion-in-space/) and [a later orbit and shape study](https://www.nasa.gov/missions/dart/nasa-study-asteroids-orbit-shape-changed-after-dart-impact/). The adapter indexes selected article paragraphs, excluding navigation and contact blocks. Paragraph numbers count from one in the article body. If a site changes its markup, review reports.mjs.

Try asking how the measurements evolved, which instruments contributed to the findings, or what the accounts have in common. Click any bracketed reference to inspect the source passage. For NASA material the passage links out to its original publication. Export saves the selected evidence, claim references and verification details as JSON.

## Two ways to ask

**Synthesize** runs a local [Qwen 2.5 1.5B Instruct model](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) with llama.cpp on the CPU. The first response can take a minute. The service caches up to ten briefs in memory by question and source selection.

- For topical questions, rank passages semantically and reserve space for multiple sources. For short overview requests like “Summarize these documents”, use the collection centroid. Retrieval is bounded and a brief can omit documents.
- Draft from five selected excerpts. Check each candidate sentence against original passages with DeBERTa. Reject unsupported quantities, weak entailment and unresolvable references. Source excerpts can fill coverage gaps when generation fails or claims are rejected.
- Merge closely matching statements with strong bidirectional entailment and matching numbers. Flag strong two-way contradictions between comparable passages. Leave unresolved accounts visible together. Dates alone do not establish which source is right.
- A narrow arithmetic rule compares reported duration changes in minutes and seconds against explicit uncertainty in dated reports. It retains both citations. Other numerical disputes need review. Cross-source links show shared terms and similarity, without asserting causal relationships.

**Find a fact** uses extractive question answering for a short answer and independent stance checks. Its scores and evidence list are separate from the synthesis view.

## Read the field

Three curved fields in apricot, coral and violet frame a single point, representing separate sources converging on one finding. In the workspace each dot represents a passage. Drag to pan and use the wheel to zoom. Click a label for its nearest passages, or select a dot to inspect its text, page, normalized character offset and source digest.

The field groups normalized embeddings by spherical clustering. Distance from a cluster center encodes similarity rank within that cluster. Angles and the relative positions of clusters are for layout. Contours are visual guides. The percentage is the highest hybrid retrieval score in that cluster. Queries change point emphasis, cluster size and the highlighted evidence. In synthesis, links connect related passages across documents. In fact lookup, paths show co-retrieval.

## Fact lookup pipeline

1. The shared parser reads documents by page or section. Sentence segmentation retains short entries, URLs and table text. Long spans split into bounded chunks. Scanned images need OCR first.
2. MiniLM embeds passages and the question. Cosine similarity and weighted lexical overlap produce a shortlist of 32. An MS MARCO cross-encoder reranks question–passage pairs.
3. DistilBERT extracts candidate spans from up to five relevant passages. The engine checks that the span occurs in the passage and preserves common numeric qualifiers. Simple English templates turn the question and answer into a hypothesis.
4. A separate DeBERTa model checks that hypothesis against up to ten original passages. Low relevance and uncertain judgments contribute zero. The scoring kernel caps votes per file digest and reports support and contradiction separately. Select **Verification details** to check the exact hypothesis. Select a passage to see all three model scores.
5. **Export** saves the query, retrieved text, checks and ranking inputs as JSON. Treat that file as sensitive when working with private material.

The verifier is independent of the extraction model. It can score the same passage used to propose the answer. Independent corroboration depends on the documents. Different files can still share a source. The studio groups identical files and cannot establish independence across edited copies.

## Limits

This is an English-language local research workspace for one trusted user. Anyone with access to the local endpoint can see the active library. Keep it on loopback. The server holds uploaded documents in memory until removed or stopped. The demo downloads only its predefined public reports and retains those files locally. Query history is tab-local. Document limits are 15 MB, 100 PDF pages, 1,200 readable passages per file and 2,500 per session.

Short factual questions work best. Broad summaries, multi-part questions, ambiguous negation and unusual syntax can produce poor hypotheses. Inspect the quotation before relying on a result. Relevance cutoffs are pilot heuristics. A verified paraphrase passed a model check and may still be wrong. Inspect citations, especially for dates, numbers, negation, or changing measurement conditions. Claims are never automatically ingested as permanent facts. The versioned structured ledger below is a separate application.

Model artifacts come from the Xenova repositories for [MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2), [MS MARCO](https://huggingface.co/Xenova/ms-marco-MiniLM-L-6-v2), [DistilBERT](https://huggingface.co/Xenova/distilbert-base-cased-distilled-squad) and [DeBERTa](https://huggingface.co/Xenova/nli-deberta-v3-small). Review their individual terms before redistribution.

## Offline ledger demo

Download [the source zip](https://github.com/nimelkot/Noetica/archive/refs/heads/main.zip), extract it and open **ledger.html**. Keep the JavaScript files beside it. The explorer works offline.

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

## Ledger scope

This is a small-corpus research pilot. Use canonical names and put scope or units in the literal. The ledger accepts explicit structured assertions. It does not consume predictions from the document workspace. Synchronous scans rebuild modes on demand. The local service uses one tenant and fixed roles. It lacks dynamic policy revocation, production rate limits, background indexing, and held-out accuracy or scalability evaluation. Keep it on loopback. No private documents or runtime database are needed to reproduce the examples.
