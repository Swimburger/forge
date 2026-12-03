# Forge product vision: make businesses available to developers and AI

- **Status:** Draft
- **Authors:** TBD
- **Created:** 2026-12-03
- **Discussion:** TBD
- **Demo:** [Forge MCP north-star demo](./forge-mcp-demo.md)
- **Related:** [Forge project toolchains and reproducible generation](./forge-project-toolchains.md)
- **Related:** [Forge repository generation sidecars](./forge-repository-sidecars.md)
- **Related:** [Forge MCP generator and OpenAPI tool artifacts](./mcp-generator.md)
- **Related:** [Portable MCP application framework](./mcp-framework.md)

## Summary

Forge should evolve from a collection of generators into Cloudflare's product
system for turning APIs and existing businesses into experiences for developers
and AI agents.

The product promise is:

> Define a product once. Make it available through every developer and agent
> surface. Ship those surfaces as one continuous product.

Forge remains a developer product, but developers are no longer its only
users. An AI agent should be able to operate Forge on behalf of a business
owner who has a website, a store, or an API but does not have an available
engineering team. The owner describes the outcome, the agent proposes a plan,
and Forge provides the structured system through which the agent builds, tests,
and deploys it.

MCP is the first complete expression of this vision. It requires generation,
runtime behavior, authentication, documentation, hosting, distribution, and
observability. It is not the boundary of the product. Documentation, CLIs,
SDKs, and future agent distribution formats are other projections of the same
product.

## Decision

Forge will be designed as an end-to-end API product system rather than only a
code generator.

```text
website + store + API + product knowledge
                    |
                    v
             Forge product model
                    |
        +-----------+-----------+----------+
        |           |           |          |
        v           v           v          v
       MCP        docs         CLI       other surfaces
        |           |           |          |
        +-----------+-----------+----------+
                    |
                    v
       build, ship, operate, and improve
```

Forge's project model and lifecycle coordinate the complete product.
Product-specific workflows provide the additional depth needed for MCP,
documentation, CLIs, SDKs, and later targets.

The project remains understandable and directly customizable. It produces
portable artifacts and makes generated ownership, tests, and deployment
boundaries explicit. AI agents use those same developer interfaces instead of
creating a simplified product that developers later have to replace.

## Why now

Businesses increasingly reach customers through ChatGPT, Claude, coding
agents, assistants, and agent marketplaces. Having a website or an API does not
make a business usable in those channels. An agent must be able to discover
what the business offers, understand its capabilities, act with the correct
permissions, and complete useful workflows.

Delivering that experience requires API interpretation, agent-oriented design,
documentation, authentication, hosting, distribution, testing, and operation.
The business may not have developers, or its developers may have other
priorities. AI agents can perform much of the work, but they need a
deterministic product system with clear plans, validation, approval points, and
reversible releases. Forge should be that system.

[Fern demonstrates](https://buildwithfern.com/post/mcp-generator) the value of
producing documentation, SDKs, CLIs, and MCP from one specification and one
CLI. Its
[MCP product](https://buildwithfern.com/learn/mcp-generator/get-started/quickstart)
also connects generation to hosting, distribution, analytics, and rollback.
Forge should adopt that end-to-end product lesson while building on
Cloudflare's strengths in compute, security, state, events, and global
operation.

## Positioning

The developer-facing description is:

> Forge turns an API definition into every interface developers and agents use,
> and keeps those interfaces synchronized as the API changes.

The business-facing description is:

> Forge makes your business discoverable and usable by AI.

MCP, documentation, CLIs, and SDKs are delivery mechanisms. The outcomes are
discovery, successful customer actions, adoption, and revenue through developer
and AI channels.

Forge therefore serves four related audiences:

- A business owner wants to reach AI customers without first assembling an
  engineering project.
- An AI agent assesses the business, proposes a plan, operates Forge, and
  explains its work.
- A developer needs source control, local development, customization, tests,
  portable output, and deployment control.
- A platform team needs policy, repeatable releases, shared standards, and
  organization-wide visibility.

## AI readiness

Forge should describe AI readiness in terms a business can act on:

- **Discoverable:** agents and customers can find the business and its
  capabilities.
- **Understandable:** capabilities have accurate descriptions, schemas,
  examples, and guidance.
- **Actionable:** agents can perform useful work instead of only reading about
  the product.
- **Trustworthy:** identity, permissions, confirmation, credential handling,
  and tenant boundaries are enforced.
- **Measurable:** the business can understand adoption, failures, customer
  outcomes, and AI-attributed revenue.

AI readiness is not a score based on the presence of a metadata file. It is the
ability to deliver useful and trustworthy business outcomes through AI
channels.

## Forge lifecycle

Forge covers the lifecycle of an API product:

```text
Define -> Build -> Ship -> Operate -> Improve
```

### Define

Forge understands the product's capabilities, types, authentication, errors,
events, examples, and lifecycle state. OpenAPI is a primary input, not
necessarily the only one. Existing documentation, a store catalog, handwritten
behavior, or another API description may also contribute.

### Build

Forge projects the product into the surfaces its audiences need. Developers or
agents select what to expose, organize capabilities, add product guidance, and
combine generated behavior with handwritten behavior.

### Ship

A release publishes the relevant surfaces together. An API change is not fully
shipped while the documentation, agent surfaces, or other product experiences
that expose it remain stale.

### Operate

Forge provides a coherent view of releases, availability, authentication,
security, usage, failures, and rollback. Cloudflare provides the most complete
hosted path, while supported outputs remain portable.

### Improve

Operational evidence informs the next release. Forge can show which
capabilities people and agents use, where calls fail, what customers attempt to
do, and which actions produce business outcomes. This does not imply training
models on customer traffic. It means providing actionable feedback under the
business's retention and privacy policies.

## One product, many surfaces

Forge should model a capability independently of how it is presented. A single
business action, such as refunding a payment, may appear as an API operation,
SDK method, CLI command, documentation page, MCP tool, confirmation form,
authorization rule, and audit event.

Connecting those identities enables consistent documentation, coordinated
releases, testing, breaking-change detection, and product analytics.

The initial surfaces include:

- MCP servers and related agent experiences;
- human and agent-readable documentation;
- product CLIs;
- SDKs and examples;
- infrastructure and policy artifacts;
- discovery, connection, and marketplace metadata.

SDKs remain valuable, especially for developer-facing APIs, but they are one
surface rather than the center of the product. A business may prioritize MCP,
documentation, and AI distribution without prioritizing SDK generation.

## Agent-operated, developer-controlled

The Forge CLI and related interfaces serve developers directly and provide a
stable automation surface for AI agents. An agent should be able to assess a
product, prepare a plan, explain generated and handwritten changes, identify
business decisions it cannot infer, validate the result, and present the
release before deploying it.

The consequential decisions remain explicit. Forge cannot infer business
authorization, legal requirements, security policy, or product intent from a
schema. The responsible person approves what customers can do, how they
authenticate, and which actions require confirmation.

The [Forge MCP north-star demo](./forge-mcp-demo.md) shows this experience from
the business owner's first question through a deployed integration and a real
conversational test.

## Documentation

Documentation is a product output rather than a separate cleanup step. The same
product model should drive capability references, schemas, examples,
permissions, connection instructions, compatibility, and contract changes.

Automatic documentation has an important limit. Forge can accurately document
generated and declaratively customized capabilities. Once arbitrary code
renames, removes, combines, intercepts, or replaces a capability, the original
OpenAPI document is no longer the complete source of truth. Runtime-only
behavior may require inspectable metadata or developer-supplied documentation.

This vision does not restrict customization to solve that problem. Forge should
document what it can know, disclose the boundary, and leave the exact design to
later work.

## Cloudflare's role

Cloudflare already helps businesses make websites and APIs available, secure,
and fast on the internet. Forge extends that relationship to developer and AI
channels.

Cloudflare can provide the complete path from assessment to a deployed and
operated product: global compute, domains and routing, security, identity,
state, event delivery, observability, and release operation. The project should
still produce understandable and portable artifacts so that developers retain
control and can run supported outputs elsewhere.

The strategic statement is:

> Cloudflare made your business available on the internet. Forge makes it
> available to AI.

## Product principles

- **Lead with outcomes.** Business users see customer capabilities, risk,
  adoption, and revenue. Protocol details remain available when needed.
- **Agent-operated, developer-controlled.** Agents and developers work through
  the same inspectable project and release process.
- **Plan before applying.** Proposed capabilities, permissions, changes, and
  deployment effects are reviewable before consequential actions.
- **Generated and handwritten behavior coexist.** Forge derives what it can
  without preventing direct customization.
- **Hosted experience, portable product.** Cloudflare provides the most
  integrated path without making portability an afterthought.
- **One continuous product.** Surfaces that describe the same capability should
  not drift into unrelated releases.
- **Honest automation.** Forge distinguishes inferred, generated, validated,
  simulated, and handwritten behavior.

## Success measures

Forge succeeds when it reduces the time from an existing business or API to a
validated product for developers and agents. Measures include successful
discovery, connection, authentication, and actions; the amount of work an agent
can prepare for developer or owner approval; consistency across product
surfaces; regressions caught before release; and customer usage or revenue
attributable to those surfaces.

## Relationship to existing MCP RFCs

This RFC supplies the product context for two narrower designs:

- [Forge MCP generator and OpenAPI tool artifacts](./mcp-generator.md)
  describes how Forge derives deterministic MCP artifacts from OpenAPI.
- [Portable MCP application framework](./mcp-framework.md) describes the
  runtime, composition, authentication, state, events, and infrastructure
  boundary for an MCP application.

Those RFCs remain useful and independent. They should not absorb the complete
product lifecycle or business positioning. Future RFCs may define the common
project model, CLI lifecycle, visual product experience, hosted operation, AI
readiness assessment, and analytics.

## Non-goals

This RFC does not decide command names, configuration syntax, package or
repository ownership, the internal product model, marketplace publication
processes, pricing, or which Cloudflare service implements each hosted
capability. It does not require support for every input format, product surface,
or agent host in the first release.

## Open questions

- What is the smallest product model that can coordinate multiple surfaces
  without coupling their implementations?
- Which AI readiness checks can Forge validate automatically, and which require
  business confirmation?
- What must be true before Forge describes a business as ready for a particular
  agent host or marketplace?
- How should Forge separate product analytics from infrastructure observability
  and sensitive request data?
- What is the correct relationship among Forge, a portable MCP framework,
  Cloudflare's deployment tooling, and Astro-powered documentation?
