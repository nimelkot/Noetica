# Conversation memory

[Help center](README.md) · [Open Test](https://trynoetica.ai/workspace#test)

## Switch assistants with MCP

Connect both assistants to the same Noetica account, allow workspace memory during authorization and enable both under conversation sharing in [Test](https://trynoetica.ai/workspace#test). Refresh the connector’s tools if they are missing.

1. In the current chat, say **“Hand this off with Noetica.”** Wait for confirmation.
2. In the next assistant, say **“Pick up my Noetica handoff.”** To choose a particular project, include its name.
3. To withdraw a checkpoint, say **“Cancel the Noetica handoff for [project].”** This leaves saved conversation history in place.

No destination selection, pasted transcript or extension is required. The checkpoint contains a summary and next step. It can include decisions, open questions and references. Review critical details against their sources. Each new handoff replaces that project’s previous checkpoint. Pickup can be repeated for seven days.

All assistants enabled for conversation sharing can access the checkpoint. Hosted checkpoints are encrypted. Saving sharing permissions again or clearing conversations removes them. Local MCP clients with memory enabled can also share checkpoints through the same local folder. Those stay separate from hosted memory and are readable by anyone with access to the folder.

## Workspace sharing

Choose the assistants allowed to access conversation memory and save permissions. Selected assistants can read and add to all shared projects. Source connections have their own permissions.

Use a distinct project name. Ask the first connected assistant to save the approved turns, decisions and open questions to that project. Ask the next assistant to recall the project, cite the decision and identify the next open step. For long histories, request earlier pages. Check the saved turns under Test if the handoff looks incomplete.

Automatic capture requires a compatible paired workspace client. Signing in or connecting MCP alone does not capture every chat. **Stop all workspace captures** prevents new paired captures. **Clear conversations** deletes shared conversation history and stops sharing. This does not delete the original chats.

## Standalone Chrome edition

If installed, enable only sites that should share a context and grant the requested Chrome permissions. Start a supported new chat. Open the local field in the extension to inspect captured turns. Draft preparation can place context in another site’s editor. Review the draft before sending. The other site may receive text as soon as it appears in its editor.

Pause capture when handling unrelated or sensitive tasks. Start a fresh context to separate future handoffs. To erase stored extension history, open the local field and select **Stop and clear local history**. Existing drafts and provider messages must be removed separately. [Extension privacy](https://noetica-extension-privacy.noetica.workers.dev/)

## Desktop apps

A desktop client with MCP can use the same authorized remote workspace or the same local connector folder. Browser permissions do not give the extension access to native applications. Context limits and client capabilities affect what an assistant can read.
