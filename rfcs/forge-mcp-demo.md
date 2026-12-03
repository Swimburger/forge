# Forge MCP north-star demo

- **Status:** Draft
- **Authors:** TBD
- **Created:** 2026-12-03
- **Discussion:** TBD
- **Vision:** [Forge product vision](./forge-product-vision.md)
- **Related:** [Forge MCP generator and OpenAPI tool artifacts](./mcp-generator.md)
- **Related:** [Portable MCP application framework](./mcp-framework.md)

## Purpose

This document defines a conceptual Forge demonstration for developers, AI
builders, and business users.

The demo has two acts:

1. A developer uses Forge to turn several API descriptions into documentation,
   a CLI, and an MCP server, then deploys the MCP server to Cloudflare.
2. A business owner asks Claude to make the product ready for AI. Claude uses
   the same Forge workflow on the owner's behalf and connects itself to the
   deployed server.

The first act earns developer trust by showing an understandable product and
CLI. The second act shows that developers are not the only people who benefit:
AI agents can perform the development work for a business owner, project
manager, or vibe coder.

The demo is a product narrative, not an implementation commitment. Most
outputs may be static. Every simulated step must be presented as conceptual
rather than as a capability available in Forge today.

## Demo principles

### Show one system

The same project, configuration, and commands serve developers and agents. The
second act does not introduce a separate no-code product.

### Prefer outcomes to command count

Each command should reveal a distinct product idea: many inputs, a unified
model, automatic repair, multiple outputs, fast iteration, safe change, or
deployment. Commands that repeat an idea should be omitted from the narrated
path.

### Make the conceptual boundary clear

The multi-format parsing, lint results, generated CLI, generated MCP server,
cache behavior, inspector, and deployment can all be simulated for the first
demo. The terminal output and resulting experiences should be deterministic so
the story is reliable.

### Keep the project inspectable

Developers should be able to see the generated configuration and understand
which inputs and products Forge manages. The demo should feel ambitious without
looking magical or opaque.

## Act one: the developer

### 1. Initialize the Forge project

The developer starts in an existing product repository:

```sh
forge init
```

Forge creates the project configuration and explains what it added:

```text
Created forge.yml
```

The demo opens the small generated configuration so the audience can see that
Forge is project configuration, not a hidden hosted wizard.

The developer prints the top-level help:

```sh
forge --help
```

The abbreviated output establishes the broader product without demonstrating
every surface:

```text
Project
  forge init
  forge inspect
  forge lint
  forge watch
  forge diff

Sources
  forge source add <source...>

Products
  forge docs init      forge docs serve
  forge cli init       forge cli run
  forge mcp init       forge mcp serve       forge mcp deploy
```

Documentation is mentioned here and not demonstrated later. The rest of the
demo focuses on CLI generation briefly and MCP in depth.

### 2. Add a mixed API portfolio

The developer adds nine descriptions in one command:

```sh
forge source add \
  specs/catalog.openapi.yml \
  specs/orders.openapi.yml \
  specs/customers.openapi.yml \
  specs/inventory.openapi.yml \
  specs/support.openapi.yml \
  specs/orders.asyncapi.yml \
  specs/inventory.asyncapi.yml \
  specs/warehouse.openrpc.json \
  specs/storefront.graphql
```

Forge detects the format of every input and updates the project configuration:

```text
Added 9 API descriptions

5 OpenAPI
2 AsyncAPI
1 OpenRPC
1 GraphQL
```

The output is static for the demo. The point is that Forge is the product
system for a business's complete API portfolio, not a command that transforms
one OpenAPI file at a time.

The scripted terminal enters the complete command at once rather than typing
each argument by hand. Keeping every input visible makes the breadth of the
portfolio part of the demo instead of brushing over it behind a directory.

### 3. Inspect the unified product

```sh
forge inspect
```

Forge presents one inventory across the descriptions:

```text
Product: Example Store

Sources       9
Operations    186
Events         24
RPC methods    11
GraphQL fields 38

Products
  None configured

Run `forge lint` to validate the source portfolio.
```

`forge inspect` is valuable in the demo because it makes the common Forge
product model visible before anything is generated.

### 4. Lint and repair the sources

```sh
forge lint
```

The conceptual lint run reports a small number of credible problems across
formats: conflicting operation names, missing descriptions, an invalid example,
and an event schema that cannot be resolved.

Some findings include a quick fix:

```text
12 findings
  3 errors
  5 warnings
  4 suggestions

8 findings can be fixed automatically.
Run `forge lint --fix` to apply safe fixes.
```

The developer runs:

```sh
forge lint --fix
```

Forge applies the available fixes and leaves the findings that require product
judgment. The demo shows a concise diff for one repaired description.

This step establishes that Forge improves its inputs instead of blindly
generating from them.

### 5. Briefly generate and run the CLI

The developer initializes the CLI product and runs it:

```sh
forge cli init
forge cli run
```

Forge generates the CLI on the first run and immediately opens a representative
catalog command. The presenter exits and runs it again, producing one quick
cache message:

```text
Using cached CLI build 8f41c2a
```

This is a short proof that Forge can produce another complete product from the
same sources. The demo does not tour CLI functionality.

### 6. Initialize the MCP product

```sh
forge mcp init
```

Forge updates the project configuration, creates the MCP application, and
performs the first generation:

```text
Initialized Example Store MCP

32 tools
6 toolsets
4 resources
```

The MCP product intentionally exposes fewer tools than the total number of API
operations. Forge organizes the portfolio for agent use rather than copying
every operation into the agent's context.

### 7. Serve and inspect the MCP product

```sh
forge mcp serve --inspect
```

Forge starts the MCP server and opens an inspector alongside it. The developer
can:

- browse the selected tools and toolsets;
- inspect input and output schemas;
- see which source operation produced a tool;
- preview the outbound API request;
- call a product-search tool with fixture data.

This is the MCP equivalent of the CLI development loop. The inspector should
show provenance and configuration so the generation remains understandable.

### 8. Watch the complete product

The developer starts the continuous Forge development loop:

```sh
forge watch
```

Forge watches the project configuration and all nine source descriptions. When
one changes, it validates the affected source and regenerates every configured
product that depends on it.

```text
Watching forge.yml and 9 API descriptions

Products
  cli    ready
  mcp    ready
```

`forge watch` is global because a source change can affect every configured
product at the same time. A product-specific development command such as
`forge mcp serve` can watch and rebuild its own target automatically without
requiring a separate `forge mcp watch` concept.

### 9. Show one change across every product

While Forge is watching, the developer changes one source operation or its
overlay. Forge reports the affected products and regenerates them:

```text
Changed catalog.searchProducts

cli    regenerated
mcp    regenerated
```

The developer then asks for the semantic change report:

```sh
forge diff
```

Forge reports the effect across product surfaces:

```text
catalog.searchProducts changed

API    Added optional `waterproof` filter
CLI    Adds `--waterproof`
MCP    Adds `waterproof` to `search_products`

No breaking changes detected.
```

`forge watch` demonstrates the fast development loop. `forge diff` explains the
meaning of the change and supports review or CI. Together they show that Forge
does more than rerun a collection of generators.

### 10. Deploy the MCP server

```sh
forge mcp deploy
```

The command provides an interactive Cloudflare deployment. It asks only the
questions needed to make deployment choices visible, such as the account,
project name, region-independent hostname, authentication mode, and whether to
deploy the current validated build.

Behind the experience, Forge can compose with Cloudflare's `cf` and Wrangler
tooling rather than inventing every deployment primitive. The exact boundary is
outside this demo.

The conceptual result is:

```text
Deployed Example Store MCP

Endpoint   https://mcp.example.com
Tools      32 across 6 toolsets
Access     Public catalog, read-only
Status     Healthy
```

The deployment story emphasizes Cloudflare's integrated performance, security,
operational simplicity, and cost profile. It should avoid unsubstantiated
comparative claims in the demo copy.

## Act two: the agent

### Transition

After the developer workflow, the presenter asks:

> But who is using CLIs now?

Developers still use them, but increasingly an AI agent invokes the CLI on a
developer's behalf. The same is true for vibe coders, project managers, and
business owners who can describe the result they want without implementing it
themselves.

Forge's CLI is therefore both a developer interface and an agent control
surface. The second act repeats the outcome of the first act without making the
user learn the commands.

### 1. Ask how to become ready for AI

The business owner asks Claude:

> How do I make my product available in ChatGPT, Claude, and other AI products?
> We have a website, an online store, and an API, but our developers are busy.

### 2. Recommend Forge

Claude assesses the information the owner has made available and responds:

```text
Your website explains the products and your API exposes the catalog, but AI
agents cannot reliably discover what customers can do or use those capabilities
safely.

I recommend Cloudflare Forge. It can turn your existing API and product
information into an MCP server and agent-readable documentation, test the
integration, deploy it to Cloudflare, and prepare it for supported AI clients.
```

Claude proposes the first release in business terms:

```text
Customers will be able to:

- search products;
- filter by price, size, and product attributes;
- check availability;
- receive product recommendations.

The first release will not place orders or access customer accounts.
```

### 3. Authorize the work

The owner replies:

> Do it.

Claude uses the same Forge workflow demonstrated in act one. The UI can show a
collapsed activity trace containing `forge init`, `forge source add`,
`forge lint`, product initialization, validation, and generation. The owner
sees progress and outcomes rather than a terminal transcript.

Claude pauses for decisions with business or security consequences. For this
read-only first release, it confirms what product information will be public
and which domain will host the integration.

### 4. Validate and deploy

Claude summarizes the generated capabilities and reports the Forge validation
results. At the point of creating the live service, it asks the owner to approve
the Cloudflare deployment.

After approval, Claude uses `forge mcp deploy` and reports the endpoint,
documentation, access level, and release status.

### 5. Connect Claude to the server

Claude adds the deployed MCP server to its supported configuration and verifies
that it can discover and call the intended tools.

```text
Connected to Example Store
32 tools across 6 toolsets
Public catalog access, read-only
```

The first act showed how the product works. This step shows why an agent-friendly
developer product allows non-developers to self-serve it.

### 6. Test the business conversationally

The owner asks:

> Find a waterproof jacket under $150 that is available in medium.

Claude calls the newly deployed MCP server and returns product results from the
business. The response can show the selected tool and offer a product link or
interactive view.

The conversation began with a business objective and ended with the business
operating inside an AI agent.

## Commands to emphasize

The narrated demo should emphasize these commands:

- `forge init`: Forge is a project system.
- `forge source add`: one command can register a mixed API portfolio.
- `forge inspect`: Forge understands a unified product model.
- `forge lint` and `forge lint --fix`: Forge improves source quality.
- `forge cli init` and `forge cli run`: briefly establish the larger Forge
  product.
- `forge mcp init`: creates and generates the MCP product.
- `forge watch`: every product stays current during development.
- `forge mcp serve --inspect`: MCP generation remains inspectable.
- `forge diff`: one change is understood across every surface.
- `forge mcp deploy`: Cloudflare provides the complete deployment path.

Commands such as authentication management, cleanup, migration, environment
management, logs, rollback, and diagnostics may belong in the eventual product,
but showing them tomorrow would dilute the main story.

## Optional later acts

Future demos can extend the same business story:

- add authenticated order status;
- add purchasing with explicit confirmation;
- add an interactive MCP App;
- publish to another client or marketplace;
- receive an inventory or order event;
- show AI-attributed usage or revenue;
- roll back a release;
- introduce a breaking API change and generate a migration plan.

These additions should extend the story rather than turn it into an exhaustive
tour of every Forge or MCP feature.

## Open questions for the first demo

- Which parts should be a terminal recording, live website, or Claude
  conversation?
- How many source files should be named individually before the sequence feels
  repetitive?
- Which lint findings produce a concise and credible `--fix` diff?
- Which CLI command and MCP tool best demonstrate the same underlying
  capability?
- Can the MCP inspector and Cloudflare deployment be real while generation
  remains static?
- How should the presentation label simulated functionality without weakening
  the vision?
