#!/usr/bin/env python3
"""获取抖音视频评论"""

import requests
import re
import json

VIDEO_URL = "https://v.douyin.com/l8k3DIWgERc/"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
}

def get_video_id(url):
    """从URL提取视频ID"""
    resp = requests.get(url, headers=HEADERS, allow_redirects=True)
    final_url = resp.url
    print(f"重定向后URL: {final_url}")

    patterns = [
        r'/video/(\d+)',
        r'/item/(\d+)',
    ]

    for pattern in patterns:
        match = re.search(pattern, final_url)
        if match:
            return match.group(1)

    return None

def fetch_comments(video_id, max_comments=50):
    """获取视频评论"""
    print(f"\n获取视频评论...")

    api_url = f"https://www.douyin.com/aweme/v1/web/comment/list/?aweme_id={video_id}&count=20&offset=0"

    try:
        resp = requests.get(api_url, headers=HEADERS, timeout=10)
        data = resp.json()

        if data.get("comment_list"):
            comments = data["comment_list"]
            print(f"获取到 {len(comments)} 条评论")

            comment_texts = []
            for c in comments[:max_comments]:
                text = c.get("text", "")
                if text:
                    comment_texts.append(text)

            return comment_texts
        else:
            print(f"未获取到评论: {data}")
            return []

    except Exception as e:
        print(f"获取评论失败: {e}")
        return []

if __name__ == "__main__":
    video_id = get_video_id(VIDEO_URL)
    if video_id:
        print(f"视频ID: {video_id}")
        comments = fetch_comments(video_id)
        print(f"\n评论内容:")
        for i, c in enumerate(comments, 1):
            print(f"{i}. {c}")
    else:
        print("无法获取视频ID")
