/* ============================================
   search.js — 搜索过滤 + 关键词高亮
   ============================================ */

const SearchManager = (() => {

  /**
   * 过滤卡片
   * @param {Array} cards - 卡片数组
   * @param {string} keyword - 搜索关键词
   * @param {string} category - 分类筛选（"all" 表示全部）
   * @returns {Array} 过滤后的卡片
   */
  function filterCards(cards, keyword, category) {
    let result = [...cards];

    // 分类筛选
    if (category && category !== 'all') {
      result = result.filter(c => c.category === category);
    }

    // 关键词搜索
    if (keyword && keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      result = result.filter(c =>
        (c.title && c.title.toLowerCase().includes(kw)) ||
        (c.content && c.content.toLowerCase().includes(kw)) ||
        (c.source && c.source.toLowerCase().includes(kw))
      );
    }

    return result;
  }

  /**
   * 高亮文本中的关键词
   * @param {string} text - 原始文本
   * @param {string} keyword - 搜索关键词
   * @returns {string} 带 <mark> 标签的 HTML
   */
  function highlightText(text, keyword) {
    if (!keyword || !keyword.trim() || !text) return Utils.escapeHtml(text);
    const escaped = Utils.escapeHtml(text);
    const escapedKw = Utils.escapeHtml(keyword.trim());
    const regex = new RegExp(`(${escapedKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return escaped.replace(regex, '<mark>$1</mark>');
  }

  return { filterCards, highlightText };

})();