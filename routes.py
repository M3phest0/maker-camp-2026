from flask import jsonify, render_template, request, session

import config
import db
import secrets


def _ensure_visitor_id():
    """从 session 取访客 id；第一次访问时生成一个并存入 cookie（Flask session 加密存储）"""
    vid = session.get("visitor_id")
    if not vid or not isinstance(vid, str) or len(vid) < 8:
        vid = secrets.token_hex(8)
        session["visitor_id"] = vid
    # Flask session 写入需修改可变对象后 mark modified；直接赋值会自动写回
    session.permanent = True
    return vid


def register_routes(app):
    # 用 config 里的 SECRET_KEY 确保 session 可用（app.py 里已设置，这里兜底再设一次）
    if not app.secret_key and hasattr(config, "SECRET_KEY"):
        app.secret_key = config.SECRET_KEY

    @app.route("/")
    def index():
        # 首次打开页面就分配访客 id，前端马上能拿到去重状态
        _ensure_visitor_id()
        return render_template("index.html")

    @app.route("/api/me/liked")
    def me_liked():
        vid = _ensure_visitor_id()
        return jsonify({"visitor_id": vid, "liked_ids": db.list_liked(vid)})

    @app.route("/api/cards")
    def get_cards():
        _ensure_visitor_id()
        return jsonify(db.load_cards())

    @app.route("/api/cards", methods=["POST"])
    def add_card():
        data = request.get_json()
        text = data.get("text", "") if data else ""
        if not text.strip():
            return jsonify({"error": "内容不能为空"}), 400
        card = db.add_card(text)
        print(f"[新增卡片] {card}", flush=True)
        return jsonify(card), 201

    @app.route("/api/cards/<card_id>", methods=["DELETE"])
    def delete_card(card_id):
        if not db.delete_card(card_id):
            return jsonify({"error": "没有这条卡片"}), 404
        db.purge_card_from_likes(card_id)
        print(f"[删除卡片] {card_id}", flush=True)
        return jsonify({"ok": True})

    @app.route("/api/cards/<card_id>/like", methods=["POST"])
    def like_card(card_id):
        vid = _ensure_visitor_id()
        result = db.toggle_like_card(card_id, vid)
        if result["action"] is None or not result["card"]:
            return jsonify({"error": "没有这条卡片"}), 404
        action = result["action"]   # "liked" or "unliked"
        card = result["card"]
        if action == "liked":
            print(f"[点赞卡片] {card_id} by {vid} -> {card.get('likes')}", flush=True)
        else:
            print(f"[取消点赞] {card_id} by {vid} -> {card.get('likes')}", flush=True)
        return jsonify({
            "ok": True,
            "action": action,
            "likes": card.get("likes", 0),
            "card": card,
            "liked_ids": db.list_liked(vid),
        })
