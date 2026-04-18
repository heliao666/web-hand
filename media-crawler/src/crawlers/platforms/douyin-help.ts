import * as fs from 'fs';
import * as path from 'path';
import * as url from 'url';
import * as vm from 'vm';
import { VideoUrlInfo, CreatorUrlInfo } from '../types.js';
import { McpBrowserService } from '../../mcp/browser-service.js';

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let douyinSignObj: any = null;

function getDouyinSignContext(): any {
  if (douyinSignObj) return douyinSignObj;

  const jsPath = path.resolve(__dirname, '..', '..', '..', 'libs', 'douyin.js');
  if (!fs.existsSync(jsPath)) {
    throw new Error(`[douyin-help] douyin.js not found at: ${jsPath}`);
  }

  const jsCode = fs.readFileSync(jsPath, 'utf-8');
  const sandbox: Record<string, unknown> = {
    console: {
      log: () => {},
      error: () => {},
      warn: () => {},
      info: () => {},
    },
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
    setTimeout: (fn: Function, ms: number) => fn(),
    setInterval: () => {},
    clearTimeout: () => {},
    clearInterval: () => {},
    Math,
    Date,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    encodeURI,
    decodeURI,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    TypeError,
    RangeError,
    Uint8Array,
    ArrayBuffer,
    DataView,
    Map,
    Set,
    Promise,
    Symbol,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const context = vm.createContext(sandbox);
  vm.runInContext(jsCode, context);

  douyinSignObj = sandbox;
  return douyinSignObj;
}

function getWebId(): string {
  function e(t: number | null): string {
    if (t !== null) {
      return String(t ^ (Math.floor(16 * Math.random()) >> Math.floor(t / 4)));
    } else {
      return [
        String(Math.floor(1e7)),
        '-',
        String(Math.floor(1e3)),
        '-',
        String(Math.floor(4e3)),
        '-',
        String(Math.floor(8e3)),
        '-',
        String(Math.floor(1e11)),
      ].join('');
    }
  }

  const base = e(null);
  const webId = Array.from(base)
    .map(x => ('018'.includes(x) ? e(parseInt(x)) : x))
    .join('');
  return webId.replace(/-/g, '').slice(0, 19);
}

function getABogusFromJs(uri: string, params: string, userAgent: string): string {
  const ctx = getDouyinSignContext();
  let signJsName = 'sign_datail';
  if (uri.includes('/reply')) {
    signJsName = 'sign_reply';
  }

  if (typeof ctx[signJsName] === 'function') {
    return ctx[signJsName](params, userAgent);
  }

  throw new Error(`[douyin-help] Sign function "${signJsName}" not found in douyin.js context`);
}

async function getABogusFromPlaywright(
  params: string,
  postData: Record<string, unknown>,
  userAgent: string,
  browserService: McpBrowserService
): Promise<string> {
  if (!postData || Object.keys(postData).length === 0) {
    (postData as any) = '';
  }
  const aBogus = await browserService.evaluate<string>(
    `([params, post_data, ua]) => window.bdms.init._v[2].p[42].apply(null, [0, 1, 8, params, post_data, ua])`,
  );
  return aBogus;
}

async function getABogus(
  uri: string,
  params: string,
  postData: Record<string, unknown>,
  userAgent: string,
  browserService?: McpBrowserService
): Promise<string> {
  try {
    return getABogusFromJs(uri, params, userAgent);
  } catch (jsError) {
    console.warn(`[douyin-help] JS signing failed, trying playwright: ${jsError}`);
    if (browserService) {
      return getABogusFromPlaywright(params, postData, userAgent, browserService);
    }
    throw jsError;
  }
}

function extractUrlParamsToDict(urlStr: string): Record<string, string> {
  const params: Record<string, string> = {};
  try {
    const parsedUrl = new URL(urlStr);
    parsedUrl.searchParams.forEach((value, key) => {
      params[key] = value;
    });
  } catch {
    const searchMatch = urlStr.match(/\?(.+)$/);
    if (searchMatch) {
      const pairs = searchMatch[1].split('&');
      for (const pair of pairs) {
        const [key, value] = pair.split('=');
        if (key) {
          params[decodeURIComponent(key)] = decodeURIComponent(value || '');
        }
      }
    }
  }
  return params;
}

function parseVideoInfoFromUrl(urlStr: string): VideoUrlInfo {
  if (/^\d+$/.test(urlStr)) {
    return { aweme_id: urlStr, url_type: 'normal' };
  }

  if (urlStr.includes('v.douyin.com') || (urlStr.startsWith('http') && urlStr.length < 50 && !urlStr.includes('video'))) {
    return { aweme_id: '', url_type: 'short' };
  }

  const params = extractUrlParamsToDict(urlStr);
  const modalId = params['modal_id'];
  if (modalId) {
    return { aweme_id: modalId, url_type: 'modal' };
  }

  const videoPattern = /\/video\/(\d+)/;
  const match = urlStr.match(videoPattern);
  if (match) {
    return { aweme_id: match[1], url_type: 'normal' };
  }

  throw new Error(`Unable to parse video ID from URL: ${urlStr}`);
}

function parseCreatorInfoFromUrl(urlStr: string): CreatorUrlInfo {
  if (urlStr.startsWith('MS4wLjABAAAA') || (!urlStr.startsWith('http') && !urlStr.includes('douyin.com'))) {
    return { sec_user_id: urlStr };
  }

  const userPattern = /\/user\/([^/?]+)/;
  const match = urlStr.match(userPattern);
  if (match) {
    return { sec_user_id: match[1] };
  }

  throw new Error(`Unable to parse creator ID from URL: ${urlStr}`);
}

export {
  getWebId,
  getABogus,
  getABogusFromJs,
  getABogusFromPlaywright,
  extractUrlParamsToDict,
  parseVideoInfoFromUrl,
  parseCreatorInfoFromUrl,
};
