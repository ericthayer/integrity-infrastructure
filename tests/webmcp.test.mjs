import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';
import { ROOT, SITE_PAGES, tags } from './lib/site-files.mjs';

// WebMCP: the host adapter (both live API shapes, all-or-nothing registration), the site
// tools read from the page, and the declarative form tool markup.
async function load(file) {
  const bundle = await build({
    entryPoints: [fileURLToPath(new URL(`../src/behaviors/${file}`, import.meta.url))],
    bundle: true, write: false, format: 'esm', platform: 'neutral',
  });
  return import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
}
const host = await load('webmcp-host.ts');
const site = await load('webmcp.ts');
const page = file => readFileSync(join(ROOT, file), 'utf8');

function recorder({ failOn = null, wait = true } = {}) {
  const calls = [];
  const waits = [];
  const context = {
    async registerTool(tool, options) {
      calls.push({ tool, options });
      if (tool.name === failOn) throw new Error('rejected');
    },
  };
  if (wait) context.waitForToolsUntil = promise => { waits.push(promise); };
  return { context, calls, waits };
}

const sample = (overrides = {}) => ({
  name: 'sample_tool', title: 'Sample', description: 'Does a sample thing.',
  inputSchema: { type: 'object', properties: {} }, effect: 'read', execute: async input => input, ...overrides,
});

test('no WebMCP entry point: no host, so nothing registers', async () => {
  assert.equal(host.resolveToolHost({}, {}, {}), null);
  assert.equal(host.resolveToolHost({ toolManager: {} }, { modelContext: { registerTool: 1 } }, null), null);
  assert.equal(await site.webmcp({}, { navigator: {}, location: { origin: 'https://example.com' } }), null);
});

test('host preference: window.toolManager, then document.modelContext, then navigator.modelContext', () => {
  const a = recorder().context;
  const b = recorder().context;
  const c = recorder().context;
  assert.equal(host.resolveToolHost({ toolManager: a }, { modelContext: b }, { modelContext: c }).kind, 'toolManager');
  assert.equal(host.resolveToolHost({}, { modelContext: b }, { modelContext: c }).kind, 'document.modelContext');
  assert.equal(host.resolveToolHost({}, {}, { modelContext: c }).kind, 'navigator.modelContext');
});

test('Chrome shape: flat fields, boolean hints, signal in the options', async () => {
  const { context, calls, waits } = recorder();
  const controller = await host.registerAll(host.resolveToolHost({}, { modelContext: context }, null), [
    sample(),
    sample({ name: 'go', effect: 'navigate' }),
    sample({ name: 'jobs', untrusted: true, outputSchema: { type: 'object' } }),
  ]);
  assert.equal(calls.length, 3);
  const [read, go, jobs] = calls.map(call => call.tool);
  assert.deepEqual(read.annotations, { readOnlyHint: true, consequentialHint: false, untrustedContentHint: false });
  assert.deepEqual(go.annotations, { readOnlyHint: false, consequentialHint: false, untrustedContentHint: false });
  assert.equal(jobs.annotations.untrustedContentHint, true);
  assert.equal('outputSchema' in read, false, 'no output schema unless the tool declares one');
  assert.deepEqual(jobs.outputSchema, { type: 'object' });
  assert.equal(read.description, 'Does a sample thing.');
  assert.equal(calls[0].options.signal, controller.signal);
  assert.equal(waits.length, 1, 'tells agents to wait for the batch');
  assert.deepEqual(await read.execute({ a: 1 }, {}), { a: 1 });
  assert.deepEqual(await read.execute('not an object', {}), {}, 'non-object input becomes an empty record');
});

test('W3C draft shape: naturalLanguageProperties, effectHint, signal in the tool', async () => {
  const { context, calls } = recorder({ wait: false });
  const controller = await host.registerAll(host.resolveToolHost({ toolManager: context }, {}, null), [
    sample(), sample({ name: 'go', effect: 'navigate' }), sample({ name: 'act', effect: 'consequential' }),
  ]);
  const [read, go, act] = calls.map(call => call.tool);
  assert.equal(read.naturalLanguageProperties.description, 'Does a sample thing.');
  assert.deepEqual(read.naturalLanguageProperties.outputSchema, {}, 'the draft requires an output schema');
  assert.deepEqual([read, go, act].map(t => t.naturalLanguageProperties.annotations.effectHint), ['none', 'modifies', 'consequential']);
  assert.equal(read.signal, controller.signal);
  assert.equal(calls[0].options, undefined);
});

test('registration is all or nothing: one failure unregisters the batch', async () => {
  const { context, calls } = recorder({ failOn: 'second' });
  await assert.rejects(host.registerAll(host.resolveToolHost({}, { modelContext: context }, null), [
    sample({ name: 'first' }), sample({ name: 'second' }),
  ]), /rejected/);
  assert.equal(calls[0].options.signal.aborted, true);
});

test('isAgentSubmit needs agentInvoked and respondWith', () => {
  assert.equal(host.isAgentSubmit({ agentInvoked: true, respondWith() {} }), true);
  assert.equal(host.isAgentSubmit({ agentInvoked: false, respondWith() {} }), false);
  assert.equal(host.isAgentSubmit({ agentInvoked: true }), false);
  assert.equal(host.isAgentSubmit({}), false);
});

// ---------------------------------------------------------------- site tools on a fake page
const node = (textContent, attrs = {}, extra = {}) => ({
  textContent, nodeType: 1, tagName: 'A', getAttribute: name => attrs[name] ?? null,
  querySelectorAll: () => [], closest: () => null, ...extra,
});
const textNode = value => ({ nodeType: 3, textContent: value });
function fakeFooter() {
  const address = (label, ...lines) => {
    const childNodes = [{ nodeType: 1, tagName: 'STRONG', textContent: label }, ...lines.flatMap(l => [{ nodeType: 1, tagName: 'BR', textContent: '' }, textNode(l)])];
    return { childNodes, textContent: label + lines.join('') };
  };
  const one = {
    'a[href^="tel:"]': node('(503) 858-5234', { href: 'tel:+15038585234' }),
    'a[href^="mailto:"]': node('info@integrityinfrastructure.com', { href: 'mailto:info@integrityinfrastructure.com' }),
  };
  const all = {
    address: [address('Oregon', '13565 SW Tualatin Sherwood Road, Suite 800', 'Sherwood, OR 97140')],
    '.ii-footer__licenses li': [node('OR 231323'), node(' WA INTEGIL794M3 ')],
    'nav a[href]': [node('Services', { href: '/services/' }), node('Contact', { href: '/contact/' }), node('Elsewhere', { href: 'https://example.org/' })],
  };
  return { querySelector: s => one[s] ?? null, querySelectorAll: s => all[s] ?? [] };
}
function fakePage({ contactForm = false, jobs = null } = {}) {
  const footer = fakeFooter();
  const assigned = [];
  const doc = {
    querySelector: s => (s === '.ii-footer' ? footer : s === 'form[toolname][name="contact"]' ? (contactForm ? {} : null) : s === '[data-ii-jobs]' ? jobs : null),
    querySelectorAll: s => (s.startsWith('a[href*="recruiting.paylocity.com"]') && jobs ? [node('See all openings', {}, { href: 'https://recruiting.paylocity.com/board' })] : []),
  };
  const win = { location: { origin: 'https://example.com', assign: url => assigned.push(url) }, navigator: {} };
  return { doc, win, assigned };
}
const byName = tools => Object.fromEntries(tools.map(t => [t.name, t]));

test('get_company_contact reads the footer', async () => {
  const { doc, win } = fakePage();
  const details = await byName(site.siteTools(doc, win)).get_company_contact.execute({});
  assert.deepEqual(details, {
    phone: { display: '(503) 858-5234', tel: '+15038585234' },
    email: 'info@integrityinfrastructure.com',
    headquarters: [{ label: 'Oregon', address: '13565 SW Tualatin Sherwood Road, Suite 800, Sherwood, OR 97140' }],
    contractorLicenses: ['OR 231323', 'WA INTEGIL794M3'],
    contactPage: 'https://example.com/contact/',
  });
});

test('open_site_page offers Home plus same-origin footer pages and rejects anything else', async () => {
  const { doc, win, assigned } = fakePage();
  const tool = byName(site.siteTools(doc, win)).open_site_page;
  assert.equal(tool.effect, 'navigate');
  assert.deepEqual(tool.inputSchema.properties.page.enum, ['/', '/services/', '/contact/']);
  await tool.execute({ page: '/services/' });
  assert.deepEqual(assigned, ['https://example.com/services/']);
  await assert.rejects(tool.execute({ page: '/admin/' }), /Unknown page/);
});

test('start_contact_request opens Contact with the Topic prefilled, except on Contact', async () => {
  const { doc, win, assigned } = fakePage();
  const tool = byName(site.siteTools(doc, win)).start_contact_request;
  await tool.execute({ topic: 'safety' });
  assert.deepEqual(assigned, ['https://example.com/contact/?topic=safety#contact-form']);
  await assert.rejects(tool.execute({ topic: 'quote' }), /Unknown topic/);
  const onContact = fakePage({ contactForm: true });
  assert.equal(byName(site.siteTools(onContact.doc, onContact.win)).start_contact_request, undefined,
    'the declarative contact form is the tool there');
});

test('list_open_roles exists only with a job list and returns the rendered roles', async () => {
  const { doc, win } = fakePage();
  assert.equal(byName(site.siteTools(doc, win)).list_open_roles, undefined);
  const hidden = { textContent: ', opens the application on Paylocity in a new tab' };
  const link = node('Fiber Splicing Technician (sample), opens the application on Paylocity in a new tab', {}, {
    href: 'https://recruiting.paylocity.com/job/1', querySelectorAll: s => (s === '.ii-visually-hidden' ? [hidden] : []),
  });
  const job = { querySelector: s => (s === '.ii-job__title a[href]' ? link : null), querySelectorAll: s => (s === '.ii-job__meta > span' ? [node('Sherwood, OR'), node('Field Operations')] : []) };
  const jobs = { querySelector: () => ({ getAttribute: () => 'false' }), querySelectorAll: s => (s === '.ii-job' ? [job] : []) };
  const page = fakePage({ jobs });
  const tool = byName(site.siteTools(page.doc, page.win)).list_open_roles;
  assert.equal(tool.untrusted, true, 'job text comes from the Paylocity feed');
  assert.deepEqual(await tool.execute({}), {
    roles: [{ title: 'Fiber Splicing Technician (sample)', url: 'https://recruiting.paylocity.com/job/1', details: ['Sherwood, OR', 'Field Operations'] }],
    allRolesUrl: 'https://recruiting.paylocity.com/board',
  });
});

test('tool names are unique snake_case and descriptions stay under 500 characters', () => {
  const { doc, win } = fakePage({ jobs: { querySelector: () => null, querySelectorAll: () => [] } });
  const names = new Set();
  for (const tool of site.siteTools(doc, win)) {
    assert.match(tool.name, /^[a-z]+(?:_[a-z]+)*$/);
    assert.ok(!names.has(tool.name), `${tool.name}: duplicate`);
    names.add(tool.name);
    assert.ok(tool.description.length <= 500, `${tool.name}: description too long`);
    assert.doesNotMatch(tool.description, /[\u2013\u2014]/, `${tool.name}: no en or em dashes`);
  }
  assert.equal(names.size, 4);
});

// ---------------------------------------------------------------- declarative form tools
test('the contact and subcontractor forms are declarative tools the visitor submits', () => {
  const expected = { 'contact/index.html': 'draft_contact_message', 'subcontractors/index.html': 'draft_subcontractor_inquiry' };
  for (const file of SITE_PAGES) {
    const forms = tags(page(file)).filter(tag => tag.name === 'form' && 'toolname' in tag.attrs);
    if (!expected[file]) { assert.equal(forms.length, 0, `${file}: no form tools`); continue; }
    assert.equal(forms.length, 1, `${file}: one form tool`);
    const { attrs } = forms[0];
    assert.equal(attrs.toolname, expected[file]);
    assert.ok(attrs.tooldescription && attrs.tooldescription.length <= 500, `${file}: tooldescription`);
    assert.ok(!('toolautosubmit' in attrs), `${file}: the visitor presses submit, never the agent`);
    const trap = tags(page(file)).find(tag => tag.name === 'input' && tag.attrs.name === 'bot-field');
    assert.ok(trap?.attrs.toolparamdescription, `${file}: the honeypot tells agents to leave it empty`);
  }
});

test('start_contact_request topics match the Contact form Topic options', () => {
  const html = page('contact/index.html');
  const select = html.slice(html.indexOf('id="contact-topic"'), html.indexOf('</select>', html.indexOf('id="contact-topic"')));
  const values = [...select.matchAll(/<option value="([^"]+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(site.CONTACT_TOPICS.map(t => t.value).sort(), values);
});
