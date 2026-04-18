import * as fs from 'fs';
import * as path from 'path';
import { Platform, CrawledRecord } from './types.js';

export class Recorder {
  private recordDir: string;
  private platform: Platform;
  private crawledRecords: Record<string, CrawledRecord> = {};
  private recordFilePath: string;

  constructor(platform: Platform, dataDir: string = 'data') {
    this.platform = platform;
    this.recordDir = path.resolve(dataDir, 'record');
    this.recordFilePath = path.resolve(this.recordDir, `crawled_${platform}.json`);
    this.ensureDir();
  }

  private ensureDir(): void {
    if (!fs.existsSync(this.recordDir)) {
      fs.mkdirSync(this.recordDir, { recursive: true });
    }
  }

  isCrawled(id: string): boolean {
    return id in this.crawledRecords;
  }

  addRecord(id: string): void {
    this.crawledRecords[id] = {
      id,
      platform: this.platform,
      lastCrawlTs: Math.floor(Date.now() / 1000),
    };
    this.save();
  }

  async load(): Promise<void> {
    if (!fs.existsSync(this.recordFilePath)) {
      this.crawledRecords = {};
      return;
    }
    try {
      const content = fs.readFileSync(this.recordFilePath, 'utf-8');
      this.crawledRecords = JSON.parse(content);
    } catch {
      this.crawledRecords = {};
    }
  }

  private save(): void {
    fs.writeFileSync(
      this.recordFilePath,
      JSON.stringify(this.crawledRecords, null, 2),
      'utf-8'
    );
  }
}
