# Forge repository generation sidecars

- **Status:** Draft
- **Authors:** TBD
- **Created:** 2026-12-03
- **Discussion:** TBD
- **Vision:** [Forge product vision](./forge-product-vision.md)
- **Related:** [Forge MCP generator and OpenAPI tool artifacts](./mcp-generator.md)
- **Companion:** [Forge project toolchains and reproducible generation](./forge-project-toolchains.md)

## Summary

This RFC defines how an existing product repository uses Forge as a generation
sidecar.

A repository generation sidecar is a build-time integration, not a runtime
process. The existing repository continues to own its application, handwritten
code, tests, packaging, and release pipeline. Forge owns declared generated
directories and refreshes them from committed API descriptions and
configuration.

The generated output is ordinary repository code. It can be reviewed, tested,
and committed with the rest of the product. CI verifies that it matches the
locked Forge toolchain and inputs.

CF CLI is the motivating example: the CLI has its own GitHub repository and
release process, while Forge generates code inside that repository. Forge is a
development dependency of the product rather than the product's runtime or
host.

## Decision

Forge supports two adoption modes:

### Forge-managed product

Forge initializes and operates a complete product surface:

```sh
forge mcp init
forge mcp serve
forge mcp deploy
```

### Repository generation sidecar

Forge joins an existing repository and generates one or more parts of its
product:

```sh
forge init
forge source add specs/api.yml
forge cli init
forge cli run
forge generate --check
```

Both modes use the same sources, configuration model, product commands, and
generated ownership rules. A repository can use both modes for different
products.

## Goals

- Add Forge to an existing repository without replacing its application
  structure or release pipeline.
- Keep generated code visible, reviewable, and testable.
- Make generated ownership explicit and prevent regeneration from overwriting
  handwritten code.
- Reproduce generation through exact toolchain pins and committed inputs.
- Support several products that can upgrade together or independently.
- Preserve one coherent `forge` interface even when physical sidecar packages
  exist.
- Allow developers and AI agents to operate the same repository workflow.
- Fit existing package managers, monorepos, and CI systems.

## Non-goals

- Running a companion process next to the application in production.
- Requiring a repository to adopt Forge's preferred application layout.
- Making Forge the package manager, build system, or release orchestrator for
  the whole repository.
- Merging arbitrary textual edits made inside generated directories.
- Hiding generated changes from code review.
- Requiring every generated product to share one Forge version.
- Defining the runtime architecture of an MCP server or generated CLI.

## Repository model

A representative repository is:

```text
specs/
  catalog.openapi.yml
  events.asyncapi.yml
tools/
  forge/
    cli/
      package.json
    mcp/
      package.json
forge.yml
forge.lock
src/
  generated/
    cli/
    mcp/
  cli/
  mcp/
package.json
pnpm-lock.yaml
```

The `tools/forge` directories are optional physical generation units. They can
pin different Forge versions through the repository's existing package manager:

```json
{
  "private": true,
  "devDependencies": {
    "@cloudflare/forge": "0.3.2"
  },
  "scripts": {
    "generate": "forge generate --product cli",
    "check": "forge generate --product cli --check"
  }
}
```

Most repositories should not need to know or navigate this layout. The
top-level `forge` launcher and root scripts dispatch commands to the effective
toolchain described by `forge.lock`.

Alternative layouts are valid. A small repository may use one root development
dependency and no `tools/forge` directory. A non-JavaScript repository may use
a checked-in launcher or another supported installation mechanism.

## Ownership boundary

Every sidecar integration declares generated roots. Forge may replace files
inside those roots during generation.

```text
Forge owns:       src/generated/cli/
Forge owns:       src/generated/mcp/
Repository owns:  every other path
```

Forge refuses to generate into an undeclared non-empty directory unless the
repository explicitly adopts it as generated output.

Generated files include a header or adjacent manifest identifying them as
Forge-owned. Handwritten imports, composition, authentication policy, business
logic, and product customization live outside generated roots.

When a product requires custom code to participate in generation, its path is
declared as an input. Forge reads it but does not rewrite it.

## Committed generated code

The default sidecar workflow commits generated code.

This provides:

- visible generated changes in pull requests;
- builds that do not require Forge at application-install or runtime time;
- compatibility with existing tests and package publication;
- review of generator upgrades before release;
- simple rollback with the rest of the repository.

A target may support build-time-only output when a repository deliberately
chooses it, but that is a target policy rather than the sidecar default. The
repository must still preserve sufficient manifests to reproduce and diagnose
the generation.

Generated code is never hand-edited. A required change belongs in the source
description, an overlay, Forge configuration, or handwritten composition. If a
team edits a generated file, the next `forge generate --check` reports drift.

## Configuration

The root `forge.yml` describes the logical project:

- source descriptions;
- products;
- generated roots;
- overlays and handwritten inputs;
- target-specific configuration.

The companion [project toolchains RFC](./forge-project-toolchains.md) assigns
exact toolchains in `forge.lock`.

Physical sidecar package files contain installation mechanics and scripts, not
a second competing product definition. When a generation unit needs a local
configuration fragment, the root project references it explicitly.

## Developer workflow

The first adoption flow is:

```sh
forge init
forge source add specs/api.yml
forge cli init
forge cli run
```

`forge init` creates project configuration without changing the existing
application structure. Product initialization declares generated roots and adds
the minimum integration files required by that product.

The normal update flow is:

```sh
forge lint
forge generate
forge diff
pnpm test
git diff
```

Developers review generated changes alongside handwritten changes. Existing
repository commands remain valid; Forge does not require tests, builds, or
releases to be invoked through Forge.

Product development uses the same toolchain as generation:

```sh
forge cli run
forge mcp serve --inspect
```

This prevents a development server from interpreting artifacts differently
from the generator that produced them.

## CI workflow

CI installs the repository's locked dependencies and runs:

```sh
forge lint
forge generate --check
forge diff --check
```

The repository may wrap these commands in its existing task runner:

```json
{
  "scripts": {
    "generate": "forge generate",
    "generate:check": "forge generate --check"
  }
}
```

`forge generate --check` regenerates into an isolated location or compares
manifests and fails when committed outputs are stale. It does not modify the
working tree.

CI then runs the repository's normal tests and build. Forge reports which source,
product, and toolchain produced any drift.

## Upgrades

The repository upgrades a generation unit deliberately:

```sh
forge toolchains
forge upgrade cli --to 0.4.0
forge generate --product cli
forge diff --product cli
```

The upgrade changes the exact pin, regenerates the affected output, and leaves
the result for review. It does not change unrelated products.

The physical package-manager command is an implementation detail. A repository
can use it directly when needed, but the normal Forge workflow should not
require developers to enter a sidecar directory.

## Generated provenance

Every generated root has a manifest recording:

- the Forge producer and exact version;
- the target and target-format version;
- source and configuration digests;
- external plugin identities and versions;
- the declared generated root;
- the generation unit identity.

The manifest allows a pull request, CI job, or support tool to explain why an
output changed without exposing Forge's internal representation.

## AI-agent workflow

The sidecar model gives an AI agent bounded, inspectable operations. The agent
can add a source, initialize a product, regenerate, run tests, and present a
normal repository diff for approval.

The agent does not need permission to replace the application or invent a
release pipeline. It works through the same generated roots and checks as a
developer. Consequential repository changes and external releases remain
subject to the repository's normal review and approval process.

## Relationship to complete product generation

Sidecar adoption and complete product generation share the same Forge model.
They differ in ownership:

- In a sidecar repository, the existing product owns the application and
  release pipeline; Forge owns declared generated roots.
- In a Forge-managed product, Forge may initialize more of the application and
  provide first-party development and deployment commands.

A product can move between these modes without changing its source
descriptions. For example, a generated CLI may remain a sidecar inside an
existing repository while an MCP server uses Forge's complete serve and deploy
path.

## Acceptance criteria

- An existing repository can adopt Forge without moving handwritten code.
- Generated roots and handwritten roots have an explicit ownership boundary.
- Generated code can be committed, reviewed, tested, and rolled back normally.
- CI detects drift without modifying the working tree.
- A repository can use one toolchain for all products or isolate one product.
- Developers invoke one `forge` interface rather than entering physical sidecar
  packages.
- Forge generation is not required at application runtime.
- An AI agent can prepare changes as a normal repository diff.

## Open questions

- Should committed generated code remain the default for every target, or can a
  target choose a different default?
- How should Forge adopt a directory that already contains generated and
  handwritten files?
- Which generated-file markers are appropriate for languages that discourage
  file headers?
- Should root task-runner integration be generated or only documented?
- How should monorepos share source descriptions without coupling generation
  units?
