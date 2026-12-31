# UI style guide

Use the project design through `SamblProvider`, component recipes, tokens, and Sambl core style props. Check the installed component API with `sambl-ui-gen show <name>` before composing parts. Avoid hardcoded colors, sizes, and focus treatments when the design system supplies them.

Use semantic HTML and native interactions. Give every control a useful label. Preserve focus, keyboard actions, disabled and read-only behavior, and contrast in both themes. Prefer responsive core props and test at narrow widths. A product component should keep its visible states and actions understandable without relying on color alone.

Keep component-specific styles next to the component when core props do not cover them. Use the existing CSS conventions. Do not add global selectors for one component. Run Biome before committing and inspect the rendered result in a browser when changing the interface.
