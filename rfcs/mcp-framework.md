# Portable MCP application framework

- **Status:** Draft
- **Authors:** TBD
- **Created:** 2026-12-03
- **Discussion:** TBD
- **Vision:** [Forge product vision](./forge-product-vision.md)
- **Related:** [Forge MCP generator and OpenAPI tool artifacts](./mcp-generator.md)
- **Naming:** The final project name and npm scope are unresolved. Examples use
  `@scope/mcp` as a non-publishable placeholder.

## Summary

This RFC proposes a vendor-neutral application framework for building MCP
servers in TypeScript.

The framework works on Cloudflare Workers out of the box while keeping its core
portable across Web Standard runtimes. It builds on the official MCP SDK rather
than replacing it and provides the application facilities the SDK deliberately
does not prescribe: tool composition, authentication and authorization hooks,
durable grants, MCP Events, queues, retries, webhook delivery, observability,
and replaceable infrastructure adapters.

The framework does not parse OpenAPI and does not depend on Forge. Developers
can define every tool by hand. Forge is a separate project that can emit the
framework's public tool-document format; see the related
[Forge MCP generator RFC](./mcp-generator.md).

## Decision

The product boundary is:

```text
handwritten tools --------------------+
                                      |
other generators ---------------------+--> MCP framework
                                      |    framework and adapters
Forge-generated tool documents -------+
```

The framework owns the tool model and its runtime semantics. Forge is one
optional producer of compatible tool documents.

## Goals

- Make a newly initialized MCP application testable locally, with explicit
  platform profiles that add deployment wiring.
- Support completely handwritten tools without Forge or OpenAPI.
- Keep the portable core independent of Workers, Node, Express, Hono, and Forge.
- Preserve direct access to the official MCP SDK and all of its capabilities.
- Provide typed composition, interception, replacement, ejection, and custom
  tool registration.
- Separate MCP authentication, tool authorization, human confirmation,
  upstream credential resolution, and upstream request authentication.
- Provide durable state and asynchronous delivery through replaceable ports.
- Support MCP Events webhook delivery without making a particular subscriber
  part of the portable model.
- Make Workers the complete first-party deployment target.
- Provide deterministic in-memory implementations for development and tests.

## Non-goals

- Parsing, normalizing, linting, or diffing OpenAPI documents.
- Generating tools from API descriptions.
- Hiding the official MCP SDK behind a closed abstraction.
- Inferring business authorization or confirmation policy from tool schemas.
- Pretending all infrastructure products have identical consistency or retry
  semantics.
- Supporting every JavaScript runtime in the first release.
- Combining unrelated MCP servers into one deployment.

## Package and subpaths

The initial implementation ships one package:

```text
@scope/mcp
```

It exposes explicit subpaths:

```ts
import { composeTools, createMcpApplication, defineTool, loadToolDocument } from '@scope/mcp';

import { createWorkersAdapters, createWorkersEntrypoints } from '@scope/mcp/workers';

import { createNodeHosts } from '@scope/mcp/node';
import { createTestRuntime } from '@scope/mcp/testing';
```

The root contains only the portable tool model, application runtime, official
SDK integration, policies, and infrastructure ports. It must not import or
re-export Node or Workers implementations.

`/workers` contains the managed Workers adapter bundle: Worker entrypoints,
bindings, D1 repositories, Queues integration, secrets integration, and Workers
observability. `/workers` is deliberately not named `/cloudflare`, because
Cloudflare is broader than the adapter boundary.

`/workerd` is not a public subpath. `workerd` names a self-hostable runtime as
well as the runtime under Workers. The package may use the `workerd`
conditional-export key when a runtime-specific implementation is genuinely
required. `/worker` is reserved for an export that is literally a complete
Worker entrypoint.

The dependency direction is:

```text
workers ----+
node -------+--> portable core
testing ----+
```

Platform entrypoints must be independently bundled, have no top-level
platform side effects, and prevent platform-specific types from leaking through
the root declarations. Node-only dependencies belong behind `/node` as optional
peer dependencies where practical.

## Public tool-document contract

The framework publishes a versioned JSON Schema for portable tool documents.
The format is usable without Forge:

```json
{
  "$schema": "https://example.com/mcp-framework/tool-document.schema.json",
  "formatVersion": "1.0",
  "documentId": "inventory-tools",
  "documentDigest": "sha256:...",
  "tools": []
}
```

The framework owns:

- the JSON Schema;
- reader and writer compatibility rules;
- runtime validation;
- canonical conformance fixtures;
- execution semantics for portable fields;
- supported format-version negotiation.

Producers may add namespaced metadata that the framework preserves without
executing. Unknown executable fields are rejected. Additive fields are not
automatically compatible: compatibility depends on the published reader rules
and whether a field is optional, ignorable, or behavior-changing.

## Handwritten tools

A server does not need a generated document:

```ts
const getWeather = defineTool({
  id: 'weather.get',
  name: 'get_weather',
  description: 'Get the current weather for a location.',
  inputSchema: weatherInputSchema,
  async execute(input, context) {
    return context.http.fetchWeather(input.location);
  },
});

const tools = composeTools([getWeather]).build();
```

Framework tool IDs select tools in composition code. They are application
identities, not MCP-visible names. Handwritten authors choose them; generators
must define their own stable-ID policy.

## Tool composition

The primary customization surface is ordinary TypeScript:

```ts
const tools = composeTools(loadedTools)
  .remove('inventory.internalOperation')
  .rename('inventory.batchChange', 'adjust_inventory')
  .mapMetadata('orders.search', (tool) => ({
    ...tool,
    description: 'Search orders for the connected seller.',
  }))
  .intercept('inventory.batchChange', {
    arguments: validateAdjustmentPolicy,
    request: attachIdempotencyKey,
    result: redactInventoryResult,
    error: mapInventoryError,
  })
  .replace('uploads.multipart', multipartTool)
  .eject('vendor.extension', registerVendorExtension)
  .add(customPreviewTool)
  .build();
```

Operations apply in source order and return a new immutable composition.

| Method        | Semantics                                                               |
| ------------- | ----------------------------------------------------------------------- |
| `remove`      | Exclude a tool from discovery and execution.                            |
| `rename`      | Change the MCP name while retaining application identity.               |
| `mapMetadata` | Change non-schema discovery metadata.                                   |
| `replace`     | Replace the tool implementation while retaining framework registration. |
| `eject`       | Transfer registration and execution ownership to application code.      |
| `intercept`   | Wrap one or more execution stages.                                      |
| `add`         | Add a handwritten tool.                                                 |

Schema replacement uses an explicit API and new input or output types. A
metadata mapper cannot silently change schemas while retaining stale types.

## Application and host boundary

The application is not modeled solely as `Request -> Response`, because Workers
deployments also receive queue and scheduled events and Node may host stdio.
The portable application exposes domain entrypoints:

```ts
interface McpApplication {
  createServer(context: ApplicationContext): McpServer;
  handleHttp(request: Request, context: RequestContext): Promise<Response>;
  processJobs(jobs: readonly JobEnvelope[], context: JobContext): Promise<JobResult>;
  runScheduled(task: ScheduledTask, context: ScheduledContext): Promise<void>;
  close?(): Promise<void>;
}
```

The exact surface remains subject to prototyping, but the following rules are
fixed:

- Host adapters translate platform events into portable application entrypoints.
- Queue and scheduled work are not disguised as HTTP.
- stdio is a host over the same tool registry, not an HTTP compatibility shim.
- Request-scoped data is passed explicitly and is never stored in module-global
  mutable state.

## Official MCP SDK lifecycle

The framework constructs the official `McpServer` through a documented server
factory. The factory registers composed tools and then invokes application
extensions:

```ts
const app = createMcpApplication({
  tools,
  configureServer(server, context) {
    server.registerResource(/* ... */);
    server.registerPrompt(/* ... */);
    registerExperimentalCapability(server);
  },
});
```

The framework exposes the server during configuration and handler contexts. It
does not proxy or reimplement arbitrary SDK APIs.

Host adapters decide whether a server instance is request-scoped,
session-scoped, or process-scoped according to the selected MCP transport. The
Workers default is stateless Streamable HTTP unless a capability explicitly
requires a session. Sessionful hosting requires a declared `SessionRepository`
or coordination adapter; it must not silently rely on isolate memory.

## Execution pipeline

The default tool-call pipeline is:

```text
tool lookup and coarse visibility
  -> coarse capability authorization
  -> argument validation
  -> resource-level authorization
  -> human confirmation when required
  -> argument interception
  -> request construction
  -> request interception
  -> upstream credential resolution
  -> upstream request authentication or signing
  -> execution
  -> response parsing and validation
  -> result interception
  -> error mapping
  -> telemetry
```

Coarse authorization may reject an unavailable capability without parsing an
expensive body. Resource-level authorization receives validated arguments.
Human confirmation is a distinct decision and record, not an authorization
scope or authorizer result.

Interceptors use documented onion ordering. Each stage defines whether `next`
may be called zero, one, or multiple times. Calling it more than once is rejected
unless that stage explicitly supports replay.

## Authentication and delegation

The framework separates:

```text
MCP client authentication
  -> tool authorization
  -> action confirmation
  -> upstream grant resolution
  -> upstream request authentication
```

The framework provides contracts and lifecycle helpers but does not infer
business policy:

```ts
interface McpAuthenticator<Principal> {}
interface ToolAuthorizer<Principal> {}
interface ConfirmationPolicy<Principal> {}
interface GrantRepository<Principal, Grant> {}
interface CredentialVault<CredentialRef> {}
interface UpstreamRequestAuthenticator<Grant> {}
```

Authentication failures, insufficient scope, confirmation requirements,
upstream reauthorization, rate limits, and internal failures are distinct typed
outcomes. HTTP hosts map those outcomes to protocol-appropriate responses,
including `WWW-Authenticate` challenges, without making HTTP `Response` the
portable policy result.

An MCP access token is never substituted for an upstream API credential. Grant
records are keyed by authenticated subject, tenant, authorization server,
resource, and upstream account identity. Refresh and grant replacement are
atomic repository operations.

## Durable state ports

Sessionless MCP request handling does not imply a stateless application.
Grants, upstream credentials, subscriptions, occurrences, deliveries,
deduplication records, and confirmations outlive individual requests.

The framework defines domain repositories rather than a generic key-value API:

```ts
interface GrantRepository {}
interface SubscriptionRepository {}
interface OccurrenceRepository {}
interface DeliveryRepository {}
interface ConfirmationRepository {}
interface OutboxRepository {}
interface SessionRepository {}
```

Each contract states its atomicity, consistency, pagination, retention, and
idempotency requirements. Implementations may expose capabilities, but the core
must not silently weaken a required guarantee.

The initial adapter matrix is:

| Capability          | Development and tests          | Workers default                                | Alternatives                              |
| ------------------- | ------------------------------ | ---------------------------------------------- | ----------------------------------------- |
| Domain repositories | In memory                      | D1                                             | SQL, Durable Objects, application service |
| Background jobs     | Deterministic in-process queue | Cloudflare Queues                              | Broker, pull queue, workflow engine       |
| Credential vault    | In-memory test vault           | Encrypted record plus Worker-held wrapping key | External vault or KMS                     |
| Coordination        | Repository atomics             | Guarded D1 operations                          | Durable Objects or external coordinator   |
| Scheduling          | Fake clock/manual drain        | Scheduled recovery and queue delays            | Cron, alarms, workflow engine             |
| HTTP                | Injected `fetch`               | Workers `fetch`                                | Proxy or instrumented client              |
| Configuration       | Plain object                   | Worker bindings and secrets                    | Configuration service                     |
| Observability       | Structured console/no-op       | Workers Logs and Traces                        | OpenTelemetry backend                     |

In-memory adapters are never the default for a deployed Worker. D1 is the first
Workers implementation because the initial grant, subscription, occurrence,
and delivery models are relational and queryable. Durable Objects are an
alternative for per-tenant coordination or single-owner state machines.

Credential material is encrypted or represented by an opaque vault reference.
Worker secrets may contain a wrapping key or vault credential; they are not a
dynamic per-user credential database.

## MCP Events

A vendor webhook is not itself an MCP event. The framework implements the
generic MCP Events lifecycle:

- event discovery;
- subscription validation, creation, renewal, and revocation;
- callback ownership verification;
- occurrence persistence and matching;
- authorization rechecks at delivery time;
- Standard Webhooks signing;
- idempotent delivery attempts and retries;
- unsubscribe and revocation cancellation;
- optional cursor replay.

Application repositories provide vendor-specific webhook verification and
normalization:

```ts
interface VendorWebhookVerifier {}
interface OccurrenceNormalizer {}
interface SubscriptionMatcher {}
interface CallbackEndpointPolicy {}
interface WebhookSigner {}
interface EventDeliveryClient {}
```

The portable pipeline targets an authorized MCP Events subscriber. ChatGPT Work
is the first required interoperability target, not a type or hardcoded branch in
the framework.

### Ingestion and delivery

```text
vendor webhook
  -> authenticated HTTP ingress
  -> replay protection and deduplication
  -> application-owned normalization
  -> occurrence plus outbox transaction
  -> queue publication
  -> subscription matching and authorization recheck
  -> signed callback delivery
  -> durable delivery outcome
```

The public webhook is verified and persisted before asynchronous processing. A
database transaction stores both the occurrence and its outbox job. Queue
publication marks the outbox record dispatched with an idempotent state
transition; a scheduled sweeper republishes undispatched records. Duplicate
publication is expected and consumers claim work idempotently.

The default callback policy requires HTTPS, verifies callback ownership,
restricts redirects, and rejects forbidden destinations. The Workers adapter
must document how it enforces outbound callback policy rather than merely
claiming SSRF prevention.

## Initialization and platform profiles

The framework initializer creates a portable application without choosing a
deployment platform:

```sh
# Placeholder until the project and CLI are named.
npx <framework-cli> create
```

The default project includes:

- portable application and tool-composition modules;
- deterministic in-memory adapters;
- unit tests;
- a smoke test that initializes an MCP client and lists tools.

Platform support is explicit. The Workers profile is selected with a flag:

```sh
npx <framework-cli> create --platform workers
```

The Workers profile additionally includes:

- a Worker Streamable HTTP entrypoint;
- stateless transport configuration by default;
- D1 schema and migrations;
- Queue producer, consumer, retry, and dead-letter configuration;
- outbox recovery scheduling;
- secret and wrapping-key setup instructions;
- structured logs and traces;
- Workers runtime tests.

Other cloud providers and infrastructure vendors can publish platform profiles
against the same public adapter contracts. A profile adds host and provisioning
files; it does not fork the portable application model or require a
provider-specific branch in the framework core.

Initialization creates source and configuration files but does not silently
create cloud resources or authenticate to an account. A separate documented
provision/deploy step creates resources, binds them, applies migrations, and
checks required secrets. The command must report exactly which operations are
local and which mutate external infrastructure. The Workers profile reports
which operations mutate a Cloudflare account.

Generated starter files become application-owned after initialization. Runtime
storage schemas therefore have explicit versions and forward-compatible
migration contracts. Package upgrades that require an application migration
must fail with an actionable diagnostic rather than modifying source silently.

## Security requirements

The implementation threat model includes:

- token substitution and confused-deputy attacks;
- cross-tenant grant, subscription, and occurrence access;
- forged and replayed vendor webhooks;
- callback SSRF and redirect abuse;
- generated or handwritten upstream URL abuse;
- credential leakage through logs, errors, and telemetry;
- refresh-token races and revoked grants;
- duplicate and poison queue messages;
- replayed confirmations;
- schema and tool-description prompt injection.

Every durable record carries tenant and subject ownership where applicable.
Repository queries require those ownership keys rather than accepting an
unscoped record ID. Secrets and authorization headers are redacted before
interceptor-visible telemetry unless an explicitly privileged hook opts in.

## Acceptance criteria

The first stable release must demonstrate:

1. A handwritten server built without Forge.
2. The same tool suite running through the Workers HTTP host and a Node test
   host.
3. A Workers deployment using D1 and Queues with no isolate-memory correctness
   dependency.
4. MCP authentication, insufficient-scope challenge, and separate confirmation
   behavior.
5. A verified vendor webhook becoming one deduplicated MCP occurrence and a
   signed callback with safe retries.
6. Direct registration of an arbitrary official SDK resource, prompt, and
   experimental handler.
7. A package-boundary test proving root and `/workers` bundles contain no Node
   built-ins.
8. Runtime rejection of an unsupported tool-document format.

## Rollout

### Phase 1: portable tools and SDK integration

- Publish the tool-document schema and conformance fixtures.
- Implement handwritten tools, document loading, composition, and typed errors.
- Define the official SDK server factory and stateless HTTP lifecycle.
- Publish `/testing`.

### Phase 2: Workers host

- Publish `/workers` with Streamable HTTP, D1, bindings, and observability.
- Ship the initializer and explicit provisioning workflow.
- Add storage schema versioning and migration checks.

### Phase 3: delegated authorization

- Add grant, vault, authorization, confirmation, and scope-elevation contracts.
- Add conformance tests for token audiences and tenant isolation.

### Phase 4: MCP Events

- Add subscriptions, occurrences, outbox, Queues delivery, callback policy,
  signing, retry, replay, and revocation.
- Complete ChatGPT Work interoperability testing.

### Phase 5: additional hosts

- Publish `/node` when its lifecycle and dependency boundary are proven.
- Add other host adapters according to demand and conformance coverage.

## Open questions

1. What exact official SDK version and MCP protocol revision establish the
   initial compatibility baseline?
2. Which capabilities require sessionful Streamable HTTP in the first release?
3. What is the smallest portable host interface that covers HTTP, queue,
   scheduled, and stdio entrypoints without becoming a platform abstraction?
4. Which repository operations require single-owner coordination rather than
   guarded SQL state transitions?
5. Should the first Workers topology use one D1 database per MCP server or allow
   multiple repository databases?
6. Which callback ownership proof is required by the initial MCP Events host?
7. Does `/node` ship initially or after the Workers and testing subpaths?
