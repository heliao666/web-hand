import sys
sys.path.insert(0, '/Users/peiminhuang/.trae/skills/video-copy-analyzer/scripts')
from extract_subtitle_funasr import extract_with_siliconflow

video_path = '/Users/peiminhuang/vibe_coding/media_hand/output/ps5pro_video.mp4'
srt_path = '/Users/peiminhuang/vibe_coding/media_hand/output/ps5pro_video.srt'

print(f"开始提取字幕...")
print(f"视频: {video_path}")
print(f"输出: {srt_path}")

success = extract_with_siliconflow(video_path, srt_path)

if success:
    print("✓ 字幕提取成功!")
else:
    print("✗ 字幕提取失败")
