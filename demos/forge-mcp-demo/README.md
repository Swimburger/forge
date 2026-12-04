# Forge MCP presentation

This is the standalone presentation CLI specified by
[`rfcs/forge-mcp-demo.md`](../../rfcs/forge-mcp-demo.md). It uses deterministic
output and local data. The inspector scene runs a real MCP server through the
official `@modelcontextprotocol/inspector`. Representative CLI and MCP calls go
through a real local HTTP server that implements a deterministic subset of the
Square API. The demo does not parse the descriptions, generate production
products, contact Cloudflare, or deploy a service.

The project is isolated from the Forge monorepo. It has its own workspace and
lockfile, uses Node 24, and imports no existing Forge implementation.

## Set up

```sh
cd demos/forge-mcp-demo
n 24
pnpm install --frozen-lockfile
pnpm reset
export PATH="$PWD/bin:$PATH"
cd square-storefront
```

Use `FORGE_DEMO_SPEED=normal` on stage, `fast` for rehearsal, and `instant` for
verification. Output, counts, hashes, diagnostics, and URLs do not vary by speed.

## Enter-driven presentation

From `demos/forge-mcp-demo`, run:

```sh
pnpm present
```

The driver resets the Square Storefront workspace and prepopulates the first command.
Enter executes it and prepopulates the next command. The line remains editable, so
the terminal looks and behaves like an ordinary shell.
The Inspector runs while the next command waits at the prompt; pressing Enter stops
it before continuing. The simulated deployment retains its interactive prompts;
the prepared choices are defaults, so Enter accepts the narrated path.

For a quicker rehearsal:

```sh
FORGE_DEMO_SPEED=fast pnpm present
```

## Run of show

Run these commands in order:

```sh
forge init
forge --help
forge source add \
  specs/catalog.openapi.yml \
  specs/orders.openapi.yml \
  specs/customers.openapi.yml \
  specs/inventory.openapi.yml \
  specs/payments.openapi.yml \
  specs/orders.asyncapi.yml \
  specs/inventory.asyncapi.yml \
  specs/warehouse.openrpc.json \
  specs/storefront.graphql
forge inspect
forge lint
forge lint --fix
forge cli init
forge cli run -- catalog search --query t-shirt --limit 2
forge cli run -- catalog search --query t-shirt --limit 2
forge cli verify -- catalog search --query t-shirt --limit 2
forge mcp init
forge mcp verify
forge mcp serve --inspect
```

With the Inspector open, return to the terminal and press Enter. The presentation
driver stops it, applies the source change, and continues:

```sh
pnpm --dir .. prepare:diff
forge diff
forge cli run -- catalog search --query t-shirt --limit 2 --location-id L_MAIN
forge cli verify -- catalog search --query t-shirt --limit 2 --location-id L_MAIN
forge mcp verify
forge mcp deploy
```

`forge mcp serve --inspect` launches the official MCP Inspector web client and
connects it over stdio to the demo's fixture MCP server. The presenter can browse
32 tools and four resources, inspect schemas and source provenance, and run
deterministic Square storefront interactions. `forge mcp verify` separately
calls one tool through the Inspector CLI, the MCP server, and the local Square
mock API, then validates the structured result. Forge does not provide or brand
a separate inspector website.

## End-to-end target verification

Verification is an explicit step for each generated target:

- `forge cli verify -- ...` sends an HTTP request from the generated CLI to the
  local Square mock API and validates the response against the generated output
  schema.
- `forge mcp verify` uses the official Inspector to discover the MCP tools and
  call `check_availability`; that tool sends an HTTP request to the same mock API
  and returns a validated structured result.

The verification path is real even though the API data is deterministic. The
deployment scene requires the MCP verification to have passed and includes that
result in its deployment summary.

The deployment prompts are real UI around a simulation. No network request,
Cloudflare API call, `cf` command, or Wrangler command occurs.

## Reset and verify

From `demos/forge-mcp-demo`:

```sh
pnpm reset
FORGE_DEMO_SPEED=instant pnpm test
pnpm check
```

`pnpm reset` removes generated configuration and demo state and restores every
source fixture. The command is intentionally outside the public `forge` surface.

The help screen mentions `forge watch`, `forge docs init`, and `forge docs serve`
as future product surfaces. They are deliberately not registered and return the
ordinary unknown-command error if invoked.
