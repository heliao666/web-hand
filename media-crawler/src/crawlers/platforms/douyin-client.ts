import * as urllib from 'url';
import { McpBrowserService } from '../../mcp/browser-service.js';
import { getConfig } from '../config.js';
import {
  SearchChannelType,
  SearchSortType,
  PublishTimeType,
  DouyinSearchResponse,
  DouyinDetailResponse,
  DouyinCommentResponse,
  DouyinUserProfileResponse,
  DouyinUserPostsResponse,
  DouyinCommentItem,
} from '../types.js';
import { getWebId, getABogus } from './douyin-help.js';

class DataFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataFetchError';
  }
}

export { DataFetchError };

export class DouYinClient {
  private proxy: string | null;
  private timeout: number;
  private headers: Record<string, string>;
  private host = 'https://www.douyin.com';
  private browserService: McpBrowserService;
  private cookieDict: Record<string, string>;
  private sourceKeyword: string = '';

  constructor(
    browserService: McpBrowserService,
    headers: Record<string, string>,
    cookieDict: Record<string, string>,
    proxy: string | null = null,
    timeout: number = 60,
  ) {
    this.browserService = browserService;
    this.headers = headers;
    this.cookieDict = cookieDict;
    this.proxy = proxy;
    this.timeout = timeout;
  }

  setSourceKeyword(keyword: string): void {
    this.sourceKeyword = keyword;
  }

  private async processReqParams(
    uri: string,
    params: Record<string, unknown> | null,
    headers?: Record<string, string>,
    requestMethod: string = 'GET',
  ): Promise<void> {
    if (!params) return;
    headers = headers || this.headers;

    const localStorage = await this.browserService.evaluate<Record<string, string>>(
      '() => { const items = {}; for (let i = 0; i < window.localStorage.length; i++) { const key = window.localStorage.key(i); if (key) items[key] = window.localStorage.getItem(key) || ""; } return items; }'
    );

    const commonParams: Record<string, unknown> = {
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
      webid: getWebId(),
      msToken: localStorage?.xmst || '',
    };

    Object.assign(params, commonParams);
    const queryString = new urllib.URLSearchParams(params as Record<string, string>).toString();

    const postData: Record<string, unknown> = {};
    if (requestMethod === 'POST') {
      Object.assign(postData, params);
    }

    if (!uri.includes('/v1/web/general/search')) {
      const aBogus = await getABogus(uri, queryString, postData, headers['User-Agent'] || '', this.browserService);
      params['a_bogus'] = aBogus;
    }
  }

  private async request(method: string, url: string, options: { headers?: Record<string, string>; params?: Record<string, string>; body?: string } = {}): Promise<any> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout * 1000);

    try {
      const fetchOptions: RequestInit = {
        method,
        headers: options.headers,
        signal: controller.signal,
      };

      if (method === 'GET' && options.params) {
        const searchParams = new URLSearchParams(options.params);
        url = `${url}?${searchParams.toString()}`;
      } else if (method === 'POST' && options.body) {
        fetchOptions.body = options.body;
      }

      if (this.proxy) {
        console.warn(`[DouYinClient] Proxy support not yet implemented for fetch, ignoring proxy: ${this.proxy}`);
      }

      const response = await fetch(url, fetchOptions);
      const responseText = await response.text();

      if (responseText === '' || responseText === 'blocked') {
        console.error(`[DouYinClient] request params error, response.text: ${responseText}`);
        throw new Error('account blocked');
      }

      try {
        const json = JSON.parse(responseText);
        console.log(`[DouYinClient] Response status_code: ${json.status_code}, has_more: ${json.has_more}, data length: ${Array.isArray(json.data) ? json.data.length : 'N/A'}`);
        return json;
      } catch {
        throw new DataFetchError(`Failed to parse response: ${responseText.substring(0, 200)}`);
      }
    } catch (error) {
      if (error instanceof DataFetchError) throw error;
      throw new DataFetchError(`${error}`);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async get(uri: string, params: Record<string, unknown> | null = null, headers?: Record<string, string>): Promise<any> {
    await this.processReqParams(uri, params, headers);
    headers = headers || this.headers;
    return this.request('GET', `${this.host}${uri}`, { headers, params: params ? this.flattenParams(params) : undefined });
  }

  async post(uri: string, data: Record<string, unknown>, headers?: Record<string, string>): Promise<any> {
    await this.processReqParams(uri, data, headers, 'POST');
    headers = headers || this.headers;
    return this.request('POST', `${this.host}${uri}`, {
      headers,
      body: JSON.stringify(data),
    });
  }

  private flattenParams(params: Record<string, unknown>): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      result[key] = String(value);
    }
    return result;
  }

  async pong(): Promise<boolean> {
    try {
      const localStorage = await this.browserService.evaluate<Record<string, string>>(
        '() => { const items = {}; for (let i = 0; i < window.localStorage.length; i++) { const key = window.localStorage.key(i); if (key) items[key] = window.localStorage.getItem(key) || ""; } return items; }'
      );
      if (localStorage?.HasUserLogin === '1') return true;
    } catch {}

    if (this.cookieDict['LOGIN_STATUS'] === '1') return true;

    try {
      const loginCheck = await this.browserService.evaluate<any>(`
        () => {
          const loginBtn = document.querySelector('[data-e2e="login-button"]');
          const avatar = document.querySelector('[data-e2e="user-avatar"]') || document.querySelector('.avatar-icon');
          return { isLoggedIn: !loginBtn || !!avatar };
        }
      `);
      if (loginCheck?.isLoggedIn) return true;
    } catch {}

    return false;
  }

  async updateCookies(): Promise<void> {
    const cookieStr = await this.browserService.evaluate<string>('() => document.cookie');
    if (cookieStr) {
      this.headers['Cookie'] = cookieStr;
      this.cookieDict = {};
      cookieStr.split(';').forEach(c => {
        const [name, ...rest] = c.trim().split('=');
        if (name) this.cookieDict[name] = rest.join('=');
      });
    }
  }

  async searchInfoByKeyword(
    keyword: string,
    offset: number = 0,
    searchChannel: SearchChannelType = SearchChannelType.GENERAL,
    sortType: SearchSortType = SearchSortType.GENERAL,
    publishTime: PublishTimeType = PublishTimeType.UNLIMITED,
    searchId: string = '',
  ): Promise<DouyinSearchResponse> {
    const queryParams: Record<string, unknown> = {
      search_channel: searchChannel,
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

    if (sortType !== SearchSortType.GENERAL || publishTime !== PublishTimeType.UNLIMITED) {
      queryParams['filter_selected'] = JSON.stringify({ sort_type: String(sortType), publish_time: String(publishTime) });
      queryParams['is_filter_search'] = 1;
      queryParams['search_source'] = 'tab_search';
    }

    const refererUrl = `https://www.douyin.com/search/${keyword}?aid=f594bbd9-a0e2-4651-9319-ebe3cb6298c1&type=general`;
    const requestHeaders = { ...this.headers };
    requestHeaders['Referer'] = encodeURI(refererUrl);

    return this.get('/aweme/v1/web/general/search/single/', queryParams, requestHeaders);
  }

  async getVideoById(awemeId: string): Promise<any> {
    const params: Record<string, unknown> = { aweme_id: awemeId };
    const requestHeaders = { ...this.headers };
    delete requestHeaders['Origin'];
    const res = await this.get('/aweme/v1/web/aweme/detail/', params, requestHeaders);
    return res?.aweme_detail || {};
  }

  async getAwemeComments(awemeId: string, cursor: number = 0): Promise<DouyinCommentResponse> {
    const uri = '/aweme/v1/web/comment/list/';
    const params: Record<string, unknown> = {
      aweme_id: awemeId,
      cursor,
      count: 20,
      item_type: 0,
    };
    const keywords = this.sourceKeyword;
    const refererUrl = `https://www.douyin.com/search/${keywords}?aid=3a3cec5a-9e27-4040-b6aa-ef548c2c1138&publish_time=0&sort_type=0&source=search_history&type=general`;
    const requestHeaders = { ...this.headers };
    requestHeaders['Referer'] = encodeURI(refererUrl);
    return this.get(uri, params, requestHeaders);
  }

  async getSubComments(awemeId: string, commentId: string, cursor: number = 0): Promise<DouyinCommentResponse> {
    const uri = '/aweme/v1/web/comment/list/reply/';
    const params: Record<string, unknown> = {
      comment_id: commentId,
      cursor,
      count: 20,
      item_type: 0,
      item_id: awemeId,
    };
    const keywords = this.sourceKeyword;
    const refererUrl = `https://www.douyin.com/search/${keywords}?aid=3a3cec5a-9e27-4040-b6aa-ef548c2c1138&publish_time=0&sort_type=0&source=search_history&type=general`;
    const requestHeaders = { ...this.headers };
    requestHeaders['Referer'] = encodeURI(refererUrl);
    return this.get(uri, params, requestHeaders);
  }

  async getAwemeAllComments(
    awemeId: string,
    crawlInterval: number = 1,
    isFetchSubComments: boolean = false,
    callback?: (awemeId: string, comments: DouyinCommentItem[]) => Promise<void>,
    maxCount: number = 10,
  ): Promise<DouyinCommentItem[]> {
    const result: DouyinCommentItem[] = [];
    let commentsHasMore = 1;
    let commentsCursor = 0;

    while (commentsHasMore && result.length < maxCount) {
      const commentsRes = await this.getAwemeComments(awemeId, commentsCursor);
      commentsHasMore = commentsRes.has_more || 0;
      commentsCursor = commentsRes.cursor || 0;
      let comments = commentsRes.comments || [];

      if (!comments || comments.length === 0) continue;

      if (result.length + comments.length > maxCount) {
        comments = comments.slice(0, maxCount - result.length);
      }
      result.push(...comments);

      if (callback) {
        await callback(awemeId, comments);
      }

      await new Promise(resolve => setTimeout(resolve, crawlInterval * 1000));

      if (!isFetchSubComments) continue;

      for (const comment of comments) {
        const replyCommentTotal = comment.reply_comment_total || 0;
        if (replyCommentTotal > 0) {
          const commentId = comment.cid;
          let subCommentsHasMore = 1;
          let subCommentsCursor = 0;

          while (subCommentsHasMore) {
            const subCommentsRes = await this.getSubComments(awemeId, commentId, subCommentsCursor);
            subCommentsHasMore = subCommentsRes.has_more || 0;
            subCommentsCursor = subCommentsRes.cursor || 0;
            const subComments = subCommentsRes.comments || [];

            if (!subComments) continue;
            result.push(...subComments);

            if (callback) {
              await callback(awemeId, subComments);
            }
            await new Promise(resolve => setTimeout(resolve, crawlInterval * 1000));
          }
        }
      }
    }
    return result;
  }

  async getUserInfo(secUserId: string): Promise<DouyinUserProfileResponse> {
    const uri = '/aweme/v1/web/user/profile/other/';
    const params: Record<string, unknown> = {
      sec_user_id: secUserId,
      publish_video_strategy_type: 2,
      personal_center_strategy: 1,
    };
    return this.get(uri, params);
  }

  async getUserAwemePosts(secUserId: string, maxCursor: string = ''): Promise<DouyinUserPostsResponse> {
    const uri = '/aweme/v1/web/aweme/post/';
    const params: Record<string, unknown> = {
      sec_user_id: secUserId,
      count: 18,
      max_cursor: maxCursor,
      locate_query: 'false',
      publish_video_strategy_type: 2,
      verifyFp: 'verify_ma3hrt8n_q2q2HyYA_uLyO_4N6D_BLvX_E2LgoGmkA1BU',
      fp: 'verify_ma3hrt8n_q2q2HyYA_uLyO_4N6D_BLvX_E2LgoGmkA1BU',
    };
    return this.get(uri, params);
  }

  async getAllUserAwemePosts(
    secUserId: string,
    callback?: (awemeList: any[]) => Promise<void>,
  ): Promise<any[]> {
    let postsHasMore = 1;
    let maxCursor = '';
    const result: any[] = [];

    while (postsHasMore === 1) {
      const awemePostRes = await this.getUserAwemePosts(secUserId, maxCursor);
      postsHasMore = awemePostRes.has_more || 0;
      maxCursor = String(awemePostRes.max_cursor || '');
      const awemeList = awemePostRes.aweme_list || [];
      console.log(`[DouYinClient.getAllUserAwemePosts] get sec_user_id:${secUserId} video len : ${awemeList.length}`);

      if (callback) {
        await callback(awemeList);
      }
      result.push(...awemeList);
    }
    return result;
  }

  async getAwemeMedia(url: string): Promise<Buffer | null> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout * 1000);

      const response = await fetch(url, {
        signal: controller.signal,
        redirect: 'follow',
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.error(`[DouYinClient.getAwemeMedia] request ${url} err, status: ${response.status}`);
        return null;
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (exc: any) {
      console.error(`[DouYinClient.getAwemeMedia] ${exc.constructor?.name || 'Error'} for ${url} - ${exc}`);
      return null;
    }
  }

  async resolveShortUrl(shortUrl: string): Promise<string> {
    try {
      console.log(`[DouYinClient.resolveShortUrl] Resolving short URL: ${shortUrl}`);
      const response = await fetch(shortUrl, {
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const redirectUrl = response.headers.get('Location') || '';
        console.log(`[DouYinClient.resolveShortUrl] Resolved to: ${redirectUrl}`);
        return redirectUrl;
      } else {
        console.warn(`[DouYinClient.resolveShortUrl] Unexpected status code: ${response.status}`);
        return '';
      }
    } catch (e) {
      console.error(`[DouYinClient.resolveShortUrl] Failed to resolve short URL: ${e}`);
      return '';
    }
  }
}
