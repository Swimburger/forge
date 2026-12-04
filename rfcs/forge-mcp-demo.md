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

### Verify every generated target end to end

A generated product is not ready merely because its files exist. The demo runs
one representative request through each target and a deterministic local mock
API server. CLI verification covers argument parsing, HTTP mapping, response
handling, and output-schema validation. MCP verification covers the official
Inspector, MCP transport, tool execution, the upstream HTTP request, and the
structured result.

The API is mocked so the presentation remains reliable; the path to it is real.
Deployment carries forward the successful MCP verification instead of
validating only the generated files.

### Compose onboarding from commands

`forge init` is immediate and non-interactive. It creates `forge.yml` without
asking for a project name, sources, targets, or confirmation. Sources and
product targets remain visible operations:

```text
forge source add <source...>
forge cli init
forge mcp init
```

This keeps the project model legible to developers and gives agents stable
primitives to compose. Interactive prompts belong in commands where the answer
changes a product, such as MCP configuration or deployment.

Each completed command prints a short `Next:` section with one to three exact,
copyable commands. The first suggestion is the recommended path. A future
structured-output mode should expose the same suggestions as data for agents.
The demo never recommends a help-only command that it cannot execute.

A future product may offer `forge init --guided` as a convenience that composes
the same source and product commands. It is not part of this demo.

## Act one: the developer

### 1. Initialize the Forge project

The developer starts in an existing product repository:

```sh
forge init
```

Forge creates the project configuration and explains what it added:

```text
✓ Created forge.yml

Next:
  forge source add <source...>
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
  forge cli init       forge cli run         forge cli verify
  forge mcp init       forge mcp verify      forge mcp serve       forge mcp deploy
```

Documentation is mentioned here and not demonstrated later. The rest of the
demo focuses on CLI generation briefly and MCP in depth. The help text is a
vision surface: commands shown there do not need an implementation unless the
scripted demo invokes them.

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

Next:
  forge inspect
  forge lint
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

Next:
  forge lint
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

Next:
  forge lint --fix
```

The developer runs:

```sh
forge lint --fix
```

Forge applies the available fixes and leaves the findings that require product
judgment. The demo shows a concise diff for one repaired description.

The result ends with the available product targets:

```text
✓ Fixed 8 findings

Next:
  forge cli init
  forge mcp init
```

This step establishes that Forge improves its inputs instead of blindly
generating from them.

### 5. Briefly generate and run the CLI

The developer initializes the CLI product and runs it:

```sh
forge cli init
forge cli run -- catalog search --query t-shirt --limit 2
forge cli verify -- catalog search --query t-shirt --limit 2
```

`forge cli init` recommends `forge cli run`; the scripted terminal proceeds
immediately so the two commands feel like one short beat.

Forge generates the CLI on the first run and immediately opens a representative
catalog command. The presenter runs it again, producing one quick cache
message:

```text
Using cached CLI build 8f41c2a
```

`forge cli verify -- ...` is then a separate, visible step. It sends the same
generated command through the local Square mock API, checks the response against
the generated output schema, and records the end-to-end verification result.
This is a short proof that Forge can produce, execute, and verify another
complete product from the same sources. The demo does not tour CLI
functionality.

### 6. Initialize the MCP product

```sh
forge mcp init
```

Forge updates the project configuration, creates the MCP application, and
performs the first generation:

```text
Initialized Example Store MCP

32 tools
4 resources

Next:
  forge mcp verify
```

The MCP product intentionally exposes fewer tools than the total number of API
operations. Forge organizes the portfolio for agent use rather than copying
every operation into the agent's context.

### 7. Serve and inspect the MCP product

```sh
forge mcp verify
forge mcp serve --inspect
```

`forge mcp verify` uses the official MCP Inspector CLI to discover the generated
tools and call `check_availability`. The call travels through the MCP server to
the local Square mock API and back as a schema-validated structured result.
Forge prints that end-to-end result. The developer then runs
`forge mcp serve --inspect` to open the Inspector web client and can:

- browse the selected tools and resources;
- inspect input and output schemas;
- see which source operation produced a tool;
- preview the outbound API request;
- call a tool against the mock Square API.

This is the MCP equivalent of the CLI development loop. The inspector should
show provenance and configuration so the generation remains understandable.

### 8. Show one change across every product

The developer changes one source operation or its overlay, then asks for the
semantic change report:

```sh
forge diff
```

Forge reports the effect across product surfaces:

```text
catalog.searchProducts changed

API    Added optional `location_id` filter
CLI    Adds `--location-id`
MCP    Adds `location_id` to `search_products`

No breaking changes detected.

Next:
  forge cli run -- catalog search --query t-shirt --limit 2 --location-id L_MAIN
  forge cli verify -- catalog search --query t-shirt --limit 2 --location-id L_MAIN
  forge mcp verify
  forge mcp deploy
```

`forge diff` explains the meaning of the change and supports review or CI. The
affected CLI target is run and explicitly verified again through the mock API
so the new mapping is covered. `forge mcp verify` verifies the changed MCP build
before `forge mcp deploy` shows the deployment plan. The help text suggests
that `forge watch` could later provide continuous
regeneration, but the demo binary does not implement or invoke it.

### 9. Deploy the MCP server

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
Tools      32
Access     Public catalog, read-only
Verified   MCP -> mock Square API
Status     Healthy

Next:
  claude mcp add example-store https://mcp.example.com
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
32 storefront tools available
Public catalog access, read-only
```

The first act showed how the product works. This step shows why an agent-friendly
developer product allows non-developers to self-serve it.

### 6. Test the business conversationally

The owner asks:

> Find the T-shirt in my catalog and check whether its medium variation is in
> stock at my main location.

Claude calls the newly deployed MCP server, which searches the catalog and
checks inventory through the connected Square account. The response can show
the selected tools, current quantity, and a product link or interactive view.

The conversation began with a business objective and ended with the business
operating inside an AI agent.

## Commands to emphasize

The narrated demo should emphasize these commands:

- `forge init`: Forge is a project system.
- `forge source add`: one command can register a mixed API portfolio.
- `forge inspect`: Forge understands a unified product model.
- `forge lint` and `forge lint --fix`: Forge improves source quality.
- `forge cli init` and `forge cli run`: establish the larger Forge product.
- `forge cli verify`: verifies the generated CLI through an upstream HTTP
  request.
- `forge mcp init`: creates and generates the MCP product.
- `forge mcp verify`: verifies the MCP target from the official Inspector
  through the upstream API.
- `forge mcp serve --inspect`: MCP generation remains inspectable.
- `forge diff`: one change is understood across every surface.
- `forge mcp deploy`: Cloudflare provides the complete deployment path.

`forge watch`, `forge docs init`, and `forge docs serve` appear in help but are
not implemented for the demo. Commands such as authentication management,
cleanup, migration, environment management, logs, rollback, and diagnostics may
belong in the eventual product, but showing them tomorrow would dilute the main
story.

## Implementation plan

### Build a separate demo binary

The demo uses a completely new `forge` binary. It does not import, wrap, or
modify the existing Forge CLI or Rust crates. Its behavior is designed for this
scripted presentation and must not be mistaken for a prototype implementation
of the production architecture.

The fastest implementation is a standalone Node.js application written in
plain JavaScript modules. A representative dependency set is:

- `commander` for the implemented command hierarchy;
- `@clack/prompts` for prompts, spinners, and task progress;
- `picocolors` for terminal styling;
- `cli-table3` for inventories and diffs;
- `boxen` for result summaries;
- `open` for launching the local inspector.

The demo does not need Rust, a TypeScript build, or a dependency on this
monorepo. It should run from an isolated project with its own package lock and a
local `forge` executable placed first on `PATH` in the presentation shell. This
avoids replacing or shadowing a real Forge installation outside the demo
environment.

### Implement only the scripted commands

The binary implements only commands invoked during the presentation:

```text
forge --help
forge init
forge source add <source...>
forge inspect
forge lint
forge lint --fix
forge cli init
forge cli run
forge cli verify
forge mcp init
forge mcp verify
forge mcp serve --inspect
forge diff
forge mcp deploy
```

The custom help screen also shows aspirational commands:

```text
forge watch
forge docs init
forge docs serve
```

Those commands have no handlers in the demo binary. The help screen is
handwritten instead of being generated from registered commands, allowing it to
describe the product vision without requiring unused implementation. Invoking
an unimplemented command can fall through to the command parser's ordinary
unknown-command error.

### Drive scenes from canned state

The CLI performs almost no parsing or generation. It stores enough hidden state
to keep the scripted sequence coherent:

```json
{
  "initialized": true,
  "sourcesAdded": true,
  "lintFixed": true,
  "cliInitialized": true,
  "cliCached": true,
  "cliVerified": true,
  "mcpInitialized": true,
  "mcpVerified": true,
  "deployed": false
}
```

The state lives under a demo-only directory such as `.forge-demo/state.json`.
It enables a few convincing transitions:

- `forge init` creates the visible `forge.yml`;
- `forge source add` records the nine known source paths;
- `forge lint --fix` changes the result of the next lint scene;
- the first `forge cli run` shows generation and the second uses a cached build;
- `forge cli verify` verifies the generated CLI against the mock Square API;
- `forge mcp init` makes MCP verification and inspection available;
- `forge mcp verify` records successful MCP end-to-end verification;
- `forge mcp deploy` records the prepared deployment result.

The visible `forge.yml` and source fixtures are real files, but the CLI does not
need to parse them. Outputs are selected from the known scenario and current
demo state.

### Treat commands as deterministic scenes

Each command renders a prepared sequence of tasks and a final result. Animation
should make the CLI feel responsive rather than delay the presenter. Individual
tasks should generally complete in 200 to 600 milliseconds.

The renderer supports three speeds:

```text
FORGE_DEMO_SPEED=normal
FORGE_DEMO_SPEED=fast
FORGE_DEMO_SPEED=instant
```

`normal` is used on stage, `fast` for rehearsal, and `instant` for automated
verification. All command output, counts, hashes, URLs, and diagnostics remain
deterministic.

### Use a restrained visual system

The CLI uses one consistent visual language:

- a Forge accent color;
- green success, yellow warning, and red error states;
- compact progress indicators and tables;
- a boxed deployment result;
- a small wordmark in the help output.

Large ASCII art, long spinner sequences, and gratuitous gradients should be
avoided. The interface should look polished because its hierarchy, transitions,
and copy are good.

### Use the official MCP Inspector

`forge mcp serve --inspect` launches a real fixture MCP server through the
official `@modelcontextprotocol/inspector`. Before opening the web client, Forge
uses the Inspector CLI to discover 32 tools and invoke a representative tool.
The tool sends a real HTTP request to the deterministic local Square mock API
and returns a structured result. The CLI process keeps running until the
presenter exits the Inspector.

### Simulate deployment

`forge mcp deploy` uses real interactive prompts and simulated Cloudflare
activity. It makes no Cloudflare API calls and does not run `cf` or Wrangler.
Deployment requires the MCP end-to-end verification to have passed. After the
prepared progress sequence, it prints a stable demo endpoint, verification
status, and deployment summary.

If the final Claude conversation uses a real endpoint, that endpoint is
deployed before the presentation and contains only fixture data. The demo
command reports the prepared URL rather than creating it live.

### Make reset and recovery reliable

The demo project includes a reset script outside the public command surface. It
restores `forge.yml`, the source fixtures, hidden state, cache state, and any
prepared change used by `forge diff`.

The presentation runbook records every command in order. A second terminal is
prepared at the next major scene, and a screen recording is available as a
fallback. No live step depends on a package download, network request, login,
or production deployment.

### Build in presentation order

Implementation follows the run of show:

1. command parser, custom help, visual primitives, and speed control;
2. demo state and reset script;
3. `init`, `source add`, `inspect`, and lint scenes;
4. CLI initialization, run, and cache scenes;
5. MCP initialization and the static inspector;
6. diff and deployment scenes;
7. rehearsal, instant-mode verification, and fallback recording.

The implementation is complete when the scripted presentation can run from a
fresh reset without network access and produce the same result every time.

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
