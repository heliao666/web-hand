import sys, os
sys.path.insert(0, '/Users/peiminhuang/.trae/skills/video-copy-analyzer/scripts')

from extract_subtitle_funasr import smart_subtitle_extraction

video_path = '/Users/peiminhuang/vibe_coding/media_hand/output/20260416/游戏主机盘点/gamehost_video.mp4'
output_srt = '/Users/peiminhuang/vibe_coding/media_hand/output/20260416/游戏主机盘点/gamehost_video_full.srt'

success, msg = smart_subtitle_extraction(video_path, output_srt, '')
print(f"Success: {success}, Message: {msg}")

if success:
    with open(output_srt, 'r', encoding='utf-8') as f:
        content = f.read()
    print(f"\n字幕长度: {len(content)} 字符")
    print(f"\n前2000字符:\n{content[:2000]}")
