import { CrawlerConfig, Platform } from './types.js';

const DEFAULT_CONFIG: Record<string, unknown> = {
  PLATFORM: 'dy',
  KEYWORDS: '汉堡',
  LOGIN_TYPE: 'qrcode',
  COOKIES: '',
  CRAWLER_TYPE: 'search',
  ENABLE_IP_PROXY: false,
  IP_PROXY_POOL_COUNT: 2,
  HEADLESS: false,
  SAVE_LOGIN_STATE: true,
  ENABLE_CDP_MODE: true,
  CDP_DEBUG_PORT: 9222,
  CDP_HEADLESS: false,
  SAVE_DATA_OPTION: 'json',
  SAVE_DATA_PATH: '',
  USER_DATA_DIR: '%s_user_data_dir',
  START_PAGE: 1,
  CRAWLER_MAX_NOTES_COUNT: 15,
  MAX_CONCURRENCY_NUM: 1,
  ENABLE_GET_MEDIAS: true,
  ENABLE_GET_COMMENTS: true,
  CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES: 10,
  ENABLE_GET_SUB_COMMENTS: false,
  CRAWLER_MAX_SLEEP_SEC: 2,
  FOLLOW_MODE_VIDEO_LIMIT: 7,
  FOLLOW_MODE_COMMENT_LIMIT: 10,
  RECORD_EXPIRATION_DAYS: 30,
  ENABLE_RECORDER_BACKUP: true,
  MAX_SEARCH_PAGES_LIMIT: 5,
  PUBLISH_TIME_TYPE: 0,
  DY_SPECIFIED_ID_LIST: [] as string[],
  DY_CREATOR_ID_LIST: [] as string[],
};

class ConfigManager {
  private config: Record<string, unknown>;

  constructor(overrides: Partial<CrawlerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG };
    this.applyCrawlerConfig(overrides);
  }

  private applyCrawlerConfig(crawlerConfig: Partial<CrawlerConfig>): void {
    if (crawlerConfig.keywords) {
      this.config.KEYWORDS = crawlerConfig.keywords;
    }
    if (crawlerConfig.keyword) {
      this.config.KEYWORDS = crawlerConfig.keyword;
    }
    if (crawlerConfig.type) {
      const typeMap: Record<string, string> = {
        search: 'search',
        detail: 'detail',
        creator: 'creator',
        follow: 'follow',
      };
      this.config.CRAWLER_TYPE = typeMap[crawlerConfig.type] || crawlerConfig.type;
    }
    if (crawlerConfig.limit !== undefined) {
      this.config.CRAWLER_MAX_NOTES_COUNT = crawlerConfig.limit;
    }
    if (crawlerConfig.enableComments !== undefined) {
      this.config.ENABLE_GET_COMMENTS = crawlerConfig.enableComments;
    }
    if (crawlerConfig.enableSubComments !== undefined) {
      this.config.ENABLE_GET_SUB_COMMENTS = crawlerConfig.enableSubComments;
    }
    if (crawlerConfig.enableMedia !== undefined) {
      this.config.ENABLE_GET_MEDIAS = crawlerConfig.enableMedia;
    }
    if (crawlerConfig.startPage !== undefined) {
      this.config.START_PAGE = crawlerConfig.startPage;
    }
    if (crawlerConfig.maxSearchPages !== undefined) {
      this.config.MAX_SEARCH_PAGES_LIMIT = crawlerConfig.maxSearchPages;
    }
    if (crawlerConfig.publishTimeType !== undefined) {
      this.config.PUBLISH_TIME_TYPE = crawlerConfig.publishTimeType;
    }
    if (crawlerConfig.specifiedIdList) {
      this.config.DY_SPECIFIED_ID_LIST = crawlerConfig.specifiedIdList;
    }
    if (crawlerConfig.creatorIdList) {
      this.config.DY_CREATOR_ID_LIST = crawlerConfig.creatorIdList;
    }
    if (crawlerConfig.saveDataOption) {
      this.config.SAVE_DATA_OPTION = crawlerConfig.saveDataOption;
    }
    if (crawlerConfig.saveDataPath) {
      this.config.SAVE_DATA_PATH = crawlerConfig.saveDataPath;
    }
    if (crawlerConfig.crawlerMaxSleepSec !== undefined) {
      this.config.CRAWLER_MAX_SLEEP_SEC = crawlerConfig.crawlerMaxSleepSec;
    }
    if (crawlerConfig.maxConcurrencyNum !== undefined) {
      this.config.MAX_CONCURRENCY_NUM = crawlerConfig.maxConcurrencyNum;
    }
    if (crawlerConfig.maxCommentsCountSingleNote !== undefined) {
      this.config.CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES = crawlerConfig.maxCommentsCountSingleNote;
    }
    if (crawlerConfig.followModeVideoLimit !== undefined) {
      this.config.FOLLOW_MODE_VIDEO_LIMIT = crawlerConfig.followModeVideoLimit;
    }
    if (crawlerConfig.followModeCommentLimit !== undefined) {
      this.config.FOLLOW_MODE_COMMENT_LIMIT = crawlerConfig.followModeCommentLimit;
    }
  }

  get<T = unknown>(key: string): T {
    return this.config[key] as T;
  }

  set(key: string, value: unknown): void {
    this.config[key] = value;
  }

  get PLATFORM(): string { return this.config.PLATFORM as string; }
  get KEYWORDS(): string { return this.config.KEYWORDS as string; }
  get LOGIN_TYPE(): string { return this.config.LOGIN_TYPE as string; }
  get COOKIES(): string { return this.config.COOKIES as string; }
  get CRAWLER_TYPE(): string { return this.config.CRAWLER_TYPE as string; }
  get ENABLE_IP_PROXY(): boolean { return this.config.ENABLE_IP_PROXY as boolean; }
  get HEADLESS(): boolean { return this.config.HEADLESS as boolean; }
  get SAVE_LOGIN_STATE(): boolean { return this.config.SAVE_LOGIN_STATE as boolean; }
  get ENABLE_CDP_MODE(): boolean { return this.config.ENABLE_CDP_MODE as boolean; }
  get CDP_DEBUG_PORT(): number { return this.config.CDP_DEBUG_PORT as number; }
  get CDP_HEADLESS(): boolean { return this.config.CDP_HEADLESS as boolean; }
  get SAVE_DATA_OPTION(): string { return this.config.SAVE_DATA_OPTION as string; }
  get SAVE_DATA_PATH(): string { return this.config.SAVE_DATA_PATH as string; }
  get START_PAGE(): number { return this.config.START_PAGE as number; }
  get CRAWLER_MAX_NOTES_COUNT(): number { return this.config.CRAWLER_MAX_NOTES_COUNT as number; }
  get MAX_CONCURRENCY_NUM(): number { return this.config.MAX_CONCURRENCY_NUM as number; }
  get ENABLE_GET_MEDIAS(): boolean { return this.config.ENABLE_GET_MEDIAS as boolean; }
  get ENABLE_GET_COMMENTS(): boolean { return this.config.ENABLE_GET_COMMENTS as boolean; }
  get CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES(): number { return this.config.CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES as number; }
  get ENABLE_GET_SUB_COMMENTS(): boolean { return this.config.ENABLE_GET_SUB_COMMENTS as boolean; }
  get CRAWLER_MAX_SLEEP_SEC(): number { return this.config.CRAWLER_MAX_SLEEP_SEC as number; }
  get FOLLOW_MODE_VIDEO_LIMIT(): number { return this.config.FOLLOW_MODE_VIDEO_LIMIT as number; }
  get FOLLOW_MODE_COMMENT_LIMIT(): number { return this.config.FOLLOW_MODE_COMMENT_LIMIT as number; }
  get MAX_SEARCH_PAGES_LIMIT(): number { return this.config.MAX_SEARCH_PAGES_LIMIT as number; }
  get PUBLISH_TIME_TYPE(): number { return this.config.PUBLISH_TIME_TYPE as number; }
  get DY_SPECIFIED_ID_LIST(): string[] { return this.config.DY_SPECIFIED_ID_LIST as string[]; }
  get DY_CREATOR_ID_LIST(): string[] { return this.config.DY_CREATOR_ID_LIST as string[]; }
}

let globalConfig: ConfigManager | null = null;

export function initConfig(overrides: Partial<CrawlerConfig> = {}): ConfigManager {
  globalConfig = new ConfigManager(overrides);
  return globalConfig;
}

export function getConfig(): ConfigManager {
  if (!globalConfig) {
    globalConfig = new ConfigManager();
  }
  return globalConfig;
}

export { ConfigManager };
