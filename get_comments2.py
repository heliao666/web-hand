#!/usr/bin/env python3
"""获取抖音视频评论"""

import requests
import re
import json

VIDEO_URL = "https://v.douyin.com/UyHKEeVM5Fs/"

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

def fetch_comments(video_id, max_comments=30):
    """获取视频评论"""
    print(f"\n获取视频评论...")

    # 尝试多个API端点
    apis = [
        f"https://www.douyin.com/aweme/v1/web/comment/list/?aweme_id={video_id}&count=20&offset=0",
        f"https://www.douyin.com/aweme/v1/web/comment/list/v2/?aweme_id={video_id}&count=20&offset=0",
    ]

    for api_url in apis:
        try:
            print(f"尝试API: {api_url[:80]}...")
            resp = requests.get(api_url, headers=HEADERS, timeout=10)
            print(f"状态码: {resp.status_code}")

            if resp.text and resp.text.strip():
                data = resp.json()
                print(f"响应数据 keys: {list(data.keys()) if isinstance(data, dict) else 'not dict'}")

                if isinstance(data, dict):
                    # 尝试不同的响应格式
                    comment_list = data.get("comment_list", []) or data.get("comments", [])

                    if comment_list:
                        comments = comment_list
                        print(f"获取到 {len(comments)} 条评论")

                        comment_texts = []
                        for c in comments[:max_comments]:
                            if isinstance(c, dict):
                                text = c.get("text", "") or c.get("content", "")
                            else:
                                text = str(c)
                            if text:
                                comment_texts.append(text)

                        return comment_texts

                        print(f"评论内容:")
                        for i, c in enumerate(comment_texts, 1):
                            print(f"{i}. {c}")
                    else:
                        print(f"未获取到评论，尝试其他格式...")
                        print(f"响应预览: {str(data)[:500]}")
                else:
                    print(f"响应不是JSON: {resp.text[:200]}")
            else:
                print(f"空响应")

        except Exception as e:
            print(f"API请求失败: {e}")

    return []

if __name__ == "__main__":
    video_id = get_video_id(VIDEO_URL)
    if video_id:
        print(f"视频ID: {video_id}")
        comments = fetch_comments(video_id)
        print(f"\n=== 最终结果 ===")
        print(f"获取到 {len(comments)} 条评论")
        for i, c in enumerate(comments, 1):
            print(f"{i}. {c}")
    else:
        print("无法获取视频ID")
