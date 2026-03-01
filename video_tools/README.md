# 视频下载与字幕提取工具集 (Video Tools)

本项目包含了一套用于抖音视频下载及语音转文字（ASR）分析的脚本工具。

## 目录结构
- `download_douyin_fixed.py`: 抖音无水印视频下载工具。
- `run_funasr.py`: 基于 FunASR 的语音转文字脚本（示例1）。
- `run_funasr_2.py`: 基于 FunASR 的语音转文字脚本（示例2）。

---

## 脚本详细说明

### 1. 抖音视频下载 (`download_douyin_fixed.py`)
**用途**：从抖音分享链接中提取并下载无水印视频。
- **功能**：
    - 支持短链接自动重定向。
    - 自动解析页面 RENDER_DATA 提取视频地址。
    - 自动将 `playwm`（有水印）替换为 `play`（无水印）下载。
- **使用方法**：
    ```bash
    python download_douyin_fixed.py <抖音链接> <输出路径.mp4>
    ```

### 2. 字幕提取工具 (`run_funasr.py` / `run_funasr_2.py`)
**用途**：利用 FunASR 引擎将视频中的语音转录为 SRT 字幕文件。
- **功能**：
    - 自动提取视频音频并进行识别。
    - 生成标准 SRT 格式字幕。
- **配置**：
    - 脚本内定义了 `video_path`（输入视频）和 `output_srt`（输出字幕）路径。
    - 依赖外部技能库中的 `extract_subtitle_funasr` 模块。
- **使用方法**：
    ```bash
    python run_funasr.py
    ```

---

## 环境依赖
- Python 3.x
- `requests`: 用于网络请求。
- `FunASR`: 用于语音识别（需确保相关环境已配置）。
