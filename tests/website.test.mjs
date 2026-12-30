import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';
import { ROOT, SITE_PAGES, tags } from './lib/site-files.mjs';

// Source-level contract for the seven website pages (tasks/website-spec.md).
const read = page => readFileSync(join(ROOT, page), 'utf8');
const pages = Object.fromEntries(SITE_PAGES.map(page => [page, read(page)]));
const urlFor = page => '/' + page.replace(/index\.html$/, '');
const visibleText = html => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const block = (html, pattern) => pattern.exec(html)?.[0] ?? '';
const withoutComments = html => html.replace(/<!--[\s\S]*?-->/g, ' ');
function elementBlock(html, name, predicate = () => true) {
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    match => ' '.repeat(match.length));
  const token = /<\/?([a-z][\w:-]*)\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
  let start = -1;
  let depth = 0;
  for (const match of markup.matchAll(token)) {
    const raw = match[0];
    const tagName = match[1].toLowerCase();
    if (tagName !== name) continue;
    if (start === -1) {
      if (raw.startsWith('</') || !predicate(tags(raw)[0])) continue;
      start = match.index;
      depth = 1;
    } else if (raw.startsWith('</')) {
      if (--depth === 0) return html.slice(start, match.index + raw.length);
    } else if (!raw.endsWith('/>')) {
      depth++;
    }
  }
  return '';
}
const hasClass = name => tag => (tag?.attrs.class ?? '').split(/\s+/).includes(name);
const shellSignature = html => JSON.stringify({
  elements: tags(html).map(({ name, attrs }) => [name,
    Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'aria-current').sort(([a], [b]) => a.localeCompare(b)))]),
  text: visibleText(html).trim(),
});
const shellOf = html => {
  const skip = block(html, /<a\b(?=[^>]*\bclass="[^"]*\bii-skip\b")[^>]*>[\s\S]*?<\/a\s*>/i);
  const header = elementBlock(html, 'header');
  const drawer = elementBlock(html, 'div', hasClass('ii-drawer'));
  const footer = elementBlock(html, 'footer', hasClass('ii-footer'));
  return [skip + header, drawer, footer].map(shellSignature);
};

test('all seven website pages exist on the Lit Fiber theme with the website entry', () => {
  for (const [page, html] of Object.entries(pages)) {
    const pageTags = tags(html);
    const htmlTag = pageTags.find(tag => tag.name === 'html');
    assert.equal(htmlTag?.attrs.lang, 'en', `${page}: language`);
    assert.equal(htmlTag?.attrs['data-theme'], 'lit-fiber', `${page}: theme`);
    assert.ok(pageTags.some(tag => tag.name === 'script' && tag.attrs.type === 'module'
      && tag.attrs.src === '/src/website.ts'), `${page}: website entry`);
    assert.ok(!pageTags.some(tag => tag.name === 'script' && tag.attrs.src === '/src/main.ts'),
      `${page}: must not load the concept entry directly`);
    assert.ok(pageTags.some(tag => tag.name === 'meta' && tag.attrs.name === 'robots'
      && tag.attrs.content === 'noindex'), `${page}: staging pages stay out of search`);
    const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? '';
    assert.match(title, /Integrity Infrastructure/, `${page}: title names the company`);
    const description = pageTags.find(tag => tag.name === 'meta' && tag.attrs.name === 'description')?.attrs.content ?? '';
    assert.ok(description.length > 50 && description.length <= 160, `${page}: description length ${description.length}`);
    assert.doesNotMatch(html, /data-concept-chrome|cx-bar/, `${page}: no concept presentation chrome`);
  }
});

test('header, drawer and footer are identical on every page, with the current page marked', () => {
  const [reference] = Object.values(pages).map(shellOf);
  for (const [page, html] of Object.entries(pages)) {
    shellOf(html).forEach((part, index) => {
      assert.ok(part.length > 200, `${page}: shell part ${index} missing`);
      assert.equal(part, reference[index], `${page}: shell part ${index} differs from Home`);
    });
    const current = tags(elementBlock(html, 'header')).filter(tag => tag.attrs['aria-current'] === 'page');
    assert.equal(current.length, 1, `${page}: one current link in the header`);
    assert.equal(current[0].attrs.href, urlFor(page), `${page}: header marks its own URL`);
    if (page !== 'index.html') {
      const drawer = tags(elementBlock(html, 'div', hasClass('ii-drawer'))).filter(tag => tag.attrs['aria-current'] === 'page');
      assert.deepEqual(drawer.map(tag => tag.attrs.href), [urlFor(page)], `${page}: drawer marks its own URL`);
    }
  }
});

test('each page has one h1, no skipped heading levels and unique ids', () => {
  for (const [page, html] of Object.entries(pages)) {
    const main = block(html, /<main[\s\S]*<\/main>/);
    const headings = tags(main).filter(tag => /^h[1-6]$/.test(tag.name)).map(tag => Number(tag.name[1]));
    assert.equal(headings.filter(level => level === 1).length, 1, `${page}: exactly one h1 in main`);
    assert.equal(headings[0], 1, `${page}: main opens with its h1`);
    headings.forEach((level, index) => {
      if (index) assert.ok(level <= headings[index - 1] + 1, `${page}: heading jumps from h${headings[index - 1]} to h${level}`);
    });
    const ids = tags(html).map(tag => tag.attrs.id).filter(Boolean);
    const dupes = ids.filter((id, index) => ids.indexOf(id) !== index);
    assert.deepEqual(dupes, [], `${page}: duplicate ids`);
  }
});

test('images carry alt text and dimensions, and only the LCP candidate is prioritized', () => {
  for (const [page, html] of Object.entries(pages)) {
    const images = tags(html).filter(tag => tag.name === 'img');
    for (const img of images) {
      assert.ok('alt' in img.attrs, `${page}: ${img.attrs.src} needs alt`);
      assert.ok(img.attrs.width && img.attrs.height, `${page}: ${img.attrs.src} needs width and height`);
      assert.ok(!(img.attrs.loading === 'lazy' && img.attrs.fetchpriority === 'high'), `${page}: lazy LCP image ${img.attrs.src}`);
    }
    assert.ok(images.filter(img => img.attrs.fetchpriority === 'high').length <= 1, `${page}: at most one high-priority image`);
    assert.doesNotMatch(withoutComments(html), /fleet-mountains/, `${page}: the fleet photo shows sister-company trucks`);
  }
});

test('internal links and anchors resolve to website pages', () => {
  const ids = Object.fromEntries(Object.entries(pages).map(([page, html]) =>
    [urlFor(page), new Set(tags(html).map(tag => tag.attrs.id).filter(Boolean))]));
  for (const [page, html] of Object.entries(pages)) {
    for (const { attrs } of tags(html).filter(tag => tag.name === 'a' && tag.attrs.href)) {
      const href = attrs.href;
      if (/^(?:https?:|mailto:|tel:)/.test(href)) continue;
      assert.match(href, /^(?:\/|#)/, `${page}: internal links are root-absolute or in-page (${href})`);
      const [path, hash] = href.startsWith('#') ? [urlFor(page), href.slice(1)] : href.split('#');
      const target = path.split('?')[0];
      assert.ok(target in ids, `${page}: link to unknown page ${href}`);
      if (hash) assert.ok(ids[target].has(hash), `${page}: missing anchor ${href}`);
    }
  }
});

test('copy reflects the separation from Integrity Corps and the real service scope', () => {
  for (const [page, html] of Object.entries(pages)) {
    const text = visibleText(html);
    // Markup too, so alt text, labels and metadata are covered; comments may document the rule.
    assert.doesNotMatch(withoutComments(html), /integrity corps|integrity traffic|integrity equipment/i, `${page}: names a sister company`);
    assert.doesNotMatch(html, /facebook\.com\/IntegrityTraffic/i, `${page}: Facebook link belongs to Integrity Traffic`);
    assert.doesNotMatch(text, /ISP installation/i, `${page}: ISP installation is retired`);
    assert.doesNotMatch(text, /[–—]/, `${page}: em or en dash`);
  }
  assert.match(visibleText(pages['services/index.html']), /outside plant/i, 'Services names outside plant construction');
  assert.ok(/class="ii-route"/.test(pages['services/index.html']), 'Services shows the route (scope) diagram');
  for (const page of ['index.html', 'services/index.html']) {
    assert.ok(/class="ii-coverage"/.test(pages[page]), `${page}: shows the coverage map`);
  }
});

test('inner pages stay free of GSAP and three.js hooks', () => {
  for (const [page, html] of Object.entries(pages)) {
    if (page === 'index.html') continue;
    assert.doesNotMatch(html, /data-ii-(?:words|magnetic|stack|rail|scene)\b/, `${page}: motion hooks load GSAP or three.js`);
  }
});

test('careers lists open roles from the Paylocity integration point', () => {
  const html = pages['careers/index.html'];
  const jobs = tags(html).find(tag => 'data-ii-jobs' in tag.attrs);
  assert.ok(jobs, 'Careers has a JobList');
  assert.equal(jobs.attrs['data-src'], '/data/jobs.json');
  assert.ok(existsSync(join(ROOT, 'public/data/jobs.json')), 'Sample feed ships from public/');
  assert.ok(tags(withoutComments(html)).some(tag => tag.name === 'a' && /^https:\/\/recruiting\.paylocity\.com\//.test(tag.attrs.href ?? '')),
    'A direct Paylocity link is always available');
});

test('prefill selects a topic and checks a keyed service from the query string', async () => {
  const bundle = await build({
    entryPoints: [fileURLToPath(new URL('../src/behaviors/prefill.ts', import.meta.url))],
    bundle: true, write: false, format: 'esm', platform: 'neutral',
  });
  const { prefill } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
  const control = (tagName, attrs, extra = {}) => ({ tagName, getAttribute: name => attrs[name] ?? null, ...extra });
  const select = control('SELECT', { 'data-ii-prefill-from': 'topic' },
    { options: [{ value: 'quote' }, { value: 'safety' }], value: 'quote' });
  const boring = control('INPUT', { 'data-ii-prefill-from': 'service', 'data-ii-key': 'boring' }, { type: 'checkbox', checked: false });
  const aerial = control('INPUT', { 'data-ii-prefill-from': 'service', 'data-ii-key': 'aerial' }, { type: 'checkbox', checked: false });
  const root = { querySelectorAll: () => [select, boring, aerial] };
  assert.equal(prefill(root, '?topic=Safety&service=boring'), 2);
  assert.equal(select.value, 'safety');
  assert.equal(boring.checked, true);
  assert.equal(aerial.checked, false);
  assert.equal(prefill(root, '?topic=unknown'), 0, 'Unknown values are ignored');
  assert.equal(select.value, 'safety');
});

async function loadBehavior(file) {
  const bundle = await build({
    entryPoints: [fileURLToPath(new URL(`../src/behaviors/${file}`, import.meta.url))],
    bundle: true, write: false, format: 'esm', platform: 'neutral',
  });
  return import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
}

test('topic fields are required only for the topics that need them', async () => {
  const { topicFields } = await loadBehavior('topic-fields.ts');
  const listeners = [];
  const topic = { value: 'quote', addEventListener: (type, fn) => listeners.push(fn) };
  const note = { hidden: true };
  let changes = 0;
  const location = { id: 'quote-location', required: true, getAttribute: () => 'quote', dispatchEvent: () => changes++ };
  const form = {
    dataset: {},
    querySelector: selector => selector === 'select[name="topic"]' ? topic : selector.includes('quote-location') ? note : null,
    querySelectorAll: () => [location],
  };
  assert.equal(topicFields({ querySelectorAll: () => [form] }), 1);
  assert.equal(location.required, true, 'A quote needs the location');
  assert.equal(changes, 0);
  topic.value = 'careers';
  listeners.forEach(fn => fn());
  assert.equal(location.required, false, 'A careers question does not');
  assert.equal(note.hidden, false, 'The label says (optional)');
  assert.equal(changes, 1, 'The runtime is told so it can clear a stale error');
  assert.equal(topicFields({ querySelectorAll: () => [form] }), 0, 'Forms are wired once');
});

test('the scene toggle pauses the scene it controls and reports its state', async () => {
  const { sceneToggle } = await loadBehavior('scene-toggle.ts');
  const attrs = new Set();
  const host = { hasAttribute: name => attrs.has(name), toggleAttribute: name => attrs.has(name) ? attrs.delete(name) : attrs.add(name) };
  const state = {};
  let click;
  const button = {
    dataset: {},
    getAttribute: name => name === 'aria-controls' ? 'hero-scene' : null,
    setAttribute: (name, value) => { state[name] = value; },
    addEventListener: (type, fn) => { click = fn; },
  };
  globalThis.document = { getElementById: id => id === 'hero-scene' ? host : null };
  try {
    assert.equal(sceneToggle({ querySelectorAll: () => [button] }), 1);
    assert.equal(state['aria-pressed'], 'false');
    click();
    assert.ok(attrs.has('data-ii-scene-paused'));
    assert.equal(state['aria-pressed'], 'true');
    click();
    assert.ok(!attrs.has('data-ii-scene-paused'));
    assert.equal(state['aria-pressed'], 'false');
  } finally {
    delete globalThis.document;
  }
});

test('contact prefill links name real options, and topic-dependent fields fall back to required', () => {
  const contact = tags(pages['contact/index.html']);
  const topics = new Set(contact.filter(tag => tag.name === 'option').map(tag => tag.attrs.value));
  const services = new Set(contact.filter(tag => tag.attrs['data-ii-prefill-from'] === 'service').map(tag => tag.attrs['data-ii-key']));
  for (const [page, html] of Object.entries(pages)) {
    for (const { attrs } of tags(html).filter(tag => tag.name === 'a' && /^\/contact\/\?/.test(tag.attrs.href ?? ''))) {
      const params = new URLSearchParams(attrs.href.split('?')[1].split('#')[0]);
      if (params.has('topic')) assert.ok(topics.has(params.get('topic')), `${page}: unknown topic in ${attrs.href}`);
      if (params.has('service')) assert.ok(services.has(params.get('service')), `${page}: unknown service in ${attrs.href}`);
    }
  }
  const dependent = contact.filter(tag => 'data-ii-required-for' in tag.attrs);
  assert.ok(dependent.length > 0, 'Contact has topic-dependent fields');
  for (const tag of dependent) assert.ok('required' in tag.attrs, `${tag.attrs.id}: stays required without JavaScript`);
});

test('the working tagline appears only on Careers and About', () => {
  for (const [page, html] of Object.entries(pages)) {
    const has = /Growing People. Connecting Possibilities./i.test(visibleText(html).replace(/\s+/g, ' '));
    assert.equal(has, ['careers/index.html', 'about/index.html'].includes(page), `${page}: tagline placement`);
  }
});
