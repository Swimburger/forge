# Forge MCP generator and OpenAPI tool artifacts

- **Status:** Draft
- **Authors:** TBD
- **Created:** 2026-12-03
- **Discussion:** TBD
- **Vision:** [Forge product vision](./forge-product-vision.md)
- **Related:** [The existing Forge MCP target](https://github.com/cloudflare/forge/blob/main/rfcs/mcp.md)
- **Related:** [Forge project toolchains and reproducible generation](./forge-project-toolchains.md)
- **Related:** [Forge repository generation sidecars](./forge-repository-sidecars.md)
- **Companion:** [Portable MCP application framework](./mcp-framework.md)

## Summary

Forge already generates MCP tools from OpenAPI. This RFC evolves that target
into a deterministic, regenerable tool-artifact generator:

1. Forge emits a plain JSON tool document and operation-specific TypeScript
   declarations.
2. Generated artifacts contain schemas, HTTP mappings, OpenAPI security
   metadata, source identity, and diagnostics—not an application framework.
3. Handwritten code remains outside the generated directory and is never
   overwritten during regeneration.
4. `forge mcp init` can create an OpenAPI-first starter project, but the runtime
   it selects is an integration choice rather than part of Forge's generator
   core.

Forge and the framework are separate projects. Forge remains usable without
the framework, and the framework remains usable without Forge. When used
together, Forge emits the public tool-document format defined by the companion
[MCP framework RFC](./mcp-framework.md).

## Decision

The dependency and ownership boundary is:

```text
OpenAPI
  -> Forge parse, normalize, lint, and generate
  -> portable JSON tool document plus declarations
  -> any compatible consumer
       `-> optionally the MCP framework
```

Forge owns how OpenAPI becomes a tool artifact. A consuming framework owns tool
execution, composition, authentication, state, events, transports, and
deployment.

## Independence requirements

Forge must be useful without the framework:

- The generated JSON is documented and inspectable.
- Generation does not execute or import the framework.
- Consumers may interpret the artifact themselves.
- Existing non-MCP Forge commands do not require framework packages.
- The MCP target can be disabled or omitted without changing Forge's other
  behavior.

The framework must be useful without Forge:

- Developers can define every tool by hand.
- The framework does not import Forge.
- The framework's tool-document schema is not OpenAPI-specific.
- Framework tool IDs do not assume Forge operation IDs.

The integration is intentionally one-way: Forge implements a published
framework format, while the framework has no Forge-specific branch.

## Goals

- Generate every eligible OpenAPI operation as an individual MCP tool.
- Emit deterministic plain JSON as the runtime artifact.
- Emit exact operation-specific TypeScript input and output declarations.
- Preserve enough OpenAPI metadata for generic HTTP execution and application
  policy.
- Diagnose unsupported request or response behavior rather than silently
  generating incorrect execution.
- Provide stable identities for handwritten customization and contract diffs.
- Regenerate without overwriting application-owned code.
- Detect MCP-facing breaking changes between generated artifacts.
- Work well with the companion framework without requiring it.

## Non-goals

- Implementing an MCP server framework.
- Owning MCP transports or official SDK lifecycle.
- Implementing authentication, authorization, confirmation, credential storage,
  MCP Events, queues, retries, or observability.
- Inferring business authorization or tenant policy from OpenAPI security.
- Merging arbitrary edits made inside generated artifacts.
- Guaranteeing executable generation for OpenAPI features the selected artifact
  version cannot represent.
- Combining unrelated API integrations into one repository or deployment.

## Commands

### Generate artifacts

```sh
forge generate openapi.json --target mcp --out src/generated
```

The exact input spelling should align with Forge's general CLI. The MCP target
does not add a second parsing pipeline or a separate OpenAPI model.

Generation replaces only Forge-owned artifacts under the selected output
directory.

### Initialize an OpenAPI-first project

```sh
forge mcp init --input openapi.json --out product-mcp
```

`forge mcp init` is integration convenience, not the only way to use either
project. It creates a starter project, performs the first generation, and adds a
regeneration command. A runtime profile may select the companion framework, but the
generator remains capable of emitting artifacts without that runtime.

The companion framework has its own initializer for handwritten servers:

```sh
# Placeholder until the framework and CLI are named.
npx <framework-cli> create
```

To prevent duplicated templates, Forge should invoke a documented framework
scaffolding API or consume a versioned template when that profile is selected.
The integration is pinned and tested; Forge must not copy an unversioned
framework template into its own source tree.

## Generated ownership

The initialized project follows one rule:

```text
Forge owns src/generated/.
The developer owns every other file after initialization.
```

A representative project is:

```text
product-mcp/
  openapi.json
  package.json
  src/
    generated/
      tools.json
      tools.generated.d.ts
      manifest.json
    tools.ts
    auth.ts
    application.ts
    worker.ts
```

Regeneration replaces `src/generated/` atomically. It never rewrites
composition, authentication, application, event, or deployment code.

The generated `package.json` contains a reproducible command:

```json
{
  "scripts": {
    "generate": "forge generate openapi.json --target mcp --out src/generated",
    "generate:check": "forge generate openapi.json --target mcp --out src/generated --check"
  }
}
```

`--check` generates into an isolated location or memory and compares canonical
artifacts. It does not rely on a dirty working tree or a particular version
control system.

## Tool-document format

When targeting the companion framework, Forge emits its public format:

```json
{
  "$schema": "https://example.com/mcp-framework/tool-document.schema.json",
  "formatVersion": "1.0",
  "documentId": "square-openapi",
  "documentDigest": "sha256:...",
  "producer": {
    "name": "forge",
    "version": "0.3.0"
  },
  "source": {
    "digest": "sha256:...",
    "title": "Example API",
    "version": "1.0.0"
  },
  "tools": [],
  "$defs": {}
}
```

The framework owns reader compatibility and execution semantics. Forge owns the
mapping from OpenAPI into those fields and its own namespaced source metadata.

Forge validates generated documents against the exact schema version it targets.
The document declares that version independently from the Forge package
version. Unsupported target versions fail generation with an actionable error.

Forge may support additional output targets later. A target name identifies a
published contract; it must not silently change the meaning of existing fields.

## Generated tool descriptor

A generated tool contains portable framework fields plus namespaced Forge
metadata:

```json
{
  "id": "openapi:BatchChangeInventory",
  "name": "inventory_batch_change",
  "title": "Change inventory",
  "description": "Applies inventory changes.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "body": {
        "$ref": "#/$defs/BatchChangeInventoryRequest"
      }
    },
    "required": ["body"],
    "additionalProperties": false
  },
  "outputSchema": {
    "$ref": "#/$defs/BatchChangeInventoryResponse"
  },
  "annotations": {
    "readOnlyHint": false,
    "destructiveHint": false,
    "idempotentHint": false,
    "openWorldHint": true
  },
  "execution": {
    "kind": "http",
    "method": "POST",
    "server": "default",
    "path": "/v2/inventory/changes/batch-create",
    "parameters": [],
    "body": {
      "from": "body",
      "mediaTypes": ["application/json"]
    }
  },
  "security": {
    "requirements": [
      {
        "scheme": "oauth2",
        "scopes": ["INVENTORY_WRITE"]
      }
    ]
  },
  "x-forge": {
    "operationId": "BatchChangeInventory",
    "pointer": "#/paths/~1v2~1inventory~1changes~1batch-create/post"
  }
}
```

The document does not hardcode an arbitrary OpenAPI server URL as a trusted
production destination. It records named server candidates and variables.
Runtime configuration selects an allowed server and enforces an outbound-origin
policy.

## Stable generated identity

Generated IDs are the join key between regeneration, composition, diagnostics,
and MCP contract diffs. The algorithm must be decided before the JSON format is
stable.

The initial precedence is:

1. An explicit stable Forge extension, when valid and unique.
2. A unique OpenAPI `operationId`.
3. A deterministic canonical method-and-path identity.

Forge records the canonical source pointer and previous aliases when supplied by
an explicit migration map. Changing an `operationId` without an alias is a tool
removal and addition. Forge must not guess that two structurally similar
operations are the same identity.

Generated identity is distinct from the MCP-visible tool name. Naming algorithm
changes may rename a tool without detaching stable-ID-based customizations, but
the rename remains an MCP-facing contract change.

## TypeScript declarations

Forge emits a declaration-only operation registry:

```ts
export interface GeneratedToolRegistry {
  readonly 'openapi:BatchChangeInventory': {
    readonly name: 'inventory_batch_change';
    readonly input: BatchChangeInventoryInput;
    readonly output: BatchChangeInventoryOutput;
  };
}

export interface BatchChangeInventoryInput {
  readonly body: {
    readonly idempotency_key?: string;
    readonly changes: readonly InventoryChange[];
  };
}
```

Every referenced type is declared or imported by the generated declaration.

The JSON and declarations carry the same `documentDigest`. A framework loader
that accepts the generated registry verifies the digest before exposing exact
types. Generation and `--check` always update both files atomically. The generic
type parameter alone is not treated as proof that an arbitrary declaration
matches an arbitrary JSON file.

An implementation should prototype whether TypeScript can safely associate the
JSON module with its declaration across supported module-resolution modes. If
not, Forge may emit a tiny generated TypeScript loader containing no tool
implementation logic:

```ts
import document from './tools.json' with { type: 'json' };
import type { GeneratedToolRegistry } from './tools.generated.js';

export const generated = loadGeneratedTools<GeneratedToolRegistry>({
  document,
  expectedDigest: 'sha256:...',
});
```

## OpenAPI mapping

Forge uses its existing normalized OpenAPI model. The MCP target defines an
explicit support matrix for:

- path, query, header, and cookie parameters;
- OpenAPI style and explode combinations;
- reserved-character behavior;
- JSON, form, multipart, binary, and streaming bodies;
- server selection and server variables;
- content negotiation;
- success, default, empty, and error responses;
- response media types and headers;
- cancellation, timeouts, and retry eligibility;
- OpenAPI security alternatives and combined requirements.

Each case is classified as:

- executable in the portable document;
- describable but requiring handwritten execution;
- unsupported and excluded with a diagnostic.

Forge never silently emits an approximation with different HTTP semantics.

A describable tool may use:

```json
{
  "execution": {
    "kind": "custom-required",
    "reason": "Unsupported streaming multipart request"
  }
}
```

The generator profile decides whether such a tool is allowed in the artifact or
causes generation to fail. A consumer must refuse to register it until the
application replaces or ejects its execution.

## Security metadata

Forge preserves normalized OpenAPI security information:

- scheme type and name;
- authorization and token endpoints;
- declared scopes and descriptions;
- operation-level requirements;
- alternative versus combined requirements;
- explicitly allowed vendor extensions.

Forge does not infer:

- the MCP principal or token audience;
- tenant or upstream account ownership;
- application authorization policy;
- MCP-to-upstream scope translation;
- credential storage or refresh behavior;
- human confirmation requirements;
- unattended-event authorization.

Raw extensions are not copied wholesale. The target defines an allowlist and a
namespaced escape hatch with size limits so private data or unbounded documents
do not leak into generated tool descriptions.

## Composition with the MCP framework

The companion framework can load generated artifacts:

```ts
import { composeTools, loadGeneratedTools } from '@scope/mcp';
import document from './generated/tools.json' with { type: 'json' };
import type { GeneratedToolRegistry } from './generated/tools.generated.js';

const generated = loadGeneratedTools<GeneratedToolRegistry>({
  document,
  expectedDigest: 'sha256:...',
});

export const tools = composeTools(generated)
  .remove('openapi:InternalOperation')
  .rename('openapi:BatchChangeInventory', 'adjust_inventory')
  .intercept('openapi:BatchChangeInventory', {
    request: attachIdempotencyKey,
    result: redactInventoryResult,
  })
  .build();
```

The composition API belongs to the framework; Forge only supplies stable
identities and types that make generated selections precise.

Another consumer may load `tools.json` without using that API.

## Manifest and diagnostics

`manifest.json` records generation results that are not runtime tool data:

```json
{
  "sourceDigest": "sha256:...",
  "documentDigest": "sha256:...",
  "targetFormat": "mcp-framework@1.0",
  "emitted": [],
  "customRequired": [],
  "excluded": [],
  "warnings": []
}
```

Every OpenAPI operation appears exactly once in `emitted`, `customRequired`, or
`excluded`, with source pointer and reason.

Generation fails for:

- duplicate stable identities;
- unresolved MCP-name collisions;
- invalid target-format invariants;
- schemas that cannot be represented by the selected contract;
- executable-mode operations requiring unsupported request construction;
- output that fails the published tool-document schema.

Warnings do not silently remove operations. Strictness policies decide which
warning classes fail CI.

## MCP contract changes

Forge compares generated artifacts by stable ID and reports:

- tool additions and removals;
- MCP-visible renames;
- input and output schema changes;
- annotation changes;
- execution mapping changes;
- security requirement changes;
- transitions into or out of `custom-required`.

This analysis is distinct from OpenAPI breaking-change analysis. An OpenAPI
change can be compatible for HTTP clients but breaking for the generated MCP
surface, and vice versa. Forge reports both dimensions without collapsing them
into one verdict.

## Repository boundaries

Square and Cloudflare MCP servers belong in separate repositories, deployments,
OAuth resources, token audiences, and operational domains. Each repository owns
its OpenAPI input, generated artifact, composition, upstream authorization,
webhook normalization, and deployment configuration.

Shared application behavior comes from a framework dependency, not a shared
`providers/` directory in one combined server.

## Alternatives considered

### Generate a complete server on every run

Rejected. It overwrites or merges application code and incorrectly makes
authentication and deployment derivable from OpenAPI.

### Generate executable TypeScript tool modules

The existing target remains supported during migration. JSON establishes a
portable and inspectable contract. Optional generated TypeScript request
builders may later handle cases that cannot be represented declaratively.

### Store customizations in `forge.mcp.ts`

Rejected as the primary surface. Customization is application behavior and
belongs in ordinary framework code. Forge configuration controls generation,
not runtime policy.

### Preserve textual edits to generated files

Deferred. Semantic customization keyed by stable tool identity is safer than
patch replay across regenerated source layouts.

### Make Forge own the MCP framework

Rejected. Handwritten MCP applications should not depend on an OpenAPI generator,
and Forge should not own transports, authentication, storage, queues, or events.

## Acceptance criteria

The first stable JSON target must demonstrate:

1. Deterministic output from the same normalized OpenAPI input.
2. Schema validation against a pinned public tool-document version.
3. Atomic JSON, declaration, and manifest generation with matching digests.
4. Exact typed interception for a generated operation when used with the
   companion framework.
5. A non-framework consumer loading and inspecting the same JSON document.
6. Golden HTTP serialization tests for every supported OpenAPI style and media
   type.
7. Explicit diagnostics for every unsupported operation.
8. MCP-facing contract diffs keyed by stable identity.
9. Regeneration that modifies only the generated directory.

## Rollout

### Phase 1: format integration

- Pin the initial public tool-document schema.
- Map the existing MCP target into that format.
- Add schema validation and conformance fixtures.
- Preserve the current TypeScript target during migration.

### Phase 2: declarations and identity

- Finalize stable-ID precedence and alias behavior.
- Emit complete declarations and matching document digests.
- Add typed integration tests with the companion framework.

### Phase 3: regeneration and initialization

- Add atomic output replacement and `--check`.
- Implement the manifest and complete diagnostics.
- Add `forge mcp init` using the versioned framework scaffolding integration.

### Phase 4: contract analysis

- Add generated MCP contract diffs.
- Integrate results with Forge's existing OpenAPI analysis without conflating
  their compatibility policies.

## Open questions

1. What URL and release process own the public tool-document JSON Schema?
2. Should schemas share one document-level `$defs` graph or be self-contained per
   tool?
3. What explicit OpenAPI extension names a stable Forge operation identity?
4. How are stable-ID aliases declared and expired?
5. Which OpenAPI serialization cases define the initial executable baseline?
6. Should `custom-required` tools be emitted by default or require an opt-in
   generation profile?
7. Does the first release emit a tiny typed loader, or only JSON plus a
   declaration?
8. Should the initializer pin Forge and the framework exactly or use tested
   compatibility ranges?
9. Where are cross-repository conformance fixtures published and versioned?
