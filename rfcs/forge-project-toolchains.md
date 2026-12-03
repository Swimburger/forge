# Forge project toolchains and reproducible generation

- **Status:** Draft
- **Authors:** TBD
- **Created:** 2026-12-03
- **Discussion:** TBD
- **Vision:** [Forge product vision](./forge-product-vision.md)
- **Related:** [RFC 0002: Versioning and downstream compatibility](./0002-versioning-and-compatibility.md)
- **Companion:** [Forge repository generation sidecars](./forge-repository-sidecars.md)

## Summary

This RFC defines how a repository pins, selects, and upgrades the Forge
toolchains that produce its generated products.

[RFC 0002](./0002-versioning-and-compatibility.md) defines how Forge releases
and communicates compatibility. This RFC defines how a consuming repository
uses those releases reproducibly.

The generation pipeline, not Forge's internal representation, is the versioned
unit. One Forge version parses, normalizes, and generates a product from its raw
sources. A repository can use one exact Forge version for every product or give
an independently evolving product its own exact version.

Developers still invoke one `forge` command. A thin launcher reads project
configuration and a lock file, selects the effective toolchain, and dispatches
the command. Physical sidecar packages, package aliases, or cached binaries are
implementation details.

## Decision

A Forge project has two separate files:

- `forge.yml` describes sources, products, and generation configuration.
- `forge.lock` records the exact Forge toolchain that reproduces each product.

Most projects use one version:

```yaml
lockVersion: 1
default: 0.3.2

products:
  cli: inherit
  mcp: inherit
```

A product receives an override only when it needs an independent upgrade:

```yaml
lockVersion: 1
default: 0.3.2

products:
  cli: inherit
  mcp: 0.4.0
```

Every effective value is an exact version. Compatibility ranges are not
allowed in `forge.lock`.

The effective toolchain executes the complete pipeline for that product:

```text
raw sources -> parse -> normalize -> generate -> artifacts and manifest
```

An internal representation produced by one Forge version is never passed to a
different version. The internal representation remains private and can evolve
with Forge.

## Goals

- Reproduce generated output from committed sources, configuration, and lock
  data.
- Keep the common case to one exact Forge version per repository.
- Allow one product or a deliberate group of products to upgrade separately.
- Preserve one coherent `forge` command for developers, CI, and AI agents.
- Keep parser, normalization, and generator behavior coupled within one
  toolchain.
- Make generated provenance and upgrades reviewable.
- Avoid publishing and versioning Forge's internal representation as a product.
- Support repository generation sidecars without exposing their physical
  layout to users.

## Non-goals

- Changing Forge's release version or compatibility policy from RFC 0002.
- Defining a stable serialized internal representation.
- Allowing arbitrary combinations of parsers and generators from different
  Forge releases.
- Building a new package manager or general-purpose toolchain downloader.
- Requiring every product in a repository to use a different Forge version.
- Hiding generated changes during an upgrade.
- Guaranteeing byte-for-byte output across different operating systems when a
  target itself is not deterministic.

## Generation units

A generation unit is the smallest set of products that must use and upgrade one
Forge pipeline together. It contains:

- the raw source descriptions it consumes;
- the relevant Forge configuration;
- one exact Forge version;
- any exact external target-plugin versions;
- its generated outputs and manifests.

A generation unit may contain one product or several products that intentionally
move together. The repository is not automatically one generation unit.

For example, a CLI and its documentation may share a unit if they are released
together, while an MCP server may use a separate unit while its generator is
changing quickly.

Generation-unit boundaries should follow release and upgrade ownership, not the
number of directories in a repository. Creating a unit for every target without
a reason adds upgrade and installation cost.

## One front door

Developers and agents invoke one `forge` command. The launcher is responsible
for:

1. finding the project root;
2. reading `forge.yml` and `forge.lock`;
3. determining which product or aggregate command is being invoked;
4. resolving the effective exact toolchain;
5. invoking that toolchain with the raw sources and product configuration;
6. preserving exit codes, structured diagnostics, and output contracts;
7. combining results for aggregate commands.

The launcher does not parse an API description or reinterpret an internal
representation. It coordinates complete Forge engines.

The mechanism used to locate an engine is outside this RFC. A repository may
use package-manager workspaces, exact package aliases, checked-in launchers, or
a local tool cache. Normal generation must not silently replace a locked
toolchain or require a network request when the locked dependencies are already
installed.

## Command routing

Commands route according to their ownership:

- Project mutation and source analysis use the default toolchain.
- Product commands use that product's effective toolchain.
- Development commands use the same toolchain that generated the product.
- Aggregate commands dispatch to every affected generation unit.

For example:

```sh
forge source add specs/api.yml  # default toolchain
forge lint                      # default toolchain
forge cli run                   # CLI toolchain
forge mcp serve                 # MCP toolchain
forge generate                  # every configured generation unit
forge diff                      # aggregate semantic reports
```

An aggregate command passes raw sources and configuration to each selected
engine. It never parses once and shares the resulting internal model across
versions.

If units report incompatible diagnostics or manifest versions, the launcher
reports which unit failed instead of attempting to reinterpret its output.

## Lock-file behavior

`forge.lock` is committed to source control. It is generated and updated by
Forge rather than edited as the primary workflow.

The lock file records:

- its own format version;
- the default exact Forge version;
- product inheritance or exact overrides;
- exact external target-plugin versions when applicable;
- integrity or package-resolution data required by the selected distribution
  mechanism.

`forge.yml` may declare products and configuration but does not declare floating
toolchain ranges. Toolchain selection belongs to `forge.lock` so configuration
changes and implementation upgrades remain distinguishable in review.

Removing a product removes its lock entry only through an explicit project
update. A stale entry is diagnosed rather than silently ignored.

## Generated provenance

Every generated product includes a machine-readable manifest. At minimum, it
records:

```json
{
  "producer": {
    "name": "forge",
    "version": "0.3.2"
  },
  "target": {
    "name": "mcp",
    "version": "1.0"
  },
  "sourceDigest": "sha256:...",
  "configDigest": "sha256:..."
}
```

When external target plugins participate, their identity, version, and digest
are recorded too.

The manifest allows CI and reviewers to answer:

- which Forge version produced the output;
- which target contract it implements;
- whether the committed sources or configuration have changed;
- whether two generated directories came from the same generation unit.

The manifest is a provenance contract, not a serialized Forge internal model.

## Upgrades

Upgrades are explicit and scoped:

```sh
forge upgrade --to 0.4.0
forge upgrade mcp --to 0.5.0
forge toolchains
```

`forge upgrade --to` updates the default toolchain and products that inherit it.
It does not replace explicit product overrides.

`forge upgrade mcp --to` creates or updates the MCP override without changing
the CLI or other products.

An upgrade performs or prepares this review sequence:

1. update the selected exact pin;
2. install or resolve the selected toolchain through the repository's existing
   dependency mechanism;
3. regenerate only the affected units;
4. compare old and new manifests;
5. report semantic source and product-contract changes through `forge diff`;
6. run the affected product tests;
7. leave generated changes for normal code review.

Forge does not treat regenerated output as equivalent merely because generation
succeeded. Changed generated code remains visible to reviewers.

## CI and reproducibility

CI installs the committed exact dependencies and runs:

```sh
forge generate --check
forge diff --check
```

`forge generate --check` fails when committed generated artifacts do not match
the locked toolchain, sources, and configuration.

`forge diff --check` applies the repository's policy for disallowed product
contract changes. The exact policy is product-specific and outside this RFC.

CI must identify the generation unit and effective Forge version in failures.
It must not update `forge.lock` or install a newer compatible version as a side
effect of checking the repository.

## Failure behavior

Forge fails with an actionable diagnostic when:

- `forge.lock` is missing for a command that requires reproducible output;
- a lock entry contains a range rather than an exact version;
- a configured product has no effective toolchain;
- the locked toolchain is unavailable from the repository's dependency setup;
- a product manifest does not match its effective toolchain;
- an aggregate command receives a report format it cannot combine;
- configuration attempts to pass an internal representation between units.

Diagnostics name the affected product or generation unit and the command that
repairs or upgrades it when one is available.

## Relationship to repository sidecars

The companion
[repository generation sidecar RFC](./forge-repository-sidecars.md) defines how
an existing repository adopts Forge without giving Forge ownership of the
application or release pipeline.

Sidecar packages are one way to install exact toolchains for independent
generation units. This RFC deliberately keeps that physical layout behind the
single `forge` interface.

## Acceptance criteria

- A new project can lock every product to one exact Forge version.
- One product can receive an exact override without changing the others.
- Project, product, and aggregate commands resolve the specified effective
  toolchains.
- No command passes a Forge internal representation across version boundaries.
- Generated manifests record the complete producer and input provenance.
- `forge generate --check` detects output produced by a different toolchain or
  input set.
- An upgrade regenerates and reports only affected generation units.
- Developers never need to enter or invoke a physical sidecar package directly.

## Open questions

- Should the launcher have an independent release channel from the Forge engine,
  or can the installed Forge package provide both roles initially?
- Which manifest fields must be stable across Forge versions so aggregate
  commands can combine reports safely?
- When should two products share a generation unit by default?
- Which existing package-manager lock data should `forge.lock` reference rather
  than duplicate?
- How should air-gapped repositories provision newly selected toolchains?
