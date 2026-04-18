# Tasks - detail 改名 link + 全功能测试

## Task 1: CLI 命令改名
- [x] 1.1: `cli.ts` 中 `detail` 命令改名为 `link`
- [x] 1.2: `types.ts` 中 `CrawlerMode` 的 `'detail'` 改为 `'link'`
- [x] 1.3: `xhs-types.ts` 中 XhsCrawlerMode 的 `'detail'` 改为 `'link'`

## Task 2: 爬虫方法改名
- [x] 2.1: `douyin.ts` 中 `doDetail` 改名为 `doLink`，`mode === 'detail'` 改为 `mode === 'link'`
- [x] 2.2: `xhs.ts` 中 `doDetail` 改名为 `doLink`，`mode === 'detail'` 改为 `mode === 'link'`

## Task 3: 抖音 link 模式测试
- [x] 3.1: 执行 `npx tsx src/cli.ts link -p douyin -i "7596899707046169865" --no-comments`
- [x] 3.2: 验证 output/douyin/{id}/文案.txt 包含完整内容（标题、作者、类型、#标签、数据、链接、视频文案）

## Task 4: 小红书 link 模式测试
- [x] 4.1: 执行 `npx tsx src/cli.ts link -p xhs -i "笔记URL" --no-comments`
- [x] 4.2: 验证 output/xhs/{id}/文案.txt 包含完整内容

## Task 5: 抖音 search 模式测试
- [x] 5.1: 执行 `npx tsx src/cli.ts search -p douyin -k "PS5" -l 3 --no-comments --no-media`
- [x] 5.2: 验证 data/douyin/json/ 有新数据写入

## Task 6: 小红书 search 模式测试
- [x] 6.1: 执行 `npx tsx src/cli.ts search -p xhs -k "咖啡" -l 3 --no-comments --no-media`
- [x] 6.2: 验证 data/xhs/json/ 有新数据写入

## Task Dependencies
- Task 2 依赖 Task 1
- Task 3, 4, 5, 6 依赖 Task 2
- Task 3, 4, 5, 6 可并行
