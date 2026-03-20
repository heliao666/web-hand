import asyncio
import sys
import json
import time
from pathlib import Path

# 正确设置 douyin_tiktok_api 的路径
DOUYIN_API = Path('/Users/peiminhuang/vibe_coding/media_hand/SYNAPSEAUTOMATION/syn_backend/douyin_tiktok_api')
sys.path.insert(0, str(DOUYIN_API))
sys.path.insert(0, str(DOUYIN_API / 'crawlers'))

from douyin.web.web_crawler import DouyinWebCrawler


async def main():
    print("=" * 60)
    print("抖音热搜榜抓取")
    print("=" * 60)

    crawler = DouyinWebCrawler()
    print("正在请求抖音热搜接口...\n")

    result = await crawler.fetch_hot_search_result()

    if not result:
        print("请求无返回")
        return

    status = result.get("status_code")
    print(f"状态码: {status} ({'成功' if status == 0 else '失败'})\n")

    word_list = result.get("data", {}).get("word_list", [])
    print(f"共 {len(word_list)} 条热搜\n")

    print(f"{'排名':<5} {'热搜词':<35} {'热度值':<15}")
    print("-" * 60)
    for i, item in enumerate(word_list, 1):
        word = item.get("word", "")
        hot = item.get("hot_value", 0)
        label = item.get("label", "")
        mark = " [置顶]" if label else ""
        print(f"{i:<5} {word:<35} {hot:<15}{mark}")

    save_path = "/Users/peiminhuang/vibe_coding/media_hand/SYNAPSEAUTOMATION/data/douyin_hot_search.json"
    Path(save_path).parent.mkdir(parents=True, exist_ok=True)
    with open(save_path, "w", encoding="utf-8") as f:
        json.dump({
            "fetch_time": time.strftime("%Y-%m-%d %H:%M:%S"),
            "status_code": status,
            "total": len(word_list),
            "word_list": word_list
        }, f, ensure_ascii=False, indent=2)

    print(f"\n完整数据已保存: {save_path}")


if __name__ == "__main__":
    asyncio.run(main())
