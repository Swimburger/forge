# Square Storefront MCP project

This is an intentionally non-runnable sketch of the application a future
`@cloudflare/mcp` framework and Forge MCP target would produce together. The
imports are the proposed product surface, not packages available on npm today.

The project is small on purpose:

```text
square-storefront/
  src/
    generated/          Forge-owned tools, auth, events, and exact types
    tools.ts            tool selection, names, mapping, policy, and interceptors
    auth.ts             MCP and Square authorization composition
    events.ts           event verification, mapping, filtering, and derivation
    resources.ts        resource naming, authorization, and redaction
    custom-tools.ts     handwritten tools composed with generated tools
    square.ts           Square-specific callbacks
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
- webhook, Queue, Kafka, Pub/Sub, and custom event-ingress adapters;
- schema validation, normalization, deduplication, and the transactional outbox;
- Queue production, consumption, retries, and dead-letter handling;
- MCP Events subscriptions, delivery authorization, callback safety, signing,
  webhook delivery, and pull cursors;
- scheduled outbox recovery, logs, and traces.

The application supplies only information a generic framework cannot know:

- which tools to expose and what to call them;
- how raw API-shaped inputs and results should look to an agent;
- the MCP scopes and confirmations required by this product;
- how an MCP principal maps to a connected Square merchant;
- how a verified Square event becomes an application occurrence.

## Generated integration, programmable application

Forge emits declarative documents and exact TypeScript registries. It does not
emit the application:

```text
OpenAPI security schemes  -> generated/auth.json
OpenAPI operations        -> generated/tools.json
AsyncAPI channels         -> generated/events.json
safe GET operations       -> generated/resources.json
all registered sources    -> generated/*.generated.d.ts + manifest.json
```

The generated tool document contains 12 catalog, inventory, order, customer,
and checkout operations. Each record includes its stable operation ID, input
and output schemas, HTTP mapping, Square OAuth scopes, MCP annotations, and
policy hints such as confirmation and idempotency requirements.

All generated behavior enters the application through framework composition
APIs. `tools.ts` demonstrates the intended customization surface:

- rename generated operations without changing their stable IDs;
- map API-shaped inputs and outputs to an agent-facing contract;
- add application authorization and confirmation policy;
- intercept and redact results;
- add a handwritten tool that calls generated tools;
- remove or replace a generated operation without editing generated files.

`auth.ts` loads the generated Square OAuth provider and operation requirements,
then adds MCP authentication, principal-to-merchant account mapping, credential
policy, and application scopes. `events.ts` loads generated webhook routes and
event schemas, then replaces the webhook adapter, adds a custom backfill
adapter, and supplies normalization, renaming, filtering, delivery
authorization, and a derived low-stock event.
`resources.ts` turns safe retrieval operations into four resource templates,
then changes their public URIs, adds access policy and redaction, and composes a
handwritten storefront-policy resource.

Regeneration can replace every file under `src/generated/`. The handwritten
composition continues to target stable IDs, and type errors identify a
customization whose source operation or event no longer exists.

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
Square webhook / Cloudflare Queue / Kafka / Pub/Sub / custom adapter
  -> @cloudflare/mcp ingress adapter
  -> schema validation + Square-specific normalization + deduplication
  -> D1 occurrence + outbox transaction
  -> MCP delivery queue
  -> subscription match + authorization recheck
  -> signed MCP Events webhook or pull cursor
```

Ingress and MCP delivery are separate axes. An event may enter through an HTTP
webhook, a Cloudflare Queue consumer, a Kafka consumer, a Pub/Sub subscription,
or application code. After ingress, every adapter produces the same validated
framework envelope. The framework normalizes and deduplicates it, persists the
occurrence and outbox record, and applies delivery authorization.

Downstream MCP clients still receive events through framework-managed signed
webhooks, cursor-based MCP Events pull, or both. A Cloudflare Queue consumer
pulling upstream messages is not MCP Events pull: the first is an ingestion
transport, while the second is a client-facing delivery protocol.

The generated `events.json` preserves the AsyncAPI 3 channel and its
`action: receive` operation. Kafka uses its standard AsyncAPI binding.
Cloudflare Queues has no standard binding in this proposal, so the channel uses
a documented `x-cloudflare-queues` extension for the queue name, batch size,
retry count, and dead-letter queue. Forge projects those hints into the Workers
consumer stanza in `wrangler.jsonc`; `@cloudflare/mcp/workers` supplies the
`queue()` handler that routes each batch to the generated receive operation.

Workers make this useful as a framework target because HTTP ingress, durable
state, queues, scheduled recovery, secrets, logs, and traces are available to
one deployment through bindings. Application code does not call Cloudflare's
REST API or implement those facilities itself.

## Forge boundary

Forge owns only `src/generated/`:

- `tools.json` contains schemas, stable IDs, HTTP mappings, annotations, policy
  hints, and declared Square OAuth scopes;
- `auth.json` contains discovered OAuth endpoints, grants, scopes, and
  operation-level authorization requirements;
- `events.json` contains the AsyncAPI channel and receive operation, portable
  event schemas, source event types, standard bindings, and deployment hints;
- `resources.json` contains resource URIs and the generated operation used to
  resolve each resource;
- the generated TypeScript registries associate stable IDs with exact tool,
  provider, and event types;
- `manifest.json` records the source and document versions used for generation.

Regeneration does not touch composition, callbacks, state, Workers bindings, or
application policy. The documents describe what the API specs say; the
framework executes them; the application decides how they become a product.
