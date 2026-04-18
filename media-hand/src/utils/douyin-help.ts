import * as fs from 'fs';
import * as path from 'path';
import * as url from 'url';
import * as vm from 'vm';
import { Page } from 'playwright';

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let signContext: any = null;

function getSignContext(): any {
  if (signContext) return signContext;

  const jsPath = path.resolve(__dirname, '..', '..', 'libs', 'douyin.js');
  if (!fs.existsSync(jsPath)) {
    throw new Error(`douyin.js not found: ${jsPath}`);
  }

  const code = fs.readFileSync(jsPath, 'utf-8');
  const sandbox: Record<string, unknown> = {
    console: { log: () => {}, error: () => {}, warn: () => {}, info: () => {} },
    window: {},
    document: {
      createElement: () => ({}),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
    },
    navigator: { userAgent: '' },
    location: { href: '', hostname: '' },
    setTimeout: (fn: Function) => fn(),
    setInterval: () => {},
    clearTimeout: () => {},
    clearInterval: () => {},
    Math, Date, parseInt, parseFloat, isNaN, isFinite,
    encodeURIComponent, decodeURIComponent, encodeURI, decodeURI,
    JSON, Array, Object, String, Number, Boolean, RegExp, Error,
    TypeError, RangeError, Uint8Array, ArrayBuffer, DataView,
    Map, Set, Promise, Symbol,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(code, ctx);
  signContext = sandbox;
  return signContext;
}

function generateWebId(): string {
  function gen(t: number | null): string {
    if (t !== null) {
      return String(t ^ (Math.floor(16 * Math.random()) >> Math.floor(t / 4)));
    }
    return [
      Math.floor(1e7), '-', Math.floor(1e3), '-',
      Math.floor(4e3), '-', Math.floor(8e3), '-',
      Math.floor(1e11),
    ].join('');
  }
  return Array.from(gen(null))
    .map(x => '018'.includes(x) ? gen(parseInt(x)) : x)
    .join('')
    .replace(/-/g, '')
    .slice(0, 19);
}

async function signWithJs(uri: string, params: string, ua: string): Promise<string> {
  const ctx = getSignContext();
  const fnName = uri.includes('/reply') ? 'sign_reply' : 'sign_datail';
  if (typeof ctx[fnName] === 'function') {
    const result = ctx[fnName](params, ua);
    return result;
  }
  const availableFns = Object.keys(ctx).filter(k => typeof ctx[k] === 'function' && !['console','Math','Date','parseInt','parseFloat','isNaN','isFinite','encodeURIComponent','decodeURIComponent','JSON','Array','Object','String','Number','Boolean','RegExp','Error','Uint8Array','ArrayBuffer','Map','Set','Promise','Symbol','setTimeout','setInterval','clearTimeout','clearInterval'].includes(k));
  throw new Error(`Sign function "${fnName}" not found. Available: ${availableFns.join(', ')}`);
}

async function signWithPage(params: string, postData: Record<string, unknown>, ua: string, page: Page): Promise<string> {
  const empty = !postData || Object.keys(postData).length === 0;
  const postStr = empty ? '' : JSON.stringify(postData);
  const result = await page.evaluate(
    ([p, d, u]: string[]) => {
      return (window as any).bdms.init._v[2].p[42].apply(null, [0, 1, 8, p, d, u]);
    },
    [params, postStr, ua] as any
  );
  return String(result);
}

export async function getABogus(
  uri: string,
  queryString: string,
  postData: Record<string, unknown>,
  ua: string,
  page?: Page,
): Promise<string> {
  try {
    return await signWithJs(uri, queryString, ua);
  } catch (jsErr) {
    if (page) {
      return await signWithPage(queryString, postData, ua, page);
    }
    throw jsErr;
  }
}

export function parseVideoId(input: string): { id: string; isShort: boolean } {
  if (/^\d+$/.test(input)) {
    return { id: input, isShort: false };
  }

  if (input.includes('v.douyin.com') || (input.startsWith('http') && input.length < 50 && !input.includes('video'))) {
    return { id: '', isShort: true };
  }

  const urlObj = new URL(input);
  const modalId = urlObj.searchParams.get('modal_id');
  if (modalId) return { id: modalId, isShort: false };

  const m = input.match(/\/video\/(\d+)/);
  if (m) return { id: m[1], isShort: false };

  throw new Error(`Cannot parse video ID from: ${input}`);
}

export function parseCreatorId(input: string): string {
  if (input.startsWith('MS4wLjABAAAA') || (!input.startsWith('http') && !input.includes('douyin.com'))) {
    return input;
  }
  const m = input.match(/\/user\/([^/?]+)/);
  if (m) return m[1];
  throw new Error(`Cannot parse creator ID from: ${input}`);
}

export { generateWebId };
