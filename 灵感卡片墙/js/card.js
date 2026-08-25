/* ============================================
   card.js — 卡片 CRUD 逻辑
   ============================================ */

const CardManager = (() => {

  /**
   * 创建卡片
   */
  function createCard(data) {
    const cards = Store.getCards();
    const config = Store.getConfig();

    const now = new Date().toISOString();
    const card = {
      id: Utils.generateId(),
      title: data.title || '',
      content: data.content || '',
      source: data.source || '',
      category: data.category || '灵感',
      gradient: data.gradient || { ...config.defaultGradient },
      order: cards.length,
      createdAt: now,
      updatedAt: now,
    };

    cards.push(card);
    const ok = Store.saveCards(cards);
    if (!ok) {
      alert('存储空间不足，请导出数据后清理旧卡片');
      return null;
    }
    return card;
  }

  /**
   * 更新卡片
   */
  function updateCard(id, data) {
    const cards = Store.getCards();
    const idx = cards.findIndex(c => c.id === id);
    if (idx === -1) return null;

    cards[idx] = {
      ...cards[idx],
      title: data.title ?? cards[idx].title,
      content: data.content ?? cards[idx].content,
      source: data.source ?? cards[idx].source,
      category: data.category ?? cards[idx].category,
      gradient: data.gradient ?? cards[idx].gradient,
      updatedAt: new Date().toISOString(),
    };

    const ok = Store.saveCards(cards);
    if (!ok) {
      alert('存储空间不足');
      return null;
    }
    return cards[idx];
  }

  /**
   * 删除卡片
   */
  function deleteCard(id) {
    const cards = Store.getCards();
    const filtered = cards.filter(c => c.id !== id);
    if (filtered.length === cards.length) return false;

    // 重新排序
    filtered.forEach((c, i) => { c.order = i; });
    return Store.saveCards(filtered);
  }

  /**
   * 根据 ID 获取卡片
   */
  function getCardById(id) {
    return Store.getCards().find(c => c.id === id) || null;
  }

  /**
   * 获取所有卡片（按 order 排序）
   */
  function getAllCards() {
    const cards = Store.getCards();
    return cards.sort((a, b) => a.order - b.order);
  }

  /**
   * 更新卡片顺序
   */
  function updateOrder(orderedIds) {
    const cards = Store.getCards();
    const map = new Map(cards.map(c => [c.id, c]));
    const reordered = [];
    orderedIds.forEach((id, i) => {
      const card = map.get(id);
      if (card) {
        card.order = i;
        reordered.push(card);
      }
    });
    return Store.saveCards(reordered);
  }

  /**
   * 获取卡片渐变 CSS 值
   */
  function getCardBackground(card) {
    const g = card.gradient;
    if (!g) return '';
    if (g.type === 'solid') {
      return g.color1 || '#181715';
    }
    return `linear-gradient(${g.angle || 135}deg, ${g.color1 || '#181715'}, ${g.color2 || '#252320'})`;
  }

  return { createCard, updateCard, deleteCard, getCardById, getAllCards, updateOrder, getCardBackground };

})();