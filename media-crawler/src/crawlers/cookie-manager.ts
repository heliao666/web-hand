import * as fs from 'fs';
import * as path from 'path';
import { Platform, CookieData } from './types.js';

export class CookieManager {
  private cookiesDir: string;
  private platform: Platform;
  private cookieData: CookieData | null = null;

  constructor(platform: Platform, cookiesDir: string = 'data/cookies') {
    this.platform = platform;
    this.cookiesDir = cookiesDir;
    this.ensureDir();
  }

  private ensureDir(): void {
    const dir = path.resolve(this.cookiesDir);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private getCookieFilePath(): string {
    return path.resolve(this.cookiesDir, `${this.platform}.json`);
  }

  async load(): Promise<CookieData | null> {
    const filePath = this.getCookieFilePath();
    if (!fs.existsSync(filePath)) {
      return null;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      this.cookieData = JSON.parse(content);
      return this.cookieData;
    } catch (error) {
      console.error(`[CookieManager] Failed to load cookies for ${this.platform}:`, error);
      return null;
    }
  }

  async save(cookies: CookieData['cookies'], userAgent?: string): Promise<void> {
    this.cookieData = {
      platform: this.platform,
      cookies,
      userAgent,
      lastUpdate: new Date().toISOString(),
    };

    const filePath = this.getCookieFilePath();
    fs.writeFileSync(filePath, JSON.stringify(this.cookieData, null, 2), 'utf-8');
  }

  async refresh(cookies: CookieData['cookies'], userAgent?: string): Promise<void> {
    await this.save(cookies, userAgent);
  }

  getCookies(): CookieData['cookies'] | null {
    return this.cookieData?.cookies || null;
  }

  getUserAgent(): string | undefined {
    return this.cookieData?.userAgent;
  }

  isExpired(): boolean {
    if (!this.cookieData?.lastUpdate) {
      return true;
    }

    const lastUpdate = new Date(this.cookieData.lastUpdate);
    const now = new Date();
    const diffDays = (now.getTime() - lastUpdate.getTime()) / (1000 * 60 * 60 * 24);

    return diffDays > 7;
  }

  async delete(): Promise<void> {
    const filePath = this.getCookieFilePath();
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    this.cookieData = null;
  }

  generateQrCode(): string {
    return `https://login.sina.com.cn/cgi/qrcode.php?size=180&url=${encodeURIComponent(this.getQrCodeUrl())}`;
  }

  private getQrCodeUrl(): string {
    return 'https://www.douyin.com';
  }
}
