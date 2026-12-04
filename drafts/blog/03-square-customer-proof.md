> [!IMPORTANT]
> **Fictional customer story for internal review.** Square has not approved this
> copy or the claims in it. Do not publish, attribute, quote, or circulate it as
> a customer announcement without review and written approval from Square and
> the appropriate Cloudflare teams.

> **Related announcements:** Learn how
> [Forge MCP turns OpenAPI into MCP integrations](./02-announcing-forge-mcp.md)
> and how
> [`@cloudflare/mcp` provides the application lifecycle](./01-announcing-cloudflare-mcp.md)
> used by Square.

# How Square uses Forge MCP to bring storefronts to AI agents

Square's APIs give sellers access to the systems that run a storefront:
catalog, inventory, orders, customers, and payments. Square is using Forge MCP
and the Cloudflare MCP Framework to make those capabilities available to AI agents through
one MCP application.

Forge keeps the integration aligned with Square's API specs. The MCP framework
connects its tools to seller identity, delegated Square authorization, durable
state, and events. Square runs the application on Cloudflare Workers, with D1,
Queues, secrets, schedules, logs, and traces supplied through bindings.

The result is not a copy of every Square endpoint. It is a storefront surface
organized around the questions sellers ask and the actions they authorize.

## Start with the seller's question

A seller might ask:

- Which products are running low?
- Did any of them appear in recent orders?
- Is a particular variation available at this location?
- What changed since I last checked?

Answering those questions requires current catalog, inventory, and order data.
It also requires clear boundaries: which Square account is connected, which
tools the MCP client may call, and which actions need the seller's confirmation.

Square exposes a small set of storefront-oriented tools rather than asking an
agent to navigate its entire API surface:

```text
search_products
check_inventory
list_orders
```

The agent can combine those tools into a useful answer while each call still
maps to a documented Square operation and its OAuth requirements.

## Build the integration from Square's API specs

Square already maintains API specs for the services behind the storefront.
Forge MCP registers those sources as one project, checks them, and creates the
MCP integration from the information they contain: operation schemas, HTTP
mappings, authentication requirements, and relevant event definitions.

Square keeps product decisions outside the generated directory. Handwritten
TypeScript selects the operations to expose, gives them seller-facing names,
adds Square OAuth account mapping, and normalizes Square webhooks. Regeneration
can replace the generated integration without overwriting that policy.

When an API changes, `forge diff` reports both the source change and its effect
on the storefront tools. Reviewers can see a renamed tool, changed schema, or
new OAuth requirement before the integration is deployed.

Square also verifies each generated target against a deterministic mock of the
Square API. `forge cli verify` executes a real generated command and validates
the HTTP response. `forge mcp verify` uses the official Inspector to discover a
tool, call it through the MCP server, reach the mock API, and validate the
structured result. The mock keeps test data stable without shortening the
execution path.

This is the same practical workflow described in the
[Forge MCP announcement](./02-announcing-forge-mcp.md): inspect, lint,
initialize, run, diff, and deploy.

## Keep MCP identity and Square access separate

An MCP request crosses two authorization boundaries. The client's MCP token
identifies the principal calling the storefront application. A separate Square
credential grants access to one seller's Square account.

![MCP clients call @cloudflare/mcp, which separately authenticates to your API across two trust boundaries.](./assets/01-announcing-cloudflare-mcp/request-path.svg?v=20261204-1)

For every tool call, the application authenticates the MCP principal,
authorizes the tool, resolves the connected seller and Square grant, retrieves
the corresponding credential, and authenticates the request to Square. An MCP
token is never forwarded to Square or treated as a Square credential.

The durable grant can be renewed, revoked, or given different scopes without
changing the MCP client's identity. If `check_inventory` needs a scope the
connected account does not have, the application returns a reauthorization
outcome instead of silently broadening access.

This distinction applies even to a read-only question. When an agent checks a
T-shirt's stock, it does so through that seller's connection—not through a
credential embedded in a prompt, checked into code, or shared across merchants.

## Let Square events start the conversation

A new order or inventory change can tell the seller what needs attention before
they ask. Square sends those notifications to the application through
webhooks.

A Square webhook is an input to the storefront application. Before it becomes
an MCP event, the application verifies the Square signature, rejects replays,
normalizes the payload, and persists the occurrence. The framework then handles
the durable publication and delivery lifecycle:

![A Square webhook is verified and normalized, committed as occurrence and outbox records, published through a queue, and delivered to authorized MCP subscribers.](./assets/01-announcing-cloudflare-mcp/events-pipeline-v4.svg)

Square owns the provider-specific parts: signature verification and the mapping
from fields such as merchant ID, event type, timestamp, and payload into the
application's event model. `@cloudflare/mcp` owns subscriptions, the outbox,
queue delivery, authorization checks, retries, signed callbacks, and cursor
pull.

An event provides context; it does not bypass the normal tool path. An order
event can wake the agent to report that a popular variation may be running low.
The agent then calls the authorized inventory and order tools to retrieve the
current state. A later inventory adjustment remains a separate write decision
and can require seller confirmation.

## Run the durable workflow on Workers

Square runs the storefront MCP application on Cloudflare Workers. The request
handler is only one part of that deployment: seller grants and occurrences need
durable storage, event delivery needs a queue, pending outbox work needs
scheduled recovery, and the complete path needs logs and traces.

![The MCP Framework on Workers connects through bindings to D1, Queues, secrets, scheduled handlers, logs, traces, and the Workers runtime.](./assets/01-announcing-cloudflare-mcp/workers-topology-v3.svg)

The `@cloudflare/mcp/workers` adapter connects the framework to those services
through bindings. The application does not carry database passwords or
Cloudflare API tokens to use D1 and Queues. A webhook can persist an occurrence
and return while queue consumers deliver it independently; scheduled recovery
republishes outbox work left pending after an interrupted publication. The
deployment plan identifies the exact MCP build whose end-to-end verification
passed before production resources are changed.

Square's tools, seller policy, OAuth mapping, and webhook normalization do not
depend on Workers. They use the framework's portable interfaces. Another host
could supply SQL, a broker, a scheduler, a credential vault, and observability
adapters with the required transaction and retry behavior.

## Keep each layer responsible for one kind of change

The separation gives Square four clear ownership boundaries:

- **Square application code** chooses the storefront tools, maps seller
  accounts, defines authorization policy, and normalizes Square events.
- **Forge MCP** parses and checks the API specs, generates the integration, and
  reports product-level changes.
- **`@cloudflare/mcp`** handles the official SDK lifecycle, grants,
  confirmations, subscriptions, and durable event delivery.
- **The Workers adapter** supplies the entrypoints and Cloudflare service
  bindings used by the deployment.

Square can evolve an API by regenerating its integration, change seller policy
in handwritten application code, and update runtime behavior through the
framework dependency. Those changes remain separate in code review.

## From storefront APIs to seller workflows

Forge MCP and `@cloudflare/mcp` let Square build on the API contracts it already
operates without reducing the customer experience to a generated list of
endpoints. Sellers get an agent that can answer questions using current
business data, respond to order and inventory events, and act through the
Square account they explicitly connected.

Read the [Forge MCP announcement](./02-announcing-forge-mcp.md) for the complete
spec-to-product workflow, or the
[`@cloudflare/mcp` announcement](./01-announcing-cloudflare-mcp.md) for the
application model behind Square's storefront server.
