Integrity Infrastructure is an independent fiber and utility construction company with headquarters in Sherwood, Oregon and Centennial, Colorado. It builds fiber networks from outside plant to the home, in five service lines: OSP network construction, fiber network expansion, fiber distribution networks, fiber-to-the-home, and in-home installation (Colorado, from 2027). It builds to the home, never inside it. This system serves one site with seven pages (Home, About, Services, Safety, Careers, Subcontractor Inquiry, Contact). The client chose the **Lit Fiber** concept; Work Light, As-Built and Crew stay in the system as archived explorations that share the same brand core. Production is WordPress, and the theme or page builder is not decided yet, so every component is plain HTML with `ii-` classes and every value is a CSS custom property that any theme or builder can carry.

## How the system is built

- **The website is the source of truth.** The seven static pages (`index.html`, `about/`, `services/`, `safety/`, `careers/`, `subcontractors/`, `contact/`), their entry `src/website.ts` and the site layer in `src/css/site/` are the reference build the WordPress developer works from. The site layer (CoverageMap, RouteDiagram, the Lit Fiber page header, the testimonial set, office cards) is not part of the design-system export below.
- **Export separately from the website.** Run `npm run build:ds` at the repository root. Generated handoff files live only in ignored `exports/`; Vite owns `dist/` and authored concept/brandkit pages are never regenerated. Shared token/icon preparation writes only ignored `src/generated/`.
- **Use the current output.** `exports/design-system/project/` contains a copy of this project's assets, fonts, metadata and guidelines plus regenerated component bundles, types and 38 blob/CDN-mode previews. `exports/integrity.css` includes tokens with sibling `fonts/` URLs; `exports/integrity.js` is the classic, self-initializing `window.IntegrityDS` bundle compiled from the typed runtime, without bundled GSAP or three.js. Artifact `components/bundle.css` excludes tokens because the artifact handles `tokens.json` itself.
- **Verify locally.** Serve `exports/` as a static HTTP root and open `/harness/` for the 38 component previews in all themes. Local vendors, images and sample data are copied into `exports/vendor/`, `exports/src/img/` and `exports/src/data/`; artifact fonts also live in `exports/design-system/project/fonts/`. The tracked root `harness/` and tracked component bundles/previews are legacy snapshots and are no longer updated by builds. See `oxygen-handoff.md` for hosting and stylesheet choices; it is written for Oxygen, one possible builder, and most of it applies to any theme.
- **The brand core never changes**: Montserrat, `brand-orange`, `ink`, the flame logo and the crew's own photography.
- **Concepts are themes.** The color themes `work-light`, `as-built`, `crew` and `lit-fiber` are the four concepts. Only `lit-fiber` ships; the website sets `data-theme="lit-fiber"` on every page. Set `data-theme` on `<html>` (or on any element, for side-by-side boards) and every component repaints: colors from `tokens.json`, and corners, type treatment, rhythm, image grade and motion from the expression layer at the top of `components/bundle.css`.
- **Components are written once.** Variants are modifier classes (`ii-hero--cinematic`, `ii-services--plates`), never theme checks. A concept is a choice of variants per section plus its theme; `concepts.md` has the recipe for adding another.
- **Semantic tokens only in components.** Paint surfaces with `surface`, `surface-raised`, `surface-sunken`; text with `text`, `text-muted`, `accent-text`. Never reference `neutral-*` or `orange-*` steps from a component; they exist for the semantic layer and for documentation.

## Voice and content

- Plain, direct and specific. Name the service, the place and the outcome: "Directional drilling, trenching and aerial placement for fiber networks."
- Reuse the company's own words first: the mantra **"Doing what's right when nobody is looking"** and the six **Ways of BEING**: generous, accountable, coachable, safe, caring, always better. Keep BEING in capitals when it names the values. **Growing People. Connecting Possibilities.** is a working tagline, pending client confirmation: it appears only as the Careers headline and the About mission title, never in the footer or a Home hero.
- The company is independent. Copy never presents it as part of another company or names a former parent or sister company, and the site links only to its own profiles (LinkedIn, Instagram). Leader bios are the exception: they run the client's text as written, company names included.
- One label per intent, everywhere: **Contact us**, **Call (503) 858-5234**, **View open roles**, **Start an inquiry**, **Request our safety packet**. Buttons are verb first, sentence case in copy (Work Light sets them uppercase with CSS, not in the text).
- No em dashes or en dashes in site copy; use a period, a comma or a colon. No invented numbers: metrics the client has not supplied render as `ii-pending` ("Client to provide"). Details in `voice.md`.

## Color

- `brand-orange` is the only accent. Use it as a fill (`accent`) for the one primary action in view, key figures and the active nav marker. **Text on orange is always `on-accent` (ink, 6.06:1).** White on `brand-orange` measures 2.96:1 and fails WCAG AA; the live site's white-on-orange bands are retired.
- Orange text on light surfaces is `accent-text` (`orange-700`, 4.96:1 or better); on Work Light's dark surfaces `accent-text` is `brand-orange` itself (6.0:1 or better).
- `logo-orange` (#f27c25), `logo-ink` and `flame-cream` live inside the logo art only; never use them as UI colors. The logo orange differs from `brand-orange`; the client should confirm one master value.
- `flame-yellow` is Work Light's focus ring and a small highlight on dark grounds. It never carries text on a light surface.
- Status colors always come with an icon and a word: `danger` for errors, `success` (blue, never green) for confirmations, so they are never told apart by hue alone.
- Photography under text sits on `scrim` (82% ink); `text-on-photo` over it holds 10.3:1 even on a white sky.

## Type

- Montserrat for everything, from the self-hosted variable files in `fonts/` (weights 100 to 900, roman and italic). Michroma, already on the live site, is allowed only for labels: As-Built's spec plates (`wide-label`) and Lit Fiber's instrument labels and eyebrow pills. Averia Sans Libre, the live site's global body default, is retired.
- Display: `display-xl` for the Home hero, `display-lg` for inner page headers. Concepts change weight, case and tracking through the expression layer (Work Light 800 uppercase, As-Built 650, Crew 700 with 300 for contrast, Lit Fiber 500 with 300 for the orange words), never the family.
- Headings: `heading-xl` section titles, `heading-lg` sub-sections, `heading-md` card titles, `heading-sm` FAQ questions and job titles. Body: `body-md` default, `body-lg` for leads, `body-sm` for captions and helper text. Labels: `label-md` for buttons, nav and field labels; `label-sm` uppercase for tags.
- Sizes in `tokens.json` are desktop sizes; pages scale them between 375px and 1280px with the `--fs-*` clamps in the bundle.
- Hero headlines run two lines at most on desktop; hero subtext is 20 words or fewer. Phone numbers and figures use tabular numerals (`ii-tabular`, `figure-lg`).
- Eyebrows (`ii-eyebrow`) are rationed: one per three sections at most.

## Spacing and layout

- 4px base: `space-2` icon gaps, `space-5` between form fields, `space-6` card padding on mobile, `space-8` desktop gutter and card padding, `space-10` between a section title and its content.
- Sections breathe by concept: Work Light up to `space-24`, As-Built up to `space-20`, Crew and Lit Fiber up to `space-32`.
- Content sits in `ii-container` (`container-max` 1320px plus the gutter: `gutter-mobile` 16px, 24px at 768px, `gutter` 32px at 1024px). Long text caps at `container-text`.
- Breakpoints are min-width: `bp-md` 768px starts multi-column sections, `bp-lg` 1024px swaps the drawer for the one-line desktop nav.
- Every multi-column layout collapses to one column under 768px. No section layout family repeats on a page, and no more than two image-and-text splits run in a row.

## Shape, borders and elevation

- Each concept locks one corner system: Work Light `radius-none` everywhere, plus a notch cut from the wordmark's stencil breaks on primary buttons and photo frames; As-Built `radius-xs` everywhere; Crew `radius-pill` for buttons and tags, `radius-lg` for cards and media, `radius-md` for fields; Lit Fiber `radius-2xl` glass shells around `radius-xl` cores (an 8px inset keeps the curves concentric), `radius-pill` actions and `radius-lg` fields.
- Separate with `border` hairlines; use `border-strong` only where rules organize data (spec plates, table heads, the footer). Control borders are `field-border` (3.2:1 or better everywhere).
- Work Light and As-Built use no shadows (`shadow-raised` is `none`). Crew uses one soft ink-tinted `shadow-raised`. Lit Fiber's `shadow-raised` is a deep, diffuse shadow plus a 1px inner highlight, the glass panel's top edge. `shadow-overlay` is for the drawer, the island header and the service sheet.

## Imagery

- Use the company's own photography. Six shoot photos ship in `assets/Photography`, and five are in use: `fleet-mountains.jpg` is retired because it shows other companies' trucks; each concept grades them through `--media-filter` (Work Light dark and contrasty, As-Built cool and slightly desaturated, Crew warm and close, Lit Fiber cool, desaturated and contrasty, night work first).
- Never stock photos of generic workers, never AI imagery, never text or pills over a photo. Captions go below the image.
- A shot that does not exist yet is an `ii-slot` ("Photo needed" plus a one-line brief) sized like the photo it replaces. The slots are the client shot list: aerial bucket truck, finished home drop, in-home terminal install, training, leadership portraits.
- Every meaningful image has alt text that says what the crew is doing; decorative crops use `alt=""`.

## Logo

- The website uses `src/img/logo/integrity-infrastructure-logo.svg`: a vector reversed lockup (light wordmark, orange INFRASTRUCTURE, the flame) without the old third line under INFRASTRUCTURE, on Lit Fiber's dark grounds (`img.ii-logo.ii-logo--for-dark`).
- The PNG lockups in `assets/Logos` (full color and reversed) still carry that third line, so they belong to archived concept material only. A vector full-color lockup without it is a client input. Never redraw, stretch, recolor or re-typeset the mark.
- Keep clear space equal to the flame's width on every side. The header uses the lockup at 44px tall on mobile and 52px on desktop, where the INTEGRITY wordmark carries recognition and the smaller INFRASTRUCTURE line is hard to read. Ask the client for a horizontal or compact lockup for small placements.

## Iconography

- One family: Tabler outline, 1.5 stroke, `currentColor`, inlined as SVG (`<svg class="ii-icon" data-ii-icon="phone"></svg>`; the build or `IntegrityDS.hydrateIcons()` fills the paths). Service icons: `route` OSP construction, `network` expansion, `map-2` distribution, `map-pin` fiber-to-the-home, `home-signal` in-home. `building-broadcast-tower` is retired with the old in-home service line.
- Icons are decorative (`aria-hidden`) unless they stand alone; a standalone icon button carries a visible or visually hidden label. No emoji.
- The five 150px PNG service icons from the live site are archived in `assets/Icons-legacy` and retired.

## Motion

- Motion only shows hierarchy, sequence or feedback. Heroes rise in once on load; sections reveal with CSS scroll-driven animation (`data-ii-reveal`, no JavaScript); the Work Light values ticker has a Pause button. Lit Fiber is the motion-led concept: a three.js strand scene behind its hero (paused off screen and in hidden tabs, one still frame under reduced motion), GSAP word-mask and scroll choreography, and a view transition that morphs a service tile into its sheet. Every piece is optional: without the libraries the page is complete and static. On the website only Home loads GSAP and three.js; inner pages use CSS reveals, glass shells, the pointer glow and cross-document view transitions.
- Durations and easing come from each concept (`--motion-duration`: 560ms Work Light, 280ms As-Built, 440ms Crew, 700ms Lit Fiber on `cubic-bezier(0.32, 0.72, 0, 1)`). Animate only `transform` and `opacity`. `prefers-reduced-motion` turns all of it off.

## Accessibility

- Every text pair meets 4.5:1 in every theme (3:1 for 24px and larger, control borders and focus rings); `tools/check.mjs` in the source repo tests the matrix on every build.
- Keyboard focus is a solid 2px `focus-ring` 3px outside the control (`focus-ring-on-accent` on orange fields). A skip link leads every page; the drawer traps focus, closes on Esc and returns focus to its toggle.
- Forms: label above the control, hint below the label, error below the control with an icon and the word "Error", an error summary that takes focus on submit. Never placeholder-only labels.
- Touch targets are 44px or larger.

## Components and pages

- Components live in `components/` with a guideline and a live preview each; behavior ships in `components/bundle.js` as `window.IntegrityDS` and needs no framework. Previews for Hero, ServiceIndex and ValuesBand follow the theme switcher and show the variant each concept uses.
- `concepts.md` holds each concept's dials, expression tokens and section choices. `page-blueprints.md` holds the section stack, audience, CTAs and client inputs for all seven pages. `oxygen-handoff.md` maps tokens, classes, components, forms, the Paylocity job feed and fonts into Oxygen, which was discussed but not chosen; read it as one worked example. Each component guideline's WordPress section is builder-neutral.
