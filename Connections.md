# Connected accounts

[Help center](README.md) · [Open Settings](https://trynoetica.ai/workspace#settings)

Search for a service, choose it, give the account a recognizable label and follow the connection form. To add another account on the same service, use search again, choose the other account during authorization and give it a distinct label. Check the account selected by your browser before approving.

| Source | What to prepare |
| --- | --- |
| Gmail | Authorize the intended Google account for read-only mail access. |
| Notion | Choose a workspace and grant the integration access to specific pages. |
| Outlook, SharePoint, Teams | Choose the appropriate Microsoft 365 service. Use an approved Microsoft Graph token with the read permission requested in the form. |
| Jira and Confluence | Use the correct Atlassian Cloud ID and authorized read token for each service. |
| Salesforce and Slack | Check the Salesforce instance or the Slack workspace and search permissions. |
| Granola | Use an authorized API key for recent meeting notes. |
| Snowflake | Supply the account host, Cortex Search service location and a read-only token. |
| Databricks | Use the workspace host, Vector Search index and the columns holding record IDs and text. |
| Custom | Provide an approved HTTPS search endpoint that returns results containing a source locator and text. Use only endpoints trusted to receive your queries. |

### Access controls

- Select a connected tile to change its label, search access, memory and allowed assistants. Review permissions on every account separately.
- Search memory retains encrypted search details including project tags, extracted concepts and record fingerprints. Turning memory off removes that account’s saved search history. Reopening a query can return changed records.
- Pausing an account stops new searches through it. Disconnect to remove its saved credential and revoke access at the provider if needed. Previously shared conversations have separate deletion controls.
- Keep tokens in the credential form. Never paste them into a chat, issue or screenshot.

### Example

With Granola and Gmail connected, search for the same project in both. Ask which commitments in the meeting were changed by follow-up messages. Check the dates, participants and original sources. [Browse more templates](https://trynoetica.ai/templates).
