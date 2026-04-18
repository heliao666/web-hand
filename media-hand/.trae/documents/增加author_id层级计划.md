# 增加 author\_id 层级 + 清除旧数据测试计划

## 目标目录结构

```
output/
└── {platform}/
    └── {author_id}/                    # 新增：作者唯一 ID 文件夹
        ├── _creator.json               # 作者信息（原 _creators/creators.json 拆分）
        └── {video_id}/
            ├── meta/
            │   ├── content.json
            │   └── comments.json
            └── content/
                ├── video.mp4
                └── 文案.txt
```

**关键变更**：路径从 `output/{platform}/{video_id}/` 变为 `output/{platform}/{author_id}/{video_id}/`

## 作者 ID 选择

* **抖音**：使用 `sec_uid`（如 `MS4wLjABAAAAcBGY4RqDTLberZGiFTk-nG_L0hVwrFC7Bii_20YdBgBDGu-9JoA2L6jtkpdnpBpr`），这是抖音用户的唯一稳定标识

* **小红书**：使用 `user_id`（如 `5f0e5e6e000000000100xxxx`），小红书用户唯一标识

## 实施步骤

### 步骤 1：修改 output-store.ts

* 所有方法增加 `authorId` 参数

* 路径从 `output/{platform}/{contentId}/` 改为 `output/{platform}/{authorId}/{contentId}/`

* 新增 `saveCreatorMeta(platform, authorId, data)` 方法，保存 `_creator.json`

### 步骤 2：修改 douyin-store.ts

* `saveContent` 传入 `sec_uid` 作为 authorId

* `saveComment` 传入 `sec_uid` 作为 authorId

* `saveCreator` 改为保存到 `output/{platform}/{authorId}/_creator.json`

### 步骤 3：修改 xhs-store.ts

* `saveNote` 传入 `user_id` 作为 authorId

* `saveComment` 传入 `user_id` 作为 authorId

* `saveCreator` 改为保存到 `output/{platform}/{authorId}/_creator.json`

### 步骤 4：修改 douyin.ts

* `downloadMedia` 传入 `sec_uid`

* `crawlComments` 传入 `sec_uid`

* `transcribeAndUpdate` 传入 `sec_uid`

* `saveTranscript` 传入 `sec_uid`

* `appendCommentsToTranscript` 传入 `sec_uid`

* 所有调用 outputStore 方法的地方增加 authorId 参数

### 步骤 5：修改 xhs.ts

* 同 douyin.ts 的逻辑，使用 `user_id` 作为 authorId

### 步骤 6：清除旧数据

* 删除 `output/douyin/` 下所有现有视频文件夹（含旧结构）

* 删除 `output/xhs/` 下所有现有视频文件夹

* 删除 `data/douyin/json/` 和 `data/xhs/json/`（旧 JSON 数据）

* 保留 `data/cookies/` 和 `data/record/`

* 保留 `data/record/crawled_douyin.json` 和 `crawled_xhs.json`（增量记录）

### 步骤 7：运行测试

* 执行抖音搜索测试：`npx tsx src/cli.ts search -p douyin -k "ai agent应用" -l 3 --no-comments`

* 验证新目录结构正确生成

