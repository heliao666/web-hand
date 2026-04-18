# 整合 data 和 output 目录结构计划

## 一、现有数据分析

### 1.1 各文件夹用途

| 文件夹 | 用途 | 是否应保留在 data/ |
|--------|------|-------------------|
| `data/cookies/` | 存储抖音/小红书登录 Cookie（sessionid 等），用于保持登录态 | ✅ 是 - 运行时配置 |
| `data/record/` | 记录已抓取视频 ID + 时间戳，用于增量抓取和 follow 模式监控 | ✅ 是 - 运行状态数据 |
| `data/douyin/json/` | 按搜索时间命名的原始 JSON（搜索结果、评论等） | ❌ 否 - 应整合到 output |
| `output/douyin/{id}/` | 按视频 ID 组织的输出（video.mp4 + 文案.txt） | ✅ 是 - 已有结构 |

### 1.2 cookies 和 record 的定位建议

**建议保留在 data/ 目录下**，原因：
- `cookies/` = 运行时配置，与代码配置类似，不属于内容输出
- `record/` = 运行状态数据，用于增量爬取和监控，不属于最终输出

---

## 二、目标目录结构

```
media-hand/
├── data/                          # 运行时数据（保留）
│   ├── cookies/
│   │   ├── douyin.json
│   │   └── xhs.json
│   └── record/
│       ├── crawled_douyin.json
│       └── crawled_xhs.json
├── output/                        # 内容输出（整合后）
│   └── {platform}/
│       └── {video_id}/
│           ├── meta.json          # Agent 查看的结构化数据
│           ├── content/            # 人查看的内容
│           │   ├── video.mp4      # 视频（如有）
│           │   ├── 000.jpg        # 图片（如有）
│           │   └── 文案.txt        # 整理后的文案
│           └── raw/                # 原始数据（如需要）
│               └── search_result.json
└── ...
```

---

## 三、实施步骤

### 步骤 1: 修改 Store 层代码
- 修改 `douyin-store.ts` 和 `xhs-store.ts`
- 改变 JSON 文件保存路径：从 `data/{platform}/json/{date}.json` 改为 `output/{platform}/{id}/meta.json`

### 步骤 2: 创建 content 文件夹
- 在每个视频文件夹下创建 `content/` 子文件夹
- 将 `video.mp4`、`文案.txt` 移动到 `content/` 下

### 步骤 3: 更新路径引用
- 更新 `output-store.ts` 中的文案写入路径
- 确保 `transcriber.ts` 写入正确位置

### 步骤 4: 数据迁移（可选）
- 提供迁移脚本，将现有 `data/douyin/json/*.json` 按视频 ID 移动到对应 `output/` 目录

### 步骤 5: 更新文档
- 更新 `SKILL.md`、`README.md` 中的路径说明

---

## 四、关键代码修改点

1. **`src/store/douyin-store.ts`**
   - JSON 保存路径: `output/{platform}/{id}/meta.json`
   - 视频保存路径: `output/{platform}/{id}/content/video.mp4`
   - 文案保存路径: `output/{platform}/{id}/content/文案.txt`

2. **`src/store/xhs-store.ts`**
   - 同样逻辑处理小红书

3. **`src/store/output-store.ts`**
   - 更新文案.txt 写入到 `content/` 子目录

4. **`src/config.ts`**
   - 更新默认 `savePath` 从 `data` 改为 `output`

---

## 五、向后兼容性

- 保留 `data/cookies/` 和 `data/record/` 在原位置
- 旧数据 `data/douyin/json/` 可选择迁移或保留
- 新抓取的数据全部写入新的 `output/` 结构
