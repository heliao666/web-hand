---
name: media-hand-author-analyzer
description: >
  抖音创作者内容分析工具。输入作者主页 URL 或 sec_uid，自动完成视频抓取、文字提取、分析总结。
  使用场景：当用户说"分析抖音作者"、"抓取作者视频并分析文案"时。
  输入：作者 URL 或 sec_uid（支持多个，用换行或逗号分隔）。
---

# 抖音创作者内容分析工具

输入作者主页 URL 或 sec_uid，自动完成视频抓取、文字提取、分析总结。

## 输入

- 作者主页 URL 或 sec_uid（支持多个，用换行或逗号分隔）
- 格式：
  - URL：`https://www.douyin.com/user/MS4wLjABAAA...`
  - 纯 sec_uid：`MS4wLjABAAA...`

## 输出

每个作者生成两个 JSON 文件（保存在 `./output/<作者ID>/` 目录）：

### 1. 分析结果文件：`analysis_result.json`

```json
{
  "author": "作者名称",
  "sec_uid": "MS4wLjAB...",
  "fetch_time": "2026-03-19T12:00:00",
  "total_videos": 7,
  "videos": [
    {
      "aweme_id": "7280854932641664319",
      "title": "视频标题",
      "video_url": "https://www.douyin.com/video/7280854932641664319",
      "publish_date": "2026-03-15",
      "stats": {
        "digg_count": 12345,
        "collect_count": 567,
        "comment_count": 234,
        "share_count": 89
      },
      "ocr_subtitle": "图像识别的字幕内容（无则为null）",
      "asr_subtitle": "音频识别的字幕内容（无则为null）",
      "final_script": "合并后的最终文稿（无口播则为'非口播视频'）",
      "summary": "50-100字内容总结",
      "is_non_vocal": false,
      "steps": {
        "download": { "duration_seconds": 12.5, "success": true },
        "ocr": { "duration_seconds": 18.7 },
        "asr": { "duration_seconds": 22.3 },
        "summary": { "duration_seconds": 3.2 }
      }
    }
  ]
}
```

### 2. 日志文件：`process_log.json`

```json
{
  "author": "作者名称",
  "sec_uid": "MS4wLjAB...",
  "total_duration_seconds": 142.0,
  "steps": {
    "fetch_videos": { "duration_seconds": 5.2 }
  }
}
```

## 执行流程（6 个步骤）

```
Step 1: 获取用户视频列表
  - 调用抖音 /aweme/v1/web/aweme/post/ API
  - 携带 cookie 认证，获取作者最新 7 条视频
  - 输出：aweme_id、标题、发布时间、点赞/评论/收藏/分享数

Step 2: 视频下载
  - 调用 aweme/detail API 获取视频直链
  - requests 下载 MP4 文件到 output/<作者ID>/videos/
  - 通过 processed_videos.json 判断是否已处理，已处理则跳过

Step 3: OCR 字幕提取（RapidOCR）
  - 每隔 2 秒截取一帧画面
  - RapidOCR 识别画面文字
  - 输出：ocr_subtitle

Step 4: ASR 字幕提取（FunASR）
  - FFmpeg 提取音频（16kHz, 单通道 WAV）
  - FunASR paraformer-zh 模型语音转文字
  - 输出：asr_subtitle

Step 5: 文稿合并
  - OCR + ASR 两份字幕合并
  - 规则：取较长者（ASR 优先）
  - 如果两者都为空，输出空字符串，summary 标注"非口播视频"

Step 6: 总结生成
  - 调用 DeepSeek API 生成 50-100 字总结
  - 备用：启发式截取前 3 段
```

## 环境依赖

```
Python >= 3.9
httpx          # HTTP 客户端
requests       # 视频下载
torch          # FunASR 推理
modelscope     # FunASR 模型下载
rapidocr-onnxruntime  # OCR 识别
funasr         # 语音识别
ffmpeg         # 音频提取（系统级）
```

安装依赖：
```bash
pip install httpx requests torch modelscope rapidocr-onnxruntime funasr
```

## 前置条件

**必须先在 SYNAPSEAUTOMATION 控制台登录抖音账号**

cookie 保存路径（自动读取）：
```
/Users/peiminhuang/vibe_coding/media_hand/SYNAPSEAUTOMATION/syn_backend/cookiesFile/douyin_*.json
```

## 使用方式

### 方式一：单个作者
```bash
python scripts/analyze_author.py \
  --input "https://www.douyin.com/user/MS4wLjABAAA..." \
  --output ./output
```

### 方式二：批量文件
```bash
python scripts/analyze_author.py \
  --input-file author_list.txt \
  --output ./output
```

`author_list.txt` 每行一个作者 URL 或 sec_uid。

### 方式三：Python API
```python
from scripts.analyze_author import analyze_author

result = analyze_author(
    author_input="https://www.douyin.com/user/MS4wLjABAAA...",
    output_dir="./output"
)
```

## 注意事项

- **Cookie 有效期**：sessionid 约 37 天，过期需重新登录 SYNAPSEAUTOMATION 控制台
- **FunASR 首次运行**：自动下载模型（约 2-3GB），确保网络畅通
- **增量判断**：通过 processed_videos.json 记录视频 ID，不依赖视频文件是否存在
- **视频下载失败**：通常是 cookie 过期或网络问题，检查日志中的 error 字段

## 参考

| Skill | 职责 |
|-------|------|
| media-hand-video-download | 视频下载 + 字幕提取 |
| media-hand-full-pipeline | 一站式视频文案分析 |
