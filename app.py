from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from flask import Flask, jsonify, render_template, request
from pydantic import ValidationError

from ai import AIRequestError, AIUnconfiguredError, parse_notice
from models import EventDraft
from storage import append_event, delete_event, load_events, set_event_completed, update_event
from timeline import build_timeline


BASE_DIR = Path(__file__).resolve().parent
LOCAL_TZ = ZoneInfo("Asia/Shanghai")


def create_app(data_path: Path | None = None) -> Flask:
    app = Flask(__name__)
    app.config["DATA_PATH"] = data_path or BASE_DIR / "data" / "events.json"

    @app.get("/")
    def index():
        return render_template("index.html", edition="manual")

    @app.get("/events")
    def list_events_route():
        try:
            events = load_events(Path(app.config["DATA_PATH"]))
        except RuntimeError:
            return error_response("storage_error", "事件记录暂时无法读取。", 500)
        return jsonify({"ok": True, "events": events, "timeline": build_timeline(events)})

    @app.post("/events")
    def create_event_route():
        try:
            event = EventDraft.model_validate(request.get_json(silent=True) or {})
            record = append_event(event, Path(app.config["DATA_PATH"]))
        except ValidationError as exc:
            return error_response("validation_error", readable_validation_error(exc), 422)
        except RuntimeError:
            return error_response("storage_error", "事件暂时无法保存。", 500)
        return jsonify({"ok": True, "event": record}), 201

    @app.post("/events/ai")
    def create_event_from_notice_route():
        payload = request.get_json(silent=True) or {}
        notice = str(payload.get("notice") or "").strip()
        if not notice:
            return error_response("empty_notice", "通知内容为空。", 400)
        try:
            result = parse_notice(notice)
            draft = result.draft
        except (AIUnconfiguredError, AIRequestError) as exc:
            return error_response("ai_error", str(exc), 502)
        if not draft.get("title"):
            return error_response("ai_no_title", "AI 未能从通知中识别出有效事项，请检查通知内容后重试。", 422)
        # 模型返回的是本地时间（无时区），统一换算为 UTC 存储，保证与手动填写的时间口径一致
        for field in ("start_time", "end_time"):
            if isinstance(draft.get(field), str) and draft[field]:
                draft[field] = _local_naive_to_utc_iso(draft[field])
        try:
            event = EventDraft.model_validate(draft)
            record = append_event(event, Path(app.config["DATA_PATH"]))
        except ValidationError as exc:
            return error_response("validation_error", readable_validation_error(exc), 422)
        except RuntimeError:
            return error_response("storage_error", "事件暂时无法保存。", 500)
        return jsonify({"ok": True, "event": record}), 201

    @app.put("/events/<event_id>")
    def update_event_route(event_id: str):
        try:
            event = EventDraft.model_validate(request.get_json(silent=True) or {})
            record = update_event(event_id, event, Path(app.config["DATA_PATH"]))
        except ValidationError as exc:
            return error_response("validation_error", readable_validation_error(exc), 422)
        except KeyError:
            return error_response("not_found", "没有找到这个事项。", 404)
        except RuntimeError:
            return error_response("storage_error", "事件暂时无法更新。", 500)
        return jsonify({"ok": True, "event": record})

    @app.post("/events/<event_id>/completion")
    def complete_event_route(event_id: str):
        payload = request.get_json(silent=True) or {}
        if not isinstance(payload.get("completed"), bool):
            return error_response("invalid_completion", "completed 必须是布尔值。", 400)
        try:
            record = set_event_completed(event_id, payload["completed"], Path(app.config["DATA_PATH"]))
        except KeyError:
            return error_response("not_found", "没有找到这个事项。", 404)
        except RuntimeError:
            return error_response("storage_error", "事项状态暂时无法更新。", 500)
        return jsonify({"ok": True, "event": record})

    @app.delete("/events/<event_id>")
    def delete_event_route(event_id: str):
        try:
            deleted = delete_event(event_id, Path(app.config["DATA_PATH"]))
        except KeyError:
            return error_response("not_found", "没有找到这个事项。", 404)
        except RuntimeError:
            return error_response("storage_error", "事项暂时无法删除。", 500)
        return jsonify({"ok": True, "event": deleted})

    @app.get("/health")
    def health_route():
        return jsonify({"ok": True, "edition": "manual"})

    return app


def readable_validation_error(exc: ValidationError) -> str:
    field_names = {
        "title": "标题",
        "start_time": "开始时间",
        "end_time": "结束时间",
        "location": "地点",
        "description": "备注",
        "priority": "优先级",
    }
    messages = []
    for error in exc.errors(include_url=False):
        location = error.get("loc", [])
        field = field_names.get(str(location[-1]), "事项") if location else "事项"
        messages.append(f"{field}：{error.get('msg', '格式不正确')}")
    return "；".join(messages[:3]) or "事项格式不正确。"


def _local_naive_to_utc_iso(value: str) -> str:
    """把无时区的本地时间字符串换算为 UTC ISO 字符串；无法解析时原样返回。"""
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return value
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=LOCAL_TZ)
    return parsed.astimezone(timezone.utc).isoformat()


def error_response(code: str, message: str, status_code: int):
    return jsonify({"ok": False, "error": {"code": code, "message": message}}), status_code


app = create_app()


if __name__ == "__main__":
    app.run(
        host=os.getenv("FLASK_HOST", "127.0.0.1"),
        port=int(os.getenv("FLASK_PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "true").lower() == "true",
    )
