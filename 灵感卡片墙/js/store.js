/* ============================================
   store.js — localStorage 读写封装
   ============================================ */

const Store = (() => {

  const KEYS = {
    CARDS: 'inspiration_cards',
    CONFIG: 'inspiration_config',
  };

  const DEFAULT_CONFIG = {
    defaultGradient: {
      type: 'gradient',
      color1: '#181715',
      color2: '#252320',
      angle: 135,
    },
    scrollSpeed: 35,
    cardOrder: [],
  };

  /**
   * 获取所有卡片
   */
  function getCards() {
    try {
      const raw = localStorage.getItem(KEYS.CARDS);
      if (!raw) return [];
      const cards = JSON.parse(raw);
      if (!Array.isArray(cards)) return [];
      return cards;
    } catch (e) {
      console.warn('读取卡片数据失败:', e);
      return [];
    }
  }

  /**
   * 保存所有卡片
   */
  function saveCards(cards) {
    try {
      localStorage.setItem(KEYS.CARDS, JSON.stringify(cards));
      return true;
    } catch (e) {
      console.error('保存卡片数据失败（可能存储空间不足）:', e);
      return false;
    }
  }

  /**
   * 获取全局配置
   */
  function getConfig() {
    try {
      const raw = localStorage.getItem(KEYS.CONFIG);
      if (!raw) return { ...DEFAULT_CONFIG };
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch (e) {
      console.warn('读取配置失败:', e);
      return { ...DEFAULT_CONFIG };
    }
  }

  /**
   * 保存全局配置
   */
  function saveConfig(config) {
    try {
      localStorage.setItem(KEYS.CONFIG, JSON.stringify(config));
      return true;
    } catch (e) {
      console.error('保存配置失败:', e);
      return false;
    }
  }

  /**
   * 获取默认配置
   */
  function getDefaultConfig() {
    return { ...DEFAULT_CONFIG };
  }

  return { getCards, saveCards, getConfig, saveConfig, getDefaultConfig };

})();