import { Page, BrowserContext } from 'playwright';
import { XhsSearchSort, XhsSearchNoteType } from '../xhs-types.js';
import { signWithPlaywright } from '../utils/xhs-help.js';

export class XhsFetchError extends Error {
  constructor(msg: string) { super(msg); this.name = 'XhsFetchError'; }
}

export class XhsNoteNotFoundError extends Error {
  constructor(msg: string) { super(msg); this.name = 'XhsNoteNotFoundError'; }
}

export class XhsApiClient {
  private page: Page;
  private ua: string;
  private cookieStr: string;
  private cookieDict: Record<string, string>;
  private host = 'https://edith.xiaohongshu.com';
  private domain = 'https://www.xiaohongshu.com';
  private sourceKeyword = '';

  constructor(page: Page, ua: string, cookieStr: string) {
    this.page = page;
    this.ua = ua;
    this.cookieStr = cookieStr;
    this.cookieDict = {};
    cookieStr.split(';').forEach(c => {
      const [k, ...v] = c.trim().split('=');
      if (k) this.cookieDict[k] = v.join('=');
    });
  }

  setKeyword(kw: string) { this.sourceKeyword = kw; }

  updateCookieStr(cookieStr: string): void {
    this.cookieStr = cookieStr;
    this.cookieDict = {};
    cookieStr.split(';').forEach(c => {
      const [k, ...v] = c.trim().split('=');
      if (k) this.cookieDict[k] = v.join('=');
    });
  }

  private async preHeaders(uri: string, params?: Record<string, unknown>, payload?: Record<string, unknown>): Promise<Record<string, string>> {
    const a1 = this.cookieDict['a1'] || '';
    let data: Record<string, unknown> | null;
    let method: string;

    if (params !== undefined && params !== null) {
      data = params;
      method = 'GET';
    } else if (payload !== undefined && payload !== null) {
      data = payload;
      method = 'POST';
    } else {
      throw new Error('params or payload is required');
    }

    const signs = await signWithPlaywright(this.page, uri, data, a1, method);
    return {
      'accept': 'application/json, text/plain, */*',
      'accept-language': 'zh-CN,zh;q=0.9',
      'content-type': 'application/json;charset=UTF-8',
      'origin': 'https://www.xiaohongshu.com',
      'referer': 'https://www.xiaohongshu.com/',
      'user-agent': this.ua,
      'Cookie': this.cookieStr,
      ...signs,
    };
  }

  private async request(method: string, url: string, opts: { headers?: Record<string, string>; params?: Record<string, string>; body?: string; returnText?: boolean } = {}): Promise<any> {
    const resp = await fetch(url, {
      method,
      headers: opts.headers,
      body: opts.body,
      signal: AbortSignal.timeout(60000),
      redirect: 'manual',
    });

    if (resp.status === 471 || resp.status === 461) {
      const verifyType = resp.headers.get('Verifytype');
      const verifyUuid = resp.headers.get('Verifyuuid');
      throw new Error(`CAPTCHA: Verifytype=${verifyType}, Verifyuuid=${verifyUuid}`);
    }

    const text = await resp.text();

    if (opts.returnText) return text;

    try {
      const json = JSON.parse(text);
      if (json.success) return json.data ?? json.success;
      if (json.code === 300012) throw new XhsFetchError('IP blocked');
      if (json.code === -510000 || json.code === -510001) throw new XhsNoteNotFoundError(`Note not found: ${json.code}`);
      console.error(`[XhsClient] API error: code=${json.code} msg=${json.msg} success=${json.success}`);
      throw new XhsFetchError(json.msg || text.slice(0, 200));
    } catch (e) {
      if (e instanceof XhsFetchError || e instanceof XhsNoteNotFoundError) throw e;
      throw new XhsFetchError(`Parse error: ${text.slice(0, 200)}`);
    }
  }

  async get(uri: string, params: Record<string, unknown>): Promise<any> {
    const headers = await this.preHeaders(uri, params);
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return this.request('GET', `${this.host}${uri}?${qs}`, { headers });
  }

  async post(uri: string, data: Record<string, unknown>): Promise<any> {
    const headers = await this.preHeaders(uri, undefined, data);
    const body = JSON.stringify(data);
    return this.request('POST', `${this.host}${uri}`, { headers, body });
  }

  async isLoggedIn(): Promise<boolean> {
    try {
      const headers = await this.preHeaders('/api/sns/web/v1/user/selfinfo', {});
      const resp = await fetch(`${this.host}/api/sns/web/v1/user/selfinfo`, { headers, signal: AbortSignal.timeout(10000) });
      if (resp.ok) {
        const json = await resp.json();
        return json?.data?.result?.success === true;
      }
    } catch {}
    return false;
  }

  async searchNotes(keyword: string, searchId: string, page: number, sort: XhsSearchSort = XhsSearchSort.GENERAL, noteType: XhsSearchNoteType = XhsSearchNoteType.ALL): Promise<any> {
    const data = {
      keyword,
      page,
      page_size: 20,
      search_id: searchId,
      sort,
      note_type: noteType,
    };
    console.log(`[XhsClient] searchNotes: keyword=${keyword}, page=${page}, searchId=${searchId}`);
    try {
      const result = await this.post('/api/sns/web/v1/search/notes', data);
      const items = result?.items || [];
      console.log(`[XhsClient] searchNotes result: ${items.length} items, has_more=${result?.has_more}`);
    return result;
    } catch (e) {
      console.error(`[XhsClient] searchNotes error: ${e}`);
      throw e;
    }
  }

  async getNoteById(noteId: string, xsecSource: string, xsecToken: string): Promise<any> {
    if (!xsecSource) xsecSource = 'pc_search';
    const res = await this.post('/api/sns/web/v1/feed', {
      source_note_id: noteId,
      image_formats: ['jpg', 'webp', 'avif'],
      extra: { need_body_topic: 1 },
      xsec_source: xsecSource,
      xsec_token: xsecToken,
    });
    if (res?.items) return res.items[0].note_card;
    console.error(`[XhsClient] getNoteById ${noteId} empty`);
    return {};
  }

  async getNoteByIdFromHtml(noteId: string, xsecSource: string, xsecToken: string): Promise<any> {
    try {
      const qs = new URLSearchParams({ xsec_source: xsecSource || 'pc_search' });
      if (xsecToken) qs.set('xsec_token', xsecToken);
      const url = `https://www.xiaohongshu.com/explore/${noteId}?${qs.toString()}`;
      const resp = await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (!resp) return null;
      const html = await resp.text();
      if (!html.includes('__INITIAL_STATE__')) return null;
      const match = html.match(/window\.__INITIAL_STATE__=({.*?})<\/script>/);
      if (!match) return null;
      let stateStr = match[1];
      stateStr = stateStr.replace(/undefined/g, 'null');
      const state = JSON.parse(stateStr);
      const noteData = state?.note;
      const ndm = noteData?.noteDetailMap || noteData?.note_detail_map;
      if (!ndm) return null;
      const entry = ndm[noteId] || ndm[Object.keys(ndm)[0]];
      if (!entry) return null;
      const note = entry.note || entry;
      if (note.note_card) return note.note_card;
      if (note.title !== undefined) {
        return {
          note_id: note.noteId || noteId,
          title: note.title,
          desc: note.desc,
          type: note.type,
          user: note.user,
          interactInfo: note.interactInfo,
          interact_info: note.interactInfo,
          video: note.video,
          imageList: note.imageList,
          image_list: note.imageList,
          tagList: note.tagList,
          tag_list: note.tagList,
          time: note.time,
          lastUpdateTime: note.lastUpdateTime,
          last_update_time: note.lastUpdateTime,
          xsecToken: note.xsecToken,
          xsec_token: note.xsecToken,
          shareInfo: note.shareInfo,
          ip_location: note.ipLocation || '',
        };
      }
      return note;
    } catch (e) {
      console.warn(`[XhsClient] getNoteByIdFromHtml error: ${e}`);
      return null;
    }
  }

  async getComments(noteId: string, xsecToken: string, cursor = ''): Promise<any> {
    return this.get('/api/sns/web/v2/comment/page', {
      note_id: noteId,
      cursor,
      top_comment_id: '',
      image_formats: 'jpg,webp,avif',
      xsec_token: xsecToken,
    });
  }

  async getSubComments(noteId: string, rootCommentId: string, xsecToken: string, num = 10, cursor = ''): Promise<any> {
    return this.get('/api/sns/web/v2/comment/sub/page', {
      note_id: noteId,
      root_comment_id: rootCommentId,
      num: String(num),
      cursor,
      image_formats: 'jpg,webp,avif',
      top_comment_id: '',
      xsec_token: xsecToken,
    });
  }

  async getAllComments(
    noteId: string, xsecToken: string, interval: number, withSub: boolean,
    onBatch: (noteId: string, comments: any[]) => Promise<void>, maxCount: number,
  ): Promise<any[]> {
    const result: any[] = [];
    let hasMore = true;
    let cursor = '';
    while (hasMore && result.length < maxCount) {
      const res = await this.getComments(noteId, xsecToken, cursor);
      hasMore = res?.has_more || false;
      cursor = res?.cursor || '';
      if (!res?.comments) break;
      let comments = res.comments;
      if (result.length + comments.length > maxCount) comments = comments.slice(0, maxCount - result.length);
      await onBatch(noteId, comments);
      result.push(...comments);
      await sleep(interval * 1000);

      if (!withSub) continue;
      for (const c of comments) {
        if (c.sub_comments) await onBatch(noteId, c.sub_comments);
        if (!c.sub_comment_has_more) continue;
        let subMore = true;
        let subCursor = c.sub_comment_cursor || '';
        while (subMore) {
          try {
            const subRes = await this.getSubComments(noteId, c.id, xsecToken, 10, subCursor);
            subMore = subRes?.has_more || false;
            subCursor = subRes?.cursor || '';
            if (!subRes?.comments) break;
            await onBatch(noteId, subRes.comments);
            result.push(...subRes.comments);
            await sleep(interval * 1000);
          } catch { break; }
        }
      }
    }
    return result;
  }

  async getCreatorInfo(userId: string, xsecToken = '', xsecSource = ''): Promise<any> {
    let uri = `/user/profile/${userId}`;
    if (xsecToken && xsecSource) uri += `?xsec_token=${xsecToken}&xsec_source=${xsecSource}`;
    const headers = await this.preHeaders(uri, {});
    const html = await this.request('GET', `${this.domain}${uri}`, { headers, returnText: true });
    const match = html.match(/<script>window\.__INITIAL_STATE__=(.+?)<\/script>/);
    if (!match) return null;
    try {
      const info = JSON.parse(match[1].replace(/:undefined/g, ':null'));
      return info?.user?.userPageData || null;
    } catch { return null; }
  }

  async getNotesByCreator(userId: string, cursor = '', xsecToken = '', xsecSource = 'pc_feed'): Promise<any> {
    return this.get('/api/sns/web/v1/user_posted', {
      num: 30,
      cursor,
      user_id: userId,
      xsec_token: xsecToken,
      xsec_source: xsecSource,
    });
  }

  async getAllNotesByCreator(
    userId: string, interval: number, maxCount: number,
    onBatch: (notes: any[]) => Promise<void>,
    xsecToken = '', xsecSource = 'pc_feed',
  ): Promise<any[]> {
    const result: any[] = [];
    let hasMore = true;
    let cursor = '';
    while (hasMore && result.length < maxCount) {
      const res = await this.getNotesByCreator(userId, cursor, xsecToken, xsecSource);
      if (!res) break;
      hasMore = res.has_more || false;
      cursor = res.cursor || '';
      if (!res.notes) break;
      const remaining = maxCount - result.length;
      const notes = res.notes.slice(0, remaining);
      await onBatch(notes);
      result.push(...notes);
      await sleep(interval * 1000);
    }
    return result;
  }

  async downloadMedia(url: string): Promise<Buffer | null> {
    try {
      const resp = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(180000) });
      if (!resp.ok) return null;
      return Buffer.from(await resp.arrayBuffer());
    } catch { return null; }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
