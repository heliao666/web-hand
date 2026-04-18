import * as fs from 'fs';
import * as path from 'path';
import { BrowserContext } from 'playwright';

export class XhsCookieJar {
  private filePath: string;

  constructor(dataDir = 'data') {
    const dir = path.resolve(dataDir, 'cookies');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.filePath = path.resolve(dir, 'xhs.json');
  }

  async save(context: BrowserContext): Promise<void> {
    const cookies = await context.cookies();
    fs.writeFileSync(this.filePath, JSON.stringify(cookies, null, 2), 'utf-8');
    console.log(`[XhsCookieJar] Saved ${cookies.length} cookies`);
  }

  async load(context: BrowserContext): Promise<boolean> {
    if (!fs.existsSync(this.filePath)) return false;
    try {
      const cookies = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
      if (Array.isArray(cookies) && cookies.length > 0) {
        await context.addCookies(cookies);
        console.log(`[XhsCookieJar] Loaded ${cookies.length} cookies`);
        return true;
      }
    } catch {}
    return false;
  }

  async buildCookieString(context: BrowserContext): Promise<string> {
    const cookies = await context.cookies(['https://www.xiaohongshu.com', 'https://xiaohongshu.com', 'https://edith.xiaohongshu.com']);
    console.log(`[XhsCookieJar] buildCookieString: ${cookies.length} cookies`);
    const loginCookies = cookies.filter(c => ['web_session', 'a1', 'webId'].includes(c.name));
    if (loginCookies.length > 0) {
      console.log(`[XhsCookieJar] Found key cookies: ${loginCookies.map(c => c.name).join(', ')}`);
    } else {
      console.warn(`[XhsCookieJar] WARNING: No key cookies found!`);
    }
    return cookies.map(c => `${c.name}=${c.value}`).join('; ');
  }
}
