import * as fs from 'fs';
import * as path from 'path';

export class XhsRecorder {
  private filePath: string;
  private records: Record<string, { id: string; ts: number }> = {};

  constructor(dataDir = 'data') {
    const dir = path.resolve(dataDir, 'record');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.filePath = path.resolve(dir, 'crawled_xhs.json');
  }

  async load(): Promise<void> {
    if (!fs.existsSync(this.filePath)) { this.records = {}; return; }
    try { this.records = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')); }
    catch { this.records = {}; }
  }

  has(id: string): boolean { return id in this.records; }

  add(id: string): void {
    this.records[id] = { id, ts: Math.floor(Date.now() / 1000) };
    fs.writeFileSync(this.filePath, JSON.stringify(this.records, null, 2), 'utf-8');
  }
}
