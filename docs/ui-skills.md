# Skills for Sambl UI development

This repository keeps shared agent skills in `.agents/skills/`. The `.claude/skills/` and `.cursor/skills/` entries link to those same instructions. Codex profiles live in `.codex/agents/`. `pnpm test:agents` checks that the skill files and their referenced examples remain present.

| Skill | Use it for |
| --- | --- |
| `sambl-ui-code` | Query the public component API and generate valid JSX with the contract CLI |
| `sambl-ui-interactions` | Preserve accessible interaction and verify it in a browser |
| `create-ui-primitive` | Maintain a public, domain-agnostic component in `packages/ui/src/components/` |
| `create-product-component` | Compose a domain-aware component in a consuming application |
| `independent-review` | Review a completed change without editing it |

The current component source and generated API manifest govern public React parts. A Figma service layer may supply styles without becoming a React component. Use `pnpm -s ui:gen show <name> --json` in this repository or `pnpm sambl-ui-gen show <name> --json` in a consuming project.

The framework-specific skills used by generated applications stay with `packages/create-sambl-app/templates/`. Run `pnpm --filter @sambl/create-sambl-app test:templates` after changing those templates.
