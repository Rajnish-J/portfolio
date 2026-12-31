# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Personal portfolio site for Rajnish J. Next.js 16 App Router, React 19, TypeScript, Tailwind v4. Bootstrapped and maintained through [v0](https://v0.app) (project `prj_c4P0Drf9ynz9ynCakytQ3nbPaIR3`) — v0 pushes commits directly to this repo and every merge to `main` auto-deploys to Vercel.

## Commands

```bash
pnpm dev            # dev server on :3000
pnpm build          # production build
pnpm start          # serve the build
pnpm format         # Prettier, write mode — see Code style
pnpm format:check   # Prettier, verify only
npx tsc --noEmit    # the real typecheck — see below
```

- Prefer `pnpm` (repo carries `pnpm-workspace.yaml` and a pnpm `overrides` block); a `package-lock.json` is also checked in but is stale, so don't trust it.
- **`next.config.mjs` sets `typescript.ignoreBuildErrors: true`**, so `pnpm build` passes with broken types. Run `npx tsc --noEmit` explicitly after touching types.
- No test framework is installed.

## Styling: plain CSS, not Tailwind utilities

Nearly all visual styling lives in [app/globals.css](app/globals.css) as hand-written CSS keyed to semantic class names (`.hero`, `.project-row`, `.toolkit-card`, `.journey-sign`). Components carry `className="section-wrap"`-style strings, not utility soup. To style something new: add a class name in the component and a rule in `globals.css`.

Tailwind v4 and shadcn are installed but barely used. `@theme inline` (globals.css:27) maps CSS custom properties into Tailwind tokens, and [components/ui/button.tsx](components/ui/button.tsx) is generated shadcn scaffolding that nothing imports — `.button`/`.button-dark`/`.button-light` CSS classes are used instead. `cn()` in [lib/utils.ts](lib/utils.ts) is likewise only used by that unused button.

One thing to know before editing `globals.css`: it is ~3600 Prettier-formatted lines grouped loosely by page area, and **many selectors are defined more than once** — a base rule, a `.dark` override, and one or more media-query variants, often far apart in the file. Later rules win by source order, so `grep` every occurrence of a selector and work out which one actually applies before editing the first match you find.

Design tokens are the `--background/--foreground/--muted/--line/--green/--paper/--dark` custom properties on `:root` and `.dark` (globals.css:5, globals.css:17). Fonts are self-hosted with `next/font/local`, because Turbopack's Google font loader breaks on some of Google's URLs: Poppins site-wide (`app/fonts`, both `--font-sans` and `--font-mono` point at it), and Cinzel and Instrument Serif on `/journey` only (`app/journey/fonts`).

## Theming

No theme provider or context. [components/theme-bootstrap.tsx](components/theme-bootstrap.tsx) injects a blocking inline script in `<body>` that reads `localStorage.theme` and adds `.dark` to `<html>` before paint; [components/theme-toggle.tsx](components/theme-toggle.tsx) toggles that class and writes localStorage directly. Because there is no shared page shell beyond [app/layout.tsx](app/layout.tsx), every subpage renders its own header with its own `<ThemeToggle />` — adding a page means duplicating that header markup.

## Content model

[lib/portfolio-data.ts](lib/portfolio-data.ts) is the single source for `journey`, `posts`, and `postBodies`, and [lib/projects.ts](lib/projects.ts) for `projects`. The dynamic routes `app/builds/[slug]` and `app/blog/[slug]` derive `generateStaticParams` from those arrays and 404 on unknown slugs, so adding a project or post is a data-file edit only. On the site the projects are called **builds** (`/builds`); `next.config.mjs` redirects the old `/work` and `/projects/...`.

A project with a `parent` is a product of that one (Infra0 of InfraGenie, Orka of the Claude Code platform): it keeps its own page and is listed under its main project. `/builds` shows only the title and `summary`, and the project's page shows the rest, leaving out sections without data. Numbers come from the order of the array; the home page has its own mixed order in `homeOrder`, since phones show only its first three. The lists are client components, so hand them `toCard(project)`, not the project. A new name in a stack needs its logo in [lib/stack-icons.ts](lib/stack-icons.ts) and `public/toolkit/`, and in `DARK_LOGOS` ([components/tool-badge.tsx](components/tool-badge.tsx)) if it is nearly black. On a project's page `audience` is a list with one item open at a time ([components/focus-list.tsx](components/focus-list.tsx)) and `features` are cards that stack while scrolling ([components/stacking-cards.tsx](components/stacking-cards.tsx)); those cards must all be one height, so a longer text may need a larger `min-height` in `.stacking`. Instrument Serif is kept to the motto and the contributions' number; the rest is Poppins. Text about office projects stays general and positive: no incidents, internal counts or internal addresses.

Caveat: the homepage timeline reads `journey` from there, but `/journey` tells the same career in its own words: [lib/journey-beats.ts](lib/journey-beats.ts) (the scroll scenes) and [lib/journey-story.ts](lib/journey-story.ts) (the plain timeline shown for reduced motion). Update all three when changing career facts. The papers at the campfires need nothing: [lib/journey-checkpoints.ts](lib/journey-checkpoints.ts) builds them from `journey-story.ts`. Awards, courses and certificates on the journey are the `milestones` in `journey-story.ts`; the homepage lists its own `achievements` and `certifications`.

Certificates live in `certifications` in the same file. List only finished ones, newest first. `/certifications` shows them all with an index beside them ([components/certificate-showcase.tsx](components/certificate-showcase.tsx)); a new one is an entry there and an image in `public/certificates/`.

## Navigation

`navSections` in [components/main-nav.tsx](components/main-nav.tsx) is the one list behind the desktop dropdowns and the phone menu. Put a new page in one of its groups; Journey, About and Contact stand alone.

## Contact form

[components/contact-form.tsx](components/contact-form.tsx) POSTs JSON to [app/api/contact/route.ts](app/api/contact/route.ts), which validates server-side and sends via Resend. Requires `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in the environment (put them in `.env.local`, gitignored); without them the route returns 503 and the form shows its error state. The recipient address is hardcoded in the route.

## Journey scroll scene

`/journey` is a scroll-driven walk through a jungle in plain three.js (no react-three-fiber).

- [components/journey-3d-scene.tsx](components/journey-3d-scene.tsx) holds the HTML (the wooden boards, chapter tags, skip button) and the scroll wiring: GSAP ScrollTrigger progress → `warp()` in [lib/journey-pacing.ts](lib/journey-pacing.ts) → story time `T`, 0–78 (`TOTAL` in [lib/journey-motion.ts](lib/journey-motion.ts)). three.js is imported only after first paint.
- [lib/journey-3d/world.ts](lib/journey-3d/world.ts) assembles the scene and runs the loop. The traveller walks after the reader on their own clock (`clock.ts`), and the camera, weather and boards all follow **the traveller's** time (`world.moment`), not the scroll. If the reader gets too far ahead, mist closes and reopens on the traveller already there.
- What happens when is data: camera shots in `camera.ts` (`ROUTE`), light and weather in `moods.ts`, the road and landmarks in `path.ts`, colours in `palette.ts`. Everything is modelled in code but the traveller himself.
- **The traveller** is a MakeHuman body (CC0) baked by `scripts/build-traveller` (see its README) into `public/journey/traveller`. `traveller.ts` works out how he moves, joint by joint, and `person.ts` puts the model's bones there. He is stored as a man and as a boy and mixed by `stage.young`; shorts, sleeves and the jacket are parts of the cloth left undrawn (`along`). The lengths of his limbs come from the model (`Build`). Phones (`heavy` false) load a lighter copy from `traveller/s` with plainer cloth; the same script makes both. If the model fails to load, the figure shaped in `figure.ts` takes his place, so keep both working.
- Things beside the road (bicycle, cricket set, computer, desk, star, helper robots, the Kerala pavilion, the first camp) are placed in `stops.ts`, which also clears the plants around them, keeps the lens's view of them open, and turns the traveller's head. They are modelled in `keepsakes.ts`, `waypoints.ts`, `helpers.ts` and `camps.ts` with the kit in `assembly.ts`.
- Everything is made of what a jungle has: stone, wood, bamboo, palm leaf, rope, old brass. Build new things from `jungle-kit.ts` (thatch, bamboo, lashings, logs, creepers) and the surfaces in `shader.ts` (`mossy`, `grained`, `gilded`, `worn`, `rusted`, `woven`), not from plain painted plastic.
- Anything tall on the right of the road comes between the lens and the traveller for a while as he walks on. Check the moments after a stop as well as the stop itself, on a phone too; the second camp's shelter is across the road for this reason, and the desk loses its roof on narrow screens (`waypoints.fit`), where the agents are also smaller (`helpers.fit`).
- The three agents at the second camp are floating stone idols, modelled in `agent.ts` and moved by `helpers.ts`. Keep them unlike the cleaning robot (`robot.ts`, a wooden cask on wheels): one is what he built in college, the others are what he works with now. Asleep they are drawn as one still model made from `pose(one, 0)`, so that pose must not depend on time.
- **The scale** ([components/journey-scale.tsx](components/journey-scale.tsx), marks in [lib/journey-scale.ts](lib/journey-scale.ts)) shows the level, date and milestone he is at, on the traveller's clock like the boards. Marks are made from the beats and `journey-story.ts`; only `LEVELS` is written by hand. A milestone with a long `role` needs a `short` name. It hangs across the top on two ropes, and the boards hang from under it: they start `--scale-foot` down (set on `.j3d-stage`). It is let down only once the site header has scrolled away. Below 801px the dates and the sign give way to one line on the plank.
- **Camps** (`camps.ts`) mark the big checkpoints: college and the current job. Each has a fire (`fire.ts`, shared with the palace's torches) that flares as he comes near. `world.ts` reports where the fire is on the screen through `onCamp`, and a real `<button>` in `journey-3d-scene.tsx` follows it and opens [components/journey-paper.tsx](components/journey-paper.tsx), a modal `<dialog>`. While it is open Lenis and the scene are both stopped. To add a camp: a paper in `lib/journey-checkpoints.ts`, a place in `stops.ts`, and a row in `CAMPS`.
- **Lenses** (`direct()` in `world.ts`): the reader's own camera — a zoom (`zoomBy`: Ctrl/Cmd and the wheel, or a pinch; the plain wheel walks) and a sideways drag, right round if wanted, which comes home when he walks on — is laid over the route's shot and always turns about the traveller. Zoomed out it stays low until the gateway is behind him (`room`), or leaves and the lintel fill the view; turned away from the route's side it comes in to `NARROW`, since only that side is kept clear of plants. `SWEEPS` in `camera.ts` are the swings before big milestones; they are part of `frameAt`, so `sightLines` keeps plants out of them.
- **Relics** (`relics.ts`): one beside the road for every mark of the scale, made by itself when a milestone is added. All that are behind him are his (one may also be touched ahead of time); `.j3d-award` announces them, once for however many a jump passes. The scene's controls (stops, zoom, what the mouse or finger does) are all inside the popover of the one gear button (`.j3d-controls`); put new ones there, never over the scene. `touchable()` in `world.ts` decides what a tap hits (relics, the robot, the agents) by distance on the screen; a press that moves further than `TAP` is a drag. A campfire flares through its own button (`stir`).
- Making the road longer: raise `TOTAL`, then add rows to `ROUTE`, `SWEEPS`, `moods.ts`, and `PROFILE` in `path.ts`, and scale the `.j3d-scene` and `.journey-scene` heights. Leave `FIRST_END` alone: the castle and the first planting are measured from it, so existing views stay put.
- Plants are never resized or switched on and off in view; they fade in the mist. Keep it that way, or they visibly pop. All of them share the wind in `wind.ts`, which exists in both GLSL and TypeScript and must agree in both.
- `air.ts` patches three's fog and shadow shader chunks by exact string, and `foliage.ts` replaces others. **Re-check both when upgrading three**: a replacement that no longer matches fails silently.
- `governor.ts` gives up shadow redraws, far plants and then resolution on devices that can't keep up. Phones start from the middle setting and have one lower step than desktops.
- Phones (`heavy` false) also get simpler stone and ground shaders: `detail.full` in `surfaces.ts` picks between the two versions in `shader.ts`, `ground.ts` and `palace.ts`. The ground and the palace's stone are drawn last of what is solid (`renderOrder`), and `Carving.join` puts the nearest stone first, so that hidden stone costs little; keep that order.
- The scene is made in small pieces: long builders take a `breathe`/`pause` and await it between parts. `world.prepare()` then draws everything once in a hidden corner (`warm`), so nothing stutters the first time it comes into view.
- `.j3d-stage` is `100lvh` tall so a phone's address bar can't uncover the page under it or resize the canvas. `.j3d-type` is `100svh`, and the camera is composed to that height (`world.resize`). Put anything that must always be seen inside it. `.j3d-rail` is the scroll mark on touch screens, where browsers don't let the page style their own bar.
- With `prefers-reduced-motion`, without WebGL2, or if the scene fails to load, the older 2D [components/journey-scene.tsx](components/journey-scene.tsx) stands in, which itself shows a static timeline for reduced motion.

`next.config.mjs` disables image optimization and the codebase uses plain `<img>`, not `next/image`.

## Code style

**The whole repo is Prettier-formatted.** Write ordinary multi-line JSX — the old convention of collapsing JSX onto single long lines is gone, and any file that still looks dense is a mistake to be formatted, not a style to imitate.

- [.prettierrc](.prettierrc): no semicolons, single quotes, 100 columns, 2-space indent, trailing commas, LF endings. Do not hand-tune spacing or wrapping; let Prettier decide.
- Run `pnpm format` before committing, or `pnpm format:check` to verify.
- A `PostToolUse` hook in [.claude/settings.json](.claude/settings.json) runs [.claude/hooks/format-with-prettier.mjs](.claude/hooks/format-with-prettier.mjs) after every Write/Edit, so files Claude touches are formatted automatically.
- [.gitattributes](.gitattributes) pins `eol=lf`, which matters because `core.autocrlf=true` is set globally on the author's machine and would otherwise fight Prettier's `endOfLine: "lf"` on every checkout.
- Caveat: v0 commits directly to `main` and does not run this config, so v0-authored code lands unformatted. Run `pnpm format` after a v0 sync. Don't add `format:check` to CI — it would fail v0's own auto-deploys.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
