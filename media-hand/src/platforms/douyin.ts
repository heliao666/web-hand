import * as fs from 'fs';
import * as path from 'path';
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { cfg } from '../config.js';
import { AppOptions, CommentRaw } from '../types.js';
import { DouyinApiClient, FetchError } from './douyin-client.js';
import { parseVideoId, parseCreatorId } from '../utils/douyin-help.js';
import { toContentItem, toCommentItem, toCreatorItem, imageList, videoUrl, jsonStore } from '../store/douyin-store.js';
import { outputStore } from '../store/output-store.js';
import { transcribeVideo, correctTranscript } from '../utils/transcriber.js';
import { Recorder } from '../store/recorder.js';
import { CookieJar } from '../store/cookie-jar.js';

class Semaphore {
  private running = 0;
  private queue: Array<() => void> = [];
  constructor(private max: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    while (this.running >= this.max) await new Promise<void>(r => this.queue.push(r));
    this.running++;
    try { return await fn(); }
    finally { this.running--; const next = this.queue.shift(); if (next) next(); }
  }
}

export class DouYinCrawler {
  private browser!: Browser;
  private context!: BrowserContext;
  private page!: Page;
  private client!: DouyinApiClient;
  private jar = new CookieJar();
  private recorder = new Recorder();
  private keyword = '';

  async launch(opts: AppOptions): Promise<void> {
    await this.recorder.load();

    this.browser = await chromium.launch({
      headless: opts.headless,
      channel: 'chromium',
    });

    this.context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    });

    const hadCookies = await this.jar.load(this.context);

    this.page = await this.context.newPage();
    await this.page.goto('https://www.douyin.com', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);

    const ua = await this.page.evaluate(() => navigator.userAgent);
    const initialCookies = await this.jar.buildCookieString(this.context);
    this.client = new DouyinApiClient(this.page, ua, initialCookies);

    const loggedIn = await this.client.isLoggedIn();
    if (!loggedIn) {
      console.log('[DouYinCrawler] Waiting for manual login...');
      await this.waitForLogin();
    } else {
      console.log('[DouYinCrawler] ✓ Already logged in');
    }

    await this.client.refreshCookies();
    const cookieStr = await this.jar.buildCookieString(this.context);
    this.client.updateCookieStr(cookieStr);
    await this.jar.save(this.context);
  }

  private async waitForLogin(): Promise<void> {
    const deadline = Date.now() + 300000;
    while (Date.now() < deadline) {
      try {
        if (await this.client.isLoggedIn()) return;
      } catch {}
      await sleep(3000);
    }
    throw new Error('Login timeout (5 min)');
  }

  async run(opts: AppOptions): Promise<void> {
    await this.launch(opts);
    try {
      switch (opts.mode) {
        case 'search': await this.doSearch(); break;
        case 'link': await this.doLink(); break;
        case 'creator': await this.doCreator(); break;
        case 'follow': await this.doFollow(); break;
      }
    } finally {
      await this.browser.close();
    }
    console.log('[DouYinCrawler] Done.');
  }

  private async doSearch(): Promise<void> {
    const opts = cfg();
    const perPage = 10;
    const maxCount = Math.max(opts.limit, perPage);

    for (const kw of opts.keywords.split(',')) {
      this.keyword = kw;
      this.client.setKeyword(kw);
      console.log(`[Search] keyword="${kw}"`);

      const ids: string[] = [];
      let page = 0;
      let searchId = '';

      while ((page - opts.startPage + 1) * perPage <= maxCount) {
        if (page < opts.startPage - 1) { page++; continue; }

        let res: any;
        try {
          console.log(`[Search] page=${page} offset=${page * perPage}`);
          res = await this.client.search(kw, page * perPage, searchId);
        } catch (e) {
          if (e instanceof FetchError) console.error(`[Search] API error: ${e.message}`);
          break;
        }

        if (!res?.data?.length) { console.log(`[Search] page ${page} empty`); break; }

        searchId = res.extra?.logid || '';
        page++;

        const pageIds: string[] = [];
        for (const item of res.data) {
          const aweme = item.aweme_info || item.aweme_mix_info?.mix_items?.[0];
          if (!aweme) continue;
          if (this.recorder.has(aweme.aweme_id)) { console.log(`[Search] skip ${aweme.aweme_id}`); continue; }

          ids.push(aweme.aweme_id);
          pageIds.push(aweme.aweme_id);
          const savedItem = toContentItem(aweme, kw);
          await jsonStore().saveContent(savedItem);
          await this.saveTranscript(savedItem);
          await this.downloadMedia(aweme);
        }

        if (ids.length >= maxCount || (page - opts.startPage + 1) >= opts.maxPages) {
          if (pageIds.length) await this.crawlComments(pageIds);
          break;
        }

        if (pageIds.length) await this.crawlComments(pageIds);
        await sleep(opts.sleepSec * 1000);
      }

      console.log(`[Search] keyword="${kw}" total=${ids.length}`);
    }
  }

  private async doLink(): Promise<void> {
    const opts = cfg();
    const ids: string[] = [];

    for (const input of opts.specifiedIds) {
      try {
        const parsed = parseVideoId(input);
        if (parsed.isShort) {
          const resolved = await this.client.resolveShortUrl(input);
          if (resolved) { const p2 = parseVideoId(resolved); ids.push(p2.id); }
        } else {
          ids.push(parsed.id);
        }
      } catch (e) { console.error(`[DouyinLink] parse error: ${e}`); }
    }

    const sem = new Semaphore(opts.concurrency);
    const details = await Promise.all(ids.map(id => sem.run(() => this.client.videoDetail(id))));

    for (const detail of details) {
      if (detail) {
        const savedItem = toContentItem(detail, this.keyword);
        await jsonStore().saveContent(savedItem);
        await this.saveTranscript(savedItem);
        await this.downloadMedia(detail);
      }
    }

    await this.crawlComments(ids);
  }

  private async doCreator(): Promise<void> {
    const opts = cfg();

    for (const input of opts.creatorIds) {
      let secUid: string;
      try { secUid = parseCreatorId(input); }
      catch (e) { console.error(`[Creator] parse error: ${e}`); continue; }

      const profile = await this.client.userProfile(secUid);
      if (profile) await jsonStore().saveCreator(toCreatorItem(secUid, profile));

      await this.client.allUserPosts(secUid, async list => {
        await this.fetchDetails(list.map((v: any) => v.aweme_id));
      });
    }
  }

  private async doFollow(): Promise<void> {
    const opts = cfg();

    for (const input of opts.creatorIds) {
      let secUid: string;
      try { secUid = parseCreatorId(input); }
      catch (e) { console.error(`[Follow] parse error: ${e}`); continue; }

      const profile = await this.client.userProfile(secUid);
      if (profile) await jsonStore().saveCreator(toCreatorItem(secUid, profile));

      const posts = await this.client.userPosts(secUid);
      const latest = (posts.aweme_list || []).slice(0, opts.followVideoLimit);
      const fresh = latest.filter((v: any) => !this.recorder.has(v.aweme_id));
      console.log(`[Follow] ${secUid.slice(0, 10)}... ${fresh.length}/${latest.length} new`);

      if (!fresh.length) continue;
      await this.fetchDetails(fresh.map((v: any) => v.aweme_id));
      await this.crawlComments(fresh.map((v: any) => v.aweme_id));
    }
  }

  private async fetchDetails(ids: string[]): Promise<void> {
    const opts = cfg();
    const sem = new Semaphore(opts.concurrency);
    await Promise.all(ids.map(id => sem.run(async () => {
      try {
        const detail = await this.client.videoDetail(id);
        if (detail) {
          const savedItem = toContentItem(detail, this.keyword);
          await jsonStore().saveContent(savedItem);
          await this.saveTranscript(savedItem);
          await this.downloadMedia(detail);
        }
        await sleep(opts.sleepSec * 1000);
      } catch (e) { console.error(`[DouyinLink] ${id}: ${e}`); }
    })));
  }

  private async crawlComments(ids: string[]): Promise<void> {
    const opts = cfg();
    if (!opts.enableComments) return;

    const sem = new Semaphore(opts.concurrency);
    await Promise.all(ids.map(id => sem.run(async () => {
      try {
        const collected: any[] = [];
        await this.client.allComments(
          id, opts.sleepSec, opts.enableSubComments,
          async (awemeId, batch) => {
            for (const c of batch) {
              await jsonStore().saveComment(toCommentItem(awemeId, c));
              collected.push(c);
            }
          },
          opts.maxCommentsPerNote,
        );
        if (collected.length > 0) {
          await this.appendCommentsToTranscript('douyin', id, collected.map(c => toCommentItem(id, c)));
        }
        this.recorder.add(id);
      } catch (e) {
        if (e instanceof FetchError) console.error(`[Comments] ${id}: ${e.message}`);
      }
    })));
  }

  private async downloadMedia(aweme: any): Promise<void> {
    if (!cfg().enableMedia) return;

    const imgs = imageList(aweme);
    const vid = videoUrl(aweme);
    const id = aweme.aweme_id;
    const authorId = aweme.author?.sec_uid || aweme.author?.uid || 'unknown';
    const store = outputStore();

    if (imgs.length > 0) {
      for (let i = 0; i < imgs.length; i++) {
        const buf = await this.client.downloadMedia(imgs[i]);
        if (buf) {
          const name = `${String(i).padStart(3, '0')}.jpeg`;
          await store.saveImage('douyin', authorId, id, buf, name);
        }
        await sleep(Math.random() * 500);
      }
    } else if (vid) {
      if (store.videoExists('douyin', authorId, id, 'video.mp4')) {
        console.log(`[Output] video already exists: douyin/${authorId}/${id}/content/video.mp4`);
        const videoPath = store.videoPath('douyin', authorId, id, 'video.mp4');
        await this.transcribeAndUpdate(authorId, id, videoPath);
      } else {
        const buf = await this.client.downloadMedia(vid);
        if (buf) {
          const videoPath = await store.saveVideo('douyin', authorId, id, buf, 'video.mp4');
          await this.transcribeAndUpdate(authorId, id, videoPath);
        }
      }
      await sleep(Math.random() * 500);
    }
  }

  private async transcribeAndUpdate(authorId: string, contentId: string, videoPath: string): Promise<void> {
    const raw = await transcribeVideo(videoPath);
    if (!raw) return;
    const corrected = correctTranscript(raw);
    if (!corrected) return;

    const store = outputStore();
    const filePath = store.transcriptPath('douyin', authorId, contentId);

    if (fs.existsSync(filePath)) {
      let existing = fs.readFileSync(filePath, 'utf-8');
      existing = existing.replace(/=== 视频文案 ===\n?/, `=== 视频文案 ===\n${corrected}\n`);
      if (!existing.includes('=== 视频文案 ===')) {
        const commentIdx = existing.indexOf('=== 评论区 ===');
        if (commentIdx >= 0) {
          existing = existing.slice(0, commentIdx) + `\n=== 视频文案 ===\n${corrected}\n\n` + existing.slice(commentIdx);
        } else {
          existing += `\n\n=== 视频文案 ===\n${corrected}`;
        }
      }
      fs.writeFileSync(filePath, existing, 'utf-8');
    } else {
      const transcript = store.buildDouyinTranscript({ aweme_id: contentId, title: '', desc: '', nickname: '', create_time: 0, liked_count: '0', comment_count: '0', collected_count: '0', share_count: '0', ip_location: '', source_keyword: '' }, corrected);
      await store.saveTranscript('douyin', authorId, contentId, transcript);
    }
    console.log(`[Output] transcript updated with SiliconFlow: douyin/${authorId}/${contentId}/content/文案.txt`);
  }

  private async saveTranscript(item: any): Promise<void> {
    const store = outputStore();
    const authorId = item.sec_uid || item.user_id || 'unknown';
    if (store.transcriptExists('douyin', authorId, item.aweme_id)) return;
    const transcript = store.buildDouyinTranscript(item) + '\n\n=== 视频文案 ===\n';
    await store.saveTranscript('douyin', authorId, item.aweme_id, transcript);
  }

  private async appendCommentsToTranscript(platform: string, contentId: string, comments: any[]): Promise<void> {
    const store = outputStore();
    const authorId = comments.length > 0 ? (comments[0].sec_uid || comments[0].user_id || 'unknown') : 'unknown';
    const commentText = store.buildDouyinCommentTranscript(comments);
    await store.appendTranscript(platform, authorId, contentId, commentText);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
