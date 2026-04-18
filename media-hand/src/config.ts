import { AppOptions, CrawlerMode, PublishTime } from './types.js';

const DEFAULTS: AppOptions = {
  mode: 'search',
  keywords: '汉堡',
  limit: 15,
  startPage: 1,
  maxPages: 5,
  publishTime: PublishTime.UNLIMITED,
  enableComments: true,
  enableSubComments: false,
  enableMedia: true,
  sleepSec: 2,
  concurrency: 1,
  maxCommentsPerNote: 30,
  specifiedIds: [],
  creatorIds: [],
  followVideoLimit: 7,
  followCommentLimit: 10,
  headless: false,
  savePath: '',
};

let current: AppOptions = { ...DEFAULTS };

export function configure(overrides: Partial<AppOptions>): AppOptions {
  current = { ...DEFAULTS, ...overrides };
  return current;
}

export function cfg(): AppOptions {
  return current;
}
