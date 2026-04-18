#!/usr/bin/env python3
"""
字幕提取脚本 - 合并 OCR + ASR 双轨提取
支持三种模式优先级：L1 内嵌字幕 > L2 OCR > L3 FunASR
当作者确认视频无内嵌字幕时，直接跳过 L1 进入 L2+L3 并行提取后合并
"""

import os
import sys
import json
import time
import subprocess
import argparse
from pathlib import Path
from typing import Optional, Tuple

try:
    import torch
except ImportError:
    torch = None

try:
    from funasr import AutoModel
except ImportError:
    AutoModel = None

try:
    from rapidocr_onnxruntime import RapidOCR
except ImportError:
    RapidOCR = None

ANACONDA_PYTHON = "/opt/anaconda3/bin/python"


def extract_l3_funasr(audio_path: str, model_name: str = "paraformer-zh") -> Tuple[Optional[str], float]:
    """
    L3: FunASR 语音识别
    返回 (识别文本, 耗时秒)。
    当 torch 不可用时，通过 subprocess 调用 conda base 环境执行
    """
    if not os.path.exists(audio_path):
        return None, 0.0

    if AutoModel is None or torch is None:
        return _funasr_via_subprocess(audio_path, model_name)

    start = time.time()
    try:
        model = AutoModel(
            model=model_name,
            model_revision="v2.0.4",
            device="cuda" if torch.cuda.is_available() else "cpu",
            disable_update=True,
        )
        result = model.generate(
            input=audio_path,
            batch_size_s=300,
            merge_vad=True,
            merge_length_s=15,
        )
        elapsed = time.time() - start
        if result and len(result) > 0:
            text = result[0].get("text", "").strip()
            return text if text else None, elapsed
    except Exception as e:
        print(f"  [FunASR] 识别失败: {e}")
    return None, time.time() - start


def _funasr_via_subprocess(audio_path: str, model_name: str) -> Tuple[Optional[str], float]:
    """当 torch 不可用时，通过 subprocess 调用 conda base 的 python 执行 FunASR"""
    import tempfile, json as _json

    script = f"""
import sys
import torch
from funasr import AutoModel
model = AutoModel(model="{model_name}", model_revision="v2.0.4",
                  device="cuda" if torch.cuda.is_available() else "cpu",
                  disable_update=True)
result = model.generate(input="{audio_path}", batch_size_s=300, merge_vad=True, merge_length_s=15)
text = result[0].get("text", "").strip() if result else ""
print(text)
"""

    start = time.time()
    try:
        proc = subprocess.run(
            [ANACONDA_PYTHON, "-c", script],
            capture_output=True, text=True, timeout=300
        )
        elapsed = time.time() - start
        text = proc.stdout.strip()
        return text if text else None, elapsed
    except Exception as e:
        print(f"  [FunASR subprocess] 失败: {e}")
    return None, time.time() - start


def get_video_duration(video_path: str) -> float:
    """使用 ffprobe 获取视频时长（秒）"""
    cmd = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "json", video_path
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    data = json.loads(result.stdout)
    return float(data["format"]["duration"])


def _find_ffmpeg() -> str:
    """查找 ffmpeg 路径"""
    import shutil
    ffmpeg = shutil.which("ffmpeg")
    return ffmpeg if ffmpeg else "/usr/local/bin/ffmpeg"


def extract_audio(video_path: str, audio_path: str) -> bool:
    """使用 ffmpeg 提取音频为 wav（16kHz，单通道）"""
    import shutil, os
    ffmpeg_bin = shutil.which("ffmpeg") or "/usr/local/bin/ffmpeg"
    cmd = f'"{ffmpeg_bin}" -y -i "{video_path}" -ar 16000 -ac 1 -acodec pcm_s16le "{audio_path}"'
    return os.system(cmd) == 0


def capture_frame(video_path: str, timestamp: str, output_path: str) -> bool:
    """在指定时间戳截取一帧图片"""
    cmd = [
        "ffmpeg", "-y", "-ss", timestamp,
        "-i", video_path,
        "-frames:v", "1",
        "-q:v", "2",
        output_path
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    return result.returncode == 0


def _format_time_hms(seconds: int) -> str:
    """将秒数格式化为 HH:MM:SS"""
    h = seconds // 3600
    m = (seconds % 3600) // 60
    s = seconds % 60
    return f"{h:02d}:{m:02d}:{s:02d}"


def extract_l1_embedded(video_path: str) -> Tuple[Optional[str], float]:
    """
    L1: 检查视频内嵌字幕流
    返回 (字幕文本, 耗时秒)。无字幕时返回 (None, 耗时)。
    """
    start = time.time()
    cmd = [
        "ffmpeg", "-y", "-i", video_path,
        "-map", "0:s:0",
        "-f", "srt", "-"
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    elapsed = time.time() - start
    if result.returncode == 0 and result.stdout.strip():
        return result.stdout.strip(), elapsed
    return None, elapsed


def extract_l2_ocr(video_path: str, interval: int = 2) -> Tuple[Optional[str], float]:
    """
    L2: RapidOCR 每隔 interval 秒截一帧识别画面文字
    返回 (OCR 合并文本, 耗时秒)。
    """
    if RapidOCR is None:
        return None, 0.0

    start = time.time()
    ocr_engine = RapidOCR()

    try:
        duration = get_video_duration(video_path)
    except Exception:
        duration = 60

    all_texts = []
    temp_dir = Path("/tmp/ocr_frames")
    temp_dir.mkdir(exist_ok=True)

    for t in range(0, int(duration), interval):
        timestamp = _format_time_hms(t)
        frame_path = str(temp_dir / f"frame_{t}.jpg")
        if capture_frame(video_path, timestamp, frame_path):
            try:
                result, elapse = ocr_engine(frame_path)
                if result:
                    for line in result:
                        text = line[1].strip()
                        if text:
                            all_texts.append(text)
            except Exception:
                pass
        try:
            os.remove(frame_path)
        except Exception:
            pass

    elapsed = time.time() - start
    if all_texts:
        merged = " ".join(all_texts)
        return merged, elapsed
    return None, elapsed


def extract_subtitles(video_path: str, output_srt_path: Optional[str] = None,
                     skip_l1: bool = True, skip_l2: bool = False) -> dict:
    """
    主函数：提取视频字幕，返回 OCR + ASR 双轨字幕及各自耗时。

    参数:
        video_path: 视频文件路径
        output_srt_path: SRT 输出路径（可选）
        skip_l1: 是否跳过 L1 内嵌字幕检测（默认跳过，因为作者确认无内嵌字幕）
        skip_l2: 是否跳过 L2 OCR（默认不跳过）

    返回:
        {
            "ocr_subtitle": str or None,
            "asr_subtitle": str or None,
            "final_script": str,  # 合并后的最终文稿
            "is_non_vocal": bool,  # 是否为非口播视频
            "timing": {
                "l1_duration": float,
                "l2_duration": float,
                "l3_duration": float,
                "total_duration": float
            }
        }
    """
    timings = {"l1_duration": 0.0, "l2_duration": 0.0, "l3_duration": 0.0}
    ocr_subtitle = None
    asr_subtitle = None
    overall_start = time.time()

    # L1: 内嵌字幕（默认跳过）
    if not skip_l1:
        ocr_subtitle, timings["l1_duration"] = extract_l1_embedded(video_path)
    else:
        timings["l1_duration"] = 0.0

    # L2: RapidOCR 画面文字识别
    if not skip_l2:
        ocr_subtitle, timings["l2_duration"] = extract_l2_ocr(video_path)
    else:
        timings["l2_duration"] = 0.0
        ocr_subtitle = None

    # L3: FunASR 音频转文字（必须）
    audio_path = video_path + ".wav"
    if extract_audio(video_path, audio_path):
        asr_subtitle, timings["l3_duration"] = extract_l3_funasr(audio_path)
        try:
            os.remove(audio_path)
        except Exception:
            pass
    else:
        timings["l3_duration"] = 0.0
        asr_subtitle = None

    timings["total_duration"] = time.time() - overall_start

    # 合并文稿：优先 OCR，ASR 补充缺失段落
    final_script = _merge_scripts(ocr_subtitle, asr_subtitle)

    result = {
        "ocr_subtitle": ocr_subtitle,
        "asr_subtitle": asr_subtitle,
        "final_script": final_script,
        "is_non_vocal": ocr_subtitle is None and asr_subtitle is None,
        "timing": timings
    }

    # 可选：写入 SRT 文件
    if output_srt_path and asr_subtitle:
        try:
            _write_srt(asr_subtitle, output_srt_path)
        except Exception:
            pass

    return result


def _merge_scripts(ocr_text: Optional[str], asr_text: Optional[str]) -> str:
    """
    合并 OCR 和 ASR 两份字幕。
    规则：
      - 两者都有：取较长者（通常 ASR 更完整，OCR 有错字时取 OCR）
      - 只有其中之一：直接使用
      - 两者都没有：返回空字符串
    实际生产中可替换为 LLM 智能合并
    """
    if ocr_text and asr_text:
        return asr_text if len(asr_text) >= len(ocr_text) else ocr_text
    if ocr_text:
        return ocr_text
    if asr_text:
        return asr_text
    return ""


def _write_srt(text: str, output_path: str):
    """将纯文本按每 5 秒一切写入 SRT 文件（近似）"""
    lines = text.split("。")
    srt_entries = []
    for i, line in enumerate(lines, 1):
        line = line.strip()
        if not line:
            continue
        start = (i - 1) * 5
        end = start + 4
        srt_entries.append(
            f"{i}\n"
            f"{_format_time_hms(start)},000 --> {_format_time_hms(end)},000\n"
            f"{line}。\n"
        )
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(srt_entries))


# ==================== CLI 入口 ====================

def main():
    parser = argparse.ArgumentParser(description="字幕提取 - OCR + FunASR 双轨提取")
    parser.add_argument("video_path", help="视频文件路径")
    parser.add_argument("--output", "-o", help="输出 JSON 路径（默认打印到 stdout）")
    parser.add_argument("--skip-l1", action="store_true", default=True,
                        help="跳过 L1 内嵌字幕检测（默认跳过）")
    parser.add_argument("--skip-l2", action="store_true",
                        help="跳过 L2 OCR（默认不跳过）")
    parser.add_argument("--srt", help="SRT 字幕输出路径（可选）")
    args = parser.parse_args()

    if not os.path.exists(args.video_path):
        print(f"文件不存在: {args.video_path}")
        sys.exit(1)

    print(f"开始提取字幕: {args.video_path}")
    print(f"  L1(内嵌字幕): {'跳过' if args.skip_l1 else '启用'}")
    print(f"  L2(RapidOCR): {'跳过' if args.skip_l2 else '启用'}")
    print(f"  L3(FunASR):   启用")

    result = extract_subtitles(
        video_path=args.video_path,
        output_srt_path=args.srt,
        skip_l1=args.skip_l1,
        skip_l2=args.skip_l2
    )

    print(f"\n提取完成，总耗时: {result['timing']['total_duration']:.1f}s")
    print(f"  L1: {result['timing']['l1_duration']:.1f}s")
    print(f"  L2: {result['timing']['l2_duration']:.1f}s")
    print(f"  L3: {result['timing']['l3_duration']:.1f}s")

    if result["is_non_vocal"]:
        print("  结果: 非口播视频（无文字内容）")
    else:
        print(f"  最终文稿长度: {len(result['final_script'])} 字符")

    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
        print(f"\n结果已保存: {args.output}")
    else:
        print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
