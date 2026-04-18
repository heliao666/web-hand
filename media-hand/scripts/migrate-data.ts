import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(PROJECT_ROOT, 'data');
const OUTPUT_DIR = path.resolve(PROJECT_ROOT, 'output');

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function migratePlatform(platform: string) {
  const jsonDir = path.resolve(DATA_DIR, platform, 'json');
  if (!fs.existsSync(jsonDir)) {
    console.log(`[Migrate] No ${platform}/json/ directory, skipping`);
    return;
  }

  const contentFiles = fs.readdirSync(jsonDir).filter(f => f.startsWith('search_contents_'));
  const commentFiles = fs.readdirSync(jsonDir).filter(f => f.startsWith('search_comments_'));
  const creatorFiles = fs.readdirSync(jsonDir).filter(f => f.startsWith('creators_'));

  const contentMap: Record<string, any> = {};
  for (const file of contentFiles) {
    const items = JSON.parse(fs.readFileSync(path.resolve(jsonDir, file), 'utf-8'));
    for (const item of items) {
      const id = item.aweme_id || item.note_id;
      if (id) contentMap[id] = item;
    }
  }

  const commentsMap: Record<string, any[]> = {};
  for (const file of commentFiles) {
    const items = JSON.parse(fs.readFileSync(path.resolve(jsonDir, file), 'utf-8'));
    for (const item of items) {
      const id = item.aweme_id || item.note_id;
      if (id) {
        if (!commentsMap[id]) commentsMap[id] = [];
        const idx = commentsMap[id].findIndex((e: any) => e.comment_id === item.comment_id);
        if (idx >= 0) commentsMap[id][idx] = item; else commentsMap[id].push(item);
      }
    }
  }

  const allIds = new Set([...Object.keys(contentMap), ...Object.keys(commentsMap)]);
  let migrated = 0;

  for (const id of allIds) {
    const itemDir = path.resolve(OUTPUT_DIR, platform, id);
    const metaDir = path.resolve(itemDir, 'meta');
    const contentDir = path.resolve(itemDir, 'content');
    ensureDir(metaDir);
    ensureDir(contentDir);

    if (contentMap[id]) {
      const metaPath = path.resolve(metaDir, 'content.json');
      if (!fs.existsSync(metaPath)) {
        fs.writeFileSync(metaPath, JSON.stringify([contentMap[id]], null, 2), 'utf-8');
      }
    }

    if (commentsMap[id] && commentsMap[id].length > 0) {
      const commentsPath = path.resolve(metaDir, 'comments.json');
      if (!fs.existsSync(commentsPath)) {
        fs.writeFileSync(commentsPath, JSON.stringify(commentsMap[id], null, 2), 'utf-8');
      }
    }

    const oldTranscript = path.resolve(itemDir, '文案.txt');
    if (fs.existsSync(oldTranscript)) {
      const newTranscript = path.resolve(contentDir, '文案.txt');
      if (!fs.existsSync(newTranscript)) {
        fs.renameSync(oldTranscript, newTranscript);
      } else {
        fs.unlinkSync(oldTranscript);
      }
    }

    const oldVideo = path.resolve(itemDir, 'video.mp4');
    if (fs.existsSync(oldVideo)) {
      const newVideo = path.resolve(contentDir, 'video.mp4');
      if (!fs.existsSync(newVideo)) {
        fs.renameSync(oldVideo, newVideo);
      } else {
        fs.unlinkSync(oldVideo);
      }
    }

    const oldImages = fs.readdirSync(itemDir).filter(f => f.endsWith('.jpg') || f.endsWith('.jpeg'));
    for (const img of oldImages) {
      const oldPath = path.resolve(itemDir, img);
      const newPath = path.resolve(contentDir, img);
      if (!fs.existsSync(newPath)) {
        fs.renameSync(oldPath, newPath);
      } else {
        fs.unlinkSync(oldPath);
      }
    }

    migrated++;
  }

  if (creatorFiles.length > 0) {
    const creatorsDir = path.resolve(OUTPUT_DIR, platform, '_creators');
    ensureDir(creatorsDir);
    const allCreators: any[] = [];
    for (const file of creatorFiles) {
      const items = JSON.parse(fs.readFileSync(path.resolve(jsonDir, file), 'utf-8'));
      allCreators.push(...items);
    }
    const uniqueCreators = Object.values(
      allCreators.reduce((acc: any, c: any) => { acc[c.user_id] = c; return acc; }, {})
    );
    const creatorsPath = path.resolve(creatorsDir, 'creators.json');
    if (!fs.existsSync(creatorsPath)) {
      fs.writeFileSync(creatorsPath, JSON.stringify(uniqueCreators, null, 2), 'utf-8');
    }
    console.log(`[Migrate] ${platform}: ${uniqueCreators.length} creators migrated`);
  }

  console.log(`[Migrate] ${platform}: ${migrated} items migrated`);
}

function main() {
  console.log('[Migrate] Starting data migration...');
  console.log(`[Migrate] Data dir: ${DATA_DIR}`);
  console.log(`[Migrate] Output dir: ${OUTPUT_DIR}`);

  migratePlatform('douyin');
  migratePlatform('xhs');

  console.log('[Migrate] Done! Old data in data/ directory is preserved.');
  console.log('[Migrate] You can safely delete data/douyin/json/ and data/xhs/json/ after verifying the migration.');
}

main();
