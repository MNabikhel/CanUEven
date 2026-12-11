# What IT needs to do to use Work IQ MCP from LM Studio

Research only, not tested. Checked Dec 11, 2026 against Microsoft Learn and third-party setup guides. Confirm with your Microsoft account team.

1. Enable Work IQ in the tenant (one time, Global Administrator): create the Work IQ service principal (app ID fdcc1f02-fc51-4226-8753-f668596af7f7) via Entra admin center, Azure CLI or Graph Explorer, per "Enable your tenant for Work IQ".
2. Billing: Work IQ is metered in Copilot Credits; Microsoft's enablement page lists a usage-based billing plan in Copilot Studio with an Azure subscription and resource group, and the user assigned to it.
3. Licenses: a third-party guide says every user of the `ask` tool needs a Microsoft 365 Copilot license; Microsoft's own pages read don't state this.
4. App registration in Entra ID for LM Studio as the client: single tenant; Web redirect URI http://127.0.0.1:33389/mcp-oauth-callback (LM Studio's OAuth callback for remote MCP servers); a client secret; delegated permissions on Work IQ: WorkIQAgent.Ask (and WorkIQ.Read if read tools are wanted; WorkIQ.Act allows changes such as sending mail, so leave it out unless wanted), all needing admin consent; scopes api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask and offline_access; authority URLs must use the tenant ID, not `common`; app-only sign-in isn't supported.
5. Policy: admins can set Work IQ MCP policy in the Microsoft 365 admin center; company rules on which AI tools may see Microsoft 365 data still apply.

On the PC: add Work IQ to LM Studio's mcp.json with the URL above and an auth block holding the app's client ID and secret, then sign in when LM Studio opens the browser. The model needs to support tool calling.

Sources:
- https://learn.microsoft.com/en-us/microsoft-365-copilot/extensibility/work-iq/mcp/overview
- https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/enable-work-iq
- https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/permissions
- https://learn.microsoft.com/en-us/microsoft-365-copilot/extensibility/work-iq/api-overview
- https://www.truefoundry.com/docs/ai-gateway/mcp/work-iq-mcp-server
- https://microsoft.github.io/copilot-camp/pages/work-iq/03-work-iq-mcp/
