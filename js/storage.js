/* ============================================
   DokiDoki 记账 — 数据层 (storage.js)
   localStorage 封装：支出 CRUD、预算存取、统计查询
   ============================================ */

const STORAGE_KEYS = {
  expenses: 'dokidoki_expenses',
  budgets: 'dokidoki_budgets',
  lastCategory: 'dokidoki_last_category',
  theme: 'dokidoki_theme',
};

// 7 个预设分类
const CATEGORIES = [
  { id: '餐饮', emoji: '🍔', color: '#FF6B6B' },
  { id: '购物', emoji: '🛍️', color: '#FFA94D' },
  { id: '交通', emoji: '🚌', color: '#4ECDC4' },
  { id: '娱乐', emoji: '🎮', color: '#A29BFE' },
  { id: '学习', emoji: '📚', color: '#74B9FF' },
  { id: '日用', emoji: '🧴', color: '#55E6C1' },
  { id: '其他', emoji: '📦', color: '#B2BEC3' },
];

// ========== 工具函数 ==========

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function getNow() {
  return new Date().toISOString().slice(0, 10);
}

function getMonthKey(dateStr) {
  // "2026-08-10" → "2026-08"
  return dateStr.slice(0, 7);
}

// ========== 支出 CRUD ==========

function loadExpenses() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.expenses)) || [];
  } catch {
    return [];
  }
}

function saveExpenses(expenses) {
  localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
}

function addExpense(amount, category, date, note) {
  const expenses = loadExpenses();
  const record = {
    id: generateId(),
    amount: Math.round(amount * 100) / 100, // 保留两位小数
    category,
    date: date || getNow(),
    note: note || '',
    createdAt: Date.now(),
  };
  expenses.push(record);
  saveExpenses(expenses);

  // 记住最后使用的分类
  localStorage.setItem(STORAGE_KEYS.lastCategory, category);

  return record;
}

function deleteExpense(id) {
  const expenses = loadExpenses();
  const filtered = expenses.filter(e => e.id !== id);
  if (filtered.length === expenses.length) return false;
  saveExpenses(filtered);
  return true;
}

// ========== 查询 ==========

function getExpensesByMonth(month) {
  // month: "2026-08"
  return loadExpenses()
    .filter(e => getMonthKey(e.date) === month)
    .sort((a, b) => b.createdAt - a.createdAt);
}

function getExpensesByMonthAndCategory(month, category) {
  const list = getExpensesByMonth(month);
  if (category && category !== 'all') {
    return list.filter(e => e.category === category);
  }
  return list;
}

// ========== 统计 ==========

function getCategoryStats(month) {
  const expenses = getExpensesByMonth(month);
  const stats = {};
  CATEGORIES.forEach(c => { stats[c.id] = 0; });
  expenses.forEach(e => {
    stats[e.category] = (stats[e.category] || 0) + e.amount;
  });
  // 转为两位小数
  Object.keys(stats).forEach(k => {
    stats[k] = Math.round(stats[k] * 100) / 100;
  });
  return stats;
}

function getTotalByMonth(month) {
  const expenses = getExpensesByMonth(month);
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  return Math.round(total * 100) / 100;
}

// ========== 预算 ==========

function loadBudgets() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.budgets)) || {};
  } catch {
    return {};
  }
}

function saveBudgets(budgets) {
  localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
}

function getBudget(month) {
  const budgets = loadBudgets();
  return budgets[month] || null;
}

function saveBudget(month, total, categories) {
  const budgets = loadBudgets();
  budgets[month] = {
    total: Math.round(total * 100) / 100,
    categories: categories || {},
  };
  saveBudgets(budgets);
}

// ========== 偏好设置 ==========

function getLastCategory() {
  return localStorage.getItem(STORAGE_KEYS.lastCategory) || null;
}

function getTheme() {
  return localStorage.getItem(STORAGE_KEYS.theme) || 'dark';
}

function setTheme(theme) {
  localStorage.setItem(STORAGE_KEYS.theme, theme);
}

// ========== 分组（用于账单列表） ==========

function groupExpensesByDate(expenses) {
  const groups = {};
  expenses.forEach(e => {
    if (!groups[e.date]) {
      groups[e.date] = [];
    }
    groups[e.date].push(e);
  });
  // 按日期倒序
  const sortedDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
  return sortedDates.map(date => ({
    date,
    expenses: groups[date],
    total: groups[date].reduce((sum, e) => sum + e.amount, 0),
  }));
}