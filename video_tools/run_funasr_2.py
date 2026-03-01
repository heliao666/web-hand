import sys, os
# 添加 scripts 目录到 path
sys.path.insert(0, '/Users/peiminhuang/.trae/skills/video-copy-analyzer/scripts')
from extract_subtitle_funasr import extract_with_funasr

video_path = '/Users/peiminhuang/video-analysis/video_test_2.mp4'
output_srt = '/Users/peiminhuang/video-analysis/video_test_2.srt'

print(f"开始提取字幕: {video_path} -> {output_srt}")
success = extract_with_funasr(video_path, output_srt)
if success:
    print("字幕提取成功")
else:
    print("字幕提取失败")
    sys.exit(1)