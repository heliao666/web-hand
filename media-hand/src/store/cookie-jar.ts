import * as fs from 'fs';
import * as path from 'path';
import { BrowserContext } from 'playwright';

export class CookieJar {
  private filePath: string;

  constructor(dataDir = 'data') {
    const dir = path.resolve(dataDir, 'cookies');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.filePath = path.resolve(dir, 'douyin.json');
  }

  async save(context: BrowserContext): Promise<void> {
    const cookies = await context.cookies();
    fs.writeFileSync(this.filePath, JSON.stringify(cookies, null, 2), 'utf-8');
    console.log(`[CookieJar] Saved ${cookies.length} cookies`);
  }

  async load(context: BrowserContext): Promise<boolean> {
    if (!fs.existsSync(this.filePath)) return false;
    try {
      const cookies = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
      if (Array.isArray(cookies) && cookies.length > 0) {
        await context.addCookies(cookies);
        console.log(`[CookieJar] Loaded ${cookies.length} cookies`);
        return true;
      }
    } catch {}
    return false;
  }

  async buildCookieString(context: BrowserContext): Promise<string> {
    const cookies = await context.cookies(['https://www.douyin.com', 'https://douyin.com', 'https://.douyin.com']);
    console.log(`[CookieJar] buildCookieString: ${cookies.length} cookies`);
    const loginCookies = cookies.filter(c => ['LOGIN_STATUS', 'sessionid', 'sessionid_ss', 'passport_csrf_token', 'sid_guard'].includes(c.name));
    if (loginCookies.length > 0) {
      console.log(`[CookieJar] Found login cookies: ${loginCookies.map(c => c.name).join(', ')}`);
    } else {
      console.warn(`[CookieJar] WARNING: No login cookies found!`);
    }
    return cookies.map(c => `${c.name}=${c.value}`).join('; ');
  }
}
