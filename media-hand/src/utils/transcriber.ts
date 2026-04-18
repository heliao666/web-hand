import { execFile } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SCRIPT_PATH = path.resolve(__dirname, '..', '..', 'scripts', 'transcribe.py');

export async function transcribeVideo(videoPath: string): Promise<string> {
  if (!fs.existsSync(videoPath)) {
    console.warn(`[Transcribe] Video not found: ${videoPath}`);
    return '';
  }

  const stat = fs.statSync(videoPath);
  if (stat.size < 1024) {
    console.warn(`[Transcribe] Video too small (${stat.size} bytes), skipping`);
    return '';
  }

  return new Promise((resolve) => {
    execFile('python3', [SCRIPT_PATH, videoPath], { timeout: 300_000, maxBuffer: 50 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        console.warn(`[Transcribe] Error: ${err.message}`);
        if (stderr) console.warn(stderr.trim());
        resolve('');
        return;
      }
      const text = stdout.trim();
      if (!text) {
        console.warn('[Transcribe] Empty result');
        resolve('');
        return;
      }
      resolve(text);
    });
  });
}

export function correctTranscript(raw: string): string {
  if (!raw) return '';
  let text = raw;
  const fixes: Array<[RegExp, string]> = [
    [/\s+/g, ' '],
    [/嗯[，、]/g, ''],
    [/啊[，、]/g, ''],
    [/呃[，、]/g, ''],
    [/那个[，、]/g, ''],
    [/就是[，、]说/g, '就是说'],
    [/然后[，、]然后/g, '然后'],
    [/对吧[，。]/g, '。'],
  ];
  for (const [pat, rep] of fixes) {
    text = text.replace(pat, rep);
  }
  return text.trim();
}
