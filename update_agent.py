import re

with open('/Users/peiminhuang/vibe_coding/media_hand/AGENT.md', 'r') as f:
    content = f.read()

content = content.replace('localhost:7080', 'localhost:7000')
content = re.sub(r'(\s)7080(\s)', r'\17000\2', content)
content = re.sub(r'port 7080', 'port 7000', content)

old_api = '''│   │   │   ├── publish/       # 发布任务 API
│   │   │   ├── analytics/     # 数据分析 API
│   │   │   └── crawler/       # 爬虫 API（混用）'''

new_api = '''│   │   │   ├── publish/       # 发布任务 API
│   │   │   ├── analytics/     # 数据分析 API
│   │   │   ├── crawler/       # 爬虫 API（混用）
│   │   │   ├── campaigns/    # 活动管理 API
│   │   │   └── agent/         # Manus Agent API'''

content = content.replace(old_api, new_api)

old_dirs = '''│   ├── douyin_tiktok_api/    # 抖音/TikTok 爬虫 SDK（独立项目）
│   ├── myUtils/              # 业务工具（cookie管理/发布服务/采集调度）
│   └── app_new/platforms/    # 各平台适配器（登录/上传/数据采集）'''

new_dirs = '''│   ├── ai_service/           # AI 服务（function calling、模型管理）
│   ├── app_new/platforms/    # 各平台适配器（登录/上传/数据采集）
│   ├── automation/           # 自动化工具（OCR、封面生成）
│   ├── douyin_tiktok_api/    # 抖音/TikTok 爬虫 SDK
│   ├── myUtils/             # 业务工具（cookie管理/发布服务/采集调度）
│   └── OpenManus-worker/    # Agent 执行环境（MCP/Manus/SWE）'''

content = content.replace(old_dirs, new_dirs)

old_env = '''**环境检查**:
```bash
yt-dlp --version
ffmpeg -version
python -c "from funasr import AutoModel; print('FunASR OK')"
```

**输出文件**'''

new_env = '''**环境检查**:
```bash
yt-dlp --version
ffmpeg -version
python -c "from funasr import AutoModel; print('FunASR OK')"
```

**⚠️ 重要提示**:
- 阶段2字幕提取：不要调用 `extract_subtitle_funasr.py` 的 `main()` 函数，直接调用 `extract_with_funasr()` 函数
- 使用绝对路径，不要使用相对路径

**输出文件**'''

content = content.replace(old_env, new_env)

old_output = '''- `<视频ID>.mp4`（本地下载）

### game-console-rewriter'''

new_output = '''- `<视频ID>.mp4`（本地下载）

### douyin-author-analyzer

**触发方式**: 当用户说"分析抖音作者"、"抓取作者视频并分析文案"时调用

**输入**: 作者主页 URL 或 sec_uid（支持多个，用换行或逗号分隔）

**输出**: 每个作者生成两个 JSON 文件（保存在 `./output/<作者ID>/` 目录）:
- `analysis_result.json` - 分析结果（作者信息、视频列表、统计、摘要）
- `process_log.json` - 处理日志

**执行流程**:
1. 获取作者视频列表（调用抖音 /aweme/v1/web/aweme/post/ API）
2. 视频下载（调用 aweme/detail API 获取直链）
3. OCR 字幕提取（RapidOCR，每隔2秒截帧）
4. ASR 字幕提取（FunASR paraformer-zh 模型）
5. 文稿合并（OCR + ASR 取较长者）
6. 总结生成（DeepSeek API 生成50-100字摘要）

### game-console-rewriter'''

content = content.replace(old_output, new_output)

with open('/Users/peiminhuang/vibe_coding/media_hand/AGENT.md', 'w') as f:
    f.write(content)

print("File updated successfully")
print("\nVerification:")
print(f"- 7080 occurrences: {content.count('7080')}")
print(f"- 7000 occurrences: {content.count('7000')}")
print(f"- douyin-author-analyzer: {'douyin-author-analyzer' in content}")
print(f"- ai_service: {'ai_service' in content}")
print(f"- campaigns: {'campaigns' in content}")
print(f"- OpenManus: {'OpenManus' in content}")
print(f"- 重要提示: {'重要提示' in content}")