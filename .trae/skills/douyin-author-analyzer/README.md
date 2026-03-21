# douyin-author-analyzer

> 抖音创作者内容分析工具 — 输入作者 URL/UID，自动完成视频抓取、文字提取、分析总结

## 功能

- ✅ **用户视频列表抓取**：httpx 调用抖音 API，获取作者最新 7 条视频
- ✅ **视频下载**：aweme/detail API 获取直链，requests 下载 MP4
- ✅ **双轨字幕提取**：RapidOCR（画面文字）+ FunASR（语音识别）并行提取后合并
- ✅ **智能总结**：DeepSeek API 生成 50-100 字内容摘要
- ✅ **非口播检测**：无文字内容自动标注"非口播视频"
- ✅ **完整日志**：每个步骤耗时记录
- ✅ **批量处理**：支持 txt 文件批量输入多个作者
- ✅ **增量支持**：通过 processed_videos.json 记录已处理视频 ID，不依赖视频文件

## 目录结构

```
douyin-author-analyzer/
├── SKILL.md                      # Skill 描述文件（供 Trae IDE 使用）
├── README.md                     # 本文件
├── scripts/
│   ├── analyze_author.py         # 主程序入口
│   └── extract_subtitle.py       # 字幕提取模块（OCR + FunASR）
└── output/                       # 分析结果输出目录（运行时生成）
```

## 快速开始

### 1. 安装依赖

```bash
pip install httpx requests torch modelscope rapidocr-onnxruntime funasr
```

必需工具：
- `ffmpeg`（Mac: `brew install ffmpeg`）

### 2. 确保抖音已登录

本工具依赖 SYNAPSEAUTOMATION 的 cookie 登录态：
- 打开 http://localhost:3000
- 在控制台扫码登录抖音账号
- cookie 自动保存到：
  ```
  ../SYNAPSEAUTOMATION/syn_backend/cookiesFile/douyin_*.json
  ```

### 3. 运行

```bash
# 单个作者
python scripts/analyze_author.py --input "https://www.douyin.com/user/MS4wLjABAAA..."

# 批量处理
python scripts/analyze_author.py --input-file author_list.txt --output ./output
```

### 4. 设置 API Key（用于总结生成）

```bash
export DEEPSEEK_API_KEY="sk-..."
# 或运行时传入
python scripts/analyze_author.py "..." --api-key "sk-..."
```

## 输出文件

每个作者生成两个 JSON 文件：

```
output/<作者ID>/
├── analysis_result.json          # 分析结果（主要交付物）
├── process_log.json              # 处理日志（耗时记录）
├── processed_videos.json         # 已处理视频 ID 记录（增量判断）
└── videos/                      # 下载的视频文件
    ├── 7280854932641664319.mp4
    └── ...
```

## 执行流程

```
Step 1: 获取用户视频列表
  → httpx 调用抖音 /aweme/v1/web/aweme/post/ API
  → 获取最新 7 条视频的元数据（标题、发布时间、点赞/评论/收藏/分享数）

Step 2: 视频下载
  → aweme/detail API 获取视频直链
  → requests 下载 MP4（已存在则跳过）

Step 3: OCR 字幕提取（RapidOCR）
  → 每隔 2 秒截取一帧，识别画面文字

Step 4: ASR 字幕提取（FunASR）
  → FFmpeg 提取音频 + FunASR paraformer-zh 语音转文字

Step 5: 文稿合并
  → OCR + ASR 取较长者
  → 两者都为空 → "非口播视频"

Step 6: 总结生成
  → DeepSeek API 阅读文稿，输出 50-100 字摘要
```

## 常见问题

**Q: 报"未找到抖音 cookie"**
> 请先在 SYNAPSEAUTOMATION 控制台（http://localhost:3000）扫码登录抖音

**Q: 视频下载失败（error: 无下载链接）**
> 通常是 cookie 过期，需重新登录 SYNAPSEAUTOMATION 控制台

**Q: FunASR 首次运行很慢**
> 首次会自动下载模型（约 2-3GB），请确保网络畅通

**Q: 总结生成失败**
> 检查 `DEEPSEEK_API_KEY` 是否设置正确，或确认网络可访问 DeepSeek API

## 分享给他人

直接把这个 `douyin-author-analyzer` 文件夹分享给别人即可，无需额外打包。

收到的人需要：
1. 安装依赖：`pip install httpx requests torch modelscope rapidocr-onnxruntime funasr`
2. 安装 ffmpeg：`brew install ffmpeg`
3. 在 SYNAPSEAUTOMATION 控制台登录自己的抖音账号
4. 运行脚本
