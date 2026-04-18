# detail 命令改名为 link + 全功能测试 Spec

## Why
`detail` 命令名不够直观，用户输入的是链接（URL），改为 `link` 更符合使用直觉。同时需要以最终 output 结果为导向，验证所有功能正常工作。

## What Changes
- CLI 中 `detail` 命令改名为 `link`
- `AppOptions.mode` 中 `'detail'` 改为 `'link'`
- `XhsAppOptions.mode` 中 `'detail'` 改为 `'link'`
- 抖音爬虫 `doDetail` 方法改名为 `doLink`
- 小红书爬虫 `doDetail` 方法改名为 `doLink`
- 所有内部引用 `mode === 'detail'` 改为 `mode === 'link'`
- 以 output 目录的最终产物验证所有模式功能正常

## Impact
- Affected code: `src/cli.ts`, `src/types.ts`, `src/xhs-types.ts`, `src/platforms/douyin.ts`, `src/platforms/xhs.ts`
- 不影响数据格式和存储逻辑

## ADDED Requirements

### Requirement: link 命令
系统 SHALL 提供 `link` 命令替代原 `detail` 命令，功能完全一致。

#### Scenario: 使用 link 命令获取抖音视频详情
- **WHEN** 用户执行 `npx tsx src/cli.ts link -p douyin -i "视频ID"`
- **THEN** 成功获取视频详情，output 目录生成 video.mp4 + 文案.txt

#### Scenario: 使用 link 命令获取小红书笔记详情
- **WHEN** 用户执行 `npx tsx src/cli.ts link -p xhs -i "笔记URL"`
- **THEN** 成功获取笔记详情，output 目录生成 video.mp4 + 文案.txt

### Requirement: 全功能 output 验证
所有模式的 output 目录 SHALL 包含完整产物。

#### Scenario: 抖音 search 模式 output 验证
- **WHEN** 执行搜索命令
- **THEN** output/douyin/{id}/ 下包含 video.mp4 和 文案.txt，文案.txt 包含标题、作者、类型、#标签、互动数据、作品链接、视频文案、评论区

#### Scenario: 小红书 link 模式 output 验证
- **WHEN** 执行 link 命令
- **THEN** output/xhs/{id}/ 下包含 video.mp4 和 文案.txt，文案.txt 包含标题、作者、类型、#标签、互动数据、作品链接、视频文案、评论区

## MODIFIED Requirements

### Requirement: CLI 命令命名
`detail` 命令改名为 `link`，参数和行为不变。

## REMOVED Requirements
无
