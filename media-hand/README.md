# Media Hand

多平台社交媒体数据采集工具，基于 Playwright + TypeScript 构建，支持抖音和小红书两大平台的内容爬取、媒体下载与视频语音转录。

## 功能特性

- **多平台支持** — 抖音（Douyin）和小红书（XHS）
- **关键词搜索** — 按关键词搜索内容，支持分页、时间筛选、排序
- **链接/ID 解析** — 通过视频链接或 ID 直接获取详情
- **创作者采集** — 获取创作者主页信息及其全部发布内容
- **关注监控** — 监控抖音创作者的最新动态（增量爬取）
- **评论采集** — 支持主评论和子评论，可控制采集数量
- **媒体下载** — 自动下载视频、图片资源
- **视频语音转录** — 基于 SiliconFlow API（SenseVoiceSmall 模型）自动转录视频语音为文字
- **文案自动校正** — 对转录结果进行口语化填充词清理
- **Cookie 持久化** — 登录状态自动保存，无需重复登录
- **去重记录** — 已采集内容自动跳过，避免重复

## 项目结构

```
media-hand/
├── src/
│   ├── cli.ts                  # CLI 入口（commander）
│   ├── config.ts               # 全局配置与默认值
│   ├── types.ts                # 抖音类型定义
│   ├── xhs-types.ts            # 小红书类型定义
│   ├── platforms/
│   │   ├── douyin.ts           # 抖音爬虫主逻辑
│   │   ├── douyin-client.ts    # 抖音 API 客户端
│   │   ├── xhs.ts              # 小红书爬虫主逻辑
│   │   └── xhs-client.ts       # 小红书 API 客户端
│   ├── store/
│   │   ├── cookie-jar.ts       # 抖音 Cookie 管理
│   │   ├── xhs-cookie-jar.ts   # 小红书 Cookie 管理
│   │   ├── douyin-store.ts     # 抖音数据存储
│   │   ├── xhs-store.ts        # 小红书数据存储
│   │   ├── output-store.ts     # 输出文件管理（文案/媒体）
│   │   ├── recorder.ts         # 抖音去重记录
│   │   └── xhs-recorder.ts     # 小红书去重记录
│   └── utils/
│       ├── douyin-help.ts      # 抖音辅助工具（ID 解析、签名）
│       ├── xhs-help.ts         # 小红书辅助工具
│       └── transcriber.ts      # 视频语音转录调用
├── libs/
│   └── douyin.js               # 抖音签名算法（SM3/RC4/a_bogus）
├── scripts/
│   └── transcribe.py           # SiliconFlow 语音转录脚本
├── data/
│   ├── cookies/                # Cookie 持久化存储
│   ├── record/                 # 去重记录
│   └── xhs/                    # 小红书 JSON 数据
└── output/                     # 采集输出（按平台/内容ID组织）
    ├── douyin/{id}/
    │   ├── 文案.txt
    │   ├── video.mp4
    │   └── 000.jpeg
    └── xhs/{id}/
        ├── 文案.txt
        ├── video.mp4
        └── 000.jpg
```

## 安装

```bash
# 克隆项目
git clone <repo-url>
cd media-hand

# 安装依赖
npm install

# 安装 Playwright 浏览器
npx playwright install chromium

# 安装 Python 依赖（用于语音转录）
pip install requests

# 安装 ffmpeg（用于视频音频提取）
brew install ffmpeg
```

## 配置

### 语音转录 API Key

如需使用视频语音转录功能，需配置 SiliconFlow API Key：

1. 在项目根目录创建 `.env` 文件：

```bash
SILICONFLOW_API_KEY=your_api_key_here
```

2. 或通过环境变量设置：

```bash
export SILICONFLOW_API_KEY=your_api_key_here
```

## 使用方法

### 搜索

```bash
# 抖音搜索
npm run search -- -k "关键词1,关键词2" -p douyin

# 小红书搜索
npm run search -- -k "关键词" -p xhs

# 带参数搜索
npm start -- search -k "美食" -p douyin -l 20 --max-pages 3 --publish-time 7
```

搜索参数说明：

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `-k, --keywords` | 搜索关键词（逗号分隔） | 必填 |
| `-p, --platform` | 平台：douyin / xhs | douyin |
| `-l, --limit` | 每个关键词最大结果数 | 15 |
| `--start-page` | 起始页码 | 1 |
| `--max-pages` | 最大搜索页数 | 5 |
| `--publish-time` | 时间筛选（抖音）：0=不限 1=一天内 7=一周内 180=半年内 | 0 |
| `--sort` | 排序方式（小红书）：general / popularity_descending / time_descending | general |
| `--note-type` | 笔记类型（小红书）：0=全部 1=视频 2=图文 | 0 |

### 链接/ID 获取

```bash
# 通过视频链接或 ID 获取抖音内容
npm run link -- -i "视频ID或链接" -p douyin

# 通过笔记链接获取小红书内容
npm run link -- -i "笔记URL" -p xhs

# 多个 ID
npm start -- link -i "id1,id2,id3" -p douyin
```

### 创作者采集

```bash
# 抖音创作者
npm run creator -- -u "创作者主页URL或sec_uid" -p douyin

# 小红书创作者
npm run creator -- -u "创作者主页URL" -p xhs
```

### 关注监控（仅抖音）

```bash
npm run follow -- -u "创作者URL1,创作者URL2"
```

监控参数说明：

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `-u, --urls` | 创作者 URL 或 sec_uid（逗号分隔） | 必填 |
| `--video-limit` | 每次检查最大视频数 | 7 |
| `--comment-limit` | 每个视频最大评论数 | 10 |

### 通用选项

| 选项 | 说明 | 默认值 |
|------|------|--------|
| `--no-comments` | 禁用评论采集 | 默认开启 |
| `--no-sub-comments` | 禁用子评论采集 | 默认关闭 |
| `--no-media` | 禁用媒体下载 | 默认开启 |
| `--sleep <sec>` | 爬取间隔（秒） | 2 |
| `--concurrency <n>` | 最大并发数 | 1 |
| `--headless` | 无头模式运行浏览器 | 默认关闭 |
| `--save-path <dir>` | 自定义数据保存路径 | ./output |

## 输出格式

每个采集的内容会在 `output/{platform}/{content_id}/` 目录下生成：

### 文案.txt 示例

```
标题: 视频标题
作者: 作者昵称
类型: 视频
#标签: 标签1, 标签2
点赞: 1234  收藏: 567  评论: 89  转发: 45
IP属地: 北京
发布时间: 2024/1/1 12:00:00
作品链接: https://www.douyin.com/video/7xxxxxxxxx

=== 视频文案 ===
（SiliconFlow 自动转录的文字内容）

=== 评论区 ===

用户A: 评论内容
  [北京] 赞12

  └ 用户B: 回复内容
    [上海] 赞3
```

## 首次登录

首次运行时，程序会打开浏览器窗口并等待手动登录：

1. 运行任意命令（如 `npm run search -- -k "测试" -p douyin`）
2. 浏览器会自动打开对应平台页面
3. 手动扫码或输入账号登录
4. 登录成功后程序自动继续执行
5. Cookie 会自动保存到 `data/cookies/`，后续无需重复登录

## 技术栈

- **TypeScript** — 主开发语言
- **Playwright** — 浏览器自动化与 API 请求签名
- **Commander.js** — CLI 命令解析
- **SiliconFlow API** — 视频语音转录（SenseVoiceSmall 模型）
- **Python** — 转录辅助脚本
- **ffmpeg** — 视频音频提取

## 注意事项

- 本项目仅供学习交流使用，严禁用于商业用途和非法用途
- 请合理控制爬取频率，避免对平台造成过大压力
- 抖音签名算法参考自 [ShilongLee/Crawler](https://github.com/ShilongLee/Crawler/tree/main/lib/js)
- 首次运行需手动登录，登录超时为 5 分钟
