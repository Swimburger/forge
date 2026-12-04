<!-- Mock announcement draft. Product name, package name, APIs, availability, and claims require approval. -->

# Build complete MCP applications with the Cloudflare MCP Framework

![An MCP application framework connects agents to tools, authentication, events, and upstream APIs while keeping its infrastructure replaceable.](./assets/01-announcing-cloudflare-mcp/hero.svg?v=20261204-1)

> **Related announcements:** See how
> [Forge turns OpenAPI into MCP integrations](./02-announcing-forge-mcp.md),
> then read
> [how Square uses both products to bring storefronts to AI agents](./03-square-customer-proof.md).

The official Model Context Protocol SDK gives developers the protocol primitives
to expose tools, resources, and prompts. A useful MCP server needs more than a
protocol handler. It needs to authenticate the client, authorize each action,
resolve credentials for upstream services, retain grants and subscriptions,
process asynchronous work, deliver events, retry failures, and explain what
happened when something goes wrong.

Today we are announcing `@cloudflare/mcp`, an application framework for building
those servers in TypeScript.

The framework builds on the official MCP SDK. It does not replace or hide it.
It supplies the application lifecycle and infrastructure contracts around the
SDK, with a complete adapter for Cloudflare Workers and a portable core designed
for Web Standard runtimes.

[Square is using Forge MCP and `@cloudflare/mcp`](./03-square-customer-proof.md)
to bring catalog, inventory, and order workflows to AI agents. Its storefront
application connects MCP identity to delegated seller authorization, Square's
APIs, and durable order and inventory events.

## Tools are the beginning of an MCP application

A small MCP server can register a function and return a result. A production
server usually sits between three systems with different identities and
lifecycles:

![MCP clients call @cloudflare/mcp, which separately authenticates to your API across two trust boundaries.](./assets/01-announcing-cloudflare-mcp/request-path.svg?v=20261204-1)

Consider Square's storefront MCP server. The agent presents an MCP access token.
The seller has separately connected and authorized a Square account. A tool call
must authenticate the agent, determine which seller and tenant it represents,
authorize the requested operation, find that seller's Square grant, retrieve the
corresponding credential, and authenticate the request to Square.

The MCP token is not the upstream credential. Treating it as one creates a
confused-deputy problem and makes revocation, scope changes, and account
switching difficult to reason about.

`@cloudflare/mcp` models these steps separately:

![The framework authentication pipeline separates client authentication, tool authorization, confirmation, grant resolution, and upstream request authentication.](./assets/01-announcing-cloudflare-mcp/auth-pipeline.svg?v=20261204-1)

Each stage has a typed contract. Applications provide their business policy;
the framework provides the lifecycle, failure types, and durable records. An
insufficient MCP scope, a missing upstream grant, a required confirmation, and
an expired upstream credential are different outcomes, not one generic
authorization error.

## Define tools by hand or load them from a document

Tools can be defined directly in ordinary TypeScript:

```ts
import { composeTools, defineTool } from '@cloudflare/mcp';

const checkInventory = defineTool({
  id: 'inventory.check',
  name: 'check_inventory',
  description: 'Check stock for a catalog variation at a Square location.',
  inputSchema: inventoryInputSchema,
  async execute(input, context) {
    return checkSquareInventory(input, context);
  },
});

export const tools = composeTools([checkInventory]).build();
```

Applications can also load a versioned JSON tool document emitted by a
compatible generator. The document carries schemas and execution metadata. The
framework owns its validation and execution semantics; the producer does not
ship a private runtime inside every generated directory.

Loaded and handwritten tools use the same composition API. A developer can
remove an internal operation, rename a generated tool, intercept a request,
replace one implementation, or add a handwritten tool without editing generated
files:

```ts
const tools = composeTools(generated)
  .remove('inventory.internalOperation')
  .rename('inventory.batchChange', 'adjust_inventory')
  .intercept('inventory.batchChange', {
    request: attachIdempotencyKey,
    result: redactInventoryResult,
  })
  .add(previewAdjustment)
  .build();
```

Stable application IDs keep those choices attached to the intended operation
when a tool document is regenerated. MCP-visible names remain a separate public
contract. Square can regenerate integrations as its APIs change while keeping
storefront-facing tool names and application policy in handwritten TypeScript.

## Connect OpenAPI to MCP with Forge MCP

[Forge MCP](./02-announcing-forge-mcp.md) connects OpenAPI and other API specs to
`@cloudflare/mcp`. It keeps the MCP integration aligned as those APIs evolve,
while the framework runs the resulting application.

Starting from specs a team already maintains, Forge can shape the tools agents
call and carry forward useful context about authentication, webhooks, and
events. Teams can regenerate the integration when an API changes, review the
result, and keep their application-specific policy and customization in normal
TypeScript.

Square uses that workflow to keep storefront tools aligned with its catalog,
inventory, and orders APIs without generating the surrounding MCP application.

OpenAPI is the most familiar starting point, but it is not the limit. Other
supported formats can contribute parts of the integration when they describe
capabilities OpenAPI does not.

![Forge brings OpenAPI, GraphQL, AsyncAPI, and OpenRPC through parsing, linting, versioning, generation, end-to-end verification, and deployment to produce MCP integrations, CLIs, and documentation.](./assets/01-announcing-cloudflare-mcp/forge-flow-v5.gif)

Read the [full Forge MCP announcement](./02-announcing-forge-mcp.md) for the
complete workflow and support for formats beyond OpenAPI.

Generation is followed by target verification. Forge runs a representative
call through the generated MCP server or CLI and a deterministic mock API,
validating the request mapping and structured response before the application
is deployed. The explicit `forge mcp verify` and `forge cli verify` commands test
the target's execution path, not only its generated files.

## Events need durable state

MCP applications are not stateless just because a Streamable HTTP request can
be handled without a session. Grants, confirmations, subscriptions,
occurrences, delivery attempts, and deduplication records live longer than a
request or runtime isolate.

MCP Events makes that distinction especially important. Square notifies the
storefront application about orders and inventory changes through webhooks.
Those payloads are not ready to deliver to MCP subscribers as-is. The
application must verify Square's signature, prevent replays, normalize the
payload, persist an occurrence, find authorized subscriptions, and deliver a
signed callback. It must also survive duplicate queue messages and a process
stopping between a database commit and queue publication.

The framework implements that lifecycle around application-owned verification
and normalization:

![An upstream webhook is verified and normalized, committed as occurrence and outbox records, published through a queue, and delivered to authorized MCP subscribers.](./assets/01-announcing-cloudflare-mcp/events-pipeline-v4.svg)

The transactional outbox matters. Persisting the occurrence and intending to
publish work happen in one transaction. A scheduled recovery pass republishes
outbox records that were not marked as dispatched. Consumers claim deliveries
idempotently because duplicate publication is expected.

Callback delivery also has a security boundary. The default policy requires
HTTPS, verifies callback ownership, restricts redirects, rejects forbidden
destinations, signs requests using Standard Webhooks, and records every
attempt. An application publishes a normalized occurrence once. The framework
makes it available through signed webhook delivery and cursor-based pull, so
application code does not implement or choose between two delivery systems.

## Portable by design. Ready for Workers.

`@cloudflare/mcp` separates the application from its infrastructure. The
portable package uses Web Standard APIs and defines explicit interfaces for
storage, queues, secrets, scheduling, HTTP, and observability. Applications can
self-host those interfaces, and other cloud providers can publish adapter
packages without forking the framework.

The Cloudflare implementation is an opt-in subpath:

```ts
import { createMcpApplication } from '@cloudflare/mcp';
import { createWorkersAdapters, createWorkersEntrypoints } from '@cloudflare/mcp/workers';
```

On Workers, that adapter supplies the infrastructure behind the same
application model:

![The MCP Framework on Workers connects through bindings to D1, Queues, secrets, scheduled handlers, logs, traces, and the Workers runtime.](./assets/01-announcing-cloudflare-mcp/workers-topology-v3.svg)

Bindings give the Worker direct access to D1, Queues, secrets, scheduled
handlers, logs, and traces. The application does not need database passwords or
Cloudflare API tokens to reach those services. D1 persists framework state,
Queues move delivery work outside the request path, and a scheduled handler
recovers pending outbox records. Square uses this topology to keep seller grants,
storefront events, and delivery work outside individual Worker isolates.

Portability does not erase platform differences. Each adapter must document
its transaction, retry, consistency, credential, and observability guarantees.
Moving an application to another host replaces the entrypoint, adapter, and
deployment configuration—not its tools, authentication policy, grants, or
event model.

## The official SDK remains available

`createMcpApplication` constructs an official `McpServer`, registers composed
tools, and then gives the application a configuration hook:

```ts
const application = createMcpApplication({
  tools,
  configureServer(server, context) {
    server.registerResource(/* ... */);
    server.registerPrompt(/* ... */);
    registerExperimentalCapability(server, context);
  },
});
```

Resources, prompts, and experimental SDK capabilities do not need framework
wrappers. Transport lifecycle remains the host adapter's responsibility. The
Workers default is stateless Streamable HTTP; applications that require
sessions must select a durable session repository instead of depending on
isolate memory.

## Build the application behind the MCP server

`@cloudflare/mcp` handles the application lifecycle around the official
protocol handler. The application keeps ownership of tool composition,
authorization policy, upstream delegation, and event normalization. The
framework supplies the repeated machinery for grants, confirmations, durable
state, delivery, and host integration.

The initializer creates a portable application with deterministic local
adapters. Its verification path can execute tools against a mock upstream API
before any infrastructure exists. `--platform workers` adds the Worker
entrypoint, D1 migrations, Queue bindings, scheduled recovery, and
observability configuration. Initialization stays local; a separate
provisioning command reports and performs external resource changes. Changing
hosts replaces the adapter and deployment files rather than the application
core.

Next, see how [Forge MCP turns OpenAPI and other API specs into this application
model](./02-announcing-forge-mcp.md), then read the
[Square customer story](./03-square-customer-proof.md) to see delegated seller
authorization, storefront tool calls, and order events working together.
