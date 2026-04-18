import { Command } from 'commander';
import { configure, cfg } from './config.js';
import { DouYinCrawler } from './platforms/douyin.js';
import { XhsCrawler } from './platforms/xhs.js';
import { PublishTime, AppOptions } from './types.js';
import { XhsAppOptions, XhsSearchSort, XhsSearchNoteType } from './xhs-types.js';

async function main() {
  const program = new Command();
  program.name('media-hand').version('2.0.0').description('Multi-platform crawler (Playwright + TypeScript)');

  const commonOpts = (cmd: Command) => cmd
    .option('-p, --platform <platform>', 'Platform: douyin or xhs', 'douyin')
    .option('--no-comments', 'Disable comments')
    .option('--no-sub-comments', 'Disable sub-comments')
    .option('--no-media', 'Disable media download')
    .option('--sleep <sec>', 'Crawl interval', '2')
    .option('--concurrency <n>', 'Max concurrency', '1')
    .option('--max-comments <n>', 'Max comments per note', '30')
    .option('--headless', 'Run headless Chrome')
    .option('--save-path <dir>', 'Custom data save path');

  const searchCmd = program.command('search').description('Search by keyword');
  commonOpts(searchCmd);
  searchCmd
    .requiredOption('-k, --keywords <keywords>', 'Comma-separated keywords')
    .option('-l, --limit <n>', 'Max results per keyword', '15')
    .option('--start-page <n>', 'Start page', '1')
    .option('--max-pages <n>', 'Max search pages', '5')
    .option('--publish-time <n>', '0=unlimited 1=1d 7=1w 180=6m (douyin)', '0')
    .option('--sort <sort>', 'Sort: general/popularity_descending/time_descending (xhs)', 'general')
    .option('--note-type <type>', 'Note type: 0=all 1=video 2=image (xhs)', '0')
    .action(async (opts) => {
      const platform = opts.platform;
      if (platform === 'xhs') {
        const xhsOpts: XhsAppOptions = {
          mode: 'search',
          keywords: opts.keywords,
          limit: +opts.limit,
          startPage: +opts.startPage,
          maxPages: +opts.maxPages,
          sortType: opts.sort as XhsSearchSort,
          noteType: +opts.noteType as XhsSearchNoteType,
          enableComments: opts.comments !== false,
          enableSubComments: opts.subComments !== false,
          enableMedia: opts.media !== false,
          sleepSec: +opts.sleep,
          concurrency: +opts.concurrency,
          maxCommentsPerNote: +opts.maxComments,
          specifiedNoteUrls: [],
          creatorIds: [],
          headless: !!opts.headless,
          savePath: opts.savePath || '',
        };
        await new XhsCrawler().run(xhsOpts);
      } else {
        const appOpts: Partial<AppOptions> = {
          mode: 'search',
          keywords: opts.keywords,
          limit: +opts.limit,
          startPage: +opts.startPage,
          maxPages: +opts.maxPages,
          publishTime: +opts.publishTime,
          enableComments: opts.comments !== false,
          enableSubComments: opts.subComments !== false,
          enableMedia: opts.media !== false,
          sleepSec: +opts.sleep,
          concurrency: +opts.concurrency,
          headless: !!opts.headless,
          savePath: opts.savePath || '',
        };
        configure(appOpts);
        await new DouYinCrawler().run(cfg());
      }
    });

  const linkCmd = program.command('link').description('Get content by link/ID');
  commonOpts(linkCmd);
  linkCmd
    .requiredOption('-i, --ids <ids>', 'Comma-separated note/video IDs or URLs')
    .action(async (opts) => {
      const platform = opts.platform;
      if (platform === 'xhs') {
        const xhsOpts: XhsAppOptions = {
          mode: 'link',
          keywords: '',
          limit: 15,
          startPage: 1,
          maxPages: 5,
          sortType: XhsSearchSort.GENERAL,
          noteType: XhsSearchNoteType.ALL,
          enableComments: opts.comments !== false,
          enableSubComments: opts.subComments !== false,
          enableMedia: opts.media !== false,
          sleepSec: +opts.sleep,
          concurrency: +opts.concurrency,
          maxCommentsPerNote: +opts.maxComments,
          specifiedNoteUrls: opts.ids.split(','),
          creatorIds: [],
          headless: !!opts.headless,
          savePath: opts.savePath || '',
        };
        await new XhsCrawler().run(xhsOpts);
      } else {
        configure({
          mode: 'link',
          specifiedIds: opts.ids.split(','),
          enableComments: opts.comments !== false,
          enableMedia: opts.media !== false,
          sleepSec: +opts.sleep,
          concurrency: +opts.concurrency,
          headless: !!opts.headless,
          savePath: opts.savePath || '',
        });
        await new DouYinCrawler().run(cfg());
      }
    });

  const creatorCmd = program.command('creator').description('Get creator profile and content');
  commonOpts(creatorCmd);
  creatorCmd
    .requiredOption('-u, --urls <urls>', 'Comma-separated creator URLs/IDs')
    .action(async (opts) => {
      const platform = opts.platform;
      if (platform === 'xhs') {
        const xhsOpts: XhsAppOptions = {
          mode: 'creator',
          keywords: '',
          limit: 30,
          startPage: 1,
          maxPages: 5,
          sortType: XhsSearchSort.GENERAL,
          noteType: XhsSearchNoteType.ALL,
          enableComments: opts.comments !== false,
          enableSubComments: opts.subComments !== false,
          enableMedia: opts.media !== false,
          sleepSec: +opts.sleep,
          concurrency: +opts.concurrency,
          maxCommentsPerNote: +opts.maxComments,
          specifiedNoteUrls: [],
          creatorIds: opts.urls.split(','),
          headless: !!opts.headless,
          savePath: opts.savePath || '',
        };
        await new XhsCrawler().run(xhsOpts);
      } else {
        configure({
          mode: 'creator',
          creatorIds: opts.urls.split(','),
          enableComments: opts.comments !== false,
          enableMedia: opts.media !== false,
          sleepSec: +opts.sleep,
          concurrency: +opts.concurrency,
          headless: !!opts.headless,
          savePath: opts.savePath || '',
        });
        await new DouYinCrawler().run(cfg());
      }
    });

  const followCmd = program.command('follow').description('Monitor creators for new content (douyin only)');
  followCmd
    .requiredOption('-u, --urls <urls>', 'Comma-separated creator URLs/sec_user_ids')
    .option('--video-limit <n>', 'Max videos per check', '7')
    .option('--comment-limit <n>', 'Max comments per video', '30')
    .option('--no-comments', 'Disable comments')
    .option('--sleep <sec>', 'Crawl interval', '2')
    .option('--concurrency <n>', 'Max concurrency', '1')
    .option('--headless', 'Run headless Chrome')
    .option('--save-path <dir>', 'Custom data save path')
    .action(async (opts) => {
      configure({
        mode: 'follow',
        creatorIds: opts.urls.split(','),
        followVideoLimit: +opts.videoLimit,
        followCommentLimit: +opts.commentLimit,
        enableComments: opts.comments !== false,
        sleepSec: +opts.sleep,
        concurrency: +opts.concurrency,
        headless: !!opts.headless,
        savePath: opts.savePath || '',
      });
      await new DouYinCrawler().run(cfg());
    });

  await program.parseAsync();
}

main().catch(console.error);
