# Agent 使用指南 — media_hand

本文件是 AI Agent（LLM）在 `media_hand` 项目中执行任务的操作手册。包含项目结构理解、可用工具、Skills 调用方式、常见任务执行路径。

---

## 项目概览

`media_hand` 是一个**短视频内容运营自动化工作台**，由以下模块组成：

| 模块 | 路径 | 职责 |
|------|------|------|
| MediaCrawler | `MediaCrawler/` | 多平台内容爬取（关键词/博主主页/评论）|
| SYNAPSEAUTOMATION | `SYNAPSEAUTOMATION/` | AI 矩阵发布与账号管理（FastAPI + Next.js）|
| video_tools | `video_tools/` | 视频下载与字幕提取独立工具 |
| 工作流程 | `工作流程.md` | 6 阶段视频文案自动化编排定义 |
| Skills | `.trae/skills/` | Agent 可调用的专项能力 |

---

## 一、MediaCrawler — 爬虫模块

### 核心文件

```
MediaCrawler/
├── main.py                    # 入口，支持 --platform / --lt / --type 参数
├── media_platform/            # 平台客户端（各平台独立）
│   ├── douyin/               # 抖音：签名参数(a_bogus)、登录态
│   ├── xhs/                  # 小红书：签名(x-s、X-s)、登录态
│   ├── kuaishou/            # 快手：GraphQL
│   └── bilibili/            # B站：cookie 直接读
├── store/                     # 数据持久化（MongoDB/Excel/JSON）
├── tools/                     # 浏览器启动器 / 滑块 / 录像
├── proxy/                     # IP 代理池
└── api/main.py               # WebUI（可选）
```

### 常用命令

```bash
# 关键词搜索（扫码登录）
uv run main.py --platform xhs --lt qrcode --type search

# 指定创作者主页增量爬取
uv run main.py --platform dy --lt qrcode --type detail

# WebUI 模式
uv run uvicorn api.main:app --port 8080 --reload
```

### Agent 执行路径

当用户要求"爬取某个博主的内容"时：

1. 确认博主主页链接和平台
2. 检查 `MediaCrawler/config/` 下是否有对应平台配置文件（`dy_config.py` 等）
3. 配置文件中设置 `user_ids`（创作者ID列表）或 `keywords`
4. 执行对应命令
5. 检查 `data/` 目录下的输出文件（JSON/Excel）

---

## 二、SYNAPSEAUTOMATION — 发布系统

### 服务架构

```
SYNAPSEAUTOMATION/
├── syn_backend/
│   ├── fastapi_app/          # FastAPI 后端（账号/发布/数据API）
│   │   ├── api/v1/
│   │   │   ├── accounts/     # 账号管理 API
│   │   │   ├── auth/         # 扫码登录 API
│   │   │   ├── publish/       # 发布任务 API
│   │   │   ├── analytics/     # 数据分析 API
│   │   │   └── crawler/       # 爬虫 API（混用）
│   │   ├── tasks/            # Celery 任务定义
│   │   └── core/             # 配置/日志/限流
│   ├── playwright_worker/    # Playwright Worker（独立进程，端口7001）
│   │   └── worker.py         # 二维码生成 / 创作者后台直连
│   ├── douyin_tiktok_api/    # 抖音/TikTok 爬虫 SDK（独立项目）
│   ├── myUtils/              # 业务工具（cookie管理/发布服务/采集调度）
│   └── app_new/platforms/    # 各平台适配器（登录/上传/数据采集）
└── syn_frontend_react/       # Next.js 前端（端口3000）
    └── src/app/              # 页面（account/materials/publish/analytics）
```

### 服务端口

| 服务 | 端口 | Agent 调用基址 |
|------|------|--------------|
| 后端 FastAPI | 7080 | http://localhost:7080 |
| Playwright Worker | 7001 | http://localhost:7001 |
| 前端 Next.js | 3000 | http://localhost:3000 |

### 关键 API

```bash
# 生成二维码（触发 Playwright Worker）
POST http://localhost:7080/api/v1/auth/qrcode/generate?platform=douyin&account_id=xxx

# 轮询扫码状态
GET  http://localhost:7080/api/v1/auth/qrcode/poll?session_id=xxx

# 验证 Cookie 有效性
POST http://localhost:7080/api/v1/platforms/douyin/verify-cookie

# 创建发布任务
POST http://localhost:7080/api/v1/publish/direct

# 采集数据（抖音/B站）
POST http://localhost:7080/api/v1/analytics/collect/douyin

# 获取数据汇总
GET  http://localhost:7080/api/v1/analytics
```

### Cookie 持久化路径

```
syn_backend/cookiesFile/
├── douyin_<用户ID>.json       # Playwright storage_state
├── channels_<用户名>.json     # 视频号
├── xiaohongshu_<用户ID>.json  # 小红书
└── ...
```

### Agent 执行路径

**账号绑定**：
1. 调用 `/api/v1/auth/qrcode/generate` 获取二维码 base64
2. 用户扫码后，调用 `/api/v1/auth/qrcode/poll` 轮询状态
3. 状态变为 confirmed → cookie 自动保存到 `cookiesFile/`

**发布视频**：
1. 调用 `/api/v1/files/upload` 上传视频素材
2. 调用 `/api/v1/publish/direct` 创建发布任务
3. 任务写入 Celery 队列，由 `publish_single_task` 执行
4. 执行日志写入 `syn_backend/db/database.db` 的 `publish_tasks` 表

---

## 三、video_tools — 视频处理

```
video_tools/
├── download_douyin_fixed.py   # 抖音无水印下载（RENDER_DATA 解析）
├── run_funasr.py              # FunASR 字幕提取示例1
└── run_funasr_2.py            # FunASR 字幕提取示例2
```

### Agent 执行路径

**下载抖音视频**：
```bash
python video_tools/download_douyin_fixed.py "<抖音链接>" "<输出.mp4>"
```

**提取字幕**：
```python
import sys
sys.path.insert(0, '/path/to/video_tools')
from extract_subtitle_funasr import extract_with_funasr
extract_with_funasr('<视频路径>', '<输出.srt>')
```

---

## 四、工作流程 — 6 阶段视频文案自动化

详见 `工作流程.md`。Agent 应按照以下顺序执行：

```
阶段0: MediaCrawler 爬取博主内容
阶段1: 下载视频（yt-dlp / download_douyin_fixed.py）
阶段2: 字幕提取（FFmpeg → RapidOCR → FunASR 三级优先级）
阶段3: LLM 文稿校正（合并SRT + ASR纠错）
阶段4: LLM 三维度分析（TextContent / Viral / Brainstorming）
阶段5: LLM 结构化整理（按叙事逻辑分段 + 小标题）
阶段6: LLM + game-console-rewriter 改编为游戏主机文案
```

---

## 五、Skills — Agent 专项能力

### video-copy-analyzer

**触发方式**: 当用户说"分析视频文案"、"提取视频内容"、"学习爆款文案技巧"时调用

**6阶段执行**: 严格按顺序执行，不要跳过任何阶段

**环境检查**:
```bash
yt-dlp --version
ffmpeg -version
python -c "from funasr import AutoModel; print('FunASR OK')"
```

**输出文件**（每个视频产生5个文件）:
- `<ID>_文字稿.md`
- `<ID>_分析报告.md`
- `<ID>_结构化文字稿.md`
- `<ID>_游戏主机改编文案.md`
- `<视频ID>.mp4`（本地下载）

### game-console-rewriter

**触发方式**: 当用户说"改编为游戏主机文案"、"改成PS5文案"时调用

**改写规则**:
1. 产品替换：手机→Switch，笔记本→PS5 等
2. 语境适配：刷新率→帧率，办公→游戏体验
3. 地区统一：上海
4. 保持原语气流畅

---

## 六、Agent 任务执行规范

### 项目理解原则

1. **先读代码再行动**: 涉及不熟悉的模块时，先读关键源文件了解实现，再决定如何操作
2. **不改原始代码**: 除非用户明确授权，否则不修改 `MediaCrawler/` 和 `SYNAPSEAUTOMATION/` 的已有代码
3. **使用临时脚本**: 临时任务使用 `/tmp/` 下的脚本文件，执行后记录路径供用户参考
4. **端口检查**: 启动服务前检查端口占用，避免冲突

### 服务管理

```bash
# 检查端口占用
lsof -iTCP:7080 -sTCP:LISTEN -n -P

# 停止后端
pkill -f "uvicorn syn_backend.fastapi_app.main"

# 停止 Worker
pkill -f "uvicorn syn_backend.playwright_worker.worker"

# 重启前端
pkill -f "next dev" && cd syn_frontend_react && npm run dev
```

### 错误处理

| 错误类型 | 可能原因 | 解决路径 |
|---------|---------|---------|
| ModuleNotFoundError | 依赖未安装 | pip install -r requirements.txt |
| No module named 'pydantic_settings' | 缺少 pydantic-settings | pip install pydantic-settings |
| 地址已被占用 (Errno 48) | 端口被占用 | 换端口或 kill 占用进程 |
| 二维码获取失败 | Playwright Worker 未启动 | 确认 7001 端口服务在线 |
| Cookie 验证失败 | cookie 过期 | 重新扫码登录 |
| FunASR 模型下载卡住 | 网络问题 | 等待或手动下载模型 |

### 日志查看

```bash
# 后端日志（实时）
cd SYNAPSEAUTOMATION && source synenv/bin/activate
uvicorn syn_backend.fastapi_app.main:app --host 0.0.0.0 --port 7080 --log-level info

# Celery 日志
celery -A fastapi_app.tasks.celery_app worker --loglevel=info
```

---

## 七、常见任务执行模板

### 任务：分析一个抖音视频的文案

```bash
# 1. 下载视频
python video_tools/download_douyin_fixed.py "<抖音链接>" "/tmp/video.mp4"

# 2. 提取字幕（编写临时脚本调用 FunASR）
cat > /tmp/run_funasr.py << 'EOF'
import sys
sys.path.insert(0, '/Users/peiminhuang/.trae/skills/video-copy-analyzer/scripts')
from extract_subtitle_funasr import extract_with_funasr
extract_with_funasr('/tmp/video.mp4', '/tmp/video.srt')
EOF
python /tmp/run_funasr.py

# 3. 调用 video-copy-analyzer Skill 完成剩余4个阶段
```

### 任务：在 SYNAPSEAUTOMATION 绑定抖音账号

```bash
# 1. 确认后端和 Worker 在线
curl http://localhost:7080/health
curl http://localhost:7001/health

# 2. 调用生成二维码接口
curl -X POST "http://localhost:7080/api/v1/auth/qrcode/generate?platform=douyin&account_id=test"

# 3. 返回 base64 图片给用户扫码
```

### 任务：触发抖音数据采集

```bash
curl -X POST "http://localhost:7080/api/v1/analytics/collect/douyin" \
  -H "Content-Type: application/json" -d '{}'
```

### 任务：创建定时发布任务

```bash
curl -X POST "http://localhost:7080/api/v1/publish/direct" \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "douyin",
    "account_id": "<账号ID>",
    "file_id": "<素材ID>",
    "title": "视频标题",
    "tags": ["标签1", "标签2"],
    "schedule_time": "2025-01-01T20:00:00"
  }'
```

---

## 八、项目维护提示

- **SYNAPSEAUTOMATION** 的 `requirements.txt` 不完整，缺失依赖（如 `pydantic-settings`、`loguru`、`httpx`）需要手动安装
- **MediaCrawler** 使用 `uv sync` 管理依赖，比 `pip` 更可靠
- **Playwright Worker** 必须单独启动，不能合并到 FastAPI 后端进程
- **Cookie 文件路径**：开发环境默认在 `syn_backend/cookiesFile/`，可在 `config.py` 中修改
- **抖音 sec_uid**：扫码登录后如果缺失 sec_uid，数据采集会失败，需要重新扫码补全
