// ---------------------------------------------------------------- WebMCP: site tools for browser agents
// Registers a small set of tools so an agent working for a visitor can answer and route them
// without scraping the page. Each tool reads what the page already shows (footer, nav, job
// list) so it never drifts from the visible content, and none of them sends anything: the
// contact and subcontractor forms are declarative tools (toolname on the <form>), which an
// agent can fill in but only the person submits. In browsers without WebMCP this is a no-op.
//
// Tools, by audience:
//   get_company_contact    everyone          read: phone, email, headquarters, licenses
//   open_site_page         everyone          navigate: one of the site's pages
//   start_contact_request  bid partners, PE  navigate: Contact with the Topic preselected
//                                            (not registered where the contact form is)
//   list_open_roles        job seekers       read: roles shown on Careers (Careers only)
import { registerAll, resolveToolHost, type SiteTool, type ToolHost } from './webmcp-host';

/** Contact topics: the option values of the Contact form's Topic select (prefill contract). */
export const CONTACT_TOPICS: ReadonlyArray<{ value: string; title: string }> = [
  { value: 'project', title: 'Project inquiry: bids, quotes and new work' },
  { value: 'safety', title: 'Safety packet: safety record and prequalification documents' },
  { value: 'subcontracting', title: 'Subcontracting: crews who want to work with us' },
  { value: 'careers', title: 'Careers: questions about jobs and hiring' },
  { value: 'general', title: 'General question' },
];

const CONTACT_PATH = '/contact/';

function text(node: Node | null | undefined): string {
  return (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Visible text of an element, without its visually hidden screen reader additions. */
function visibleText(el: Element): string {
  let value = text(el);
  el.querySelectorAll('.ii-visually-hidden').forEach(hidden => { value = value.replace(text(hidden), ''); });
  return value.replace(/\s+/g, ' ').replace(/[\s,]+$/, '').trim();
}

/** An <address> as "Label: line, line": text nodes joined, <strong> as the label. */
function addressParts(el: Element): { label: string; address: string } {
  let label = '';
  const lines: string[] = [];
  el.childNodes.forEach(node => {
    if (node.nodeType === 1 && (node as Element).tagName === 'STRONG') label = text(node);
    else if (node.nodeType === 3 && text(node)) lines.push(text(node));
  });
  return { label, address: lines.join(', ') };
}

export interface ContactDetails {
  phone: { display: string; tel: string } | null;
  email: string | null;
  headquarters: Array<{ label: string; address: string }>;
  contractorLicenses: string[];
  contactPage: string;
}

/** Reads the company contact block from the site footer. */
export function contactDetails(footer: ParentNode, origin: string): ContactDetails {
  const tel = footer.querySelector<HTMLAnchorElement>('a[href^="tel:"]');
  const mail = footer.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
  return {
    phone: tel ? { display: text(tel), tel: (tel.getAttribute('href') ?? '').slice(4) } : null,
    email: mail ? (mail.getAttribute('href') ?? '').slice(7) || null : null,
    headquarters: Array.from(footer.querySelectorAll('address')).map(addressParts),
    contractorLicenses: Array.from(footer.querySelectorAll('.ii-footer__licenses li')).map(li => text(li)),
    contactPage: new URL(CONTACT_PATH, origin).href,
  };
}

/** Site pages from the footer navigation, plus Home; deduplicated by path. */
export function sitePages(footer: ParentNode, origin: string): Array<{ path: string; title: string }> {
  const pages = new Map<string, string>([['/', 'Home']]);
  footer.querySelectorAll<HTMLAnchorElement>('nav a[href]').forEach(link => {
    const url = new URL(link.getAttribute('href') ?? '', origin);
    if (url.origin === origin && !pages.has(url.pathname)) pages.set(url.pathname, text(link));
  });
  return Array.from(pages, ([path, title]) => ({ path, title }));
}

export interface OpenRole { title: string; url: string; details: string[] }

/** Roles rendered in a [data-ii-jobs] list (the feed renderer's .ii-job markup). */
export function openRoles(jobs: ParentNode): OpenRole[] {
  return Array.from(jobs.querySelectorAll('.ii-job')).flatMap(job => {
    const link = job.querySelector<HTMLAnchorElement>('.ii-job__title a[href]');
    if (!link) return [];
    const details = Array.from(job.querySelectorAll('.ii-job__meta > span')).map(span => text(span)).filter(Boolean);
    return [{ title: visibleText(link), url: link.href, details }];
  });
}

/** Resolves once the job list has finished loading (aria-busy is no longer "true"). */
function jobsLoaded(list: Element | null, signal: AbortSignal | undefined, timeout = 8000): Promise<void> {
  if (!list || list.getAttribute('aria-busy') !== 'true') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const finish = (): void => { observer.disconnect(); window.clearTimeout(timer); resolve(); };
    const observer = new MutationObserver(() => { if (list.getAttribute('aria-busy') !== 'true') finish(); });
    const timer = window.setTimeout(finish, timeout);
    observer.observe(list, { attributes: true, attributeFilter: ['aria-busy'] });
    signal?.addEventListener('abort', () => { observer.disconnect(); window.clearTimeout(timer); reject(signal.reason); }, { once: true });
  });
}

function oneOf(entries: ReadonlyArray<{ const: string; title: string }>): object {
  return { type: 'string', enum: entries.map(e => e.const), oneOf: entries.map(e => ({ type: 'string', ...e })) };
}

/** The tools for the current page. */
export function siteTools(doc: Document, win: Window): SiteTool[] {
  const origin = win.location.origin;
  const footer = doc.querySelector('.ii-footer');
  const tools: SiteTool[] = [];
  const go = (url: URL, title: string): string => { win.location.assign(url.href); return `Opening ${title}: ${url.href}`; };

  if (footer) {
    tools.push({
      name: 'get_company_contact',
      title: 'Get company contact details',
      description: 'Returns Integrity Infrastructure\'s phone number, email, headquarters addresses in Oregon and Colorado, and state contractor license numbers, exactly as the site lists them.',
      inputSchema: { type: 'object', properties: {} },
      outputSchema: {
        type: 'object',
        properties: {
          phone: { type: ['object', 'null'], properties: { display: { type: 'string' }, tel: { type: 'string' } } },
          email: { type: ['string', 'null'] },
          headquarters: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, address: { type: 'string' } } } },
          contractorLicenses: { type: 'array', items: { type: 'string' } },
          contactPage: { type: 'string' },
        },
      },
      effect: 'read',
      execute: async () => contactDetails(footer, origin),
    });

    const pages = sitePages(footer, origin);
    tools.push({
      name: 'open_site_page',
      title: 'Open a page of the site',
      description: 'Opens a page of the Integrity Infrastructure site: Services (five service lines and coverage), Safety (safety program and safety packet), About (leadership and history), Careers (open roles), Subcontractors (inquiry form), Contact (contact form and offices) or Home.',
      inputSchema: {
        type: 'object',
        properties: { page: { ...oneOf(pages.map(p => ({ const: p.path, title: p.title }))), description: 'Path of the page to open.' } },
        required: ['page'],
      },
      effect: 'navigate',
      execute: async input => {
        const page = pages.find(p => p.path === input.page);
        if (!page) throw new Error(`Unknown page. Use one of: ${pages.map(p => p.path).join(', ')}`);
        return go(new URL(page.path, origin), page.title);
      },
    });
  }

  if (!doc.querySelector('form[toolname][name="contact"]')) {
    tools.push({
      name: 'start_contact_request',
      title: 'Start a contact request',
      description: 'Opens the Contact page with the form\'s Topic already chosen, so the visitor can write to the right team. Use project for bids, quotes and new work, and safety to request the safety packet.',
      inputSchema: {
        type: 'object',
        properties: { topic: { ...oneOf(CONTACT_TOPICS.map(t => ({ const: t.value, title: t.title }))), description: 'Who the message is for.' } },
        required: ['topic'],
      },
      effect: 'navigate',
      execute: async input => {
        const topic = CONTACT_TOPICS.find(t => t.value === input.topic);
        if (!topic) throw new Error(`Unknown topic. Use one of: ${CONTACT_TOPICS.map(t => t.value).join(', ')}`);
        const url = new URL(CONTACT_PATH, origin);
        url.searchParams.set('topic', topic.value);
        url.hash = 'contact-form';
        return go(url, 'the contact form');
      },
    });
  }

  const jobs = doc.querySelector('[data-ii-jobs]');
  if (jobs) {
    const board = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href*="recruiting.paylocity.com"]')).find(a => !a.closest('.ii-job'));
    tools.push({
      name: 'list_open_roles',
      title: 'List open roles',
      description: 'Lists the open field and office roles shown on the Careers page, each with its location, department, posted date and application link on Paylocity, plus the link to the full job board.',
      inputSchema: { type: 'object', properties: {} },
      outputSchema: {
        type: 'object',
        properties: {
          roles: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, url: { type: 'string' }, details: { type: 'array', items: { type: 'string' } } } } },
          allRolesUrl: { type: ['string', 'null'] },
        },
      },
      effect: 'read',
      untrusted: true,
      execute: async (_input, signal) => {
        await jobsLoaded(jobs.querySelector('.ii-jobs__list'), signal);
        return { roles: openRoles(jobs), allRolesUrl: board?.href ?? null };
      },
    });
  }
  return tools;
}

/** Registers the page's tools when the browser supports WebMCP. Resolves to the host used, or null. */
export async function webmcp(doc: Document = document, win: Window = window): Promise<ToolHost | null> {
  const host = resolveToolHost(win, doc, win.navigator);
  if (!host) return null;
  try {
    await registerAll(host, siteTools(doc, win));
  } catch (error) {
    console.warn('WebMCP tools were not registered.', error);
    return null;
  }
  return host;
}
