# WebMCP: tools for browser agents

WebMCP is a proposed web standard that lets a page give the AI agent in a visitor's browser a short list of typed tools, instead of leaving the agent to read and click the page. This build ships a ready configuration: four site tools and two form tools that work today in browsers with WebMCP and do nothing anywhere else.

## Where the standard stands (checked 2026-12-30)

The API is still moving. Check these sources again before launch.

| Browser or agent | Status | Source |
|---|---|---|
| Chrome | Origin trial from Chrome 149. Intent to Ship filed; desktop shipping planned for Chrome 162. Local testing: `chrome://flags/#enable-webmcp-testing` | [Chrome docs](https://developer.chrome.com/docs/ai/webmcp), [Chrome Status](https://chromestatus.com/feature/5117755740913664) |
| Edge | Origin trial from Edge 150 | [Implementation status](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md) |
| Opera AI and Neon, ChatGPT Desktop | Supported | Same |
| Brave Leo | From Brave 1.102.2 (expected January 5, 2027) | Same |
| Firefox, Safari | Standards positions open | Same |

Two API shapes are live at once. Chrome documents `document.modelContext.registerTool()` with flat fields and boolean hints (`readOnlyHint`, `consequentialHint`, `untrustedContentHint`); earlier trial builds used `navigator.modelContext`. The W3C Community Group draft of 29 December 2026 moved the entry point to `window.toolManager`, with the description and schemas nested under `naturalLanguageProperties` and an `effectHint` enum. `src/behaviors/webmcp-host.ts` maps one tool definition to whichever of the three the browser has, preferring the newest.

## What ships

| Tool | Kind | Pages | For | What it does |
|---|---|---|---|---|
| `get_company_contact` | Read | All | Everyone | Phone, email, both headquarters and the seven contractor licenses, read from the footer |
| `open_site_page` | Navigate | All | Everyone | Opens Home or any page in the footer navigation |
| `start_contact_request` | Navigate | All but Contact | Bid partners, procurement | Opens Contact with the Topic chosen (`project`, `safety`, `subcontracting`, `careers`, `general`), the same URLs the site's own links use |
| `list_open_roles` | Read | Careers | Job seekers | Roles shown in the job list, with location, department, date and Paylocity link, plus the board link. Marked untrusted: the text comes from the feed |
| `draft_contact_message` | Form | Contact | Bid partners, procurement | Declarative tool built by the browser from the Contact form |
| `draft_subcontractor_inquiry` | Form | Subcontractors | Subcontractors | Declarative tool built from the inquiry form |

Rules this follows:

- **Nothing is sent by an agent.** No form has `toolautosubmit`: the agent fills the form, the browser focuses the submit button, and the visitor presses Send Message or Start an Inquiry. Submitting tells the agent the outcome through `SubmitEvent.respondWith()`: the field errors the visitor sees (`site.ts`), or the text of the success or error notice (`netlify-forms.ts`).
- **One source of truth.** Every tool reads what the page shows (footer, navigation, rendered job list, Topic options), so content edits in WordPress flow through with no second copy to maintain.
- **All or nothing.** The page registers its whole tool set or none of it, and signals agents to wait until registration ends (`waitForToolsUntil`).
- **No effect without WebMCP.** No polyfill, no runtime dependency, no change to markup or styles in other browsers. The two `:tool-form-active` and `:tool-submit-active` rules swap the browser's dashed outline for the site focus ring only while an agent is filling a form.

Checked in Chromium 159 with experimental web platform features on: each page lists its tools in `document.modelContext.getTools()`, `get_company_contact` returns the footer data, the agent fills the Contact form, and an invalid submit returns the field errors to the agent.

## Carrying it into WordPress

1. **Script.** Bundle `src/behaviors/webmcp.ts` and `webmcp-host.ts` with the theme scripts and call `webmcp()` after the page loads. It needs the footer to keep `a[href^="tel:"]`, `a[href^="mailto:"]`, `<address>` blocks with a `<strong>` label, `.ii-footer__licenses li` and a `<nav>` of page links; on Careers, `[data-ii-jobs]` with `.ii-job`, `.ii-job__title a` and `.ii-job__meta > span`.
2. **Forms.** Put `toolname` and `tooldescription` on the form plugin's `<form>` element (most plugins have a form attribute filter) and `toolparamdescription` where a label is not enough, as in `contact/index.html` and `subcontractors/index.html`. Keep the field `name`s and the Topic values. Never add `toolautosubmit`.
3. **Form responses.** In the plugin's submit handler, when `event.agentInvoked` is true, call `event.respondWith()` with the result, as `netlify-forms.ts` does.
4. **Honeypots.** The browser lists every named field, including hidden spam traps. Give the plugin's honeypot a `toolparamdescription` that says to leave it empty, as the review build does for `bot-field`.
5. **Permissions Policy.** WebMCP is gated by the `tools` permission, which defaults to the page's own origin. Do not set `Permissions-Policy: tools=()` in a security headers plugin.
6. **Origin trial (optional).** Until Chrome 162 reaches stable, Chrome visitors only get the tools with an origin trial token: register `https://integrityinfrastructure.com` on the [trial page](https://developer.chrome.com/origintrials/#/register_trial/4163014905550602241) and add the token as an `Origin-Trial` header or `<meta http-equiv="origin-trial">`. The token is tied to the domain, so it does not go in this repository.
7. **Test.** Chrome with `chrome://flags/#enable-webmcp-testing`, the [Model Context Tool Inspector](https://chromewebstore.google.com/detail/model-context-tool-inspec/gbpdfapgefenggkahomfgkhfehlcenpd) extension, or the WebMCP panel in DevTools (Application). `tests/webmcp.test.mjs` covers the adapter, the tools and the form markup.

## Known gaps

- `minlength` is not checked on values set by script, so an agent can fill a Message shorter than 20 characters and the form accepts it. The fix belongs in the form validation in `site.ts` (compare `value.length` with `minLength`) and benefits URL prefill too.
- The production build prints two lightningcss warnings for the unknown `:tool-form-active` and `:tool-submit-active` pseudo-classes. They are harmless and go away when lightningcss learns them.

## Later, when the client supplies the data

- `get_safety_record` (EMR, TRIR, DART, OSHA recordables and year) for procurement agents, once the client decides the figures are public.
- A service lines tool reading the Services page sections, if agents struggle to answer scope questions from `open_site_page` alone.
