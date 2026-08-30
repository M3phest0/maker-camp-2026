"""直接运行：让 AI 读取项目 README 中的考试通知，解析并显示事项信息。

用法（需先在 .env 填好 LLM_API_KEY）：
    python run_notice.py
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from ai import AIRequestError, AIUnconfiguredError, parse_notice

ROOT = Path(__file__).resolve().parent
README_PATH = ROOT / "README.md"

# 结果展示顺序与文案：只关心用户关心的五个字段
RESULT_FIELDS = [
    ("title", "标题"),
    ("start_time", "开始时间"),
    ("end_time", "结束时间"),
    ("location", "地点"),
    ("description", "备注"),
]


def extract_notice(readme_text: str) -> str:
    """从 README 中提取第一段 ```txt 代码块作为通知文本。"""
    match = re.search(r"```txt\n(.*?)\n```", readme_text, re.DOTALL)
    if not match:
        raise SystemExit("README 中未找到 ```txt 通知代码块。")
    return match.group(1).strip()


def main() -> None:
    if not README_PATH.exists():
        raise SystemExit(f"找不到 README 文件：{README_PATH}")
    notice = extract_notice(README_PATH.read_text(encoding="utf-8"))
    print("--- 通知原文 ---")
    print(notice)
    print("--- AI 解析结果 ---")

    result = parse_notice(notice)
    draft = result.draft
    for key, label in RESULT_FIELDS:
        print(f"{label}：{draft.get(key, '') if draft.get(key) is not None else '（未提供）'}")


if __name__ == "__main__":
    try:
        main()
    except (AIUnconfiguredError, AIRequestError) as exc:
        print(f"解析失败：{exc}", file=sys.stderr)
        sys.exit(1)