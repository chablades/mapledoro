# CLAUDE.md

## Project Overview

MapleDoro is a MapleStory community web app (character tracking, gameplay tools, live event info). All user data lives in localStorage; server-side caching uses Redis.

**Next.js 16** (App Router, typed routes), **React 19**, **TypeScript 7** (strict). Styling is inline styles plus plain CSS, with every theme color a CSS variable (no Tailwind, no CSS-in-JS): shared rules in `globals.css`, and a component's own rules in a `.css` file beside it that the component imports. No runtime `<style>` blocks; the one exception is the theme stylesheet in the root layout. State is hooks + Context (theme) + localStorage. Server side: Redis (ioredis) for the char-lookup cache and bug report rate limits, Nexon CDN patch notes, Discord Sunny Sunday + Miracle Time. Lint is oxlint (type-aware via tsrs, plus oxlint-plugin-lucid's recommended ruleset), configured in `.oxlintrc.json`. Charts use `react-chartjs-2` / `chart.js`, with hand-rolled SVG for small one-offs.

## Behavioral Guidelines

- **Think first.** State assumptions; surface alternatives instead of silently picking one; push back when warranted.
- **Simplicity first.** Minimum code that solves the problem: no speculative features, single-use abstractions, or impossible-case handling.
- **Surgical changes.** Touch only what was asked; match existing style.
- **No em dashes** in anything you write: UI copy, changelog entries, docs, comments. Use a comma, colon, parentheses, or a new sentence.

## Context Discipline

Tool output stays in context for every later request, so one careless command inflates the whole session.

- **Never Read whole**; grep for the entries you need. Data: anything under `manifests/` (up to 35 MB), `public/data/`, `*.generated.ts`, mystic-frontier `potentialsData.ts` and `familiarTraits.ts`, `familiarsData.ts`, `hexa-classes.ts`, `cubing-data.ts`, `exp-calculator-data.ts`. Components: `CharacterProfileOverviewScreen.tsx`, `ExpCalculatorWorkspace.tsx`, `StatsSetupStep.tsx`, `EquipmentSetupStep.tsx`.
- **Anchor greps to a specific name**, never a family. Bash truncates long output *silently*, so a wide pattern returns a confidently incomplete answer rather than an error.
- Prefer targeted `offset`/`limit` Reads once you know where you're going.

## Changelog

Player-visible changes (new tool or capability, bug fix, meaningful behavior change) get an entry in the `CHANGELOG` array in `src/app/changelog/entries.ts`, as part of the same work. Skip internal work (refactors, tests, tooling, docs) and polish players wouldn't notice (spacing, restyling, small copy edits). When in doubt, leave it out.

- Add to today's entry, creating one at the top if absent (newest first). The array is long; Read only its head.
- `type`: `added` (new tool/capability), `changed` (tweak to existing behavior), `fixed` (bug fix).
- One short plain sentence per change, written for players, naming the tool: "Fixed the Liberation Tracker wiping saved progress in some cases."

## Build, Lint & Test

All three must pass before work is complete. Skip the build and tests for text-only changes (copy, changelog, comments) touching no JSX, types, or logic. Build and tests only need output on failure:

```powershell
$out = npm run build 2>&1; if ($LASTEXITCODE -ne 0) { $out }
$out = npm test 2>&1; if ($LASTEXITCODE -ne 0) { $out }
```

(bash: `out=$(<cmd> 2>&1); [ $? -ne 0 ] && echo "$out"`)

Scope lint to changed files, including staged and new ones. Always read its output: many rules are warnings, which exit 0. Fix every error and any warning your change introduced; leave existing warnings alone.

```powershell
$files = @(git diff HEAD --name-only --diff-filter=ACMR -- '*.ts' '*.tsx') + @(git ls-files -o --exclude-standard -- '*.ts' '*.tsx')
if ($files) { npx oxlint $files }
```

```bash
files=$(git diff HEAD --name-only --diff-filter=ACMR -- '*.ts' '*.tsx'; git ls-files -o --exclude-standard -- '*.ts' '*.tsx')
[ -n "$files" ] && npx oxlint $files
```

Run the full `npm run lint` when the change touches shared config or a widely-imported helper, where scoping to the diff could miss a ripple effect.

## Code Rules

- **`react/set-state-in-effect`**: no bare `setState()` in `useEffect`. Use lazy `useState` initializers, `useSyncExternalStore`, or `useRef` + DOM mutation.
- **localStorage writes go inside state updaters**, not a `useEffect` watching state, so the write stays atomic with the state change.
- **`lucid/cognitive-complexity`**: cap 18. Extract cohesive sub-steps (parser, validator, renderer) or `eslint-disable` if any split would be artificial. Don't micro-shuffle branches.
- **Clickable elements:** prefer a real `<button>` (reset via `background: none; border: none; padding: 0; font: inherit; text-align: inherit`). Use `role="button"` + `tabIndex={0}` + Enter/Space `onKeyDown` only when `<button>` can't work (e.g. nested interactive content).
- **No `autoFocus`.** Focus once on mount via a ref callback guarded by a `useRef(false)` flag. Don't guard on `document.activeElement` alone: it re-fires every render and steals back focus the user moved.
- **Minimum font size 0.75rem (12px).**
- **Internal links** use `next/link`. For images, see Image Policy.
- **Extract large inline `style={{…}}` objects** into named `CSSProperties` vars outside JSX.
- **No unused `export`s**: don't `export` a type used only in its own file.

## Key Patterns

**Route pages** (`src/app/{tools,games}/<name>/page.tsx`) are thin `"use client"` shells wrapping a workspace in `AppShell`. Workspace layout: outer `.page-content`, inner `.tool-container` (both in `globals.css`), with `<ToolHeader>` first, then panel sections.

**Typed routes** are on, so every link-registry `href` is `Route` from `next`, not `string` (`nav-links.ts`, `quickTools.ts`, `AppShell`'s `FOOTER_LINKS`, the tools/games/guides card arrays). Renaming a route directory fails the build until all are updated; only the route portion is checked, so template-literal hrefs work.

**SSR/client gate:** `useMounted()` (`src/lib/useMounted.ts`) for localStorage reads; false during SSR/hydration, true after mount.

**Shared tool controls** are global CSS classes that carry both shape and theme colors: `className="tool-input"` (text/number/date), `"tool-select"`, `"tool-textarea"`, `"tool-field-label"`, `"tool-panel-title"`, `"tool-panel"` (a tool page's standard section, used with `panel-card`), and `"tool-dialog-btn"` (secondary by default; add `"tool-dialog-btn-primary"`). Don't restate their colors inline; to change a control everywhere, extend the class. `Field`, `Toggle`, `PillGroup`, `ToolNumberInput`, `ActionButton`, and `PanelDivider` live in `shared-ui.tsx`. Prefer `ToolNumberInput` to a raw `type="number"`: its draft state keeps half-typed values (`0.`) that a number input reports as empty. Raw inputs are right only where an empty or out-of-range value is meaningful (star force trial count, cubing's validation error).

**Buttons and menu rows** are global classes as well, and their states live in CSS. Put the state on the element (`aria-pressed`, `disabled`, or a `data-` attribute) and let the class style it: don't write a `fooStyle(active)` function, and don't set `e.currentTarget.style` in a hover or focus handler.

- Characters pages: `btn` (bordered neutral button) with `btn-primary`, `btn-sm`, `btn-pill`, `btn-danger` / `btn-success`; `btn` with `aria-pressed` is the chosen option of an either/or pair.
- Anywhere: `link-btn` (underlined text link), `icon-btn` (26px icon square), `tab-btn` / `tab-btn-square` (fills with the accent when `aria-pressed`), `section-btn` (Clear and Max All in a section header), `btn-reset` (bare wrapper).
- Picker and dropdown rows: `menu-option`, with `data-highlighted` for the keyboard cursor, `data-current` for the picked value, and `menu-option-clear` for the row that empties the pick.
- Tools: `tool-toggle` (the `Toggle` look), `tool-chip-btn` and `pill-btn` (`aria-pressed`), `tool-check-item` (`data-on`).
- One-off focus and hover states: `focus-ring`, `hover-text`, `hover-tint`, `hover-wash`, `hover-grow`. The resting value has to come from the class too, because an inline value beats `:hover`.

**Shared tool modules** (`src/features/tools/`): `usePerCharacterToolState.ts` (per-character load/save, character list, `?character=` seed), `useLazyChart.ts` (defers chart.js to first chart render), `date.ts` (date formatting), `useCardReorder.ts` (drag to reorder).

**Tool storage:** four localStorage keys. Per-character tool data (symbols, liberation, astra, hexa skills, mystic frontier, exp calculator, stat optimizer) lives in each character's `tools` field in `mapledoro_characters_store_v1` via `characterToolStorage.ts` (with no character selected, `usePerCharacterToolState` saves to a `<toolKey>NoCharacter` slot in the global store instead); global data (dailies, event planner, boss crystals, trace restoration, New Players guide progress, home tool selection) in `mapledoro_tools_v1` via `globalToolsStore.ts`; game results (Mapledle, BGM Guesser) in `mapledoro_games_v1`, one section per game, via `gamesStore.ts`'s `readGameSection`/`writeGameSection` (game modules never touch the key directly); the Drop Tracker in its own `mapledoro_drop_tracker_v1` (uncapped event log, deliberately out of the shared blob). The characters, tools and games stores are each a `createLocalStore` (`src/lib/localStore.ts`), which owns the cached read, the write-failure banner and change subscription. A read hands back a shared object: never mutate it, build the next value and write that.

## Color & Contrast

Themes live in `src/components/themes.ts` (12 accent themes x light/dark). **Theme colors are CSS variables.** `THEME_CSS` (rendered once in the root layout) defines them, and the `data-theme` / `data-mode` attributes on `<html>` select the set, so a theme switch re-renders nothing. The server sends every page with the default pair, and `THEME_INIT_SCRIPT` (in the root layout's `<head>`) swaps in the visitor's saved one from localStorage before the first paint. That is what lets every page be built once and served from cache, so never read cookies, headers or anything else per-visitor in a server component, and draw anything that depends on the mode from `data-mode` in CSS (the nav's light/dark toggle is the example) rather than from `useTheme()`, which only knows the saved value once React has hydrated. In components, `import { theme } from ".../components/themes"` and write `color: theme.muted`: each value is `var(--muted)`, not a hex. There is no `theme` prop and no theme parameter; never add one. Because the values are variable references, never concatenate or parse them: use `alpha()` for translucency and `lightDark(light, dark)` for a one-off color that differs by mode. Only canvas drawing (the charts) needs real hex values, from `useThemePalette()` in `ThemeContext.tsx`. **The palette is tuned to WCAG AA (4.5:1) and must stay there.** Odd-looking hex values are OKLCH contrast fits; don't round them. The `accent` / `accentText` / `accentOn` split is documented at the definition site in `themes.ts`; read those doc comments before using an accent as ink. Status colors work the same way through `src/components/statusColors.ts` (`statusText(kind)` is also a variable); never hardcode `#10b981`, `#ef4444`, and friends.

## Image Policy

Game art comes from the self-hosted **MapleResource API** (`haku.network`), via pure id→URL components in `src/components/ResourceImage.tsx` (`src/lib/mapleResource.ts`): `<ItemIcon>`, `<MobSprite>`, `<NpcSprite>`, `<SkillIcon>`, `<HexaSkillIcon>`, `<ErdaSkillIcon>`, `<MarkIcon>` (`ui-mark`, for BGM Guesser's answer icons). Host = `NEXT_PUBLIC_RESOURCE_BASE`; new hosts go in both `next.config.mjs` `remotePatterns` and `TRUSTED_IMAGE_HOSTS` (`src/lib/trustedImageHosts.ts`).

- **Use `next/image` with `unoptimized`** for game art (the optimizer wastes transformations and degrades small pixel sprites). Raw `<img>` only when `next/image` can't work, with an `eslint-disable @next/next/no-img-element`.
- **Error fallbacks:** dual-render with refs (`display:none` on the fallback, swap via `onError`), not `useState`, which costs a re-render. State is fine when the fallback needs logic refs can't express (`CharacterAvatar`'s retry + load-timeout flow).
- **Item icons** default to shadowless `iconRaw.png`; pass `shadow` for framed `icon.png` (inventory only). The `revealed` variant is documented on `ItemIcon`.
- **Boss icons** have no component; use `bossIconUrl(id)` (`ui/boss` URL); stored as `icon` strings in boss data (`bosses.ts`, `liberation-data.ts`, `astra-data.ts`, `trace-restoration-data.ts`).
- **Familiars:** `<FamiliarCardSprite>` (`src/components/FamiliarCardSprite.tsx`) is the one portrait component; pass `spriteMobId ?? mobId` as its `mobId` (the fallback chain is documented on the component). Mob/card-backed ones elsewhere use `<MobSprite>`/`<ItemIcon>` per manifest `spriteFrom`.
- **Finding IDs:** grep `manifests/v273/<type>.json` for the exact `name` (see Context Discipline), then hardcode the id with a name comment. There is no name→ID map; manifests are dev-only and never bundled. Current game version is **v273**. Older features whose generated data was built from an earlier manifest (and says so) are correct as-is.

## Generated Data & Feature Docs

Nested `CLAUDE.md` files hold the details. Read the relevant one first:

- **`scripts/CLAUDE.md`** before bumping the game version or re-running any generator or scraper. `public/data/`, `*.generated.ts`, `familiarsData.ts`, `potentialsData.ts`, `familiarTraits.ts`, and the character guides' `classResources.ts` and `classSkills/` come from `scripts/`, and a stale one serves pre-patch content without erroring. Other `*Data.ts` files are handwritten.
- **`src/features/**/CLAUDE.md`** when working on a feature, for its non-obvious domain rules and invariants.
