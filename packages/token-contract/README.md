# @sambl/token-contract

`TokenContractV1` format, Sambl source tokens, contract validation and compilation, and a local CLI for JSX generation. Requires Node.js 22.18+.

```sh
pnpm add -D @sambl/token-contract
pnpm sambl-ui-gen project create --out sambl.contract.json
pnpm sambl-ui-gen --help
```

```ts
import { createDefaultTokenContract } from '@sambl/token-contract';

const contract = createDefaultTokenContract();
```

## Generate JSX

Code generation needs the public API manifest for the library version used by the app. The CLI looks for an installed `@sambl/ui`. You can also point `--api-manifest` at its `dist/ui-code-api.json` or pass a compatible snapshot with `--reference`. If no manifest is available, the command reports which data it needs.

```sh
pnpm add @sambl/ui react@19 react-dom@19
pnpm sambl-ui-gen code button --contract sambl.contract.json
pnpm sambl-ui-gen code link --json
pnpm sambl-ui-gen code link --input router=next
pnpm sambl-ui-gen code link --input router=tanstack
```

To initialize a project from a ZIP, choose a platform, and generate declarations, install `@sambl/ui-config` and run `pnpm sambl-ui-config init ./project.zip`. Design source files and local builds do not require Sambl sign-in. Keep your own contracts and their exports under your project's access rules.

## Other package managers

After installing the package, run its local binary. With pnpm, [`exec` can be omitted](https://pnpm.io/cli/exec) if the name does not conflict with a built-in command.

| Manager | Command |
| --- | --- |
| pnpm | `pnpm sambl-ui-gen code button` |
| npm | `npx sambl-ui-gen code button` |
| Yarn | `yarn sambl-ui-gen code button` |
| Bun | `bun sambl-ui-gen code button` |

`code link` returns a plain link by default. For router variants, `Link asChild` forwards styles to the child link. Set `href` on `NextLink` or `to` on `RouterLink`.
