// ---------------------------------------------------------------- WebMCP host adapter
// WebMCP lets a page hand browser agents (Gemini in Chrome, Edge, Opera AI, Brave Leo,
// ChatGPT Desktop, extensions) typed tools instead of making them read and click the page.
// The API is new and still moving, and two shapes are live at the same time:
//
// - Chrome and Edge (origin trial from Chrome 149 and Edge 150, shipping from Chrome 162):
//   document.modelContext.registerTool({ name, title, description, inputSchema,
//   outputSchema, annotations: { readOnlyHint, consequentialHint, untrustedContentHint },
//   execute }, { signal }). Earlier trial builds exposed the same object as
//   navigator.modelContext.
// - The W3C Community Group draft (December 2026): window.toolManager.registerTool({ name,
//   naturalLanguageProperties: { title, description, inputSchema, outputSchema,
//   annotations: { effectHint } }, execute, signal }).
//
// Site tools are written once as SiteTool and this module maps them to whichever host the
// browser has. With no host (every other browser today) nothing runs and nothing changes.
// When the API settles, this file is the only place to update.

export type JsonSchema = { readonly [key: string]: unknown };

/** What running the tool does: read, move to another page, or act for the person. */
export type ToolEffect = 'read' | 'navigate' | 'consequential';

export interface SiteTool {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  outputSchema?: JsonSchema;
  effect: ToolEffect;
  /** True when the result holds text this site did not write (a job feed, a review). */
  untrusted?: boolean;
  execute(input: Record<string, unknown>, signal: AbortSignal | undefined): Promise<unknown>;
}

type Execute = (input: unknown, options?: { signal?: AbortSignal }) => Promise<unknown>;

interface RegistrationHost {
  registerTool(tool: object, options?: object): Promise<unknown> | unknown;
  waitForToolsUntil?(promise: Promise<unknown>): void;
}

export interface ToolHost {
  kind: 'toolManager' | 'document.modelContext' | 'navigator.modelContext';
  register(tool: SiteTool, signal: AbortSignal): Promise<void>;
  waitUntil(promise: Promise<unknown>): void;
}

function isRegistrationHost(value: unknown): value is RegistrationHost {
  return typeof value === 'object' && value !== null
    && typeof (value as { registerTool?: unknown }).registerTool === 'function';
}

function readProperty(owner: object | null | undefined, key: string): unknown {
  return owner ? (owner as Record<string, unknown>)[key] : undefined;
}

function inputRecord(input: unknown): Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input)
    ? input as Record<string, unknown> : {};
}

function executeFor(tool: SiteTool): Execute {
  return (input, options) => tool.execute(inputRecord(input), options?.signal);
}

const EFFECT_HINT: Record<ToolEffect, 'none' | 'modifies' | 'consequential'> = {
  read: 'none',
  navigate: 'modifies',
  consequential: 'consequential',
};

/** The tool in the W3C draft shape (window.toolManager). */
export function toolManagerShape(tool: SiteTool, signal: AbortSignal): object {
  return {
    name: tool.name,
    naturalLanguageProperties: {
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      // Required in the draft; an empty schema means "any value".
      outputSchema: tool.outputSchema ?? {},
      annotations: { effectHint: EFFECT_HINT[tool.effect] },
    },
    execute: executeFor(tool),
    signal,
  };
}

/** The tool in Chrome's shape (document.modelContext and navigator.modelContext). */
export function modelContextShape(tool: SiteTool): object {
  return {
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    ...(tool.outputSchema ? { outputSchema: tool.outputSchema } : {}),
    annotations: {
      readOnlyHint: tool.effect === 'read',
      consequentialHint: tool.effect === 'consequential',
      untrustedContentHint: tool.untrusted === true,
    },
    execute: executeFor(tool),
  };
}

/** Finds the browser's WebMCP entry point, preferring the newest shape; null when absent. */
export function resolveToolHost(win: object, doc: object, nav: object | null | undefined): ToolHost | null {
  const waitFor = (host: RegistrationHost) => (promise: Promise<unknown>): void => {
    if (typeof host.waitForToolsUntil === 'function') host.waitForToolsUntil(promise);
  };
  const manager = readProperty(win, 'toolManager');
  if (isRegistrationHost(manager)) {
    return {
      kind: 'toolManager',
      register: async (tool, signal) => { await manager.registerTool(toolManagerShape(tool, signal)); },
      waitUntil: waitFor(manager),
    };
  }
  const candidates: Array<[ToolHost['kind'], unknown]> = [
    ['document.modelContext', readProperty(doc, 'modelContext')],
    ['navigator.modelContext', readProperty(nav, 'modelContext')],
  ];
  for (const [kind, context] of candidates) {
    if (!isRegistrationHost(context)) continue;
    return {
      kind,
      register: async (tool, signal) => { await context.registerTool(modelContextShape(tool), { signal }); },
      waitUntil: waitFor(context),
    };
  }
  return null;
}

/**
 * Registers every tool or none: if one registration fails, the batch is unregistered so an
 * agent never sees half a workflow. Returns the controller whose abort() removes the tools.
 */
export async function registerAll(host: ToolHost, tools: readonly SiteTool[]): Promise<AbortController> {
  const controller = new AbortController();
  const done = Promise.all(tools.map(tool => host.register(tool, controller.signal)));
  host.waitUntil(done.catch(() => undefined));
  try {
    await done;
  } catch (error) {
    controller.abort();
    throw error;
  }
  return controller;
}

// ---------------------------------------------------------------- declarative form submits
// Forms with toolname and tooldescription are tools the browser builds from the markup.
// When an agent submits one, the SubmitEvent carries agentInvoked and respondWith(); the
// form runtimes use this to tell the agent what happened (sent, or which fields to fix).
interface AgentSubmitEvent extends Event {
  agentInvoked: true;
  respondWith(result: Promise<unknown>): void;
}

export function isAgentSubmit(event: Event): event is AgentSubmitEvent {
  const candidate = event as Event & { agentInvoked?: unknown; respondWith?: unknown };
  return candidate.agentInvoked === true && typeof candidate.respondWith === 'function';
}
