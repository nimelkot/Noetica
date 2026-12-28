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
