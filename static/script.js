(function () {
    "use strict";

    var API = "/api/cards";
    var LIKED_API = "/api/me/liked";

    var wallEl = document.getElementById("wall");
    var stateEl = document.getElementById("state");
    var noticeEl = document.getElementById("notice");
    var formEl = document.getElementById("addForm");
    var inputEl = document.getElementById("textInput");
    var submitBtn = document.getElementById("submitBtn");

    var isLoading = false;
    // 当前访客已点赞的 card_id 集合（来自后端），前端只用来做样式（禁用/实心）
    var likedIdSet = {}; // id -> true

    /* ---------- Helpers ---------- */

    function clearNotice() {
        noticeEl.hidden = true;
        noticeEl.className = "notice";
        noticeEl.textContent = "";
    }

    function showNotice(type, text) {
        noticeEl.hidden = false;
        noticeEl.className = "notice notice-" + type;
        noticeEl.textContent = text;
        clearNoticeSoon(4200);
    }

    var noticeTimer = null;
    function clearNoticeSoon(ms) {
        if (noticeTimer) clearTimeout(noticeTimer);
        noticeTimer = setTimeout(function () {
            clearNotice();
            noticeTimer = null;
        }, ms);
    }

    function setState(type, html, textAlt) {
        stateEl.hidden = false;
        stateEl.className = "state" + (type ? " state-" + type : "");
        // 文字描述一律用 textContent 避免插入；type=offline 时用一段小提示
        stateEl.textContent = textAlt != null ? textAlt : "";
    }

    function clearState() {
        stateEl.hidden = true;
        stateEl.className = "state";
        stateEl.textContent = "";
    }

    function getErrorText(status, body) {
        // 优先返回后端给的中文错误
        if (body && typeof body.error === "string" && body.error.trim()) {
            return body.error;
        }
        if (status === 400) return "提交内容不合规";
        if (status === 404) return "找不到这条卡片";
        if (status >= 500) return "服务器出错了，请稍后再试";
        return "请求失败";
    }

    /* ---------- Rendering ---------- */

    function renderSkeleton() {
        wallEl.innerHTML = "";
        wallEl.classList.add("skeleton");
        for (var i = 0; i < 6; i++) {
            var c = document.createElement("div");
            c.className = "card";
            var t = document.createElement("p");
            t.className = "card-text";
            t.textContent = "\u00A0";
            c.appendChild(t);
            wallEl.appendChild(c);
        }
    }

    function renderCards(cards) {
        wallEl.classList.remove("skeleton");
        wallEl.innerHTML = "";

        if (!cards || cards.length === 0) {
            setState("", null, "墙上还空空的，说点什么吧。");
            return;
        }

        clearState();

        var frag = document.createDocumentFragment();
        for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            frag.appendChild(buildCardEl(card));
        }
        wallEl.appendChild(frag);
    }

    function buildCardEl(card) {
        var wrap = document.createElement("article");
        wrap.className = "card";
        wrap.dataset.id = card.id;

        var text = document.createElement("p");
        text.className = "card-text";
        text.textContent = card.text;

        var foot = document.createElement("div");
        foot.className = "card-foot";

        var left = document.createElement("div");
        left.className = "card-foot-left";

        var liked = !!likedIdSet[card.id];

        var like = document.createElement("button");
        like.type = "button";
        like.className = "card-like" + (liked ? " is-liked" : "");
        like.dataset.action = "like";
        like.dataset.id = card.id;
        if (liked) like.title = "再次点击取消点赞";
        else like.title = "点赞";

        var likeIcon = document.createElement("i");
        likeIcon.className = "card-like-icon";
        likeIcon.textContent = liked ? "\u2665" : "\u2661"; // ♥ 实心 / ♡ 空心

        var likeCount = document.createElement("span");
        likeCount.className = "card-like-count";
        likeCount.textContent = String(Number(card.likes) || 0);

        like.appendChild(likeIcon);
        like.appendChild(likeCount);

        var time = document.createElement("span");
        time.className = "card-time";
        time.textContent = card.created_at || "";

        left.appendChild(like);
        left.appendChild(time);

        var del = document.createElement("button");
        del.type = "button";
        del.className = "btn-ghost card-delete";
        del.dataset.action = "delete";
        del.dataset.id = card.id;
        del.textContent = "删除";

        foot.appendChild(left);
        foot.appendChild(del);

        wrap.appendChild(text);
        wrap.appendChild(foot);

        return wrap;
    }

    function setBusy(busy) {
        isLoading = busy;
        submitBtn.disabled = busy;
        var label = submitBtn.querySelector(".btn-label");
        if (label) {
            label.textContent = busy ? "投递中…" : "投递";
        }
    }

    function setLikedIdsFromList(list) {
        likedIdSet = {};
        if (Array.isArray(list)) {
            for (var i = 0; i < list.length; i++) {
                if (typeof list[i] === "string") likedIdSet[list[i]] = true;
            }
        }
    }

    function fetchLikedIds() {
        // 出错时不阻断卡片渲染，给个空集合即可
        return fetch(LIKED_API, {
            method: "GET",
            credentials: "same-origin", // 带上 cookie，这样 session 才生效
            headers: { "Accept": "application/json" }
        }).then(function (res) {
            if (!res.ok) return null;
            return res.json().catch(function () { return null; });
        }).then(function (body) {
            if (body && Array.isArray(body.liked_ids)) {
                setLikedIdsFromList(body.liked_ids);
            }
            return null;
        }).catch(function () {
            // 服务器没启动等：忽略
            return null;
        });
    }

    /* ---------- Data loading ---------- */

    function loadCards() {
        clearNotice();
        renderSkeleton();

        // 并行拉去重列表 + 卡片列表，保证能把「已点赞」按钮标对
        var cardsP = fetch(API, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (res) {
            if (!res.ok) {
                return res.json().catch(function () { return {}; }).then(function (body) {
                    throw { status: res.status, body: body };
                });
            }
            return res.json().catch(function () { return []; });
        });

        Promise.all([cardsP, fetchLikedIds()]).then(function (pair) {
            var cards = pair[0];
            if (!Array.isArray(cards)) cards = [];
            renderCards(cards);
        }).catch(function (err) {
            wallEl.classList.remove("skeleton");
            wallEl.innerHTML = "";
            if (err && (err.status == null || err.status >= 500)) {
                setState("offline", null, "连不上服务器，检查一下后端是否启动了。");
                showNotice("error", "连不上服务器，检查一下后端是否启动了。");
            } else {
                setState("", null, "加载失败，刷新一下试试。");
                showNotice("error", getErrorText(err && err.status ? err.status : 0, err && err.body));
            }
        });
    }

    /* ---------- Create ---------- */

    function submitAdd(e) {
        if (isLoading) return;
        if (e) e.preventDefault();
        clearNotice();

        var text = inputEl.value;
        if (!text || !text.trim()) {
            showNotice("warn", "内容不能为空");
            inputEl.focus();
            return;
        }
        if (text.length > 200) {
            showNotice("warn", "最多 200 个字哦");
            return;
        }

        setBusy(true);

        fetch(API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({ text: text })
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (body) {
                if (!res.ok) throw { status: res.status, body: body };
                return body;
            });
        }).then(function () {
            inputEl.value = "";
            // 不直接用后端返回插入，而是重新从后端拉一遍，保证数据来自后端
            loadCards();
            showNotice("success", "投递成功");
        }).catch(function (err) {
            showNotice("error", getErrorText(err && err.status ? err.status : 0, err && err.body));
        }).then(function () {
            setBusy(false);
            inputEl.focus();
        });
    }

    /* ---------- Delete ---------- */

    function deleteCard(id) {
        if (isLoading || !id) return;
        clearNotice();
        setBusy(true);

        fetch(API + "/" + encodeURIComponent(id), {
            method: "DELETE",
            headers: { "Accept": "application/json" }
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (body) {
                if (!res.ok) throw { status: res.status, body: body };
                return body;
            });
        }).then(function () {
            loadCards();
            showNotice("success", "已删除");
        }).catch(function (err) {
            showNotice("error", getErrorText(err && err.status ? err.status : 0, err && err.body));
        }).then(function () {
            setBusy(false);
        });
    }

    /* ---------- Like ---------- */

    function likeCard(id) {
        if (isLoading || !id) return;
        clearNotice();
        setBusy(true);

        fetch(API + "/" + encodeURIComponent(id) + "/like", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (body) {
                if (!res.ok) throw { status: res.status, body: body };
                return body;
            });
        }).then(function (body) {
            if (body && Array.isArray(body.liked_ids)) {
                setLikedIdsFromList(body.liked_ids);
            }
            loadCards();
            var action = body && body.action;
            if (action === "unliked") showNotice("success", "已取消点赞");
            else showNotice("success", "+1");
        }).catch(function (err) {
            var msg = getErrorText(err && err.status ? err.status : 0, err && err.body);
            showNotice("error", msg);
        }).then(function () {
            setBusy(false);
        });
    }

    /* ---------- Event delegation (点击卡片上的按钮) ---------- */

    wallEl.addEventListener("click", function (e) {
        var btn = e.target && e.target.closest ? e.target.closest("button[data-action][data-id]") : null;
        if (!btn) return;
        var action = btn.getAttribute("data-action");
        var id = btn.getAttribute("data-id");
        if (action === "like") likeCard(id);
        else if (action === "delete") deleteCard(id);
    });

    /* ---------- Init ---------- */

    formEl.addEventListener("submit", submitAdd);
    // 回车=提交；需要换行（textarea 需求不在范围内，input 用单行）
    // 这里保持默认行为

    loadCards();
})();
