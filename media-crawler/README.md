# media-crawler

多平台社交媒体爬虫，使用 TypeScript + Puppeteer 实现。

## 支持平台

- **抖音** (Douyin)
- **小红书** (Xiaohongshu)
- **哔哩哔哩** (Bilibili)

## 功能特性

- 关键词搜索内容
- 获取创作者主页信息和作品列表
- 采集评论数据
- 关注模式（增量监控创作者新内容）
- Cookie 会话管理
- JSON 文件存储

## 项目结构

```
media-crawler/
├── src/
│   ├── crawlers/
│   │   ├── types.ts           # 类型定义
│   │   ├── base.ts             # 基类
│   │   ├── cookie-manager.ts   # Cookie 管理
│   │   ├── data-store.ts       # 数据存储
│   │   └── platforms/          # 平台实现
│   │       ├── douyin.ts
│   │       ├── xiaohongshu.ts
│   │       └── bilibili.ts
│   ├── tools/                  # MCP 工具
│   │   └── crawlers/
│   └── bin/                    # CLI 入口
│       └── crawler-cli.ts
└── data/                       # 数据目录
    ├── cookies/                # Cookie 存储
    ├── record/                 # 爬取记录
    └── results/               # 爬取结果
```

## 安装

```bash
cd media-crawler
npm install
```

## 构建

```bash
npm run build
```

## 使用

### CLI 命令

#### 搜索

```bash
node dist/bin/crawler-cli.js search -p douyin -k "关键词" -l 20
```

参数：
- `-p, --platform`: 平台 (douyin, xiaohongshu, bilibili)
- `-k, --keyword`: 搜索关键词
- `-l, --limit`: 返回结果数量 (默认 20)

#### 获取创作者信息

```bash
node dist/bin/crawler-cli.js profile -p douyin -u "作者URL或ID"
```

参数：
- `-p, --platform`: 平台
- `-u, --url`: 作者 URL 或 ID
- `-l, --limit`: 最大作品数 (默认 50)

#### 获取评论

```bash
node dist/bin/crawler-cli.js comments -p douyin -i "内容ID"
```

参数：
- `-p, --platform`: 平台
- `-i, --id`: 内容 ID
- `-l, --limit`: 最大评论数 (默认 100)

#### 关注模式

```bash
node dist/bin/crawler-cli.js follow -p douyin -u "作者URL或ID" -i 60
```

参数：
- `-p, --platform`: 仅支持 douyin
- `-u, --url`: 作者 URL 或 ID
- `-i, --interval`: 检查间隔（分钟，默认 60）

### 环境变量

- `CHROME_DEBUG_PORT`: 连接已运行的 Chrome 调试端口

### 连接已登录的 Chrome

启动 Chrome 并开启远程调试：

```bash
# macOS
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-debug

# Linux
google-chrome --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-debug
```

然后设置环境变量：

```bash
export CHROME_DEBUG_PORT=9222
```

## 数据格式

### ContentItem

```typescript
{
  id: string;
  platform: 'douyin' | 'xiaohongshu' | 'bilibili';
  title: string;
  author: {
    id: string;
    nickname: string;
    avatar?: string;
  };
  publishTime: string;
  description: string;
  stats: {
    likes?: number;
    comments?: number;
    shares?: number;
    views?: number;
  };
  mediaUrls: string[];
}
```

### CommentItem

```typescript
{
  id: string;
  contentId: string;
  platform: Platform;
  userId: string;
  nickname: string;
  content: string;
  publishTime: string;
  likes: number;
  replyCount?: number;
}
```

## License

MIT
