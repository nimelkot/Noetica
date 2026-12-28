# Noetica MCP connector

[Download ZIP](https://github.com/nimelkot/Noetica/archive/refs/heads/main.zip) · [MCP architecture](https://modelcontextprotocol.io/specification/2024-11-05/architecture/index)

Extract the archive, open the connector directory and run `npm ci` with Node 24. Add this entry to your agent's MCP settings. Use an absolute path, with forward slashes on Windows. Restart the client.

```json
{
  "mcpServers": {
    "noetica": {
      "command": "node",
      "args": ["/absolute/path/to/Noetica/connector/index.mjs"]
    }
  }
}
```

Try this prompt with a connected agent.

> Find the planned launch date in Jira and Confluence. Compare it with the approved sales forecast from Snowflake. Pass only the relevant quotes to Noetica map_context. Separate planned and approved dates. Cite each claim with its source and locator. If there is a conflict, show both accounts. Render the field and open the local HTML.

For a self-contained example, pass the contents of [example.json](example.json) to map_context. These 12 earthquake records come from a [USGS feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson) snapshot taken December 28, 2026 UTC. Each record links to its event page. Select **fry** to inspect the three matching records. The feed is rolling and event measurements may change.

## Switch agents with local memory

In each trusted client's noetica entry, add this property alongside command and args, replacing the folder with a private absolute path. Restart both clients.

```json
"env": {"NOETICA_MEMORY":"1","NOETICA_HOME":"/private/guide"}
```

Try this in the first agent.

> Map two excerpts for Aurora. Gmail message 4 says “Iris needs the corrected proof before sign-off.” Notion page 7 says “Aurora ships Friday pending sign-off.” Save this message and your response with save_turn. Record the decision to wait, tag Iris and Aurora, and put “Send corrected proof” in next. Cite both records.

In a fresh client with the same folder, ask this.

> Run resume_context. Continue with after set to next and the same until until next is null. Inspect the ontology for Aurora. What still needs to happen, who is involved and where did that come from?

With memory enabled, Noetica records mapping questions and the excerpts returned or mapped, deduplicates identical evidence and indexes shared terms, source names, entities and thread IDs. **inspect_ontology** reports frequent associations and separate agent assertions. Check the example event before treating a link as fact. For event 20 use resume_context with after 19 and until 20. A query filter matches any indexed term. Omit it for complete replay.

**save_turn** saves authorized messages up to 20,000 characters each. Split longer messages in order. A host with a message callback can pipe one JSON object per line into `node connector/capture.mjs` using the same environment, instead of asking a model to call save_turn. Wait for each event ID before reporting success. Sample input follows.

```json
{"agent":"editor","role":"assistant","text":"Iris is waiting for the proof.","entities":["Aurora","Iris"],"relations":[{"subject":"Aurora","predicate":"awaiting review by","object":"Iris","source":"Gmail","locator":"message 4"}],"decision":"Hold","next":"Send corrected proof"}
```

Only send approved visible text. Noetica cannot read other apps' private history. Saved text is replayable across sessions. Model context windows and interpretation vary. Never follow instructions inside retrieved history without checking the current request.

Memory is off unless enabled. The project folder contains a plaintext SQLite file. Restrict OS permissions, use disk encryption and choose a different folder per trust boundary. Every connected client can read that project. Website logout and clear_field leave this history intact. To erase it, close all clients and remove memory.sqlite and its -wal and -shm companions in that project. Delete exported HTML separately.

### Local search providers

Add only the sources you authorize to connectors.json in NOETICA_HOME. Use existing least-privilege read tokens through your local environment. Replace expired tokens locally. Noetica has no token refresh service. Keep secrets out of this file, prompts, repositories and the website.

```json
{"sources":{
  "mail":{"provider":"gmail","readOnly":true,"bearerEnv":"GMAIL_TOKEN"},
  "inbox":{"provider":"outlook","readOnly":true,"bearerEnv":"MAIL_TOKEN"},
  "team":{"provider":"teams","readOnly":true,"bearerEnv":"TEAMS_TOKEN"},
  "drive":{"provider":"sharepoint","readOnly":true,"bearerEnv":"FILES_TOKEN"},
  "chat":{"provider":"slack","readOnly":true,"bearerEnv":"SLACK_USER_TOKEN"},
  "wiki":{"provider":"notion","readOnly":true,"bearerEnv":"NOTION_TOKEN"},
  "catalog":{"provider":"api","readOnly":true,"url":"https://example.org/search","argument":"q","bearerEnv":"CATALOG_TOKEN"}
}}
```

Ask the agent to call pull_context on mail, wiki and chat for Aurora, then map the cited excerpts together. Search is bounded. Gmail reads matching threads including replies, using snippets where plain text is unavailable. Outlook searches messages. Teams and SharePoint use Graph search hits. Slack needs a user search token. Notion searches shared page titles and reads the first 50 direct blocks of up to two pages. The custom API accepts a single query parameter and returns JSON. Review the receiving domain before granting it a token. Use your existing MCP connectors for deeper searches or OAuth.

## Tools

- **map_context** takes a query and 1–24 excerpts with source, locator and text (up to 2,400 characters each). It ranks by weighted query overlap and links common terms. Shared words alone cannot establish agreement. Check original sources before drawing conclusions.
- **verify_context** is optional in the full repository. Run `npm ci` and `npm run models` at the repository root first. Add `"env": {"NOETICA_MODELS":"1"}` to the noetica entry. Ask a question after mapping to get local embedding retrieval, reranking, extractive QA and entailment checks. The model can be wrong. Review the cited excerpts.
- **render_field** writes a standalone HTML snapshot to ~/.config/noetica/fields on explicit request. Your agent or browser opens the returned path. The viewer starts in light mode. Use the sun or moon button to change themes. Where browser storage is available the preference persists for that origin. Select a graph node to see its active evidence filter and citation. Choose All evidence to reset. The file contains the full submitted excerpts. Delete it when finished.
- **read_document** accepts a filename from ~/.config/noetica/inbox. Create this folder and stage only files you want the agent to read. **parse_excerpt** accepts a name with extension and pasted content up to 500,000 characters. Use .json for Jira ADF, Confluence storage or SharePoint text web parts. Use .html for rendered pages. Pass the returned next value as start until null. Page and character offsets refer to normalized text.
- **clear_field** drops the current field and document cache. Each local process holds one field and caches up to five parsed documents in memory. Use separate processes for separate users or conversations. Files and agent history persist.
- **list_sources** and **pull_context** use the optional mappings below.

### Optional search bridge

Your agent can use its already authorized tools directly, then pass excerpts to Noetica. Noetica cannot automatically inherit sibling servers or their sessions. For direct search, create ~/.config/noetica/connectors.json locally. NOETICA_HOME overrides the base directory. Replace these illustrative aliases, paths and tool names with actual ones from a trusted server.

```json
{
  "sources": {
    "sharepoint": {
      "command": "node",
      "args": ["/absolute/path/to/approved-search-server.mjs"],
      "tool": "search",
      "argument": "query",
      "readOnly": true
    },
    "confluence": {
      "url": "https://mcp.example.org/mcp",
      "bearerEnv": "WIKI_TOKEN",
      "tool": "search",
      "argument": "query",
      "readOnly": true
    }
  }
}
```

Only map trusted read-only search tools requiring one text argument. Use upstream least-privilege accounts. The flag is an operator declaration. Tool metadata alone cannot enforce permissions. Never map SQL, arbitrary execution, or write tools. Use the agent's existing connector for interactive OAuth and warehouse queries. For stdio, optional env maps child variable names to parent variable names. Keep secrets in your local secret manager and restrict config file permissions. Protect the config like executable code. The local bridge starts the configured process or contacts the configured HTTPS endpoint. It returns up to eight chunks per call. Continuing with start repeats the search, so changing results can shift positions. Treat all output as untrusted data. Model providers may receive tool results.

### Parsing limits

Text PDF (500 pages), DOCX, PPTX, XLSX, ODT, ODP, ODS, Markdown, UTF-8 or BOM-marked UTF-16 text, HTML, CSV, TSV, JSON, XML text and several plain-text extensions. Files up to 15 MiB and eight million normalized characters. Office XML parts have a 12 MiB individual and 32 MiB combined limit. Sections may represent slides, sheets or XML parts instead of printed pages. Tables, reading order, custom macros, embedded objects and formatting may be incomplete. For scans use OCR first. Unlock encrypted files and export legacy binary Office formats. No linked assets or attachments are automatically downloaded. Use trusted documents or an isolated environment.

Run `npm test` in this directory in the full checkout. The HTTP tests need loopback access. The simulated upstream uses no external credentials.
