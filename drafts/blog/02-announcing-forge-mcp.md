<!-- Mock announcement draft. Product name, commands, formats, availability, and claims require approval. -->

# Turn OpenAPI into MCP integrations with Forge MCP

Teams rarely start an MCP project with a blank page. They already have API specs
that describe operations, schemas, authentication, and events. The challenge is
turning those contracts into a coherent interface for agents, keeping it aligned
as the APIs change, and proving it works before deployment.

Today we are introducing Forge MCP. It brings API specs into one project, checks
them, creates the MCP integration, shows how source changes affect the tools
agents use, and verifies the real execution path before deploying it.

[Square uses Forge MCP](./03-square-customer-proof.md) to keep storefront tools
aligned with its catalog, inventory, and orders APIs while retaining seller
policy and Square-specific behavior in application code.

> **Also in this series:** Read how
> [`@cloudflare/mcp` provides the application lifecycle](./01-announcing-cloudflare-mcp.md),
> then see
> [how Square uses both products for agent-ready storefronts](./03-square-customer-proof.md).

![Forge accepts OpenAPI, GraphQL, AsyncAPI, and OpenRPC; then parses, lints, versions, generates, verifies, and deploys MCP, CLI, and documentation products.](./assets/01-announcing-cloudflare-mcp/forge-flow-v5.gif)

## Bring the API surface into one project

A product can span several OpenAPI files, a GraphQL schema, event definitions in
AsyncAPI, and RPC methods in OpenRPC. Forge registers those sources together:

```sh
forge init
forge source add \
  specs/catalog.openapi.yml \
  specs/orders.openapi.yml \
  specs/inventory.openapi.yml \
  specs/orders.asyncapi.yml \
  specs/storefront.graphql
```

`forge inspect` shows the operations, events, methods, and fields available
before anything is generated. `forge lint` checks each source in its own format
and reports problems that would weaken the resulting product, such as ambiguous
names, invalid schemas, missing security information, or unresolved event
references.

```sh
forge inspect
forge lint
```

When a finding has a safe mechanical correction, `forge lint --fix` applies it
and prints the source diff. Product decisions—what belongs in the agent surface,
how an operation should be described, or which authorization policy applies—stay
with the team.

OpenAPI is the most familiar starting point, but other formats can contribute
the capabilities they describe. Event definitions and platform deployment hints
can travel with the integration without coupling its application model to one
ingress system.

## Shape the MCP integration in TypeScript

The MCP workflow starts locally:

```sh
forge mcp init
forge mcp serve --inspect
```

Initialization creates a small product configuration and a replaceable generated
boundary containing tool schemas and mappings, TypeScript types, relevant
security requirements, and available event metadata.

Application behavior stays outside that directory. Teams use ordinary
TypeScript to choose and name tools, map OAuth accounts, define tenant policy,
normalize events, and add handwritten workflows. Regeneration updates the
integration without overwriting those decisions.

`forge mcp serve --inspect` starts the local application and opens the official
MCP Inspector. A developer can inspect schemas, trace a tool to its source
operation, preview its outbound request, and call it against local fixtures.

Forge integrates directly with
[`@cloudflare/mcp`](./01-announcing-cloudflare-mcp.md), which provides the
application lifecycle and deployment adapters. That is the first-party path,
not a required runtime: the generated contracts are portable, and handwritten
framework applications do not need Forge.

## Verify the path an agent will use

Generated files can look correct while the running integration is broken. Forge
therefore verifies the target through the interface its users will invoke:

```sh
forge mcp verify
```

```text
MCP Inspector -> MCP server -> tool -> mock API -> structured result
```

The upstream can be a deterministic mock, but the execution path is real. The
official Inspector discovers a tool and calls it through the MCP transport. The
server executes the tool, reaches the mock API over HTTP, and validates the
structured response.

This catches problems that artifact validation cannot: incorrect argument
serialization, a bad URL or method, missing authentication mapping, response
decoding errors, and output-schema mismatches. The result is attached to the
exact generated build used by the deployment plan.

## Review API changes as product changes

Adding an optional `location_id` filter to product search changes more than an
OpenAPI file. `forge diff` reports its effect on the interface agents use:

```text
catalog.searchProducts changed

API    Added optional `location_id` filter
MCP    Adds `location_id` to `search_products`
```

API compatibility and MCP compatibility are not always identical. A new OAuth
scope, tool rename, annotation change, or narrower schema can affect an agent
even when existing HTTP clients continue to work. Forge reports those changes
separately so reviewers can apply the right policy to each product.

Generated changes are committed alongside application changes. CI can rerun the
locked Forge version and confirm that the repository contains the reviewed
result.

## Deploy the verified application

Deployment is a visible stage of the workflow, not a side effect of generation:

```sh
forge mcp deploy
```

![Forge validates the MCP build and its end-to-end verification, shows the Cloudflare deployment plan for confirmation, applies the Worker and its bindings, and verifies the resulting endpoint.](./assets/02-announcing-forge-mcp/deploy-flow-v2.svg)

On Cloudflare, the plan identifies the Worker, hostname, access mode, required
bindings, and exact verified build before asking for confirmation. Forge then
composes with the existing Workers deployment tooling and the
`@cloudflare/mcp/workers` adapter. Initialization and generation do not change
external resources.

After deployment, Forge checks the resulting endpoint and reports its health.
Other platform adapters can implement the same validate, plan, confirm, apply,
and verify lifecycle for their own infrastructure.

The API specs continue to describe the APIs. Forge makes the MCP product built
from them inspectable, customizable, reviewable, verified, and deployable. Read
the [Square customer story](./03-square-customer-proof.md) to see that workflow
applied to catalog, inventory, orders, seller authorization, and events.
