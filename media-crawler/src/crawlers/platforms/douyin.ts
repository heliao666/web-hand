import { CrawlerConfig, Platform, PublishTimeType, DouyinAwemeItem, DouyinCommentItem } from '../types.js';
import { BaseCrawler } from '../base.js';
import { CookieManager } from '../cookie-manager.js';
import { Recorder } from '../recorder.js';
import { getConfig } from '../config.js';
import {
  updateDouyinAweme,
  updateDyAwemeComment,
  saveCreator,
  extractNoteImageList,
  extractVideoDownloadUrl,
  getJsonStore,
  getMediaStore,
} from '../douyin-store.js';
import { DouYinClient, DataFetchError } from './douyin-client.js';
import { parseVideoInfoFromUrl, parseCreatorInfoFromUrl } from './douyin-help.js';

export class DouYinCrawler extends BaseCrawler {
  platform: Platform = 'douyin';
  private cookieManager: CookieManager;
  private recorder: Recorder;
  private dyClient!: DouYinClient;
  private baseUrl = 'https://www.douyin.com';
  private sourceKeyword: string = '';

  constructor(config: CrawlerConfig) {
    super(config);
    this.cookieManager = new CookieManager(this.platform);
    this.recorder = new Recorder(this.platform);
  }

  async start(): Promise<void> {
    await this.recorder.load();
    console.log('[DouYinCrawler] Recorder loaded');

    await this.initBrowser();
    console.log('[DouYinCrawler] Browser initialized');

    const hasCookie = await this.cookieManager.load();
    if (hasCookie && hasCookie.cookies?.length) {
      console.log(`[DouYinCrawler] Found ${hasCookie.cookies.length} saved cookies`);
    }

    console.log('[DouYinCrawler] Navigating to douyin.com (first time)...');
    await this.browserService.navigate(this.baseUrl);
    console.log('[DouYinCrawler] First navigation done');
    await this.sleep(3000);

    if (hasCookie && hasCookie.cookies?.length) {
      console.log('[DouYinCrawler] Injecting cookies...');
      await this.browserService.setCookies(hasCookie.cookies);
      console.log('[DouYinCrawler] Cookies injected, reloading...');
      await this.browserService.navigate(this.baseUrl);
      console.log('[DouYinCrawler] Second navigation done');
      await this.sleep(3000);
    }

    console.log('[DouYinCrawler] Creating DouYinClient...');
    this.dyClient = await this.createDouyinClient();
    console.log('[DouYinCrawler] DouYinClient created');

    console.log('[DouYinCrawler] Checking login status...');
    const isLoggedIn = await this.dyClient.pong();
    console.log(`[DouYinCrawler] Login status: ${isLoggedIn}`);
    if (!isLoggedIn) {
      console.log('[DouYinCrawler] ========================================');
      console.log('[DouYinCrawler] Not logged in, waiting for manual login...');
      console.log('[DouYinCrawler] Please login in the Chrome browser window');
      console.log('[DouYinCrawler] ========================================');
      await this.login();
      await this.dyClient.updateCookies();
    } else {
      console.log('[DouYinCrawler] ✓ Already logged in');
    }

    this.isLoggedIn = true;
    await this.saveCurrentCookies();

    const config = getConfig();
    const crawlerType = config.CRAWLER_TYPE;

    if (crawlerType === 'search') {
      await this.search();
    } else if (crawlerType === 'detail') {
      await this.getSpecifiedAwemes();
    } else if (crawlerType === 'creator') {
      await this.getCreatorsAndVideos();
    } else if (crawlerType === 'follow') {
      await this.getCreatorsAndVideosFollowMode();
    }

    console.log('[DouYinCrawler.start] Douyin Crawler finished ...');
  }

  async search(): Promise<void> {
    console.log('[DouYinCrawler.search] Begin search douyin keywords');
    const config = getConfig();
    const dyLimitCount = 10;
    let maxNotesCount = config.CRAWLER_MAX_NOTES_COUNT;
    if (maxNotesCount < dyLimitCount) {
      maxNotesCount = dyLimitCount;
    }
    const startPage = config.START_PAGE;
    const keywords = config.KEYWORDS;

    for (const keyword of keywords.split(',')) {
      this.sourceKeyword = keyword;
      this.dyClient.setSourceKeyword(keyword);
      console.log(`[DouYinCrawler.search] Current keyword: ${keyword}`);
      const awemeList: string[] = [];
      let page = 0;
      let dySearchId = '';

      while ((page - startPage + 1) * dyLimitCount <= maxNotesCount) {
        if (page < startPage - 1) {
          console.log(`[DouYinCrawler.search] Skip page ${page}`);
          page++;
          continue;
        }

        try {
          console.log(`[DouYinCrawler.search] search douyin keyword: ${keyword}, page: ${page}`);
          const postsRes = await this.dyClient.searchInfoByKeyword(
            keyword,
            page * dyLimitCount,
            SearchChannelType.GENERAL,
            SearchSortType.GENERAL,
            config.PUBLISH_TIME_TYPE as any,
            dySearchId,
          );
          this.lastSearchResult = postsRes;

          if (postsRes.data === null || postsRes.data === undefined || (Array.isArray(postsRes.data) && postsRes.data.length === 0)) {
            console.log(`[DouYinCrawler.search] search douyin keyword: ${keyword}, page: ${page} is empty`);
            break;
          }
        } catch (error) {
          if (error instanceof DataFetchError) {
            console.error(`[DouYinCrawler.search] search douyin keyword: ${keyword} failed`);
          }
          break;
        }

        page++;

        const postsRes = this.lastSearchResult;
        if (!postsRes || !postsRes.data) {
          console.error(`[DouYinCrawler.search] search douyin keyword: ${keyword} failed, account may be blocked.`);
          break;
        }

        dySearchId = postsRes.extra?.logid || '';
        const pageAwemeList: string[] = [];
        let newVideosInPage = 0;

        for (const postItem of postsRes.data) {
          let awemeInfo: any;
          try {
            awemeInfo = postItem.aweme_info || postItem.aweme_mix_info?.mix_items?.[0];
          } catch {
            continue;
          }

          if (!awemeInfo) continue;
          const awemeId = awemeInfo.aweme_id || '';

          if (this.recorder.isCrawled(awemeId)) {
            console.log(`[DouYinCrawler.search] Skip crawled video: ${awemeId}`);
            continue;
          }

          awemeList.push(awemeId);
          pageAwemeList.push(awemeId);
          newVideosInPage++;

          const saveItem = updateDouyinAweme(awemeInfo, this.sourceKeyword);
          await getJsonStore().storeContent(saveItem);
          await this.getAwemeMedia(awemeInfo);
        }

        const totalCrawledCount = awemeList.length;
        if (totalCrawledCount >= maxNotesCount) {
          console.log(`[DouYinCrawler.search] Reached target new video count: ${totalCrawledCount}`);
          if (pageAwemeList.length > 0) {
            await this.batchGetNoteComments(pageAwemeList);
          }
          break;
        }

        if ((page - startPage + 1) >= config.MAX_SEARCH_PAGES_LIMIT) {
          console.log(`[DouYinCrawler.search] Reached max search pages limit: ${config.MAX_SEARCH_PAGES_LIMIT}`);
          if (pageAwemeList.length > 0) {
            await this.batchGetNoteComments(pageAwemeList);
          }
          break;
        }

        if (pageAwemeList.length > 0) {
          await this.batchGetNoteComments(pageAwemeList);
        }

        await this.sleep(config.CRAWLER_MAX_SLEEP_SEC * 1000);
        console.log(`[DouYinCrawler.search] Sleeping for ${config.CRAWLER_MAX_SLEEP_SEC} seconds after page ${page - 1}`);
      }

      console.log(`[DouYinCrawler.search] keyword:${keyword}, aweme_list:${awemeList}`);
    }
  }

  private lastSearchResult: any = null;

  private async getLastSearchResult(): Promise<any> {
    return this.lastSearchResult;
  }

  private async doSearch(keyword: string, offset: number, publishTime: PublishTimeType, searchId: string): Promise<any> {
    const result = await this.dyClient.searchInfoByKeyword(keyword, offset, SearchChannelType.GENERAL, SearchSortType.GENERAL, publishTime, searchId);
    this.lastSearchResult = result;
    return result;
  }

  async getSpecifiedAwemes(): Promise<void> {
    console.log('[DouYinCrawler.getSpecifiedAwemes] Parsing video URLs...');
    const config = getConfig();
    const awemeIdList: string[] = [];

    for (const videoUrl of config.DY_SPECIFIED_ID_LIST) {
      try {
        const videoInfo = parseVideoInfoFromUrl(videoUrl);

        if (videoInfo.url_type === 'short') {
          console.log(`[DouYinCrawler.getSpecifiedAwemes] Resolving short link: ${videoUrl}`);
          const resolvedUrl = await this.dyClient.resolveShortUrl(videoUrl);
          if (resolvedUrl) {
            const resolvedInfo = parseVideoInfoFromUrl(resolvedUrl);
            console.log(`[DouYinCrawler.getSpecifiedAwemes] Short link resolved to aweme ID: ${resolvedInfo.aweme_id}`);
            awemeIdList.push(resolvedInfo.aweme_id);
          } else {
            console.error(`[DouYinCrawler.getSpecifiedAwemes] Failed to resolve short link: ${videoUrl}`);
            continue;
          }
        } else {
          awemeIdList.push(videoInfo.aweme_id);
          console.log(`[DouYinCrawler.getSpecifiedAwemes] Parsed aweme ID: ${videoInfo.aweme_id} from ${videoUrl}`);
        }
      } catch (e) {
        console.error(`[DouYinCrawler.getSpecifiedAwemes] Failed to parse video URL: ${e}`);
        continue;
      }
    }

    const semaphore = this.createSemaphore(config.MAX_CONCURRENCY_NUM);
    const taskList = awemeIdList.map(awemeId => this.getAwemeDetail(awemeId, semaphore));
    const awemeDetails = await Promise.all(taskList);

    for (const awemeDetail of awemeDetails) {
      if (awemeDetail !== null) {
        const saveItem = updateDouyinAweme(awemeDetail, this.sourceKeyword);
        await getJsonStore().storeContent(saveItem);
        await this.getAwemeMedia(awemeDetail);
      }
    }

    await this.batchGetNoteComments(awemeIdList);
  }

  private async getAwemeDetail(awemeId: string, semaphore: Semaphore): Promise<any> {
    return semaphore.run(async () => {
      try {
        const config = getConfig();
        const result = await this.dyClient.getVideoById(awemeId);
        await this.sleep(config.CRAWLER_MAX_SLEEP_SEC * 1000);
        console.log(`[DouYinCrawler.getAwemeDetail] Sleeping for ${config.CRAWLER_MAX_SLEEP_SEC} seconds after fetching aweme ${awemeId}`);
        return result;
      } catch (ex) {
        if (ex instanceof DataFetchError) {
          console.error(`[DouYinCrawler.getAwemeDetail] Get aweme detail error: ${ex}`);
        } else {
          console.error(`[DouYinCrawler.getAwemeDetail] have not found note detail aweme_id:${awemeId}, err: ${ex}`);
        }
        return null;
      }
    });
  }

  private async batchGetNoteComments(awemeList: string[]): Promise<void> {
    const config = getConfig();
    if (!config.ENABLE_GET_COMMENTS) {
      console.log('[DouYinCrawler.batchGetNoteComments] Crawling comment mode is not enabled');
      return;
    }

    const semaphore = this.createSemaphore(config.MAX_CONCURRENCY_NUM);
    const tasks = awemeList.map(awemeId => this.getComments(awemeId, semaphore));
    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  }

  private async getComments(awemeId: string, semaphore: Semaphore): Promise<void> {
    return semaphore.run(async () => {
      try {
        const config = getConfig();
        const crawlInterval = config.CRAWLER_MAX_SLEEP_SEC;

        await this.dyClient.getAwemeAllComments(
          awemeId,
          crawlInterval,
          config.ENABLE_GET_SUB_COMMENTS,
          async (awemeId: string, comments: DouyinCommentItem[]) => {
            await this.batchUpdateDyAwemeComments(awemeId, comments);
          },
          config.CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES,
        );

        await this.sleep(crawlInterval * 1000);
        this.recorder.addRecord(awemeId);
        console.log(`[DouYinCrawler.getComments] Sleeping for ${crawlInterval} seconds after fetching comments for aweme ${awemeId}`);
        console.log(`[DouYinCrawler.getComments] aweme_id: ${awemeId} comments have all been obtained and filtered ...`);
      } catch (e) {
        if (e instanceof DataFetchError) {
          console.error(`[DouYinCrawler.getComments] aweme_id: ${awemeId} get comments failed, error: ${e}`);
        }
      }
    });
  }

  private async batchUpdateDyAwemeComments(awemeId: string, comments: DouyinCommentItem[]): Promise<void> {
    if (!comments || comments.length === 0) return;
    for (const commentItem of comments) {
      const saveItem = updateDyAwemeComment(awemeId, commentItem);
      await getJsonStore().storeComment(saveItem);
    }
  }

  async getCreatorsAndVideos(): Promise<void> {
    console.log('[DouYinCrawler.getCreatorsAndVideos] Begin get douyin creators');
    console.log('[DouYinCrawler.getCreatorsAndVideos] Parsing creator URLs...');

    const config = getConfig();
    for (const creatorUrl of config.DY_CREATOR_ID_LIST) {
      try {
        const creatorInfoParsed = parseCreatorInfoFromUrl(creatorUrl);
        const userId = creatorInfoParsed.sec_user_id;
        console.log(`[DouYinCrawler.getCreatorsAndVideos] Parsed sec_user_id: ${userId} from ${creatorUrl}`);
      } catch (e) {
        console.error(`[DouYinCrawler.getCreatorsAndVideos] Failed to parse creator URL: ${e}`);
        continue;
      }

      const creatorInfoParsed = parseCreatorInfoFromUrl(creatorUrl);
      const userId = creatorInfoParsed.sec_user_id;

      const creatorInfo = await this.dyClient.getUserInfo(userId);
      if (creatorInfo) {
        const saveItem = saveCreator(userId, creatorInfo as any);
        await getJsonStore().storeCreator(saveItem);
      }

      const allVideoList = await this.dyClient.getAllUserAwemePosts(userId, async (videoList) => {
        await this.fetchCreatorVideoDetail(videoList);
      });

      const videoIds = allVideoList.map(v => v.aweme_id);
      await this.batchGetNoteComments(videoIds);
    }
  }

  async getCreatorsAndVideosFollowMode(): Promise<void> {
    console.log('[DouYinCrawler.follow_mode] Begin follow mode crawling');
    const config = getConfig();
    const originalCommentLimit = config.CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES;

    try {
      for (const creatorUrl of config.DY_CREATOR_ID_LIST) {
        let userId: string;
        try {
          const creatorInfoParsed = parseCreatorInfoFromUrl(creatorUrl);
          userId = creatorInfoParsed.sec_user_id;
          console.log(`[DouYinCrawler.follow_mode] Checking creator: ${userId}`);
        } catch (e) {
          console.error(`[DouYinCrawler.follow_mode] Failed to parse creator URL: ${e}`);
          continue;
        }

        const creatorInfo = await this.dyClient.getUserInfo(userId);
        if (creatorInfo) {
          const saveItem = saveCreator(userId, creatorInfo as any);
          await getJsonStore().storeCreator(saveItem);
        }

        console.log(`[DouYinCrawler.follow_mode] Fetching video list for creator: ${userId} ...`);
        const awemePostRes = await this.dyClient.getUserAwemePosts(userId);
        const allVideoList = awemePostRes.aweme_list || [];

        const limit = config.FOLLOW_MODE_VIDEO_LIMIT;
        const latestVideos = allVideoList.slice(0, limit);
        const newVideos = latestVideos.filter(v => !this.recorder.isCrawled(v.aweme_id));

        console.log(`[DouYinCrawler.follow_mode] Creator ${userId}: Found ${latestVideos.length} latest videos, ${newVideos.length} are new.`);

        if (newVideos.length === 0) continue;

        await this.fetchCreatorVideoDetail(newVideos);
        const videoIds = newVideos.map(v => v.aweme_id);
        await this.batchGetNoteComments(videoIds);
      }
    } finally {
      console.log('[DouYinCrawler.follow_mode] Follow mode crawling finished.');
    }
  }

  private async fetchCreatorVideoDetail(videoList: any[]): Promise<void> {
    console.log(`[DouYinCrawler.fetchCreatorVideoDetail] Fetching details for ${videoList.length} videos ...`);
    const config = getConfig();
    const semaphore = this.createSemaphore(config.MAX_CONCURRENCY_NUM);
    const taskList = videoList.map(postItem => this.getAwemeDetail(postItem.aweme_id, semaphore));
    const noteDetails = await Promise.all(taskList);

    for (let i = 0; i < noteDetails.length; i++) {
      const awemeItem = noteDetails[i];
      if (awemeItem !== null) {
        const saveItem = updateDouyinAweme(awemeItem, this.sourceKeyword);
        await getJsonStore().storeContent(saveItem);
        await this.getAwemeMedia(awemeItem);
        console.log(`[DouYinCrawler.fetchCreatorVideoDetail] Processed video ${i + 1}/${videoList.length}: ${awemeItem.aweme_id}`);
      }
    }
  }

  private async createDouyinClient(): Promise<DouYinClient> {
    const ua = await this.browserService.getUserAgent();

    const savedCookieData = await this.cookieManager.load();
    let fullCookieStr = '';
    const cookieDict: Record<string, string> = {};

    if (savedCookieData && savedCookieData.cookies?.length) {
      fullCookieStr = savedCookieData.cookies
        .filter(c => c.name && c.value)
        .map(c => `${c.name}=${c.value}`)
        .join('; ');
      for (const c of savedCookieData.cookies) {
        if (c.name) cookieDict[c.name] = c.value;
      }
    }

    if (!fullCookieStr) {
      const docCookieStr = await this.browserService.evaluate<string>('() => document.cookie');
      fullCookieStr = docCookieStr || '';
      if (docCookieStr) {
        docCookieStr.split(';').forEach(c => {
          const [name, ...rest] = c.trim().split('=');
          if (name) cookieDict[name] = rest.join('=');
        });
      }
    }

    console.log(`[DouYinCrawler.createDouyinClient] Cookie count: ${Object.keys(cookieDict).length}, Cookie length: ${fullCookieStr.length}`);

    const douyinClient = new DouYinClient(
      this.browserService,
      {
        'User-Agent': ua || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Cookie': fullCookieStr,
        'Host': 'www.douyin.com',
        'Origin': 'https://www.douyin.com/',
        'Referer': 'https://www.douyin.com/',
        'Content-Type': 'application/json;charset=UTF-8',
      },
      cookieDict,
    );

    return douyinClient;
  }

  private async getAwemeMedia(awemeItem: any): Promise<void> {
    const config = getConfig();
    if (!config.ENABLE_GET_MEDIAS) {
      console.log('[DouYinCrawler.getAwemeMedia] Crawling media mode is not enabled');
      return;
    }

    const noteDownloadUrl: string[] = extractNoteImageList(awemeItem);
    const videoDownloadUrl: string = extractVideoDownloadUrl(awemeItem);

    if (noteDownloadUrl.length > 0) {
      await this.getAwemeImages(awemeItem);
    } else {
      await this.getAwemeVideo(awemeItem);
    }
  }

  private async getAwemeImages(awemeItem: any): Promise<void> {
    const config = getConfig();
    if (!config.ENABLE_GET_MEDIAS) return;

    const awemeId = awemeItem.aweme_id;
    const noteDownloadUrl: string[] = extractNoteImageList(awemeItem);
    if (!noteDownloadUrl || noteDownloadUrl.length === 0) return;

    let picNum = 0;
    for (const url of noteDownloadUrl) {
      if (!url) continue;
      const content = await this.dyClient.getAwemeMedia(url);
      await this.sleep(Math.random() * 1000);
      if (content === null) continue;
      const extensionFileName = `${String(picNum).padStart(3, '0')}.jpeg`;
      picNum++;
      await getMediaStore().updateDyAwemeImage(awemeId, content, extensionFileName);
    }
  }

  private async getAwemeVideo(awemeItem: any): Promise<void> {
    const config = getConfig();
    if (!config.ENABLE_GET_MEDIAS) return;

    const awemeId = awemeItem.aweme_id;
    const videoDownloadUrl = extractVideoDownloadUrl(awemeItem);
    if (!videoDownloadUrl) return;

    const content = await this.dyClient.getAwemeMedia(videoDownloadUrl);
    await this.sleep(Math.random() * 1000);
    if (content === null) return;
    const extensionFileName = 'video.mp4';
    await getMediaStore().updateDyAwemeVideo(awemeId, content, extensionFileName);
  }

  protected async checkLoginStatus(): Promise<boolean> {
    if (!this.dyClient) return false;
    return this.dyClient.pong();
  }

  protected async login(): Promise<void> {
    const startTime = Date.now();
    const timeout = 300000;

    while (Date.now() - startTime < timeout) {
      try {
        const isLoggedIn = await this.checkLoginStatus();
        if (isLoggedIn) {
          console.log('[DouYinCrawler] ✓ Login successful!');
          await this.saveCurrentCookies();
          return;
        }
      } catch {}
      await this.sleep(3000);
    }

    throw new Error('Login timeout (5 minutes)');
  }

  private async saveCurrentCookies(): Promise<void> {
    const cookies = await this.browserService.getCookies();
    const ua = await this.browserService.getUserAgent();

    if (!cookies.length || (ua && ua.includes('error'))) {
      console.warn('[DouYinCrawler] No valid cookies to save, skipping');
      return;
    }

    const validCookies = cookies.filter(c => c.name && c.value && !c.name.includes('error') && c.name.length < 200);
    if (!validCookies.length) {
      console.warn('[DouYinCrawler] No valid cookies after filtering, skipping');
      return;
    }

    await this.cookieManager.save(validCookies, ua);
    console.log(`[DouYinCrawler] Saved ${validCookies.length} cookies`);
  }

  private createSemaphore(maxConcurrency: number): Semaphore {
    return new Semaphore(maxConcurrency);
  }
}

import { SearchChannelType, SearchSortType } from '../types.js';

class Semaphore {
  private running = 0;
  private queue: Array<() => void> = [];

  constructor(private max: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    while (this.running >= this.max) {
      await new Promise<void>(resolve => this.queue.push(resolve));
    }
    this.running++;
    try {
      return await fn();
    } finally {
      this.running--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}
