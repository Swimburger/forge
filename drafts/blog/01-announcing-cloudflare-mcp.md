<!-- Mock announcement draft. Product name, package name, APIs, availability, and claims require approval. -->

# Build complete MCP applications with the Cloudflare MCP Framework

![An MCP application framework connects agents to tools, authentication, events, and upstream APIs while keeping its infrastructure replaceable.](./assets/01-announcing-cloudflare-mcp/hero.svg?v=20261204-1)

The official Model Context Protocol SDK provides the protocol primitives for
exposing tools, resources, and prompts. But the useful part of an MCP
application often begins after a tool is registered: authenticating the client,
connecting it to an upstream account, authorizing each action, retaining state,
and responding to events that arrive after the original request has ended.

Today we are announcing `@cloudflare/mcp`, an application framework for building
that layer in TypeScript. It builds on the official MCP SDK rather than replacing
or hiding it. The portable core uses Web Standard APIs, and an opt-in Workers
adapter supplies a complete Cloudflare deployment path.

[Square is using Forge MCP and `@cloudflare/mcp`](./03-square-customer-proof.md)
to connect storefront tools to seller identity, delegated Square authorization,
and order and inventory events.

> **Also in this series:** See how
> [Forge turns OpenAPI into MCP integrations](./02-announcing-forge-mcp.md),
> then read
> [how Square brings storefront workflows to AI agents](./03-square-customer-proof.md).

## An MCP server is part of an application

A small MCP server can register a function and return a result. A production
server usually sits between systems with different identities and lifecycles.

Consider Square's storefront MCP server. An agent presents an MCP access token,
while the seller has separately connected and authorized a Square account. A
tool call must authenticate the agent, identify the seller it represents,
authorize the operation, resolve that seller's Square grant, and authenticate
the request to Square.

![MCP clients call @cloudflare/mcp, which separately authenticates to your API across two trust boundaries.](./assets/01-announcing-cloudflare-mcp/request-path.svg?v=20261204-1)

The MCP token is not the credential for the upstream API. Keeping the two
relationships separate lets an application revoke a connection, request new
scopes, or switch accounts without changing the MCP client's identity.

`@cloudflare/mcp` provides typed lifecycle contracts for client authentication,
tool authorization, confirmation, upstream grants, and request authentication.
Applications supply their business policy; the framework provides consistent
outcomes and durable records around it.

## Compose the interface in application code

Tools can be defined directly in TypeScript or loaded from a versioned document:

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

Generated and handwritten tools use the same composition API. An application
can remove an internal operation, rename a generated tool, intercept a request,
replace an implementation, or add a handwritten workflow without editing
generated files.

[Forge MCP](./02-announcing-forge-mcp.md) creates compatible integration
documents from OpenAPI and other API specs. Teams can regenerate those documents
as an API evolves while keeping product choices and policy in ordinary
TypeScript.

![Forge brings OpenAPI, GraphQL, AsyncAPI, and OpenRPC through parsing, linting, versioning, generation, end-to-end verification, and deployment to produce MCP integrations, CLIs, and documentation.](./assets/01-announcing-cloudflare-mcp/forge-flow-v5.gif)

The framework does not require Forge. Applications can define every capability
by hand, and other generators can target the same documented format.

## Events continue after the request

Grants, confirmations, subscriptions, event occurrences, and delivery attempts
live longer than a request or runtime isolate. The framework gives them a
durable lifecycle.

For the Square storefront application, a webhook is verified, normalized, and
persisted before it is made available to authorized MCP subscribers. The same
model can accept events through a Cloudflare Queue, Kafka consumer, Pub/Sub
subscription, or custom adapter. How an event enters the application remains
separate from how MCP clients receive it.

![An upstream webhook is verified and normalized, committed as occurrence and outbox records, published through a queue, and delivered to authorized MCP subscribers.](./assets/01-announcing-cloudflare-mcp/events-pipeline-v4.svg)

Applications define provider-specific verification and normalization. The
framework handles subscriptions, deduplication, retries, authorization, and
delivery through signed webhooks or cursor-based pull. An application publishes
one normalized occurrence instead of implementing separate delivery systems.

## Portable by design. Ready for Workers.

`@cloudflare/mcp` separates application behavior from infrastructure through
interfaces for storage, asynchronous work, secrets, scheduling, HTTP, and
observability. Applications can self-host those interfaces, and other cloud
providers can publish their own adapters without forking the framework.

Cloudflare Workers is an explicit platform choice:

```ts
import { createMcpApplication } from '@cloudflare/mcp';
import {
  createWorkersAdapters,
  createWorkersEntrypoints,
} from '@cloudflare/mcp/workers';
```

![The MCP Framework on Workers connects through bindings to D1, Queues, secrets, scheduled handlers, logs, traces, and the Workers runtime.](./assets/01-announcing-cloudflare-mcp/workers-topology-v3.svg)

On Workers, bindings connect the framework to D1, Queues, secrets, scheduled
handlers, logs, and traces without putting infrastructure credentials in the
application. The same tool composition, authorization policy, grants, and event
model can run with another adapter on another host.

The official SDK remains available inside the application. Developers can
register resources, prompts, and experimental SDK capabilities directly on its
`McpServer`; the framework supplies the lifecycle around it rather than a new
protocol abstraction.

## Build the application behind the tools

The Cloudflare MCP Framework makes the parts surrounding an MCP server explicit:
the interface agents use, the accounts users connect, the policy applied to each
action, and the work that continues asynchronously.

Start with a portable application and deterministic local adapters. Add
`--platform workers` when the application should run on Cloudflare. Before
deployment, exercise its tools against a mock upstream API so the same execution
path that will run in production has already been tested.

Next, see the complete
[Forge MCP spec-to-deployment workflow](./02-announcing-forge-mcp.md), or read
the [Square customer story](./03-square-customer-proof.md) to see these pieces
working together for a storefront.
