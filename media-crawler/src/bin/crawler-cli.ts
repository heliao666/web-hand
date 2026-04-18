import { Command } from 'commander';
import { Platform, CrawlerConfig } from '../crawlers/types.js';
import { DouYinCrawler } from '../crawlers/platforms/douyin.js';
import { initConfig } from '../crawlers/config.js';

function createCrawler(config: CrawlerConfig) {
  switch (config.platform) {
    case 'douyin':
      return new DouYinCrawler(config);
    default:
      throw new Error(`Unsupported platform: ${config.platform}`);
  }
}

async function main() {
  const program = new Command();

  program
    .name('media-crawler')
    .description('TypeScript pixel-perfect reimplementation of MediaCrawler (MCP powered)')
    .version('1.0.0');

  program
    .command('search')
    .description('Search content by keyword')
    .requiredOption('-p, --platform <platform>', 'Platform (douyin)')
    .requiredOption('-k, --keywords <keywords>', 'Search keywords (comma-separated)')
    .option('-l, --limit <limit>', 'Maximum results per keyword', '15')
    .option('--start-page <startPage>', 'Start page number', '1')
    .option('--max-pages <maxPages>', 'Maximum search pages', '5')
    .option('--publish-time <publishTime>', 'Publish time filter (0=unlimited, 1=1day, 7=1week, 180=6months)', '0')
    .option('--no-comments', 'Disable comment crawling')
    .option('--no-sub-comments', 'Disable sub-comment crawling')
    .option('--no-media', 'Disable media download')
    .option('--sleep <sleepSec>', 'Crawl interval in seconds', '2')
    .option('--concurrency <concurrency>', 'Max concurrency', '1')
    .action(async (options) => {
      const config: CrawlerConfig = {
        platform: options.platform as Platform,
        type: 'search',
        keywords: options.keywords,
        limit: parseInt(options.limit, 10),
        enableComments: options.comments !== false,
        enableSubComments: options.subComments !== false,
        enableMedia: options.media !== false,
        startPage: parseInt(options.startPage, 10),
        maxSearchPages: parseInt(options.maxPages, 10),
        publishTimeType: parseInt(options.publishTime, 10),
        crawlerMaxSleepSec: parseInt(options.sleep, 10),
        maxConcurrencyNum: parseInt(options.concurrency, 10),
      };

      initConfig(config);
      const crawler = createCrawler(config);
      await crawler.start();
    });

  program
    .command('detail')
    .description('Get specified video details and comments')
    .requiredOption('-p, --platform <platform>', 'Platform (douyin)')
    .option('-i, --ids <ids>', 'Video IDs (comma-separated)')
    .option('--no-comments', 'Disable comment crawling')
    .option('--no-media', 'Disable media download')
    .action(async (options) => {
      const config: CrawlerConfig = {
        platform: options.platform as Platform,
        type: 'detail',
        specifiedIdList: options.ids ? options.ids.split(',') : [],
        enableComments: options.comments !== false,
        enableMedia: options.media !== false,
      };

      initConfig(config);
      const crawler = createCrawler(config);
      await crawler.start();
    });

  program
    .command('creator')
    .description('Get creator profile and videos')
    .requiredOption('-p, --platform <platform>', 'Platform (douyin)')
    .option('-u, --urls <urls>', 'Creator URLs or sec_user_ids (comma-separated)')
    .option('--no-comments', 'Disable comment crawling')
    .option('--no-media', 'Disable media download')
    .action(async (options) => {
      const config: CrawlerConfig = {
        platform: options.platform as Platform,
        type: 'creator',
        creatorIdList: options.urls ? options.urls.split(',') : [],
        enableComments: options.comments !== false,
        enableMedia: options.media !== false,
      };

      initConfig(config);
      const crawler = createCrawler(config);
      await crawler.start();
    });

  program
    .command('follow')
    .description('Follow mode - monitor creators for new content')
    .requiredOption('-p, --platform <platform>', 'Platform (douyin)')
    .requiredOption('-u, --urls <urls>', 'Creator URLs or sec_user_ids (comma-separated)')
    .option('--video-limit <videoLimit>', 'Max videos per creator check', '7')
    .option('--comment-limit <commentLimit>', 'Max comments per video', '10')
    .option('--no-comments', 'Disable comment crawling')
    .action(async (options) => {
      const config: CrawlerConfig = {
        platform: options.platform as Platform,
        type: 'follow',
        creatorIdList: options.urls.split(','),
        followModeVideoLimit: parseInt(options.videoLimit, 10),
        followModeCommentLimit: parseInt(options.commentLimit, 10),
        enableComments: options.comments !== false,
      };

      initConfig(config);
      const crawler = createCrawler(config);
      await crawler.start();
    });

  program
    .command('login')
    .description('Login to a platform and save cookies')
    .requiredOption('-p, --platform <platform>', 'Platform (douyin)')
    .action(async (options) => {
      const config: CrawlerConfig = {
        platform: options.platform as Platform,
        type: 'search',
        keywords: 'test',
        enableComments: false,
        enableMedia: false,
      };

      initConfig(config);
      const crawler = createCrawler(config);
      await crawler.start();
      console.log('Login complete, cookies saved.');
    });

  await program.parseAsync();
}

main().catch(console.error);
