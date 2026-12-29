# Getting started

[Help center](README.md) · [Manage connections](Connections.md)

## Workspace

1. Open [Sign in](https://trynoetica.ai/signin). Choose your existing sign-in method or create an account.
2. In Settings, connect an account you are permitted to search. Check which assistants have access.
3. Open Test, choose up to four enabled accounts and run a focused search. Open the results in Field to see the evidence behind a term.

## Remote MCP

In the [MCP setup section](https://trynoetica.ai/#connect), select Remote MCP and copy the endpoint. In your assistant’s connector settings, add a Streamable HTTP server named Noetica. Paste the endpoint, sign in and check the destination before allowing access.

Allow connected searches only for an app you recognize. The app also needs permission on each relevant account. Test by asking which connected sources are available. Client plans and organization policies can restrict custom connectors.

## Local Memory

For users who already have the local connector installed, select Local Memory in the setup section. In workspace Settings, enter the absolute path to your connector entry file and a dedicated private project folder. Save and copy your configuration into a compatible desktop MCP client. Restart the client if necessary.

Agents using the same folder can access its contents. Separate work and personal contexts. Local history is stored unencrypted, so protect the folder with device permissions and exclude it from public shares. Local data does not automatically sync with the hosted workspace.

The public repository contains documentation only. Use Remote MCP if you do not have the local connector.
