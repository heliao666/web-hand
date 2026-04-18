---
name: media-hand-full-pipeline
description: >
  视频文案分析一站式工具。下载在线视频（B站/YouTube/抖音等）、使用SiliconFlow API进行高速中文语音转录、
  自动校正文稿、并进行三维度综合分析（TextContent/Viral/Brainstorming）。
  使用场景：当用户需要分析短视频文案、提取视频内容、学习爆款文案技巧时。
  关键词：视频分析、文案分析、语音转文字、SiliconFlow、爆款分析、视频下载
---

# 视频文案分析一站式工具

一站式视频内容提取与文案分析，支持 B站、YouTube、抖音 等平台。

## 安装部署

### 系统要求

- Python 3.9+
- FFmpeg（用于音视频处理）
- SiliconFlow API Key

### 一键安装

```bash
# 1. 基础工具
brew install ffmpeg  # macOS
pip install yt-dlp requests pysrt python-dotenv

# 2. SiliconFlow SDK（核心 ASR 引擎，FunAudioLLM/SenseVoiceSmall 模型）
pip install siliconflow

# 3. RapidOCR（烧录字幕识别，可选）
pip install rapidocr-onnxruntime
```

### 环境验证

```bash
# 验证所有依赖
python -c "import siliconflow; print('SiliconFlow OK')"
ffmpeg -version
yt-dlp --version
```

## 首次使用设置

首次使用时，询问用户：

> "请设置默认工作目录（用于保存下载的视频和分析报告）：
>
> A. 使用默认目录：`~/video-analysis/`
> B. 每次手动指定目录
> C. 指定一个固定目录：[请输入路径]"

保存用户选择供后续使用。

---

## 工作流程（6 阶段）

> **重要：你必须严格按照以下 6 个阶段顺序执行，每个阶段完成后再进入下一个阶段。不要跳过任何阶段。**

### 阶段 1: 下载视频

**目标**：将用户提供的视频 URL 下载为本地 MP4 文件。

**执行步骤**：
1. 获取用户提供的视频 URL 和输出目录
2. 如果输出目录不存在，创建它：`mkdir -p <输出目录>`
3. **判断视频平台并选择下载方式**：

#### 抖音视频（URL 包含 `douyin.com` 或 `v.douyin.com`）

使用 media-hand-video-download skill：
```bash
python /Users/peiminhuang/vibe_coding/media_hand/.trae/skills/media-hand-video-download/scripts/download_douyin.py "<抖音链接>" "<输出目录>/<文件名>.mp4"
```

#### 其他平台（B站、YouTube 等）

使用 yt-dlp：
```bash
yt-dlp -f "bestvideo[height<=1080]+bestaudio/best[height<=1080]" \
  --merge-output-format mp4 \
  -o "<输出目录>/%(id)s.%(ext)s" \
  "<视频URL>"
```

4. **确认下载成功**：检查 MP4 文件是否存在且大小 > 0

---

### 阶段 2: 字幕提取

**目标**：从视频中提取 SRT 格式字幕文件。

**执行步骤**：

使用 SiliconFlow API 进行语音转文字：

```python
import os
from siliconflow import SiliconFlow

client = SiliconFlow(api_key=os.getenv("SILICONFLOW_API_KEY"))

# 使用 FunAudioLLM/SenseVoiceSmall 模型
result = client.audio.speech_to_text(
    model="FunAudioLLM/SenseVoiceSmall",
    file_path="<视频文件绝对路径>",
    extra_parameters={
        "language": "zh"
    }
)
```

**执行方式**：将上述代码写入临时 Python 脚本文件（如 `/tmp/run_stt.py`），然后运行：
```bash
python3 -u /tmp/run_stt.py 2>&1 | tee /tmp/stt_output.log
```

**注意事项**：
- 必须使用**绝对路径**，不要使用相对路径
- 转录速度极快：10 分钟音频约 22 秒完成
- 命令运行后需要等待 30-120 秒（取决于视频长度）

**确认成功**：检查输出结果是否存在

---

### 阶段 3: 文稿校正

**目标**：将语音识别结果合并为连续文本，基于语义进行校正，输出 `<视频ID>_文字稿.md`。

**执行步骤**：
1. 读取阶段 2 生成的语音转写结果
2. 合并为连续文本
3. 基于上下文语义进行智能校正：
   - 修正 ASR 产生的同音字错误（如"旗下"→"棋下"）
   - 修正专业术语和人名
   - 确保标点符号正确
4. 保存为 Markdown 文件

**输出文件**：`<输出目录>/<视频ID>_文字稿.md`

**输出格式**：
```markdown
# <视频ID> 原始文字稿

<校正后的完整文本>
```

---

### 阶段 4: 三维度综合分析

**目标**：对文字稿内容进行深度分析，应用三个分析框架，输出 `<视频ID>_分析报告.md`。

**执行步骤**：
1. 读取阶段 3 生成的文字稿内容
2. 依次应用以下三个分析框架
3. 将分析结果保存为 Markdown 文件

**三个分析框架**：

#### 4.1 TextContent Analysis 视角
你必须分析以下维度：
- **叙事结构分析**：开场、发展、高潮、转折、结尾的结构
- **叙事声音分析**：基调、节奏、独特金句
- **修辞手法识别**：比喻、反转、呼应、隐喻等
- **词库提取**：关键词列表

#### 4.2 Viral-Abstract-Script 视角
你必须分析以下维度：
- **Viral-5D 框架诊断**：对 Hook、Emotion、爆点、CTA、社交货币 分别给出⭐评分和分析
- **风格定位**：该视频的内容风格标签
- **爆款潜力评估**：完播率、互动率、转发率预期
- **优化建议**：1-3 条具体可执行的改进建议

#### 4.3 Brainstorming 视角
你必须分析以下维度：
- **核心价值拆解**：该文案的核心传播价值是什么
- **创意方向探索**：2-3 种衍生创意方向
- **增量验证点**：可测试的优化实验

**输出文件**：`<输出目录>/<视频ID>_分析报告.md`

---

### 阶段 5: 结构化文字稿

**目标**：基于阶段 3 的文字稿，按照视频内容的叙事逻辑重新分段整理，输出格式清晰、层次分明的 `<视频ID>_结构化文字稿.md`。

**执行步骤**：
1. 读取阶段 3 生成的文字稿，以及阶段 4 分析报告中的叙事结构分析
2. 按照视频内容的自然叙事段落进行切分
3. 为每个段落添加简洁的小标题（`## 一、xxx`、`## 二、xxx` 格式）
4. 在段落内部按语义进行合理分行（每段不宜过长，3-5 句为宜）
5. 修正 ASR 错误的同时保留口语化风格
6. 对关键金句或重点内容使用**加粗**标注
7. 保存为 Markdown 文件

**输出文件**：`<输出目录>/<视频ID>_结构化文字稿.md`

**输出格式**：
```markdown
# <视频标题或ID> 结构化文字稿

## 一、<第一段小标题>

<分行后的段落文本，3-5 句一段>

<继续...>

## 二、<第二段小标题>

<分行后的段落文本>

...
```

**注意事项**：
- 小标题应简洁有力，概括该段核心内容
- 保留视频原始的口语表达风格，不要过度书面化
- 关键金句或亮点用**加粗**突出
- 每个段落之间用空行分隔，提高可读性

---

### 阶段 6: 游戏主机文案改编

**目标**：将阶段 5 生成的结构化文字稿改编为游戏主机（PS5/Switch/Xbox等）相关的营销文案。

**执行步骤**：
1. 读取阶段 5 生成的结构化文字稿。
2. 应用 `game-console-rewriter` 的能力进行改写：
   - **产品主体替换**：将原产品（如笔记本、手机等）替换为 PS5、PS4、Switch、Xbox Series X/S 或游戏光盘/卡带。
   - **语境适配**：修改相关配置参数和卖点（例如 "120Hz屏幕" -> "4K 120Hz输出"，"办公性能" -> "沉浸式游戏体验"）。
   - **保持流畅**：确保改写后的文案逻辑通顺，语气自然。
3. **格式化输出**：生成 `<视频ID>_游戏主机改编文案.md`，必须包含以下信息：
   - **原视频链接**：(从阶段 1 获取)
   - **视频标题**：(为改编后的视频构思一个吸引人的标题)
   - **视频文案**：(改编后的完整文案内容)

**输出文件**：`<输出目录>/<视频ID>_游戏主机改编文案.md`

**输出格式**：
```markdown
# 游戏主机改编文案

**原视频链接**: <原视频URL>

## 视频标题
<改编后的吸引人标题>

## 视频文案
<改编后的完整文案内容>
```

---

## 完成后输出

完成所有 6 个阶段后，向用户播报：

```
✅ 视频文案分析完成！

📁 输出目录: <用户指定的目录>

📄 生成文件:
  - <视频ID>.mp4              (原始视频)
  - <视频ID>.srt              (原始字幕)
  - <视频ID>_文字稿.md         (校正后纯文本文字稿)
  - <视频ID>_分析报告.md       (三维度分析报告)
  - <视频ID>_结构化文字稿.md   (按叙事逻辑分段的结构化文字稿)
  - <视频ID>_游戏主机改编文案.md (游戏主机主题改编文案)

🔗 快速打开:
  [文字稿](<文字稿路径>)
  [分析报告](<分析报告路径>)
  [结构化文字稿](<结构化文字稿路径>)
  [改编文案](<改编文案路径>)
```

---

## 参考

| Skill | 职责 |
|-------|------|
| media-hand-video-download | 视频下载 + 字幕提取 |
| media-hand-text-correct | 文案校正 |
| media-hand-content-analyze | 三维度分析 |
| media-hand-structure | 结构化文字稿 |
| media-hand-business | 业务结合点分析 |
| media-hand-generate | 口播文案生成 |
| game-console-rewriter | 游戏主机文案改编 |

---

## SiliconFlow 技术细节

本 skill 使用 SiliconFlow 的 **FunAudioLLM/SenseVoiceSmall** 模型：

```python
from siliconflow import SiliconFlow

client = SiliconFlow(api_key=os.getenv("SILICONFLOW_API_KEY"))

result = client.audio.speech_to_text(
    model="FunAudioLLM/SenseVoiceSmall",
    file_path="video.mp4",
    extra_parameters={
        "language": "zh"
    }
)
```

**性能参考**：
- 转录速度极快
- 支持中文方言和混合语言
- 自动标点恢复

---

## 故障排除

### SiliconFlow API 调用失败
检查：
1. API Key 是否正确设置（环境变量 `SILICONFLOW_API_KEY`）
2. 网络连接是否正常
3. 账户余额是否充足

### 视频下载失败
- 抖音视频：确保 cookie 有效，或使用 media-hand-video-download skill
- B站/YouTube：确保网络正常，URL 有效
