# MediaCrawler 增量抓取与去重机制优化需求文档

## 1. 背景与目标
当前 `MediaCrawler` 在执行抓取任务时，对于已经抓取过的视频（`aweme_id`）缺乏有效的去重机制，导致重复抓取相同视频的详情及评论。这不仅增加了不必要的网络请求，降低了抓取效率，还显著增加了账号被平台风控的风险。

本需求旨在引入一个轻量级的本地 JSON 存储机制，用于记录已抓取视频的状态，实现**增量抓取**。在发起深度抓取（如获取详情、评论）之前，先比对本地记录，跳过已处理的视频。

## 2. 核心功能需求

### 2.1 视频状态记录存储
*   **文件格式**: JSON
*   **文件路径**: 建议存放在 `data/record/crawled_videos.json` (需新建目录)。
*   **数据结构**:
    使用 `aweme_id` 作为 Key，Value 为包含元数据的对象。
    ```json
    {
      "7318288564883901735": {
        "last_crawl_ts": 1709283948000,  // 上次抓取的时间戳 (毫秒)
        "platform": "dy"                 // 平台标识
      }
    }
    ```
    *(备注：为追求极致读写速度，暂不记录视频标题、作者等详细元数据，仅记录 ID 和时间戳)*

### 2.2 抓取流程变更
在 `AbstractCrawler` 基类中实现通用的去重逻辑，确保所有平台（抖音、小红书、B站等）都能受益。

**修改后的流程**:
1.  **获取列表**: 通过搜索/主页接口获取视频基础列表（包含 `aweme_id`）。
2.  **前置检查 (Check)**:
    *   遍历列表中的每个 `aweme_id`。
    *   检查 `crawled_videos.json` 中是否存在该 ID。
    *   **判断逻辑**:
        *   如果 **不存在**: 标记为“新视频”，加入待抓取队列。
        *   如果 **存在**:
            *   直接跳过，不进行后续详情和评论抓取。
3.  **执行抓取**: 仅对“待抓取队列”中的视频执行详情和评论抓取。
    *   **数量控制**: 抓取过程中，**仅计算新抓取的视频数量**。当新抓取的视频达到设定上限（如 20 个）时，停止当前任务。
    *   **最大翻页限制**: 在搜索模式下，如果连续翻了 N 页（如 5 页）仍未凑齐新视频，强制停止，防止无限翻页。
    *   **失败处理**: 如果抓取失败（如网络超时），**不写入**记录，以便下次重试（仅记录警告日志）。
4.  **状态更新 (Update)**:
    *   当一个视频及其评论成功抓取并保存后，立即（或批量）更新 `crawled_videos.json`。
    *   写入当前的 `timestamp` 作为 `last_crawl_ts`。

### 2.3 新增模式：Follow 模式 (轻量级关注更新)
基于现有的 `creator` 模式，新增一个 `follow` 模式，专门用于高频监控创作者的最新动态。

*   **设计目标**: 快速检查关注博主的最新更新，仅抓取最新的几个视频，极大降低资源消耗。
*   **抓取逻辑**:
    1.  **复用 Creator 逻辑**: 继承 `get_creators_and_videos` 的主体流程。
    2.  **数量限制**: 强制限制仅获取创作者主页的前 **N** 条视频 (由 `FOLLOW_MODE_VIDEO_LIMIT` 配置，默认 7)。
        *   **策略**: 必须检查完前 N 个，不因遇到旧视频而提前退出（防止置顶视频干扰判断）。
    3.  **严格去重**: 
        *   获取到这 N 个 `aweme_id` 后，立即与 `crawled_videos.json` 进行比对。
        *   仅对**未抓取过**的新视频执行后续操作。
        *   **旧视频处理**: 即使旧视频有新评论，在 Follow 模式下也直接跳过，不再检查。
    4.  **轻量级评论**: 对新发现的视频，仅抓取前 **M** 条评论 (由 `FOLLOW_MODE_COMMENT_LIMIT` 配置，默认 10)。
*   **适用场景**: 手动运行或定时任务（如每小时运行一次），监控竞对或关注博主的新发内容。

### 2.4 异常处理与性能
*   **并发写入安全**: 引入文件锁机制（如 `portalocker`），确保多进程/多线程环境下写入 `crawled_videos.json` 不会冲突。
*   **自动清理策略**: 实现自动清理机制，启动时检查并归档超过一定时间（如 30 天）的记录到 `data/record/archived_videos.json`，防止主记录文件无限膨胀影响性能。
*   **自动备份**: 每次启动时自动备份 `crawled_videos.json` 到 `data/backup/` 目录，防止文件损坏。
*   **评论续写**: 评论数据追加时使用 **JSON 数组** 格式（非 JSON Lines），追加到原有文件（如果存在）。

## 3. 技术实现建议

### 3.1 新增模块 `CrawlerRecorder`
在 `tools` 目录下新建 `recorder.py`，负责管理去重记录。

**接口定义**:
*   `load()`: 加载记录文件到内存（含自动备份逻辑）。
*   `is_crawled(aweme_id)`: 检查是否已抓取。
*   `add_record(aweme_id, platform)`: 添加/更新记录。
*   `save()`: 将内存数据持久化到 JSON 文件（带文件锁）。
*   `_auto_archive()`: 内部方法，自动清理过期记录。

### 3.2 配置变更 (`config/base_config.py`)
新增以下配置项：
```python
# Follow mode configurations
FOLLOW_MODE_VIDEO_LIMIT = 7      # Follow 模式下每个作者检查的最新视频数
FOLLOW_MODE_COMMENT_LIMIT = 10   # Follow 模式下每个视频抓取的评论数
RECORD_EXPIRATION_DAYS = 30      # 记录保留天数，过期后自动归档
ENABLE_RECORDER_BACKUP = True    # 是否开启去重记录文件自动备份
MAX_SEARCH_PAGES_LIMIT = 5       # 搜索模式最大翻页限制（防止无限翻页）
```

### 3.3 修改 `AbstractCrawler` (base/base_crawler.py)
*   **初始化**: 在 `__init__` 中初始化 `CrawlerRecorder`。
*   **通用去重**: 提供 `check_and_filter_new_videos(video_list)` 方法，供各平台子类调用。

### 3.4 修改 `DouYinCrawler` (core.py)
*   **搜索循环**: 调用 `recorder.is_crawled` 进行去重，仅统计新视频数量。增加翻页次数检查，超过 `MAX_SEARCH_PAGES_LIMIT` 则停止。
*   **新增方法 `get_creators_and_videos_follow_mode`**:
    *   复制 `get_creators_and_videos` 代码。
    *   使用 `FOLLOW_MODE_VIDEO_LIMIT` 切片（强制取前 N 个）。
    *   调用 `recorder` 进行去重过滤。
    *   调用 `batch_get_note_comments` 时，使用 `FOLLOW_MODE_COMMENT_LIMIT`。
*   **保存钩子**: 在 `batch_get_note_comments` 完成后，调用 `recorder.add_record`。

## 4. 预期收益
*   **降低风险**: 请求量减少 50% 以上（针对重复搜索场景），显著降低触发验证码的概率。
*   **提升效率**: 聚焦于新内容，大幅缩短任务运行时间。
*   **数据安全**: 引入文件锁和自动备份机制，保证核心资产的安全性。
*   **长期稳定**: 自动归档机制保证了随着时间推移，系统性能不会显著下降。

## 5. 后续扩展
*   **多平台支持**: 由于去重逻辑抽象到了基类，其他平台（小红书、B站等）只需少量修改即可支持。
