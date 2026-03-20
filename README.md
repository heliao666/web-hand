# media_hand 项目总览

`media_hand` 是一个**短视频内容运营自动化工作台**，包含从内容采集、下载、语音转写、文案分析、跨平台矩阵发布到数据回收的完整链路。

## 目录结构

```
media_hand/
├── MediaCrawler/          # 多平台爬虫（关键词搜索 + 创作者主页）
├── SYNAPSEAUTOMATION/     # AI 矩阵投放与自动化发布系统
├── video_tools/           # 视频下载与字幕提取工具集
├── 工作流程.md             # 视频文案自动化工作流程（6 阶段）
└── .trae/skills/          # Agent Skills
    ├── video-copy-analyzer/   # 视频文案分析 Skill
    └── game-console-rewriter/ # 游戏主机文案改编 Skill
```

---

## 一、MediaCrawler — 多平台爬虫

**位置**: `MediaCrawler/`

基于 Playwright 的多平台自媒体数据采集工具，支持登录态持久化，无需 JS 逆向。

### 支持平台

| 平台 | 关键词搜索 | 指定ID爬取 | 二级评论 | 创作者主页 | 登录态缓存 | IP代理池 |
|------|-----------|-----------|---------|-----------|-----------|---------|
| 小红书 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 抖音 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 快手 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| B站 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 微博 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 贴吧 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 知乎 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### 核心架构

```
MediaCrawler/
├── media_platform/     # 平台客户端（各平台独立实现）
│   ├── douyin/         # 抖音
│   ├── xhs/            # 小红书
│   ├── kuaishou/       # 快手
│   ├── bilibili/       # B站
│   ├── weibo/          # 微博
│   ├── tieba/          # 贴吧
│   └── zhihu/          # 知乎
├── store/              # 数据持久化（MongoDB/Excel/JSON）
├── proxy/              # 代理IP池
├── tools/             # Playwright 启动器 / 滑块验证码 / 录像录制
├── api/               # FastAPI WebUI（可选）
│   └── webui/          # Web 可视化界面
└── config/             # 各平台配置（Cookie/关键词/代理）
```

### 快速开始

```bash
cd MediaCrawler

# 安装依赖
uv sync

# 安装 Playwright 浏览器
uv run playwright install

# 关键词搜索（以小红书为例）
uv run main.py --platform xhs --lt qrcode --type search

# 指定创作者主页增量爬取
uv run main.py --platform dy --lt qrcode --type detail

# WebUI 模式（浏览器可视化操作）
uv run uvicorn api.main:app --port 8080 --reload
# 访问 http://localhost:8080
```

### 核心能力

- **登录态持久化**: 扫码登录后 cookie 自动保存到本地，重启不丢失
- **关键词搜索**: 从配置文件读取关键词，自动抓取匹配帖子
- **创作者主页**: 批量爬取指定博主的所有视频/帖子数据
- **评论爬取**: 支持二级评论（楼中楼）
- **增量模式（Follow Mode）**: 仅抓取最新内容，自动去重
- **评论词云生成**: 基于爬取评论自动生成词云图
- **IP代理池**: 支持多家代理服务商，自动切换
- **数据导出**: MongoDB / Excel / JSON 多格式

---

## 二、SYNAPSEAUTOMATION — AI 矩阵投放与自动化发布

**位置**: `SYNAPSEAUTOMATION/`

AI 驱动的多平台矩阵投放与自动化发布系统，提供从账号管理、素材上传、AI 润色、计划调度到执行监控、数据回收的全链路能力。

### 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Next.js 16 + TailwindCSS + React Query + shadcn/ui |
| 后端 | FastAPI + Python 3.12 + Celery + Redis |
| 任务队列 | Celery（Redis 持久化）+ 并发控制器 |
| 浏览器自动化 | Playwright（账号扫码 / 创作者后台直连）|
| 数据库 | SQLite（本地开发）+ MySQL（生产）|
| AI | OpenAI / DeepSeek / 通义千问（可切换）|
| 脚本机器人 | OpenManus Agent（自然语言驱动）|

### 支持平台

抖音 | 快手 | 小红书 | 视频号 | B站

### 核心功能模块

#### 1. 账号管理
- 多平台账号扫码登录（Playwright 渲染二维码 + 手机扫码）
- Cookie 持久化（cookiesFile/平台_用户ID.json）
- 账号状态监控（定时检测有效性，过期自动标记）
- 多账号去重与批量维护

#### 2. 素材管理
- 视频/图片批量上传（拖拽上传）
- AI 标题/标签润色（调用 LLM 按平台风格生成）
- 封面自动提取（视频首帧）
- 字幕生成（Whisper 语音识别）

#### 3. 矩阵发布
- 多平台、多账号同时发布
- 定时发布（Cron 调度）
- 间隔发布策略（账号优先 / 视频优先）
- 任务队列 + 失败自动重试（3次）
- 并发控制（per-account + per-platform 双重限制）
- 短信验证码兜底（触发风控后转入人工任务库）

#### 4. 数据中心
- 播放量 / 点赞 / 评论 / 收藏 / 视频总数汇总
- 分平台视频明细列表
- 播放量趋势图表
- 数据导出 CSV / Excel

#### 5. AI Agent（Manus）
- 自然语言创建发布计划
- AI 对话式操作指引
- Manus Tools 暴露所有工具给 LLM 调用

### 服务端口

| 服务 | 端口 | 说明 |
|------|------|------|
| 后端 FastAPI | 7080 | API + 任务调度 |
| Playwright Worker | 7001 | 二维码生成 / 浏览器自动化 |
| 前端 Next.js | 3000 | 控制台 UI |
| Celery Worker | 后台进程 | 异步任务执行 |

### 快速开始

```bash
cd SYNAPSEAUTOMATION

# 1. 初始化 Python 虚拟环境
python -m venv synenv
source synenv/bin/activate
pip install -r requirements.txt

# 2. 安装 Playwright 浏览器
playwright install chromium

# 3. 安装前端依赖
cd syn_frontend_react && npm install && cd ..

# 4. 启动后端
source synenv/bin/activate
uvicorn syn_backend.fastapi_app.main:app --host 0.0.0.0 --port 7080

# 5. 新终端：启动 Playwright Worker
source synenv/bin/activate
uvicorn syn_backend.playwright_worker.worker:app --host 0.0.0.0 --port 7001

# 6. 新终端：启动前端
cd syn_frontend_react
npm run dev

# 访问
# 前端控制台: http://localhost:3000
# 后端文档:   http://localhost:7080/api/docs
```

---

## 三、video_tools — 视频下载与字幕提取

**位置**: `video_tools/`

独立的视频处理工具集，主要服务于视频文案分析流程。

| 脚本 | 功能 |
|------|------|
| `download_douyin_fixed.py` | 抖音无水印视频下载（解析 RENDER_DATA） |
| `run_funasr.py` | FunASR 语音转 SRT 字幕（示例1） |
| `run_funasr_2.py` | FunASR 语音转 SRT 字幕（示例2） |

### 使用方式

```bash
# 抖音视频下载
python video_tools/download_douyin_fixed.py "<抖音链接>" "<输出路径.mp4>"

# 字幕提取（需先配置 FunASR 环境）
python video_tools/run_funasr.py
```

---

## 四、工作流程 — 视频文案自动化（6 阶段）

**位置**: `工作流程.md`

一套将任意视频转化为结构化文案并完成游戏主机营销改编的自动化流水线。

### 6 阶段总览

```
阶段0: 内容监控与获取（MediaCrawler）
    ↓
阶段1: 视频下载（yt-dlp / 抖音专用脚本）
    ↓
阶段2: 字幕提取（FFmpeg内嵌 → RapidOCR烧录 → FunASR语音）
    ↓
阶段3: 文稿校正（LLM 合并SRT + 纠错）
    ↓
阶段4: 深度分析（TextContent / Viral / Brainstorming 三维度）
    ↓
阶段5: 结构化整理（按叙事逻辑分段 + 小标题）
    ↓
阶段6: 游戏主机文案改编（PS5/Switch/Xbox 营销文案）
```

### 各阶段技术栈与输入输出

| 阶段 | 技术栈 | 输入 | 输出 |
|------|--------|------|------|
| 阶段0 | MediaCrawler + Playwright | 博主主页链接 | json（元数据+评论） |
| 阶段1 | yt-dlp / requests | 视频URL | video.mp4 |
| 阶段2 | FFmpeg + RapidOCR + FunASR | video.mp4 | video.srt |
| 阶段3 | LLM (GPT/DeepSeek) | video.srt | video_文字稿.md |
| 阶段4 | LLM (GPT/DeepSeek) | video_文字稿.md | video_分析报告.md |
| 阶段5 | LLM (GPT/DeepSeek) | video_文字稿.md + 分析报告 | video_结构化文字稿.md |
| 阶段6 | LLM + game-console-rewriter | 结构化文字稿 | video_游戏主机改编文案.md |

---

## 五、Agent Skills

**位置**: `.trae/skills/`

### video-copy-analyzer

一站式视频内容提取与文案分析 Skill。

**触发关键词**: 视频分析、文案分析、语音转文字、FunASR、爆款分析、视频下载

**6 阶段执行流程**: 下载视频 → 字幕提取 → 文稿校正 → 深度分析 → 结构化整理 → 游戏主机改编

**环境要求**:
- Python 3.9+
- FFmpeg
- FunASR（首次运行自动下载 ~2-3GB 模型）
- RapidOCR（可选，用于烧录字幕识别）

### game-console-rewriter

将营销文案中的产品主体替换为游戏主机（PS5/PS4/Switch/Xbox）或游戏光盘/卡带。

**规则**:
- 产品替换：笔记本→PS5，手机→Switch 等
- 语境适配：屏幕→4K输出，办公性能→游戏体验
- 地区统一：所有提及城市改为"上海"
- 保持文案流畅与原语气

---

## 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                     media_hand 工作台                          │
├──────────────┬──────────────┬───────────────┬───────────────┤
│ MediaCrawler │ SYNAPSE AUTO │  video_tools │  工作流程.md   │
│  (采集)       │  (发布)       │   (处理)      │   (编排)      │
└──────┬───────┴──────┬───────┴───────┬───────┴───────────────┘
       │              │              │
       ▼              ▼              ▼
  博主主页链接    素材+账号      视频文件
       │              │              │
       ▼              ▼              ▼
  视频元数据      矩阵发布       字幕文件(SRT)
  评论数据       任务队列        文字稿
                    │              │
                    ▼              ▼
               数据中心       分析报告
               (播放/点赞)    结构化文案
                                │
                                ▼
                          游戏主机改编文案
                                │
                                ▼
                          飞书通知/导出
```

---

## 快速串联使用示例

**场景：分析竞品视频 → 改编为游戏主机文案 → 发布到抖音**

1. **采集**: 用 MediaCrawler 爬取目标博主最新 7 条视频
2. **下载**: 用 `download_douyin_fixed.py` 下载目标视频
3. **转写**: 用 FunASR 提取 SRT 字幕
4. **分析**: 调用 `video-copy-analyzer` Skill 做三维度分析
5. **改编**: 调用 `game-console-rewriter` 改写为 PS5 文案
6. **上传**: 在 SYNAPSEAUTOMATION 上传改编后视频
7. **发布**: 创建矩阵计划，一键发布到抖音/小红书/视频号
8. **回收**: 数据中心查看播放量、点赞、评论数据

---

## 环境依赖总览

| 工具 | 版本要求 | 用途 |
|------|---------|------|
| Python | ≥ 3.9 | 核心运行 |
| Node.js | ≥ 16 | Playwright / 前端 |
| FFmpeg | 最新稳定版 | 音视频处理 |
| uv | 最新 | Python 包管理（推荐）|
| Playwright | 最新 | 浏览器自动化 |
| FunASR | 最新 | 中文语音识别 |
| Redis | 最新 | Celery 队列存储 |

---

## 注意事项

- **合规声明**: MediaCrawler 仅供学习研究之用，请勿用于大规模爬取或商业非法用途
- **账号风控**: 矩阵发布频率过高可能触发平台风控，建议配置合理的并发间隔
- **Cookie 维护**: 定期在 SYNAPSEAUTOMATION 控制台执行"账号维护"，清理失效 cookie
- **FunASR 首次运行**: 需下载 2-3GB 模型，首次可能需要 1-5 分钟
