<!-- Mock announcement draft. Product name, commands, formats, availability, and claims require approval. -->

# Turn OpenAPI into MCP integrations with Forge MCP

> **Related announcements:** Read how
> [`@cloudflare/mcp` provides the application lifecycle](./01-announcing-cloudflare-mcp.md),
> then see
> [how Square uses Forge MCP for agent-ready storefronts](./03-square-customer-proof.md).

Teams rarely start an MCP project with a blank page. They already have API
specs that describe operations, schemas, authentication, and sometimes events.
The difficult part is turning that material into a coherent interface for
agents—and keeping it current as the APIs change.

Today we are introducing Forge MCP. It brings OpenAPI and other API specs into
one project, checks them before generation, creates the MCP integration, and
shows how a source change affects the tools agents use.

[Square uses Forge MCP](./03-square-customer-proof.md) to keep storefront tools
aligned with its catalog, inventory, and orders APIs while retaining seller
policy and Square-specific behavior in application code.

![Forge accepts OpenAPI, GraphQL, AsyncAPI, and OpenRPC; then parses, lints, versions, generates, and deploys MCP, CLI, and documentation products.](./assets/01-announcing-cloudflare-mcp/forge-flow-v4.gif)

## One project for the complete API surface

A product can span several OpenAPI files, a GraphQL schema, event definitions
in AsyncAPI, and RPC methods in OpenRPC. Forge registers those sources as one
project:

```sh
forge init
forge source add \
  specs/catalog.openapi.yml \
  specs/orders.openapi.yml \
  specs/inventory.openapi.yml \
  specs/orders.asyncapi.yml \
  specs/storefront.graphql
```

`forge inspect` then shows the operations, events, methods, and fields Forge can
work with before a product is generated. It also reports overlaps or unresolved
references across the portfolio.

OpenAPI is the clearest starting point because it usually carries the HTTP
operation, schemas, and security requirements needed for a tool. Other formats
contribute what they describe reliably. Forge does not guess when a spec is
silent about authorization, event semantics, or application policy.

## Check the inputs before generating from them

Generation should not hide problems in an API spec. `forge lint` checks each
source in its own format and reports issues that affect the resulting products:

```sh
forge lint
```

Some findings have safe mechanical fixes. `forge lint --fix` applies only those
changes and prints the source diff. Decisions such as how an operation should
be described, whether it belongs in the agent surface, or which authorization
policy applies remain with the team.

This matters for MCP because a technically valid endpoint is not automatically
a useful tool. Before generation, a team can resolve ambiguous names, invalid
schemas, missing security information, and event references that cannot be
followed.

## Create the MCP product, not a generated application

The MCP workflow starts with two commands:

```sh
forge mcp init
forge mcp serve --inspect
```

Initialization adds a small MCP product configuration and generates the
integration boundary: tool schemas and mappings, TypeScript types, relevant
security requirements, and event metadata available from the registered API
specs. The generated directory remains replaceable.

Application behavior stays outside that directory. Tool selection and naming,
seller or tenant policy, OAuth account mapping, webhook normalization, and
handwritten operations remain ordinary TypeScript. Forge carries forward the
information present in the specs; it does not claim that every application
decision can be inferred from them.

`forge mcp serve --inspect` runs the local application and opens the official
MCP Inspector. A developer can inspect schemas, trace a tool back to its source
operation, preview the outbound request, and call it against local fixtures.

## The runtime remains a separate choice

Forge MCP integrates directly with [`@cloudflare/mcp`](./01-announcing-cloudflare-mcp.md),
which supplies the official SDK lifecycle, authentication, grants, durable
state, events, and deployment adapters. Forge generates the smallest useful
integration; the framework owns the repeated application machinery.

That is the first-party path, not a required runtime. The generated contracts
are portable data and TypeScript declarations. Another runtime can consume the
same format, and handwritten `@cloudflare/mcp` applications do not need Forge.

This boundary also keeps regeneration predictable: Forge replaces its own
generated directory and does not merge code into authentication, event
handling, or deployment files.

## One API change, visible across every product

The same API specs can support an MCP integration, a CLI, and documentation.
Each product has its own configuration, but they share the source operation and
its schemas.

For example, adding an optional `waterproof` filter to product search can affect
all three surfaces. `forge diff` reports the consequence rather than showing
only a raw file diff:

```text
catalog.searchProducts changed

API    Added optional `waterproof` filter
CLI    Adds `--waterproof`
MCP    Adds `waterproof` to `search_products`
```

API compatibility and MCP compatibility are not identical. A new OAuth scope,
tool rename, annotation change, or narrower schema can affect an agent even
when existing HTTP clients continue to work. Forge reports those product-level
changes separately so teams can review them under the appropriate policy.

Generated changes are intended to be committed. CI can rerun Forge with the
locked version and verify that the repository contains the current result.

## Run the same API through a CLI

Forge is not limited to MCP. A team can initialize a CLI from the same project
and pass arguments after `--`:

```sh
forge cli init
forge cli run -- products search --waterproof
```

The brief CLI workflow makes the shared product model visible: source parsing,
lint findings, authentication information, and versioned API changes do not
need to be rebuilt independently for every interface.

## Deploy when the integration is ready

`forge mcp deploy` prepares the validated MCP application for its selected
deployment adapter. On Cloudflare, it composes with the Workers tooling and the
`@cloudflare/mcp/workers` adapter rather than recreating deployment primitives.

The command reports the account, application name, access mode, endpoint, and
the validated build before making external changes. Deployment is a separate
step from generation, and Workers remains an explicit platform choice.

Forge MCP gives API teams a practical loop:

```text
inspect -> lint -> initialize -> run -> diff -> deploy
```

The API specs continue to describe the APIs. Forge keeps the products built
from them understandable and reviewable. Read the
[Square customer story](./03-square-customer-proof.md) to see that workflow
applied to catalog, inventory, orders, seller authorization, and events.
