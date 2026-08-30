import json
import os
import secrets
from datetime import datetime

import config


def load_cards():
    """读取数据文件，返回卡片列表；文件不存在则先创建空列表；老卡片补齐 likes 字段"""
    if not os.path.exists(config.DATA_FILE):
        save_cards([])
    with open(config.DATA_FILE, "r", encoding="utf-8") as f:
        cards = json.load(f)
    for card in cards:
        if "likes" not in card or not isinstance(card["likes"], int) or card["likes"] < 0:
            card["likes"] = 0
    return cards


def save_cards(cards):
    """把卡片列表写回数据文件"""
    os.makedirs(os.path.dirname(config.DATA_FILE), exist_ok=True)
    with open(config.DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(cards, f, ensure_ascii=False, indent=2)


def add_card(text):
    """新增一条卡片，排在最前，返回这张卡片"""
    card = {
        "id": secrets.token_hex(4),
        "text": text,
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "likes": 0,
    }
    cards = load_cards()
    cards.insert(0, card)
    save_cards(cards)
    return card


def delete_card(card_id):
    """按 id 删除卡片，删除成功返回 True，未找到返回 False"""
    cards = load_cards()
    for card in cards:
        if card["id"] == card_id:
            cards.remove(card)
            save_cards(cards)
            return True
    return False


def like_card(card_id):
    """按 id 给卡片点赞 +1，返回更新后的卡片；未找到返回 None"""
    cards = load_cards()
    for card in cards:
        if card["id"] == card_id:
            card["likes"] = int(card.get("likes") or 0) + 1
            save_cards(cards)
            return card
    return None


# ---------- 访客点赞去重记录 ----------

def _default_likes_map():
    """返回空的点赞记录表结构 {visitor_id: [card_id, ...]}"""
    return {}


def load_likes_map():
    """读取访客点赞记录；文件不存在则先创建空记录"""
    if not os.path.exists(config.LIKES_FILE):
        save_likes_map(_default_likes_map())
    with open(config.LIKES_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, dict):
        return _default_likes_map()
    # 结构规整化：值必须是 list[str]
    cleaned = {}
    for k, v in data.items():
        if isinstance(v, list):
            cleaned[k] = [str(x) for x in v if isinstance(x, str)]
    return cleaned


def save_likes_map(likes_map):
    """把访客点赞记录写回文件"""
    os.makedirs(os.path.dirname(config.LIKES_FILE), exist_ok=True)
    with open(config.LIKES_FILE, "w", encoding="utf-8") as f:
        json.dump(likes_map, f, ensure_ascii=False, indent=2)


def has_liked(visitor_id, card_id):
    """指定访客是否已经给某张卡片点过赞"""
    if not visitor_id or not card_id:
        return False
    m = load_likes_map()
    return card_id in m.get(visitor_id, [])


def list_liked(visitor_id):
    """返回某访客已点赞的 card_id 列表"""
    if not visitor_id:
        return []
    m = load_likes_map()
    return list(m.get(visitor_id, []))


def like_card_once(card_id, visitor_id):
    """
    按「访客 + 卡片」去重点赞；不支持取消。保留用于兼容：
      - 访客点过：返回 {"duplicate": True, "card": None, "likes": None}
      - 卡片不存在：返回 {"duplicate": False, "card": None, "likes": None}
      - 成功 +1 且记录去重：返回 {"duplicate": False, "card": <新卡对象>, "likes": <新点赞数>}
    """
    if not visitor_id or not card_id:
        return {"duplicate": False, "card": None, "likes": None}

    if has_liked(visitor_id, card_id):
        any_card = any(c["id"] == card_id for c in load_cards())
        if not any_card:
            return {"duplicate": False, "card": None, "likes": None}
        return {"duplicate": True, "card": None, "likes": None}

    card = like_card(card_id)
    if not card:
        return {"duplicate": False, "card": None, "likes": None}

    m = load_likes_map()
    if visitor_id not in m:
        m[visitor_id] = []
    if card_id not in m[visitor_id]:
        m[visitor_id].append(card_id)
    save_likes_map(m)

    return {"duplicate": False, "card": card, "likes": card.get("likes", 0)}


def _remove_like_record(m, visitor_id, card_id):
    """从去重表里抹掉一条点赞记录（返回是否有改动）"""
    lst = m.get(visitor_id)
    if lst is None:
        return False
    if card_id not in lst:
        return False
    lst.remove(card_id)
    return True


def unlike_card_once(card_id, visitor_id):
    """
    取消点赞：
      - 未点赞：返回 {"action": None, "card": None, "likes": None}（卡片不存在 / 本来就没点过都算）
      - 成功 -1 且移除去重：返回 {"action": "unliked", "card": <对象>, "likes": <新数>}
    """
    if not visitor_id or not card_id:
        return {"action": None, "card": None, "likes": None}

    if not has_liked(visitor_id, card_id):
        # 先判断卡片是否存在
        any_card = any(c["id"] == card_id for c in load_cards())
        if not any_card:
            return {"action": None, "card": None, "likes": None}
        # 卡片存在但没点过 → 无动作
        return {"action": None, "card": None, "likes": None}

    # -1
    cards = load_cards()
    target = None
    for c in cards:
        if c["id"] == card_id:
            target = c
            break
    if target is None:
        return {"action": None, "card": None, "likes": None}
    target["likes"] = max(0, int(target.get("likes") or 0) - 1)
    save_cards(cards)

    # 移除去重记录
    m = load_likes_map()
    _remove_like_record(m, visitor_id, card_id)
    save_likes_map(m)

    return {"action": "unliked", "card": target, "likes": target.get("likes", 0)}


def toggle_like_card(card_id, visitor_id):
    """
    切换点赞：未点赞→点赞+1；已点赞→取消点赞-1。
    返回 {"action": "liked"|"unliked"|None, "card": card|None, "likes": int|None}
    action=None 表示卡片不存在或无改动（不应发生）
    """
    if not visitor_id or not card_id:
        return {"action": None, "card": None, "likes": None}

    if has_liked(visitor_id, card_id):
        result = unlike_card_once(card_id, visitor_id)
        # 若本来就已点赞，上面的 unlike 一定能成功，action 必为 "unliked"
        return result

    result = like_card_once(card_id, visitor_id)
    if result["duplicate"]:
        # 理论上 has_liked 已排除 duplicate 分支，这里兜底：走取消
        fallback = unlike_card_once(card_id, visitor_id)
        if fallback["action"] == "unliked":
            return fallback
        return {"action": None, "card": None, "likes": None}
    if result["card"] is None:
        return {"action": None, "card": None, "likes": None}
    return {"action": "liked", "card": result["card"], "likes": result["likes"]}


def purge_card_from_likes(card_id):
    """删除卡片时，同步把所有访客的去重记录里这张卡清掉（避免文件越积越大）"""
    if not card_id:
        return
    m = load_likes_map()
    changed = False
    for vid in list(m.keys()):
        lst = m[vid]
        if card_id in lst:
            lst.remove(card_id)
            changed = True
    if changed:
        save_likes_map(m)
