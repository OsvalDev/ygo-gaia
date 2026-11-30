# Documentation index

This project uses **Spec-Driven Development**: specifications are the source of truth, and code is an implementation of them.

## Lifecycle

```mermaid
flowchart LR
    C["constitution.md"] --> S["specs/NNN-slug/spec.md"]
    S --> P["specs/NNN-slug/plan.md"]
    P --> T["specs/NNN-slug/tasks.md"]
    T --> I["Code + tests"]
    I --> V["Verify vs acceptance criteria"]
    V -->|"gaps found"| S
    D["adr/NNNN-*.md"] -.->|"decisions"| P
```

Spec statuses: `Idea` → `Draft` → `Accepted` → `Implemented` (or `Superseded`).

## Where things live

| Artifact     | Location                                                                                                                                                                             | Purpose                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| Constitution | [constitution.md](constitution.md)                                                                                                                                                   | Non-negotiable principles        |
| Glossary     | [glossary.md](glossary.md)                                                                                                                                                           | Shared vocabulary                |
| Vision       | [product/vision.md](product/vision.md)                                                                                                                                               | Problem, users, goals, non-goals |
| Roadmap      | [product/roadmap.md](product/roadmap.md)                                                                                                                                             | Milestones mapped to specs       |
| Architecture | [architecture/overview.md](architecture/overview.md), [architecture/tech-stack.md](architecture/tech-stack.md)                                                                       | System design and stack          |
| Engineering  | [engineering/coding-standards.md](engineering/coding-standards.md), [engineering/testing-strategy.md](engineering/testing-strategy.md), [engineering/ci-cd.md](engineering/ci-cd.md) | How we build                     |
| ADRs         | [adr/](adr/0000-template.md)                                                                                                                                                         | Why we decided what we decided   |
| Specs        | [specs/README.md](specs/README.md)                                                                                                                                                   | What we build                    |
| Templates    | [templates/](templates/spec-template.md)                                                                                                                                             | Spec, plan and tasks templates   |
