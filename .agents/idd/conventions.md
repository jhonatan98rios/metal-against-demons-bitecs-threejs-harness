# Conventions

## Summary

TypeScript everywhere, Prettier formatting and strict local checks. Game code
lives under `src/game/`, split into layers that ESLint and dependency-cruiser
enforce.

## Languages And Tooling

| Area                   | Choice                                   | Notes                                                                  |
| ---------------------- | ---------------------------------------- | ---------------------------------------------------------------------- |
| Languages              | TypeScript, TSX, CSS, JSON, MJS          | TypeScript-first, `strict: true`.                                      |
| Package Managers       | pnpm                                     | The scripts and hooks use pnpm. `bun.lock` is also present.            |
| Frameworks             | Next.js 16.5, React 19.3, Tailwind CSS 4 | App Router under `app/`.                                               |
| Game Libraries         | BitECS 0.4, Three.js 0.188               | Used only under `src/game/`.                                           |
| Linters And Formatters | ESLint 9, Prettier 3                     | Typed rules in `eslint.config.mjs`; Prettier config in `package.json`. |
| Test Tooling           | Vitest 4                                 | Node environment, no DOM.                                              |

## Formatting

- Indentation: 2 spaces.
- Quotes: single quotes in TypeScript/TSX and config files.
- Line Length: Prettier `printWidth` is 80.
- File Organization: App Router files live in `app/`; tooling and scripts live
  at the repo root or under `tools/`; static assets live in `public/`.

## Naming

- Files: follow Next.js conventions such as `layout.tsx`, `page.tsx`, and
  `globals.css`; config files stay lowercase and descriptive.
- Functions: camelCase for helpers and `main` for the harness entrypoint.
- Classes: PascalCase, used for DOM widgets such as `PlayerHUD`.
- Factories: `createX()` returns an object of functions; systems expose
  `update()`.
- Tests: `<module>.test.ts`.

## Imports And Boundaries

- `app/` imports the game through `@/src/game/...`. Game code uses relative
  imports.
- `core` imports only `core`; `gameplay` and `rendering` may import `core`; `ui`
  may import `core` and `gameplay`.
- `main.ts` and `runLifecycle.ts` connect the layers.
- Circular imports fail `pnpm depcruise`.

## Testing

- Tests sit next to the code they cover, named `*.test.ts`.
- They run in Node. Stub `window` for code that needs it, and check DOM and
  WebGL behavior in a browser.
- Prefer deterministic unit tests that build a real world with `setupWorld()`.

## Logging And Errors

- There is no structured logging library yet.
- Let Next.js, TypeScript, ESLint, and the harness scripts surface failures
  directly instead of swallowing them.
- The harness script should continue returning structured JSON rather than
  free-form logs.

## Library Patterns

| Library Or Tool | Approved Usage Pattern                                                                                          | Avoid                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Next.js         | Use App Router primitives (`app/layout.tsx`, `app/page.tsx`) and export `metadata` from layouts when needed.    | Pages Router patterns or hidden global wrappers.                       |
| Tailwind CSS    | Import `tailwindcss` once in `app/globals.css` and express theme tokens with CSS variables and `@theme inline`. | Ad hoc global CSS that bypasses the theme variables.                   |
| TypeScript      | Keep `strict: true` assumptions in mind and use the configured path aliases for shared code.                    | Disabling type checking or leaning on `any` as a default escape hatch. |
| Harness         | Emit machine-readable JSON and keep check ordering explicit.                                                    | Shell scripts that only print human text.                              |

### ECS and lint patterns

- Numeric component fields come from `sab` in `core/shared/constants.ts`, so
  workers can read them and a new game can clear them.
- Pooled entities are hidden with the `Inactive` tag; queries use
  `Not(Inactive)`.
- `let` needs an ESLint disable comment. Limits: complexity 8, 50 lines per
  function, 500 per file, 5 parameters.
- `// ponytail:` comments explain why a shortcut or limit exists.

## Component Locations

| Component Type        | Preferred Location                           | Notes                                                |
| --------------------- | -------------------------------------------- | ---------------------------------------------------- |
| App route/layout UI   | `app/`                                       | Current web surface.                                 |
| Global styling        | `app/globals.css`                            | Tailwind import and theme variables live here.       |
| Static assets         | `public/`                                    | Icons and other files served by Next.js.             |
| Tooling and scripts   | `tools/`                                     | Harness and future developer automation.             |
| ECS and game rules    | `src/game/core/`                             | Components, entities, pools and systems by domain.   |
| Input and controllers | `src/game/gameplay/`                         | Keyboard, touch, mouse and character movement.       |
| Three.js code         | `src/game/rendering/`, `src/game/scenarios/` | Renderer and level geometry.                         |
| Game DOM              | `src/game/ui/`                               | HUD, modals and overlays.                            |
| Sound                 | `src/game/audio/`                            | Game rules ask with `requestSound`, they never play. |

## Anti-Patterns

- Do not introduce circular dependencies or import cycles.
- Do not let ECS code depend on rendering code.
- Do not add a listener, worker or loop without a matching `destroy()` reached
  from the `stop()` that `start()` returns.
- Do not create an entity per shot, enemy or orb during play; use the pools.
- Do not treat the scaffold README as the source of truth for runtime behavior.

## Evidence

- `package.json`
- `tsconfig.json`
- `eslint.config.mjs`
- `dependency-cruiser.mjs`
- `knip.json`
- `vitest.config.ts`
- `postcss.config.mjs`
- `app/layout.tsx`
- `app/page.tsx`
- `app/globals.css`
- `tools/harness/index.ts`
- `src/game/`
