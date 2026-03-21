#!/usr/bin/env python3
"""
抖音创作者内容分析工具
输入作者 URL 或 sec_uid → 抓取最新7条视频 → 下载 → 提取文字 → 输出 JSON

依赖:
  pip install httpx requests torch modelscope rapidocr-onnxruntime funasr openai

用法:
  python analyze_author.py "https://www.douyin.com/user/MS4wLjABAAA..."
  python analyze_author.py --input-file author_list.txt --output ./output
  python analyze_author.py --input "MS4wLjABAAA..." --output ./output
"""

import os
import sys
import re
import json
import time
import argparse
from pathlib import Path
from datetime import datetime
from typing import Optional

import httpx
import requests

from extract_subtitle import extract_subtitles


# ==================== 配置 ====================

COOKIE_DIR = Path("/Users/peiminhuang/vibe_coding/media_hand/SYNAPSEAUTOMATION/syn_backend/cookiesFile")
DEFAULT_OUTPUT_DIR = Path(__file__).parent.parent / "output"
FOLLOW_MODE_VIDEO_LIMIT = 7
FOLLOW_MODE_COMMENT_LIMIT = 10


# ==================== 工具函数 ====================

def get_douyin_cookies() -> dict:
    """加载最新的抖音 cookie（返回 {name: value} 字典）"""
    if not COOKIE_DIR.exists():
        return {}
    files = sorted(COOKIE_DIR.glob("douyin_*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not files:
        return {}
    try:
        data = json.load(open(files[0], encoding="utf-8"))
        return {c["name"]: c["value"] for c in data.get("cookies", []) if c.get("name") and c.get("value")}
    except Exception:
        return {}


def get_douyin_headers() -> dict:
    return {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://www.douyin.com/",
        "Origin": "https://www.douyin.com",
    }


def extract_sec_uid(author_input: str) -> Optional[str]:
    """从 URL 或纯字符串中提取 sec_uid"""
    match = re.search(r"MS4wLj[A-Za-z0-9_\-]+", author_input.strip())
    return match.group(0) if match else None


def load_author_list_from_file(file_path: str) -> list[str]:
    with open(file_path, "r", encoding="utf-8") as f:
        return [line.strip() for line in f if line.strip() and not line.startswith("#")]


def ensure_dir(path: Path):
    path.mkdir(parents=True, exist_ok=True)


def safe_author_name(sec_uid: str) -> str:
    return sec_uid[:16].replace(":", "_")


# ==================== Step 1: 获取用户视频列表 ====================

def fetch_user_videos(sec_uid: str) -> dict:
    """
    通过抖音用户视频列表 API 获取作者最新视频
    返回: { author_name, videos: [{aweme_id, title, video_url, publish_date, stats}, ...], error }
    """
    start_time = time.time()
    result = {"author_name": "未知作者", "videos": [], "error": None}

    cookies = get_douyin_cookies()
    if not cookies:
        result["error"] = "未找到抖音 cookie，请先在 SYNAPSEAUTOMATION 控制台登录抖音"
        return result

    url = (
        "https://www.douyin.com/aweme/v1/web/aweme/post/"
        "?aid=6383&sec_user_id={sec_uid}&max_cursor=0"
        "&locate_query=false&show_live_replay_strategy=1"
        "&need_time_list=1&time_list_querytime_type=3"
        "&whitelist_cut_type=4&filter_warn=0&is_filter_search=0"
        "&category=全部&latest_query_time_list=1&publish_video_strategy_type=2"
    ).format(sec_uid=sec_uid)

    try:
        resp = httpx.get(url, headers=get_douyin_headers(), cookies=cookies, timeout=30)
        data = resp.json()
    except Exception as e:
        result["error"] = f"API 请求失败: {e}"
        return result

    aweme_list = data.get("aweme_list", [])[:FOLLOW_MODE_VIDEO_LIMIT]
    if not aweme_list:
        result["error"] = f"未获取到视频列表，响应: {str(data)[:200]}"
        return result

    videos = []
    for item in aweme_list:
        aweme_id = item.get("aweme_id", "")
        desc = item.get("desc", "")
        create_time = item.get("create_time", 0)
        publish_date = datetime.fromtimestamp(create_time).strftime("%Y-%m-%d") if create_time else ""
        stats = item.get("statistics", {})
        author_info = item.get("author", {})

        videos.append({
            "aweme_id": aweme_id,
            "title": desc,
            "video_url": f"https://www.douyin.com/video/{aweme_id}",
            "publish_date": publish_date,
            "stats": {
                "digg_count": stats.get("digg_count", 0),
                "collect_count": stats.get("collect_count", 0),
                "comment_count": stats.get("comment_count", 0),
                "share_count": stats.get("share_count", 0),
            }
        })
        result["author_name"] = author_info.get("nickname", "未知作者")

    result["videos"] = videos
    result["_duration"] = time.time() - start_time
    return result


# ==================== Step 2: 获取视频详情（含下载链接）====================

MEDIACRAWLER_VIDEO_DIR = Path("/Users/peiminhuang/vibe_coding/media_hand/MediaCrawler/data/douyin/videos")
ANACONDA_PYTHON = Path("/opt/anaconda3/bin/python")


def download_video(video_url: str, output_path: Path) -> tuple[bool, float, str]:
    """
    下载抖音视频到本地 MP4
    优先从 MediaCrawler 已下载目录读取，否则通过 aweme/detail API 获取直链
    """
    start_time = time.time()
    ensure_dir(output_path.parent)

    aweme_id = video_url.split("/video/")[-1].split("?")[0].strip()

    # 方案1：直接复用 MediaCrawler 已下载的视频（最可靠）
    mc_video_path = MEDIACRAWLER_VIDEO_DIR / aweme_id / "video.mp4"
    if mc_video_path.exists() and mc_video_path.stat().st_size > 1024:
        import shutil
        shutil.copy2(str(mc_video_path), str(output_path))
        duration = time.time() - start_time
        size = output_path.stat().st_size
        return True, duration, ""

    # 方案2：aweme/detail API（需要 JS 签名，目前可能失败）
    download_url = _fetch_download_url(aweme_id)
    if not download_url:
        return False, time.time() - start_time, "无法获取下载链接"

    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://www.douyin.com/",
    }
    try:
        resp = requests.get(download_url, headers=headers, timeout=120, stream=True)
        resp.raise_for_status()
        with open(output_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=65536):
                f.write(chunk)
        duration = time.time() - start_time
        size = output_path.stat().st_size
        if size > 1024:
            return True, duration, ""
        return False, duration, "文件过小"
    except Exception as e:
        return False, time.time() - start_time, str(e)


def _fetch_download_url(aweme_id: str) -> Optional[str]:
    """通过 aweme/detail API 获取视频直链（依赖 cookie 认证）"""
    cookies = get_douyin_cookies()
    if not cookies:
        return None

    url = f"https://www.douyin.com/aweme/v1/web/aweme/detail/?aid=6383&aweme_id={aweme_id}"

    try:
        resp = httpx.get(url, headers=get_douyin_headers(), cookies=cookies, timeout=30)
        data = resp.json()
    except Exception:
        return None

    aweme_detail = data.get("aweme_detail", {})
    if not aweme_detail:
        return None

    video_info = aweme_detail.get("video", {})
    for key in ("play_addr", "download_addr"):
        sub = video_info.get(key, {})
        if isinstance(sub, dict):
            urls = sub.get("url_list", [])
            if urls:
                return urls[0]
    return None


# ==================== 增量记录 ====================

PROCESSED_FILE = "processed_videos.json"

def load_processed(output_dir: Path) -> dict:
    """加载已处理记录 {aweme_id: {"processed_at": "...", "author": "..."}}"""
    pfile = output_dir / PROCESSED_FILE
    if pfile.exists():
        try:
            return json.load(open(pfile, encoding="utf-8"))
        except Exception:
            pass
    return {}

def save_processed(processed: dict, output_dir: Path):
    pfile = output_dir / PROCESSED_FILE
    with open(pfile, "w", encoding="utf-8") as f:
        json.dump(processed, f, ensure_ascii=False, indent=2)

def is_processed(aweme_id: str, processed: dict) -> bool:
    return aweme_id in processed

def mark_processed(aweme_id: str, author: str, processed: dict):
    processed[aweme_id] = {
        "processed_at": datetime.now().isoformat(),
        "author": author
    }


# ==================== Step 6: 生成总结 ====================

def generate_summary(text: str, api_key: Optional[str] = None) -> tuple[str, float]:
    """调用 LLM 生成 50-100 字总结"""
    start_time = time.time()
    if not text:
        return "非口播视频", time.time() - start_time

    try:
        import httpx
        headers = {
            "Authorization": f"Bearer {api_key or os.environ.get('DEEPSEEK_API_KEY', '')}",
            "Content-Type": "application/json"
        }
        payload = {
            "model": "deepseek-chat",
            "messages": [
                {"role": "system", "content": "你是一个内容总结助手。请根据以下视频文字稿，用50-100字总结视频的核心内容，要求简洁、有信息量、突出重点。"},
                {"role": "user", "content": text[:3000]}
            ],
            "temperature": 0.3,
            "max_tokens": 300
        }
        resp = httpx.post(
            "https://api.deepseek.com/v1/chat/completions",
            headers=headers, json=payload, timeout=60
        )
        data = resp.json()
        summary = data.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
        if not summary:
            summary = _simple_summary(text)
    except Exception:
        summary = _simple_summary(text)

    return summary, time.time() - start_time


def _simple_summary(text: str) -> str:
    sentences = [s for s in text.replace("。", "\n").split("\n") if len(s) > 10]
    first = "".join(sentences[:3]) if sentences else text
    return (first[:100] + "...") if len(first) > 100 else first


# ==================== 主流程 ====================

def analyze_author(author_input: str, output_dir: Optional[Path] = None,
                  api_key: Optional[str] = None) -> dict:
    """
    完整流程：作者 URL/UID → 视频列表 → 下载 → 字幕提取 → 总结
    """
    overall_start = time.time()
    step_times = {}

    sec_uid = extract_sec_uid(author_input)
    if not sec_uid:
        raise ValueError(f"无法从输入解析 sec_uid: {author_input}")

    # Step 1: 获取用户视频列表
    t0 = time.time()
    fetch_result = fetch_user_videos(sec_uid)
    step_times["fetch_videos"] = round(time.time() - t0, 2)

    if not fetch_result["videos"]:
        raise RuntimeError(f"获取视频列表失败: {fetch_result.get('error', '未知错误')}")

    author_name = fetch_result["author_name"]
    videos = fetch_result["videos"]
    print(f"[Step1] ✅ 获取到 {len(videos)} 条视频，作者: {author_name}")

    author_dir = (output_dir or DEFAULT_OUTPUT_DIR) / safe_author_name(sec_uid)
    videos_dir = author_dir / "videos"
    ensure_dir(videos_dir)

    # 加载增量记录
    processed = load_processed(author_dir)
    video_results = []

    for i, video in enumerate(videos, 1):
        aweme_id = video["aweme_id"]
        video_path = videos_dir / f"{aweme_id}.mp4"
        print(f"\n[视频 {i}/{len(videos)}] {aweme_id}")
        print(f"  标题: {video['title'][:50]}...")

        v_result = {
            **video,
            "ocr_subtitle": None,
            "asr_subtitle": None,
            "final_script": "",
            "summary": "非口播视频",
            "is_non_vocal": False,
            "steps": {}
        }

        # 增量检查：只通过 processed_videos.json 判断
        if is_processed(aweme_id, processed):
            print(f"  [Step2-6] ⏭️ 已处理过，跳过")
            v_result["skipped"] = True
            v_result["steps"]["skipped"] = {"reason": "already_processed"}
            video_results.append(v_result)
            continue

        # Step 2: 下载视频（优先复用 MediaCrawler 已下载文件）
        t1 = time.time()
        if video_path.exists() and video_path.stat().st_size > 1024:
            print(f"  [Step2] ⏭️ 视频已存在")
            dl_ok, dl_time, dl_err = True, 0.0, ""
        else:
            dl_ok, dl_time, dl_err = download_video(video["video_url"], video_path)
            v_result["steps"]["download"] = {"duration_seconds": round(dl_time, 2), "success": dl_ok, "error": dl_err}
            print(f"  [Step2] {'✅' if dl_ok else '❌'} 下载 {dl_time:.1f}s" + (f": {dl_err}" if dl_err else ""))

        if not dl_ok:
            video_results.append(v_result)
            continue

        # Step 3+4+5: 字幕提取
        t2 = time.time()
        sub_result = extract_subtitles(str(video_path), skip_l1=True, skip_l2=False)
        v_result["ocr_subtitle"] = sub_result.get("ocr_subtitle")
        v_result["asr_subtitle"] = sub_result.get("asr_subtitle")
        v_result["final_script"] = sub_result.get("final_script", "")
        v_result["is_non_vocal"] = sub_result.get("is_non_vocal", False)
        ocr_t = sub_result["timing"]["l2_duration"]
        asr_t = sub_result["timing"]["l3_duration"]
        v_result["steps"]["ocr"] = {"duration_seconds": round(ocr_t, 2)}
        v_result["steps"]["asr"] = {"duration_seconds": round(asr_t, 2)}
        script_len = len(v_result["final_script"])
        vocal_tag = "非口播" if v_result["is_non_vocal"] else f"文稿{script_len}字"
        print(f"  [Step3+4+5] OCR:{ocr_t:.1f}s ASR:{asr_t:.1f}s | {vocal_tag}")

        # Step 6: 总结
        t3 = time.time()
        summary, sum_t = generate_summary(v_result["final_script"], api_key)
        v_result["summary"] = summary
        v_result["steps"]["summary"] = {"duration_seconds": round(sum_t, 2)}
        print(f"  [Step6] 总结: {summary[:60]}...")
        print(f"  ⏱️ 本视频耗时: {time.time() - t1:.1f}s")

        # 标记为已处理
        mark_processed(aweme_id, author_name, processed)
        video_results.append(v_result)

    # 保存增量记录
    save_processed(processed, author_dir)

    # 汇总
    total_duration = time.time() - overall_start

    analysis_result = {
        "author": author_name,
        "sec_uid": sec_uid,
        "fetch_time": datetime.now().isoformat(),
        "total_videos": len(video_results),
        "videos": video_results
    }

    result_path = author_dir / "analysis_result.json"
    with open(result_path, "w", encoding="utf-8") as f:
        json.dump(analysis_result, f, ensure_ascii=False, indent=2)

    process_log = {
        "author": author_name,
        "sec_uid": sec_uid,
        "total_duration_seconds": round(total_duration, 2),
        "steps": step_times,
    }
    log_path = author_dir / "process_log.json"
    with open(log_path, "w", encoding="utf-8") as f:
        json.dump(process_log, f, ensure_ascii=False, indent=2)

    print(f"\n{'='*60}")
    print(f"✅ 完成! 作者: {author_name}, 视频数: {len(video_results)}")
    print(f"📄 {result_path}")
    print(f"⏱  总耗时: {total_duration:.1f}s")
    return analysis_result


# ==================== CLI 入口 ====================

def main():
    parser = argparse.ArgumentParser(description="抖音创作者内容分析工具")
    parser.add_argument("--input", "-i", help="作者 URL 或 sec_uid")
    parser.add_argument("--input-file", "-f", help="作者列表文件（每行一个）")
    parser.add_argument("--output", "-o", default=None, help="输出目录")
    parser.add_argument("--api-key", "-k", default=None, help="DeepSeek API Key")
    args = parser.parse_args()

    if not args.input and not args.input_file:
        parser.print_help()
        sys.exit(1)

    output_dir = Path(args.output) if args.output else DEFAULT_OUTPUT_DIR

    if args.input:
        try:
            analyze_author(args.input.strip(), output_dir, args.api_key)
        except Exception as e:
            print(f"❌ 错误: {e}")
            sys.exit(1)

    if args.input_file:
        authors = load_author_list_from_file(args.input_file)
        print(f"📋 批量处理 {len(authors)} 个作者...\n")
        for idx, author in enumerate(authors, 1):
            print(f"\n{'='*60}\n[{idx}/{len(authors)}] {author[:50]}...")
            try:
                analyze_author(author, output_dir, args.api_key)
            except Exception as e:
                print(f"  ❌ 失败: {e}")
                continue


if __name__ == "__main__":
    main()
