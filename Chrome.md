# Chrome extension and automatic memory

## Set up the standalone extension

The Chrome Web Store listing is a draft. If you have the standalone test build, extract the ZIP, open chrome://extensions, enable Developer mode and choose Load unpacked. Select the folder containing manifest.json. After updating the same folder, click Reload. Use Chrome 116 or later. Pin Noetica for quick access.

Open Noetica, expand Included sites and select only the sites you want to share one context. Use separate profiles for work and personal conversations. Choose whether to enable Carry context when I switch. Click Enable automatic memory and grant Chrome site access. Declining access leaves capture off.

## Switch chatbots without copying

Sign in to both sites. Start a new ChatGPT chat and give it a fictional project decision. Wait for the reply to finish and check the saved count in Noetica. Open a fresh Claude chat in the same Chrome profile. Leave the composer empty. With drafts enabled, Noetica prepares recent messages for review. Append your question and send it yourself. The receiving site can read inserted text before you send it.

No destination picker is needed. Capture only saves messages without inserting drafts. Drafts are bounded excerpts and can omit older decisions. Verify important details against the local field.

## Read the popup and local field

Automatic memory is on means capture is enabled for the listed sites. It does not confirm every message was saved. Check the local message count and last save time. View local field opens the profile’s evidence, concepts and relationships. Inspect the original messages to verify suggested connections.

Pause everywhere stops automatic capture. Pause to change sites or draft settings. Start a fresh context separates future drafts from earlier messages. Open new chats afterward. Neither control erases saved messages. Use Stop and clear local history in the local field to erase extension history. Existing drafts and provider chats must be removed separately.

## Supported sites and troubleshooting

ChatGPT and Claude are supported. Gemini, Grok, personal Copilot, M365 Copilot and GitHub Copilot Chat are preview integrations. Only new text conversations on enabled websites are covered. Old history, attachments and native desktop apps are outside this workflow. Site changes, reloads, streaming and suspended tabs can interrupt capture.

If nothing saves, check permissions and the enabled sites, then open a regular new chat. For missing drafts check Carry context when I switch, wait for the previous assistant response, switch to a different enabled site and use an empty composer. Never include private messages in a bug report.

## Chrome versus MCP

Standalone Chrome data stays in this Chrome profile, separate from hosted workspace memory and local MCP folders. Connecting Noetica via MCP does not import Chrome history. For a deliberate transfer between two MCP assistants, ask “Hand this off with Noetica” and then “Pick up my Noetica handoff” in the other assistant. See [Memory](Memory.md).
