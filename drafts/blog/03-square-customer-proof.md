> [!IMPORTANT]
> **Fictional customer story for internal review.** Square has not approved this
> copy or the claims in it. Do not publish, attribute, quote, or circulate it as
> a customer announcement without review and written approval from Square and
> the appropriate Cloudflare teams.

# How Square uses Forge MCP to bring storefronts to AI agents

A seller should not need to know which catalog, inventory, and orders endpoints
answer a straightforward question: “Which of my products are running low, and
did any of them appear in recent orders?”

Square is using Forge MCP and the Cloudflare MCP Framework to make storefront
capabilities available to AI agents through one MCP application. Forge keeps the
integration aligned with Square's API specs. The framework connects its tools to
seller identity, delegated Square authorization, durable state, and events.

The result is not a copy of every Square endpoint. It is a storefront interface
organized around the questions sellers ask and the actions they authorize.

> **Also in this series:** Read the
> [Forge MCP announcement](./02-announcing-forge-mcp.md) and the
> [Cloudflare MCP Framework announcement](./01-announcing-cloudflare-mcp.md).

## Start with the seller's question

A seller might ask an agent:

- Which products are running low?
- Did any of them appear in recent orders?
- Is this variation available at a particular location?
- What changed since I last checked?

Square exposes storefront-oriented tools for answering those questions, rather
than asking an agent to navigate the entire API surface:

```text
search_products
check_inventory
list_orders
```

The agent can combine the tools into a useful answer while every call still maps
to a documented Square operation and its OAuth requirements. A write remains a
separate decision: changing inventory or acting on an order can require explicit
seller confirmation.

This distinction lets the application be helpful without giving an agent broad,
implicit authority over a merchant's business.

## Keep the storefront interface aligned

Square maintains API specs for the services behind the storefront. Forge MCP
registers those sources as one project, checks them, and creates the integration
boundary from the operation schemas, HTTP mappings, authentication requirements,
and relevant event definitions they contain.

Square keeps its product choices in application code. Handwritten TypeScript
selects the operations to expose, gives them seller-facing names, maps connected
Square accounts, and normalizes incoming Square events. Regeneration can replace
the generated integration without overwriting that policy.

When an API changes, `forge diff` shows the effect on the storefront interface.
Reviewers can see a renamed tool, changed input, or new OAuth requirement before
it reaches sellers.

Before deployment, Square verifies the generated integration against a
deterministic mock of the Square API. `forge mcp verify` discovers and calls a
tool through the running MCP server, reaches the mock API over HTTP, and checks
the structured result. Stable test data makes the verification repeatable
without shortening the path that will execute in production.

## Connect every request to the right seller

An MCP request crosses two authorization boundaries. The client's MCP token
identifies the principal calling the storefront application. A separate Square
credential grants access to one seller's Square account.

![MCP clients call @cloudflare/mcp, which separately authenticates to your API across two trust boundaries.](./assets/01-announcing-cloudflare-mcp/request-path.svg?v=20261204-1)

For each tool call, the application authenticates the MCP principal, authorizes
the tool, resolves the connected seller and Square grant, and authenticates the
request to Square. The MCP token is never forwarded to Square or treated as a
Square credential.

That separation matters when a connection is renewed, revoked, or granted new
scopes. If `check_inventory` requires access the connected account does not
have, the application can ask the seller to reconnect instead of silently
broadening its authority. Even a read-only stock check runs through the seller's
explicit Square connection—not a credential embedded in a prompt or shared
across merchants.

## Respond when the storefront changes

The useful moment for an agent may begin with an event rather than a question. A
new order can indicate that a popular variation is running low before the seller
thinks to check it.

Square sends order and inventory notifications to the application through
webhooks. The application verifies the Square signature, rejects replays,
normalizes the payload, and persists the occurrence before making it available
to authorized MCP subscribers:

```text
Square webhook
  -> verify signature and reject replays
  -> normalize and persist the occurrence
  -> authorize MCP subscribers
  -> signed callback or cursor-based pull
```

The event provides timely context; it does not bypass the normal tool path. An
order event can prompt the agent to check current orders and inventory. Any
follow-up action still uses the connected seller account and the same
authorization and confirmation policy as a seller-initiated request.

`@cloudflare/mcp` supplies subscriptions, durable delivery, retries, replay,
signed callbacks, and cursor-based pull. Square owns the Square-specific
verification and the mapping into its storefront event model.

## Run the complete path on Workers

Square runs the storefront MCP application on Cloudflare Workers. Framework
bindings connect it to durable storage, secrets, scheduled recovery, logs, and
traces without putting infrastructure credentials in application code.

That infrastructure keeps seller grants and event occurrences outside an
individual Worker isolate and allows interrupted webhook processing to resume.
The deployment plan also identifies the exact MCP build whose end-to-end
verification passed before production resources change.

The application remains portable: its storefront tools, seller policy, Square
OAuth mapping, and webhook normalization use the framework's platform-neutral
interfaces. Workers provides the ready-to-use adapter Square chose to run them.

## From storefront APIs to seller workflows

Together, Forge MCP and the Cloudflare MCP Framework let Square turn API
contracts it already operates into an interface centered on seller work. An
agent can answer questions using current business data, respond when orders or
inventory change, and act only through the Square account the seller connected.

Read how [Forge MCP takes an integration from API specs through verification and
deployment](./02-announcing-forge-mcp.md), or explore the
[`@cloudflare/mcp` application model](./01-announcing-cloudflare-mcp.md) behind
the storefront server.
