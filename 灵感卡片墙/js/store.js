/* ============================================
   store.js — localStorage 读写封装
   ============================================ */

const Store = (() => {

  const KEYS = {
    CARDS: 'inspiration_cards',
    CONFIG: 'inspiration_config',
  };

  const DEFAULT_CONFIG = {
    scrollSpeed: 35,
    cardOrder: [],
  };

  const SEED_CARDS = [
    {
      id: 'seed_001',
      title: '欢迎使用灵感卡片墙',
      content: '这里是你捕捉灵感的角落。每天冒出的想法、读到的好句子、突然的顿悟，都可以记在这里，让它们像传送带一样在眼前流动。',
      source: '👋 快速入门',
      category: '备忘',
      order: 0,
      width: 320,
      height: 200,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'seed_002',
      title: '怎么写一张好卡片',
      content: '标题要简短有力，正文用一两句话说清楚。别忘了填上来历——一本书、一个人、一次对话，让灵感有迹可循。',
      source: '📝 使用技巧',
      category: '备忘',
      order: 1,
      width: 280,
      height: 180,
      createdAt: '2026-01-01T00:00:01Z',
      updatedAt: '2026-01-01T00:00:01Z',
    },
    {
      id: 'seed_003',
      title: '简单是终极的复杂',
      content: 'Simplicity is the ultimate sophistication.',
      source: 'Leonardo da Vinci',
      category: '语录',
      order: 2,
      width: 260,
      height: 160,
      createdAt: '2026-01-01T00:00:02Z',
      updatedAt: '2026-01-01T00:00:02Z',
    },
    {
      id: 'seed_004',
      title: '写作即思考',
      content: '我不写出来就不知道自己在想什么。把模糊的感觉变成文字，灵感才真正属于你。',
      source: '个人感悟',
      category: '灵感',
      order: 3,
      width: 300,
      height: 190,
      createdAt: '2026-01-01T00:00:03Z',
      updatedAt: '2026-01-01T00:00:03Z',
    },
    {
      id: 'seed_005',
      title: '最好的老师是好奇心',
      content: 'The important thing is not to stop questioning. Curiosity has its own reason for existing.',
      source: 'Albert Einstein',
      category: '语录',
      order: 4,
      width: 240,
      height: 170,
      createdAt: '2026-01-01T00:00:04Z',
      updatedAt: '2026-01-01T00:00:04Z',
    },
    {
      id: 'seed_006',
      title: '试试分类筛选',
      content: '点击顶部的分类标签可以按灵感、语录、想法、备忘筛选卡片。搜索框支持关键词实时过滤，试试看。',
      source: '🔍 功能探索',
      category: '想法',
      order: 5,
      width: 340,
      height: 210,
      createdAt: '2026-01-01T00:00:05Z',
      updatedAt: '2026-01-01T00:00:05Z',
    },
  ];

  /**
   * 获取所有卡片
   */
  function getCards() {
    try {
      const raw = localStorage.getItem(KEYS.CARDS);
      if (!raw) {
        // 冷启动：首次使用返回引导卡片，并写入 localStorage
        const seeds = [...SEED_CARDS];
        saveCards(seeds);
        return seeds;
      }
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