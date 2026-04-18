import sys, os
sys.path.insert(0, '/Users/peiminhuang/.trae/skills/video-copy-analyzer/scripts')
from extract_subtitle_funasr import smart_subtitle_extraction
success, msg = smart_subtitle_extraction(
    '/Users/peiminhuang/vibe_coding/media_hand/output/20260416/游戏主机盘点/gamehost_video.mp4',
    '/Users/peiminhuang/vibe_coding/media_hand/output/20260416/游戏主机盘点/gamehost_video.srt',
    ''
)
print(f"Success: {success}, Message: {msg}")
