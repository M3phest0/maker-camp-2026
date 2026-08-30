"""真实调用大语言模型，把日常通知解析为事项数据。

读取方式（优先级从高到低）：
1. 系统环境变量 LLM_API_KEY / LLM_BASE_URL / LLM_MODEL
2. 项目根目录下的 .env 文件（.gitignore 已忽略，不会提交）

Key 只在本地填写，无需、也不应发送到对话中。

本模块不接入任何网页按钮，使用方式：
    python -m ai "【考试通知】期中考试时间为11月19日晚上6点至8点，地点在教一1102。"
    python -m ai --file notice.txt
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent


class AIUnconfiguredError(RuntimeError):
    """还没有在 .env 或环境变量中填写 Key。"""


class AIRequestError(RuntimeError):
    """调用大模型服务失败（网络、鉴权、限流等）。"""


class ActionResult:
    """一次 AI 解析的结果。"""

    def __init__(self, *, draft: dict[str, object], raw: str) -> None:
        self.draft = draft  # 符合 EventDraft 的字段字典
        self.raw = raw      # 模型返回的原始文本


def load_local_env(dotenv_path: Path | None = None) -> None:
    """读取项目根目录 .env（若存在），不覆盖已设置的环境变量。"""
    path = dotenv_path or BASE_DIR / ".env"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and os.environ.get(key) is None:
            os.environ[key] = value


def client_config() -> dict[str, str]:
    """读取并返回 LLM 配置；未填写 Key 时抛出明确的中文提示。"""
    api_key = os.getenv("LLM_API_KEY") or os.getenv("OPENAI_API_KEY")
    base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.getenv("LLM_MODEL", "gpt-4o-mini")
    # 深思考/长输出模型生成的耗时可能远超默认值，允许通过 LLM_TIMEOUT 调整
    timeout = int(os.getenv("LLM_TIMEOUT", "120"))
    if not api_key:
        raise AIUnconfiguredError(
            "尚未配置 AI Key。请在项目根目录复制 .env.example 为 .env，"
            "并填写 LLM_API_KEY（以及需要时的 LLM_BASE_URL、LLM_MODEL）。"
        )
    return {"api_key": api_key, "base_url": base_url, "model": model, "timeout": timeout}


def _system_prompt(today: str) -> str:
    return (
        "你是一个校园事项解析助手。用户会粘贴一段日常通知（可能是考试、会议、活动通知等）。"
        f"今天是{today}。请从中提取事项，严格只输出一个 JSON 对象，不要输出任何其他文字或 Markdown。\n"
        "JSON 字段如下：\n"
        '{"title": "事项标题(必填)", "start_time": "开始的ISO8601本地时间或null", '
        '"end_time": "结束的ISO8601本地时间或null", "location": "地点或null", '
        '"description": "备注或null", "priority": "high|medium|low", "all_day": false}\n'
        "要求：\n"
        "1. title 用简洁的中文概括，例如『期中考试』。\n"
        "2. 相对时间（如『明天晚上』『下周三下午』）依据今天日期换算为具体时间，格式 YYYY-MM-DDTHH:MM:SS。\n"
        "3. 通知里没提到的字段填 null，不要臆造。\n"
        "4. 若正文与事项无关或信息太少无法成项，输出 {\"title\": null}。"
    )


def _chat_completions(config: dict[str, str], messages: list[dict[str, str]], timeout: int | None = None) -> str:
    """调用 /chat/completions，返回助手文本。真实请求大模型，不使用固定答案。"""
    url = f"{config['base_url']}/chat/completions"
    read_timeout = timeout if timeout is not None else config.get("timeout", 120)
    body = json.dumps(
        {"model": config["model"], "messages": messages, "temperature": 0.2},
        ensure_ascii=False,
    ).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {config['api_key']}",
        },
        method="POST",
    )
    try:
        # 连接期间与读取期间都套用同一超时（socket 超时，覆盖分块读取的生成时长）
        with urllib.request.urlopen(request, timeout=read_timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise AIRequestError(f"大模型服务返回 HTTP {exc.code}：{detail[:200]}") from exc
    except urllib.error.URLError as exc:
        raise AIRequestError(f"无法连接大模型服务：{exc.reason}") from exc
    except TimeoutError as exc:
        raise AIRequestError(
            f"请求大模型超时（{read_timeout} 秒未完成），"
            "可调整 .env 中的 LLM_TIMEOUT 调大后重试。"
        ) from exc
    return payload["choices"][0]["message"]["content"]


def _coerce_draft(raw: str) -> dict[str, object]:
    """从模型输出中提取 JSON 字典，并做基础清洗。"""
    text = raw.strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:]
        text = text.strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end < start:
        raise AIRequestError("模型输出格式不正确，未包含 JSON。")
    try:
        draft = json.loads(text[start : end + 1])
    except json.JSONDecodeError as exc:
        raise AIRequestError(f"模型输出不是有效的 JSON：{exc.msg}") from exc
    if not isinstance(draft, dict):
        raise AIRequestError("模型输出不是 JSON 对象。")
    return draft


def parse_notice(notice_text: str) -> ActionResult:
    """把通知文本交给真实大模型解析，返回可供 EventDraft 校验的字段字典。"""
    text = (notice_text or "").strip()
    if not text:
        raise AIRequestError("通知内容为空。")

    load_local_env()
    config = client_config()
    messages = [
        {"role": "system", "content": _system_prompt(date.today().isoformat())},
        {"role": "user", "content": text},
    ]
    raw = _chat_completions(config, messages)
    draft = _coerce_draft(raw)
    return ActionResult(draft=draft, raw=raw)


if __name__ == "__main__":
    args = sys.argv[1:]
    notice = ""
    if args and args[0] == "--file" and len(args) > 1:
        notice = Path(args[1]).read_text(encoding="utf-8")
    elif args:
        notice = args[0]
    else:
        print("用法：python -m ai <通知文本> 或 python -m ai --file notice.txt")
        sys.exit(1)

    try:
        result = parse_notice(notice)
    except (AIUnconfiguredError, AIRequestError) as exc:
        print(f"解析失败：{exc}", file=sys.stderr)
        sys.exit(2)
    print(json.dumps(result.draft, ensure_ascii=False, indent=2))