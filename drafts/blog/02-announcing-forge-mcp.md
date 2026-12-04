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
shows how a source change affects the tools agents use. It also runs generated
targets end to end before they are deployed.

[Square uses Forge MCP](./03-square-customer-proof.md) to keep storefront tools
aligned with its catalog, inventory, and orders APIs while retaining seller
policy and Square-specific behavior in application code.

![Forge accepts OpenAPI, GraphQL, AsyncAPI, and OpenRPC; then parses, lints, versions, generates, verifies, and deploys MCP, CLI, and documentation products.](./assets/01-announcing-cloudflare-mcp/forge-flow-v5.gif)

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

## Verify the target, not only the generated files

Forge verifies each initialized product through the interface its users will
actually invoke. The upstream can be a deterministic mock API, but the target
execution path is real.

For a CLI, Forge runs a representative generated command, sends its HTTP
request to the mock API, and validates the response against the generated
output schema:

```sh
forge cli verify -- catalog search --query t-shirt --limit 2
```

For MCP, Forge uses the official Inspector to discover the tools and call one
of them. The call crosses the MCP transport, executes the tool, reaches the mock
API over HTTP, and returns a structured result:

```sh
forge mcp verify
```

```text
MCP Inspector -> MCP server -> tool -> mock API -> structured result
```

This catches failures that artifact validation cannot: incorrect argument
serialization, a bad URL or method, missing authentication mapping, response
decoding errors, and output-schema mismatches. The verification result belongs
to the exact generated build and is carried into the deployment plan.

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

For example, adding an optional `location_id` filter to product search can affect
all three surfaces. `forge diff` reports the consequence rather than showing
only a raw file diff:

```text
catalog.searchProducts changed

API    Added optional `location_id` filter
CLI    Adds `--location-id`
MCP    Adds `location_id` to `search_products`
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
forge cli run -- products search --location-id L_MAIN
forge cli verify -- products search --location-id L_MAIN
```

The brief CLI workflow makes the shared product model visible: source parsing,
lint findings, authentication information, and versioned API changes do not
need to be rebuilt independently for every interface. Verification remains a
separate, visible command even when the generated build is cached.

## Deploy the MCP application

Deployment is a separate, visible phase of the Forge workflow—not a side effect
of generation:

```sh
forge mcp deploy
```

![Forge validates the MCP build and its end-to-end verification, shows the Cloudflare deployment plan for confirmation, applies the Worker and its bindings, and verifies the resulting endpoint.](./assets/02-announcing-forge-mcp/deploy-flow-v2.svg)

On Cloudflare, Forge uses the selected account profile and composes with the
existing Workers deployment tooling and `@cloudflare/mcp/workers` adapter. The
plan shows the Worker name, hostname, access mode, required bindings, and exact
validated and end-to-end-verified build before asking for confirmation. No
external resources change during initialization or generation.

After confirmation, Forge creates or updates the required bindings, uploads the
Worker, attaches its route and access configuration, then reports the endpoint
and verifies that the deployment is healthy. The result remains recognizable
as a Workers project; Forge coordinates the application workflow rather than
replacing Cloudflare's deployment primitives.

Workers is an explicit platform choice. Other deployment adapters can implement
the same validate, plan, confirm, apply, and verify lifecycle for their own
infrastructure.

The API specs continue to describe the APIs. Forge keeps the products built
from them understandable and reviewable. Read the
[Square customer story](./03-square-customer-proof.md) to see that workflow
applied to catalog, inventory, orders, seller authorization, and events.
