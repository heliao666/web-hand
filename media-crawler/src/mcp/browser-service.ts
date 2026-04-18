import { McpCrawlerClient, McpClientConfig } from './client.js';

export interface BrowserCookie {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: string;
}

export class McpBrowserService {
  private mcpClient: McpCrawlerClient;
  private currentUrl: string = '';

  constructor() {
    this.mcpClient = new McpCrawlerClient();
  }

  async connect(config: McpClientConfig): Promise<void> {
    await this.mcpClient.connect(config);
    const tools = await this.mcpClient.listTools();
    console.log(`[McpBrowserService] Available tools: ${tools.join(', ')}`);

    await this.selectDefaultPage();
  }

  private async selectDefaultPage(): Promise<void> {
    try {
      const rawPages = await this.mcpClient.callTool('list_pages', {});
      let pages: Array<{id: number; url: string; title: string}> = [];

      if (Array.isArray(rawPages)) {
        pages = rawPages;
      } else if (rawPages && typeof rawPages === 'object') {
        const anyPages = rawPages as any;
        if (Array.isArray(anyPages.pages)) {
          pages = anyPages.pages;
        } else if (Array.isArray(anyPages.data)) {
          pages = anyPages.data;
        } else {
          for (const key of Object.keys(anyPages)) {
            if (Array.isArray(anyPages[key])) {
              pages = anyPages[key];
              break;
            }
          }
        }
      }

      console.log(`[McpBrowserService] Found ${pages.length} pages`);

      if (pages.length > 0) {
        const targetPage = pages.find((p: any) => p.url?.includes('douyin.com'))
          || pages.find((p: any) => p.url?.startsWith('http'))
          || pages[0];

        if (targetPage) {
          console.log(`[McpBrowserService] Selecting page: ${(targetPage as any).url || (targetPage as any).title}`);
          await this.mcpClient.callTool('select_page', { pageId: (targetPage as any).id });
          await this.sleep(1000);
        }
      }
    } catch (error) {
      console.warn(`[McpBrowserService] Failed to select default page:`, error);
    }
  }

  async disconnect(): Promise<void> {
    await this.mcpClient.disconnect();
  }

  isConnected(): boolean {
    return this.mcpClient.isConnected();
  }

  async navigate(url: string, waitUntil: string = 'domcontentloaded'): Promise<void> {
    console.log(`[McpBrowserService] Navigating to: ${url}`);
    await this.mcpClient.callTool('navigate_page', {
      url,
    });
    this.currentUrl = url;
    await this.sleep(3000);
  }

  async evaluate<T>(script: string): Promise<T> {
    const result = await this.mcpClient.callTool<T>('evaluate_script', {
      function: script,
    });
    return result;
  }

  async evaluateWithArgs<T>(script: string, args: unknown[]): Promise<T> {
    const result = await this.mcpClient.callTool<T>('evaluate_script', {
      function: script,
      args,
    });
    return result;
  }

  async getLocalStorage(): Promise<Record<string, string>> {
    const result = await this.evaluate<Record<string, string>>(
      '() => { const items = {}; for (let i = 0; i < window.localStorage.length; i++) { const key = window.localStorage.key(i); if (key) items[key] = window.localStorage.getItem(key) || ""; } return items; }'
    );
    return result;
  }

  async getUserAgent(): Promise<string> {
    const ua = await this.evaluate<string>(
      '() => navigator.userAgent'
    );
    return ua;
  }

  async getCookies(): Promise<BrowserCookie[]> {
    const raw = await this.evaluate<string>(
      '() => document.cookie'
    );
    if (!raw) return [];
    return raw.split(';').map(c => {
      const [name, ...rest] = c.trim().split('=');
      return { name, value: rest.join('=') };
    }).filter(c => c.name);
  }

  async setCookies(cookies: BrowserCookie[]): Promise<void> {
    if (!cookies || cookies.length === 0) return;

    const cookieStrings = cookies
      .filter(c => c.name && c.value)
      .map(c => {
        const parts = [`${c.name}=${c.value}`];
        const domain = c.domain || '.douyin.com';
        parts.push(`domain=${domain}`);
        parts.push(`path=${c.path || '/'}`);
        if (c.secure) parts.push('secure');
        if (c.sameSite) parts.push(`samesite=${c.sameSite}`);
        return parts.join('; ');
      });

    const batchSize = 20;
    for (let i = 0; i < cookieStrings.length; i += batchSize) {
      const batch = cookieStrings.slice(i, i + batchSize);
      const jsCode = batch.map(cs => `document.cookie = ${JSON.stringify(cs)};`).join('\n');
      try {
        await this.evaluate<void>(`() => { ${jsCode} }`);
      } catch (e) {
        // some cookies may fail (httpOnly etc.)
      }
    }
  }

  async click(selector: string): Promise<void> {
    await this.mcpClient.callTool('click', { selector });
  }

  async fill(selector: string, value: string): Promise<void> {
    await this.mcpClient.callTool('fill', { selector, value });
  }

  async waitForSelector(selector: string, timeout: number = 30000): Promise<void> {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      const found = await this.evaluate<boolean>(
        `() => !!document.querySelector("${selector.replace(/"/g, '\\"')}")`
      );
      if (found) return;
      await this.sleep(500);
    }
    throw new Error(`Timeout waiting for selector: ${selector}`);
  }

  async waitForLoginStatus(checkFn: string, timeout: number = 120000): Promise<boolean> {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      try {
        const isLoggedIn = await this.evaluate<boolean>(checkFn);
        if (isLoggedIn) return true;
      } catch {
        // ignore
      }
      await this.sleep(2000);
    }
    return false;
  }

  async screenshot(name: string = 'debug'): Promise<void> {
    try {
      await this.mcpClient.callTool('take_screenshot', {});
      console.log(`[McpBrowserService] Screenshot saved: ${name}`);
    } catch (error) {
      console.error(`[McpBrowserService] Screenshot failed:`, error);
    }
  }

  async getPageContent(): Promise<string> {
    const html = await this.mcpClient.callTool<string>('take_snapshot', {});
    return html;
  }

  async getVisibleText(): Promise<string> {
    const text = await this.mcpClient.callTool<string>('take_snapshot', {});
    return text;
  }

  async scrollDown(pixels: number = 800): Promise<void> {
    await this.evaluate<void>(
      `() => window.scrollBy(0, ${pixels})`
    );
  }

  async injectScript(scriptContent: string): Promise<void> {
    await this.evaluate<void>(
      `() => { const script = document.createElement('script'); script.textContent = ${JSON.stringify(scriptContent)}; document.head.appendChild(script); }`
    );
  }

  getCurrentUrl(): string {
    return this.currentUrl;
  }

  async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
