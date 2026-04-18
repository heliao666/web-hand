# Tasks - media_hand TypeScript 重写

## 任务依赖

- [Task 1] 依赖：无
- [Task 2] 依赖：Task 1
- [Task 3] 依赖：Task 1
- [Task 4] 依赖：Task 2, Task 3
- [Task 5] 依赖：Task 4
- [Task 6] 依赖：Task 5
- [Task 7] 依赖：Task 6
- [Task 8] 依赖：Task 6
- [Task 9] 依赖：Task 6
- [Task 10] 依赖：Task 7, Task 8, Task 9
- [Task 11] 依赖：Task 10
- [Task 12] 依赖：无

---

## Task 1: 创建项目基础结构

创建 TypeScript 爬虫模块的目录结构和基础文件。

- [x] 1.1: 创建 `chrome-devtools-mcp/src/crawlers/` 目录结构
- [x] 1.2: 创建 `crawlers/index.ts` 导出入口
- [x] 1.3: 创建 `crawlers/types.ts` 类型定义
- [x] 1.4: 创建 `data/` 目录结构（cookies, record, results）

---

## Task 2: 实现基础爬虫类

实现 `BaseCrawler` 抽象基类，定义所有平台爬虫的通用接口。

- [x] 2.1: 创建 `crawlers/base.ts` 基础爬虫类
- [x] 2.2: 实现 `start()` 启动方法
- [x] 2.3: 实现 `check_and_filter_new_videos()` 增量过滤
- [x] 2.4: 定义抽象方法：`search()`, `get_profile()`, `get_comments()`

---

## Task 3: 实现 Cookie 管理器

实现 Cookie 持久化和登录状态管理。

- [x] 3.1: 创建 `crawlers/cookie-manager.ts`
- [x] 3.2: 实现 `loadCookies()` 从 JSON 文件加载
- [x] 3.3: 实现 `saveCookies()` 保存到 JSON 文件
- [x] 3.4: 实现 `refreshCookies()` 自动刷新
- [x] 3.5: 实现扫码登录 QR code 显示

---

## Task 4: 实现数据存储模块

实现 JSON 文件数据存储。

- [x] 4.1: 创建 `crawlers/data-store.ts`
- [x] 4.2: 实现 `storeContent()` 内容存储
- [x] 4.3: 实现 `storeComment()` 评论存储
- [x] 4.4: 实现 `storeCreator()` 创作者存储
- [x] 4.5: 实现 `isCrawled()` 已爬取检查
- [x] 4.6: 实现 `addCrawledRecord()` 记录添加

---

## Task 5: 实现抖音爬虫

实现抖音平台爬虫模块。

- [x] 5.1: 创建 `crawlers/platforms/douyin.ts`
- [x] 5.2: 实现 `search()` 关键词搜索
- [x] 5.3: 实现 `get_profile()` 创作者主页
- [x] 5.4: 实现 `get_comments()` 评论爬取
- [x] 5.5: 实现 `follow_mode()` 增量模式
- [x] 5.6: 实现视频/图片下载

---

## Task 6: 实现小红书爬虫

实现小红书平台爬虫模块。

- [x] 6.1: 创建 `crawlers/platforms/xiaohongshu.ts`
- [x] 6.2: 实现 `search()` 关键词搜索
- [x] 6.3: 实现 `get_profile()` 创作者主页
- [x] 6.4: 实现 `get_comments()` 评论爬取
- [x] 6.5: 实现笔记/图片下载

---

## Task 7: 实现 B站爬虫

实现 B站平台爬虫模块。

- [x] 7.1: 创建 `crawlers/platforms/bilibili.ts`
- [x] 7.2: 实现 `search()` 关键词搜索
- [x] 7.3: 实现 `get_profile()` 创作者主页
- [x] 7.4: 实现 `get_comments()` 评论爬取
- [x] 7.5: 实现 `get_fans()` 粉丝列表
- [x] 7.6: 实现视频下载

---

## Task 8: 实现 MCP Tools

将爬虫能力通过 MCP 协议暴露给 AI Agent。

- [x] 8.1: 创建 `tools/crawlers.ts`
- [x] 8.2: 实现 `crawl_keyword` tool
- [x] 8.3: 实现 `crawl_profile` tool
- [x] 8.4: 实现 `crawl_comments` tool
- [x] 8.5: 实现 `follow_mode` tool

---

## Task 9: 实现 CLI 入口

实现命令行入口，支持独立运行。

- [x] 9.1: 创建 `src/bin/crawler-cli.ts`
- [x] 9.2: 实现 `--platform` 参数
- [x] 9.3: 实现 `--type` 参数（search/profile/detail/follow）
- [x] 9.4: 实现 `--keyword` 参数
- [x] 9.5: 实现 `--url` 参数

---

## Task 10: 集成测试

对实现的功能进行集成测试。

- [ ] 10.1: 抖音关键词搜索测试
- [ ] 10.2: 抖音创作者主页测试
- [ ] 10.3: 小红书搜索测试
- [ ] 10.4: B站搜索测试
- [ ] 10.5: 增量模式测试

---

## Task 11: 前端设计

使用 voltagent/awesome-design-md 规范设计前端界面。

- [ ] 11.1: 参考 voltagent/awesome-design-md 创建 DESIGN.md
- [ ] 11.2: 实现爬虫配置界面
- [ ] 11.3: 实现数据展示界面
- [ ] 11.4: 实现登录管理界面

---

## Task 12: 文档编写

编写项目文档和 README。

- [ ] 12.1: 编写 README.md
- [ ] 12.2: 编写 API 文档
- [ ] 12.3: 编写使用示例
