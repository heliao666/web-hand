import * as fs from 'fs';
import * as path from 'path';
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { cfg } from '../config.js';
import { XhsSearchSort, XhsSearchNoteType, XhsAppOptions } from '../xhs-types.js';
import { XhsApiClient, XhsFetchError, XhsNoteNotFoundError } from './xhs-client.js';
import { parseNoteUrl, parseCreatorUrl, getSearchId } from '../utils/xhs-help.js';
import { toNoteItem, toCommentItem, toCreatorItem, extractImageList, extractVideoUrl, xhsJsonStore } from '../store/xhs-store.js';
import { outputStore } from '../store/output-store.js';
import { transcribeVideo, correctTranscript } from '../utils/transcriber.js';
import { XhsRecorder } from '../store/xhs-recorder.js';
import { XhsCookieJar } from '../store/xhs-cookie-jar.js';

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

export class XhsCrawler {
  private browser!: Browser;
  private context!: BrowserContext;
  private page!: Page;
  private client!: XhsApiClient;
  private jar = new XhsCookieJar();
  private recorder = new XhsRecorder();
  private keyword = '';

  async launch(opts: XhsAppOptions): Promise<void> {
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
    await this.page.goto('https://www.xiaohongshu.com', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);

    const ua = await this.page.evaluate(() => navigator.userAgent);
    const initialCookies = await this.jar.buildCookieString(this.context);
    this.client = new XhsApiClient(this.page, ua, initialCookies);

    const loggedIn = await this.checkLogin();
    if (!loggedIn) {
      console.log('[XhsCrawler] Waiting for manual login...');
      await this.waitForLogin();
    } else {
      console.log('[XhsCrawler] ✓ Already logged in');
    }

    await this.client.updateCookieStr(await this.jar.buildCookieString(this.context));
    await this.jar.save(this.context);
  }

  private async checkLogin(): Promise<boolean> {
    try {
      const result = await this.client.isLoggedIn();
      if (result) {
        console.log('[XhsCrawler] Login confirmed via API');
        return true;
      }
    } catch {}
    try {
      const hasLogin = await this.page.evaluate(() => {
        const loginBtn = document.querySelector('.login-btn');
        return !loginBtn;
      });
      if (hasLogin) return true;
    } catch {}
    return false;
  }

  private async waitForLogin(): Promise<void> {
    const deadline = Date.now() + 300000;
    while (Date.now() < deadline) {
      try {
        if (await this.checkLogin()) return;
      } catch {}
      await sleep(3000);
    }
    throw new Error('Login timeout (5 min)');
  }

  async run(opts: XhsAppOptions): Promise<void> {
    await this.launch(opts);
    try {
      switch (opts.mode) {
        case 'search': await this.doSearch(opts); break;
        case 'link': await this.doLink(opts); break;
        case 'creator': await this.doCreator(opts); break;
      }
    } finally {
      await this.browser.close();
    }
    console.log('[XhsCrawler] Done.');
  }

  private async doSearch(opts: XhsAppOptions): Promise<void> {
    const perPage = 20;
    const maxCount = Math.max(opts.limit, perPage);

    for (const kw of opts.keywords.split(',')) {
      this.keyword = kw;
      this.client.setKeyword(kw);
      console.log(`[XhsSearch] keyword="${kw}"`);

      const noteIds: string[] = [];
      const xsecTokens: Record<string, string> = {};
      let page = opts.startPage;
      let searchId = getSearchId();

      while ((page - opts.startPage + 1) * perPage <= maxCount && (page - opts.startPage + 1) <= opts.maxPages) {
        let res: any;
        try {
          console.log(`[XhsSearch] page=${page} searchId=${searchId}`);
          res = await this.client.searchNotes(kw, searchId, page, opts.sortType, opts.noteType);
        } catch (e) {
          if (e instanceof XhsFetchError) console.error(`[XhsSearch] API error: ${e.message}`);
          else console.error(`[XhsSearch] error: ${e}`);
          break;
        }

        const items = res?.items || [];
        if (!items.length) { console.log(`[XhsSearch] page ${page} empty`); break; }

        searchId = res?.search_id || searchId;
        page++;

        const pageIds: string[] = [];
        for (const item of items) {
          if (item.model_type === 'rec_query' || item.model_type === 'hot_query') continue;
          const noteCard = item.note_card || item;
          const noteId = item.id || noteCard.note_id;
          if (!noteId) continue;
          if (this.recorder.has(noteId)) { console.log(`[XhsSearch] skip ${noteId}`); continue; }

          noteIds.push(noteId);
          pageIds.push(noteId);

          const xsecToken = item.xsec_token || noteCard.xsec_token || '';
          xsecTokens[noteId] = xsecToken;
          const savedItem = toNoteItem(noteCard, kw, xsecToken, noteId);
          await xhsJsonStore().saveNote(savedItem);
          await this.saveTranscript(savedItem);
          await this.downloadMedia(noteCard, noteId);
        }

        if (noteIds.length >= maxCount) {
          if (pageIds.length) await this.crawlComments(pageIds, xsecTokens);
          break;
        }

        if (pageIds.length) await this.crawlComments(pageIds, xsecTokens);
        await sleep(opts.sleepSec * 1000);
      }

      console.log(`[XhsSearch] keyword="${kw}" total=${noteIds.length}`);
    }
  }

  private async doLink(opts: XhsAppOptions): Promise<void> {
    for (const url of opts.specifiedNoteUrls) {
      try {
        const { noteId, xsecToken, xsecSource } = parseNoteUrl(url);
        if (!xsecToken) {
          console.warn(`[XhsLink] No xsec_token for ${noteId}, detail may fail. Provide full URL with xsec_token for best results.`);
        }
        let noteCard: any = null;

        try {
          noteCard = await this.client.getNoteById(noteId, xsecSource || 'pc_search', xsecToken);
        } catch (apiErr) {
          console.warn(`[XhsLink] API failed for ${noteId}, trying HTML fallback...`);
          noteCard = await this.client.getNoteByIdFromHtml(noteId, xsecSource || 'pc_search', xsecToken);
        }

        if (noteCard) {
          const savedItem = toNoteItem(noteCard, this.keyword, xsecToken, noteId);
          await xhsJsonStore().saveNote(savedItem);
          await this.saveTranscript(savedItem);
          await this.downloadMedia(noteCard, noteId);
        } else {
          console.warn(`[XhsLink] No data for ${noteId}. Try providing a full URL with xsec_token.`);
        }
      } catch (e) {
        console.error(`[XhsLink] error: ${e}`);
      }
    }

    const ids = opts.specifiedNoteUrls.map(u => { try { return parseNoteUrl(u).noteId; } catch { return ''; } }).filter(Boolean);
    await this.crawlComments(ids);
  }

  private async doCreator(opts: XhsAppOptions): Promise<void> {
    for (const input of opts.creatorIds) {
      let userId: string;
      let xsecToken = '';
      let xsecSource = '';
      try {
        const parsed = parseCreatorUrl(input);
        userId = parsed.userId;
        xsecToken = parsed.xsecToken;
        xsecSource = parsed.xsecSource;
      } catch (e) { console.error(`[XhsCreator] parse error: ${e}`); continue; }

      if (!xsecToken) {
        console.warn(`[XhsCreator] No xsec_token for ${userId}, creator API may fail. Provide full profile URL with xsec_token for best results.`);
      }

      const creatorInfo = await this.client.getCreatorInfo(userId, xsecToken, xsecSource);
      if (creatorInfo) await xhsJsonStore().saveCreator(toCreatorItem(creatorInfo));

      try {
        await this.client.getAllNotesByCreator(userId, opts.sleepSec, opts.limit, async notes => {
          for (const note of notes) {
            if (this.recorder.has(note.note_id)) continue;
            const noteCard = await this.client.getNoteById(note.note_id, 'pc_feed', note.xsec_token || '');
            if (noteCard) {
              const savedItem = toNoteItem(noteCard, this.keyword, note.xsec_token || '');
              await xhsJsonStore().saveNote(savedItem);
              await this.saveTranscript(savedItem);
              await this.downloadMedia(noteCard, note.note_id);
            }
            await sleep(opts.sleepSec * 1000);
          }
        }, xsecToken, xsecSource);
      } catch (e) {
        if (e instanceof XhsFetchError) {
          console.warn(`[XhsCreator] API failed for ${userId}: ${e.message}`);
          console.warn(`[XhsCreator] Try providing a full profile URL with xsec_token.`);
        } else {
          console.error(`[XhsCreator] error: ${e}`);
        }
      }
    }
  }

  private async crawlComments(noteIds: string[], xsecTokens?: Record<string, string>): Promise<void> {
    const opts = cfg();
    if (!opts.enableComments) return;

    const sem = new Semaphore(opts.concurrency);
    await Promise.all(noteIds.map(noteId => sem.run(async () => {
      try {
        const xsecToken = xsecTokens?.[noteId] || '';
        const collected: any[] = [];
        await this.client.getAllComments(
          noteId, xsecToken, opts.sleepSec, opts.enableSubComments,
          async (nid, batch) => {
            for (const c of batch) {
              await xhsJsonStore().saveComment(toCommentItem(nid, c));
              collected.push(c);
            }
          },
          opts.maxCommentsPerNote,
        );
        if (collected.length > 0) {
          await this.appendCommentsToTranscript(noteId, collected.map(c => toCommentItem(noteId, c)));
        }
        this.recorder.add(noteId);
      } catch (e) {
        if (e instanceof XhsFetchError) console.error(`[XhsComments] ${noteId}: ${e.message}`);
      }
    })));
  }

  private async downloadMedia(noteCard: any, noteId?: string): Promise<void> {
    if (!cfg().enableMedia) return;

    const id = noteId || noteCard.note_id || noteCard.id || '';
    const authorId = noteCard.user?.user_id || noteCard.user?.userId || 'unknown';
    const imgs = extractImageList(noteCard);
    const vid = extractVideoUrl(noteCard);
    const store = outputStore();

    if (imgs.length > 0) {
      for (let i = 0; i < imgs.length; i++) {
        const buf = await this.client.downloadMedia(imgs[i]);
        if (buf) {
          const name = `${String(i).padStart(3, '0')}.jpg`;
          await store.saveImage('xhs', authorId, id, buf, name);
        }
        await sleep(Math.random() * 500);
      }
    } else if (vid) {
      if (store.videoExists('xhs', authorId, id, 'video.mp4')) {
        console.log(`[Output] video already exists: xhs/${authorId}/${id}/content/video.mp4`);
        const videoPath = store.videoPath('xhs', authorId, id, 'video.mp4');
        await this.transcribeAndUpdate(authorId, id, videoPath);
      } else {
        const buf = await this.client.downloadMedia(vid);
        if (buf) {
          const videoPath = await store.saveVideo('xhs', authorId, id, buf, 'video.mp4');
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
    const filePath = store.transcriptPath('xhs', authorId, contentId);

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
      const transcript = store.buildXhsTranscript({ note_id: contentId, title: '', desc: '', nickname: '', type: 'video', liked_count: '0', comment_count: '0', collected_count: '0', share_count: '0', ip_location: '', tag_list: '', source_keyword: '' }, corrected);
      await store.saveTranscript('xhs', authorId, contentId, transcript);
    }
    console.log(`[Output] transcript updated with SiliconFlow: xhs/${authorId}/${contentId}/content/文案.txt`);
  }

  private async saveTranscript(item: any): Promise<void> {
    const store = outputStore();
    const authorId = item.user_id || 'unknown';
    if (store.transcriptExists('xhs', authorId, item.note_id)) return;
    const transcript = store.buildXhsTranscript(item) + '\n\n=== 视频文案 ===\n';
    await store.saveTranscript('xhs', authorId, item.note_id, transcript);
  }

  private async appendCommentsToTranscript(contentId: string, comments: any[]): Promise<void> {
    const store = outputStore();
    const authorId = comments.length > 0 ? (comments[0].user_id || 'unknown') : 'unknown';
    const commentText = store.buildXhsCommentTranscript(comments);
    await store.appendTranscript('xhs', authorId, contentId, commentText);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
