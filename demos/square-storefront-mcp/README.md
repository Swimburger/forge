# Square Storefront MCP project

This is an intentionally non-runnable sketch of the application a future
`@cloudflare/mcp` framework and Forge MCP target would produce together. The
imports are the proposed product surface, not packages available on npm today.

The project is small on purpose:

```text
square-storefront/
  src/
    generated/          Forge-owned tool metadata
    tools.ts            tool names and composition
    square.ts           Square-specific event mapping
    application.ts      application policy
    worker.ts           Workers host selection
  wrangler.jsonc        deployed bindings
```

Everything reusable comes from `@cloudflare/mcp`:

- official MCP SDK lifecycle and Streamable HTTP transport;
- MCP authentication, scope challenges, and authorization hooks;
- principal-to-Square grant resolution;
- encrypted credential storage and Square request authentication;
- D1 repositories, transactions, and migrations;
- webhook verification helpers, deduplication, and the transactional outbox;
- Queue production, consumption, retries, and dead-letter handling;
- MCP Events subscriptions, delivery authorization, callback safety, signing,
  webhook delivery, and pull cursors;
- scheduled outbox recovery, logs, and traces.

The application supplies only information a generic framework cannot know:

- which tools to expose and what to call them;
- the MCP scopes required by this product;
- Square OAuth endpoints and scopes;
- how a Square event becomes an MCP occurrence.

## Identity and state

```text
MCP bearer token
  -> @cloudflare/mcp authenticates the MCP principal
  -> D1 grant lookup by tenant + subject + Square merchant
  -> encrypted Square credential resolution
  -> Square Authorization header
```

The MCP token never becomes a Square credential. The durable grant is the link
between the MCP identity and the seller's Square account.

## Events

```text
Square webhook
  -> framework verification and replay protection
  -> Square-specific normalization
  -> D1 occurrence + outbox transaction
  -> Cloudflare Queue
  -> subscription match + authorization recheck
  -> signed MCP Events webhook or pull cursor
```

Workers make this useful as a framework target because HTTP ingress, durable
state, queues, scheduled recovery, secrets, logs, and traces are available to
one deployment through bindings. Application code does not call Cloudflare's
REST API or implement those facilities itself.

## Forge boundary

Forge owns only `src/generated/`:

- `tools.json` contains schemas, stable IDs, HTTP mappings, and declared Square
  OAuth scopes;
- `tools.generated.d.ts` associates operation IDs with exact input and output
  types;
- `manifest.json` records generation provenance and diagnostics.

Regeneration does not touch authentication, state, events, Workers bindings, or
application policy. Those are framework and application concerns.
