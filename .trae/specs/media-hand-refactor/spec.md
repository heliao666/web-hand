# media\_hand TypeScript 重写规范

## Why

MediaCrawler 使用非商业学习许可证（NON-COMMERCIAL LEARNING LICENSE），无法用于商业用途。需要开发自有版权爬虫，同时将技术栈统一为 TypeScript。前端使用 voltagent/awesome-design-md 重新设计。

## What Changes

* 使用 TypeScript + chrome-devtools-mcp 重写所有后端爬虫逻辑

* 保留原有功能：关键词搜索、创作者主页爬取、评论爬取、增量模式

* 数据存储从 Python 改为 TypeScript JSON 文件存储

* 前端使用 DESIGN.md 规范重新设计

* 支持平台：抖音、小红书、B站

## Impact

* 受影响模块：MediaCrawler（替换为 TypeScript 实现）

* 新增模块：chrome-devtools-mcp 扩展爬虫模块

* 移除模块：Python 后端代码

## ADDED Requirements

### Requirement: 爬虫核心能力

系统 SHALL 提供以下爬虫能力：

| 能力        | 说明                       |
| --------- | ------------------------ |
| 关键词搜索     | 输入关键词，返回匹配帖子/视频列表        |
| 创作者主页     | 输入作者主页 URL，返回作者信息+视频列表   |
| 评论爬取      | 支持二级评论（楼中楼）              |
| 增量模式      | 仅爬取新增内容，自动去重             |
| Cookie 管理 | 扫码登录，Cookie 持久化到 JSON 文件 |

### Requirement: 平台支持

系统 SHALL 支持以下平台：

| 平台  | 搜索 | 创作者主页 | 评论 | 增量模式 |
| --- | -- | ----- | -- | ---- |
| 抖音  | ✅  | ✅     | ✅  | ✅    |
| 小红书 | ✅  | ✅     | ✅  | ❌    |
| B站  | ✅  | ✅     | ✅  | ❌    |

### Requirement: 认证方式

系统 SHALL 支持扫码登录 + Cookie 持久化

* 登录状态保存到 JSON 文件

* 定期自动刷新 Cookie

* 支持多账号管理

### Requirement: 数据存储

系统 SHALL 将数据存储为 JSON 文件

* 存储路径：`data/{platform}/contents/`, `data/{platform}/comments/`, `data/{platform}/creators/`

* 已爬取记录：`data/record/crawled_{platform}.json`

* Cookie 存储：`data/cookies/{platform}.json`

### Requirement: MCP Tools

系统 SHALL 通过 MCP 暴露以下工具供 AI Agent 调用：

```typescript
// 关键词搜索
crawl_keyword({ platform: "douyin" | "xiaohongshu" | "bilibili", keyword: string, limit?: number })

// 创作者主页
crawl_profile({ platform: string, authorUrl: string })

// 评论爬取
crawl_comments({ platform: string, contentId: string })

// 增量模式
follow_mode({ platform: string, authorUrl: string, intervalMinutes?: number })
```

## MODIFIED Requirements

### Requirement: 项目结构

```
media_hand/
├── chrome-devtools-mcp/     # 扩展现有 MCP
│   └── src/
│       ├── crawlers/        # 新增爬虫模块
│       │   ├── index.ts
│       │   ├── base.ts
│       │   ├── cookie-manager.ts
│       │   ├── data-store.ts
│       │   ├── platforms/
│       │   │   ├── douyin.ts
│       │   │   ├── xiaohongshu.ts
│       │   │   └── bilibili.ts
│       │   └── types.ts
│       └── tools/
│           └── crawlers.ts  # MCP tools
├── data/                    # 数据存储目录
│   ├── cookies/
│   ├── record/
│   └── results/
├── frontend/                # 前端（使用 DESIGN.md）
│   └── DESIGN.md
├── package.json
└── README.md
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     AI Agent (Trae)                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────┐    MCP Protocol    ┌─────────────────────┐ │
│  │   Skills   │◄──────────────────►│  chrome-devtools-mcp │ │
│  │            │                     │  (TypeScript)        │ │
│  └─────────────┘                     └──────────┬──────────┘ │
│                                                   │            │
│                                    ┌──────────────┼──────────┐ │
│                                    │             │          │ │
│                              ┌─────▼─────┐  ┌────▼────┐  ┌───▼────┐ │
│                              │ Crawlers  │  │  Tools  │  │ Login  │ │
│                              │ (Base)    │  │         │  │Manager │ │
│                              └─────┬─────┘  └─────────┘  └────────┘ │
│                                    │                           │
│                              ┌─────▼───────────────────────────┐ │
│                              │        Platform Modules         │ │
│                              │  DouYin | XiaoHongShu | BiliBili│ │
│                              └─────────────────────────────────┘ │
│                                    │                           │
│                                    ▼                           │
│                              ┌─────────────────────┐           │
│                              │   Data Store (JSON) │           │
│                              └─────────────────────┘           │
└─────────────────────────────────────────────────────────────┘
```

## Frontend Design

前端使用 voltagent/awesome-design-md 规范，参考其设计风格重新实现：

* 现代深色主题

* 终端风格界面

* 开发者友好设计

## Dependencies

* chrome-devtools-mcp: 复用现有浏览器自动化能力

* Puppeteer: 底层浏览器控制

* TypeScript: 主要开发语言

* Node.js: 运行时环境

