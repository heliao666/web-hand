import * as fs from 'fs';
import * as path from 'path';
import { Page } from 'playwright';
import { cfg } from '../config.js';
import { SearchChannel, SearchSort, PublishTime, AwemeRaw, CommentRaw } from '../types.js';
import { generateWebId, getABogus } from '../utils/douyin-help.js';

export class FetchError extends Error {
  constructor(msg: string) { super(msg); this.name = 'FetchError'; }
}

export class DouyinApiClient {
  private page: Page;
  private ua: string;
  private cookieStr: string;
  private cookieDict: Record<string, string>;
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

  private async enrichParams(uri: string, params: Record<string, unknown>, method = 'GET'): Promise<void> {
    const ls = await this.page.evaluate(() => {
      const m: Record<string, string> = {};
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k) m[k] = window.localStorage.getItem(k) || '';
      }
      return m;
    });

    Object.assign(params, {
      device_platform: 'webapp',
      aid: '6383',
      channel: 'channel_pc_web',
      version_code: '190600',
      version_name: '19.6.0',
      update_version_code: '170400',
      pc_client_type: '1',
      cookie_enabled: 'true',
      browser_language: 'zh-CN',
      browser_platform: 'MacIntel',
      browser_name: 'Chrome',
      browser_version: '125.0.0.0',
      browser_online: 'true',
      engine_name: 'Blink',
      os_name: 'Mac OS',
      os_version: '10.15.7',
      cpu_core_num: '8',
      device_memory: '8',
      engine_version: '109.0',
      platform: 'PC',
      screen_width: '2560',
      screen_height: '1440',
      effective_type: '4g',
      round_trip_time: '50',
      webid: generateWebId(),
      msToken: ls?.xmst || '',
    });

    const qs = new URLSearchParams(params as Record<string, string>).toString();
    if (!uri.includes('/v1/web/general/search')) {
      const postData: Record<string, unknown> = method === 'POST' ? { ...params } : {};
      params['a_bogus'] = await getABogus(uri, qs, postData, this.ua, this.page);
    }
  }

  private async httpGet(uri: string, params: Record<string, unknown>, extraHeaders?: Record<string, string>): Promise<any> {
    await this.enrichParams(uri, params);
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    const fullUrl = `https://www.douyin.com${uri}?${qs}`;

    const resp = await fetch(fullUrl, {
      headers: {
        'User-Agent': this.ua,
        'Cookie': this.cookieStr,
        'Host': 'www.douyin.com',
        'Referer': extraHeaders?.Referer || 'https://www.douyin.com/',
        'Content-Type': 'application/json;charset=UTF-8',
        ...extraHeaders,
      },
      signal: AbortSignal.timeout(60000),
    });

    const text = await resp.text();
    if (!text || text === 'blocked') throw new FetchError(`Blocked or empty response`);

    try {
      const json = JSON.parse(text);
      console.log(`[ApiClient] ${uri.split('/').pop()} status=${json.status_code} data_len=${Array.isArray(json.data) ? json.data.length : 'N/A'}`);
      return json;
    } catch {
      throw new FetchError(`Parse error: ${text.slice(0, 200)}`);
    }
  }

  async isLoggedIn(): Promise<boolean> {
    try {
      const ls = await this.page.evaluate(() => {
        const m: Record<string, string> = {};
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k) m[k] = window.localStorage.getItem(k) || '';
        }
        return m;
      });
      if (ls?.HasUserLogin === '1') {
        console.log('[ApiClient] Login confirmed via localStorage HasUserLogin');
        return true;
      }
    } catch {}

    if (this.cookieDict['LOGIN_STATUS'] === '1') {
      console.log('[ApiClient] Login confirmed via LOGIN_STATUS cookie');
      return true;
    }

    if (this.cookieDict['sessionid']) {
      console.log('[ApiClient] Login confirmed via sessionid cookie');
      return true;
    }

    return false;
  }

  async refreshCookies(): Promise<void> {
    this.cookieStr = await this.page.evaluate(() => document.cookie);
    this.cookieDict = {};
    this.cookieStr.split(';').forEach(c => {
      const [k, ...v] = c.trim().split('=');
      if (k) this.cookieDict[k] = v.join('=');
    });
  }

  async search(keyword: string, offset = 0, searchId = ''): Promise<any> {
    const params: Record<string, unknown> = {
      search_channel: SearchChannel.GENERAL,
      enable_history: '1',
      keyword,
      search_source: 'tab_search',
      query_correct_type: '1',
      is_filter_search: '0',
      from_group_id: '7378810571505847586',
      offset,
      count: '15',
      need_filter_settings: '1',
      list_type: 'multi',
      search_id: searchId,
    };

    const pt = cfg().publishTime;
    if (pt !== PublishTime.UNLIMITED) {
      params['filter_selected'] = JSON.stringify({ sort_type: '0', publish_time: String(pt) });
      params['is_filter_search'] = 1;
    }

    return this.httpGet('/aweme/v1/web/general/search/single/', params, {
      Referer: encodeURI(`https://www.douyin.com/search/${keyword}?type=general`),
    });
  }

  async videoDetail(awemeId: string): Promise<any> {
    const res = await this.httpGet('/aweme/v1/web/aweme/detail/', { aweme_id: awemeId });
    return res?.aweme_detail || res;
  }

  async comments(awemeId: string, cursor = 0): Promise<any> {
    return this.httpGet('/aweme/v1/web/comment/list/', {
      aweme_id: awemeId,
      cursor,
      count: 20,
      item_type: 0,
    }, {
      Referer: encodeURI(`https://www.douyin.com/search/${this.sourceKeyword}?type=general`),
    });
  }

  async subComments(awemeId: string, commentId: string, cursor = 0): Promise<any> {
    return this.httpGet('/aweme/v1/web/comment/list/reply/', {
      comment_id: commentId,
      cursor,
      count: 20,
      item_type: 0,
      item_id: awemeId,
    }, {
      Referer: encodeURI(`https://www.douyin.com/search/${this.sourceKeyword}?type=general`),
    });
  }

  async allComments(
    awemeId: string,
    interval: number,
    withSub: boolean,
    onBatch: (awemeId: string, items: CommentRaw[]) => Promise<void>,
    maxCount: number,
  ): Promise<CommentRaw[]> {
    const result: CommentRaw[] = [];
    let more = 1;
    let cursor = 0;

    while (more && result.length < maxCount) {
      const res = await this.comments(awemeId, cursor);
      more = res.has_more || 0;
      cursor = res.cursor || 0;
      let batch: CommentRaw[] = res.comments || [];
      if (!batch?.length) continue;
      if (result.length + batch.length > maxCount) batch = batch.slice(0, maxCount - result.length);
      result.push(...batch);
      await onBatch(awemeId, batch);
      await sleep(interval * 1000);

      if (!withSub) continue;
      for (const c of batch) {
        if ((c.reply_comment_total || 0) > 0) {
          let subMore = 1;
          let subCursor = 0;
          while (subMore) {
            const subRes = await this.subComments(awemeId, c.cid, subCursor);
            subMore = subRes.has_more || 0;
            subCursor = subRes.cursor || 0;
            const subBatch = subRes.comments || [];
            if (!subBatch?.length) continue;
            result.push(...subBatch);
            await onBatch(awemeId, subBatch);
            await sleep(interval * 1000);
          }
        }
      }
    }
    return result;
  }

  async userProfile(secUserId: string): Promise<any> {
    return this.httpGet('/aweme/v1/web/user/profile/other/', {
      sec_user_id: secUserId,
      publish_video_strategy_type: 2,
      personal_center_strategy: 1,
    });
  }

  async userPosts(secUserId: string, maxCursor = ''): Promise<any> {
    return this.httpGet('/aweme/v1/web/aweme/post/', {
      sec_user_id: secUserId,
      count: 18,
      max_cursor: maxCursor,
      locate_query: 'false',
      publish_video_strategy_type: 2,
    });
  }

  async allUserPosts(secUserId: string, onBatch: (list: any[]) => Promise<void>): Promise<any[]> {
    const all: any[] = [];
    let more = 1;
    let cursor = '';
    while (more === 1) {
      const res = await this.userPosts(secUserId, cursor);
      more = res.has_more || 0;
      cursor = String(res.max_cursor || '');
      const list = res.aweme_list || [];
      console.log(`[ApiClient] userPosts sec_uid=${secUserId.slice(0, 10)}... got ${list.length} videos`);
      await onBatch(list);
      all.push(...list);
    }
    return all;
  }

  async downloadMedia(url: string): Promise<Buffer | null> {
    try {
      const resp = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(180000) });
      if (!resp.ok) { console.error(`[ApiClient] download ${url} status=${resp.status}`); return null; }
      return Buffer.from(await resp.arrayBuffer());
    } catch (e: any) {
      console.error(`[ApiClient] download failed: ${e.message}`);
      return null;
    }
  }

  async resolveShortUrl(shortUrl: string): Promise<string> {
    try {
      const resp = await fetch(shortUrl, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
      if ([301, 302, 303, 307, 308].includes(resp.status)) {
        return resp.headers.get('Location') || '';
      }
      return '';
    } catch { return ''; }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
