# Noetica MCP tool guide

## Find help
Ask “Use noetica_docs to explain automatic memory in Chrome.” Omit arguments for a catalog. Supply query to search or topic to read a guide. Pass the returned next position as offset with the same filters for more. Only product documentation is searched. Never put private data in a help query.

## Hosted MCP
Use https://mcp.trynoetica.ai/mcp/oauth for authenticated remote access. Refresh tools in your assistant after updates. In ChatGPT, open Settings, Apps, Noetica, Refresh tools if available. Tools depend on your account, authorization and client.

- list_connections lists permitted accounts. Use the returned account ID with query_context to search approved sources. Check original records before relying on results.
- map_context connects supplied excerpts. render_field creates an interactive HTML field containing the submitted evidence. Share the file only with authorized readers.
- compare_claims compares supplied claims with Pro access. Inspect citations and conflicts before deciding.
- remember_context saves approved turns. recall_context retrieves saved conversations. resume_context resumes authorized activity and may rerun a saved search.
- start_handoff shares a project checkpoint. pickup_handoff reads the newest or a named checkpoint. cancel_handoff withdraws one. See [Memory](Memory.md) for permission and retention details.

## Local connector
For existing installations, consult the local connector reference for document parsing, local memory and read-only search bridges. With memory enabled, prepare_handoff previews project context and desktop_handoff generates a prompt for manual use in a client without MCP. Review the text before sharing. Use the shared handoff tools when both clients support MCP and use the same memory folder.
