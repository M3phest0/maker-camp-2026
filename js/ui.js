/* ============================================
   DokiDoki 记账 — UI 渲染 (ui.js)
   仪表盘 / 记账 / 账单 / 弹窗 / Toast 的 DOM 渲染
   ============================================ */

// 当前选中月份
let currentMonth = getMonthKey(getNow());

// ========== 仪表盘渲染 ==========

function renderDashboard() {
  const month = currentMonth;
  const total = getTotalByMonth(month);
  const budget = getBudget(month);
  const stats = getCategoryStats(month);

  // 总支出
  document.getElementById('dashboard-total').textContent =
    '¥' + total.toFixed(2);

  // 预算进度条
  renderBudgetBar(total, budget);

  // 饼图
  updatePieChart(month);

  // 分类预算卡片
  renderCategoryBudgets(stats, budget);
}

function renderBudgetBar(spent, budget) {
  const fill = document.getElementById('budget-bar-fill');
  const ratioEl = document.getElementById('budget-ratio');
  const spentEl = document.getElementById('budget-spent');
  const totalEl = document.getElementById('budget-total');

  if (!budget || budget.total <= 0) {
    // 无预算
    fill.style.width = '0%';
    fill.className = 'budget-bar-fill';
    ratioEl.textContent = '未设预算';
    spentEl.textContent = '已花 ¥' + spent.toFixed(0);
    totalEl.textContent = '点击设置 →';
    return;
  }

  const ratio = Math.min(spent / budget.total, 1);
  const percent = Math.round(ratio * 100);

  fill.style.width = ratio * 100 + '%';
  ratioEl.textContent = percent + '%';
  spentEl.textContent = '已花 ¥' + spent.toFixed(0);
  totalEl.textContent = '预算 ¥' + budget.total.toFixed(0);

  // 颜色：绿 → 黄 → 红
  fill.className = 'budget-bar-fill';
  if (percent >= 100) {
    fill.classList.add('danger');
  } else if (percent >= 75) {
    fill.classList.add('warning');
  }
}

function renderCategoryBudgets(stats, budget) {
  const list = document.getElementById('category-budget-list');
  const empty = document.getElementById('category-budget-empty');

  if (!budget || !budget.categories) {
    list.innerHTML = '';
    empty.classList.add('visible');
    return;
  }

  const hasAny = Object.values(budget.categories).some(v => v > 0);
  if (!hasAny) {
    list.innerHTML = '';
    empty.classList.add('visible');
    return;
  }

  empty.classList.remove('visible');

  list.innerHTML = CATEGORIES
    .filter(c => budget.categories[c.id] > 0)
    .map(c => {
      const spent = stats[c.id] || 0;
      const limit = budget.categories[c.id];
      const ratio = Math.min(spent / limit, 1);
      const over = spent > limit;
      const overClass = over ? ' over' : '';

      return `
        <div class="category-budget-item">
          <span class="cat-icon">${c.emoji}</span>
          <span class="cat-name">${c.id}</span>
          <div class="cat-bar-track">
            <div class="cat-bar-fill${overClass}"
                 style="width:${ratio * 100}%;background:${c.color}">
            </div>
          </div>
          <span class="cat-amount">
            ¥${spent.toFixed(0)} /
            <span class="${over ? 'over-text' : ''}">¥${limit.toFixed(0)}</span>
          </span>
        </div>
      `;
    })
    .join('');
}

// ========== 记账 Tab 渲染 ==========

function initAddTab() {
  // 渲染分类按钮
  const grid = document.getElementById('category-grid');
  const lastCat = getLastCategory();

  grid.innerHTML = CATEGORIES.map(c => `
    <button class="category-btn${c.id === lastCat ? ' last-used' : ''}"
            data-category="${c.id}">
      <span class="cat-emoji">${c.emoji}</span>
      <span class="cat-name">${c.id}</span>
    </button>
  `).join('');

  // 重置流程到步骤 1
  resetAddFlow();
}

// ========== 账单 Tab 渲染 ==========

function renderBills(month, categoryFilter) {
  const expenses = getExpensesByMonthAndCategory(month, categoryFilter);
  const list = document.getElementById('bills-list');
  const empty = document.getElementById('bills-empty');

  if (expenses.length === 0) {
    list.innerHTML = '';
    empty.classList.add('visible');
    return;
  }

  empty.classList.remove('visible');

  const groups = groupExpensesByDate(expenses);

  list.innerHTML = groups.map(group => `
    <div class="bill-date-group">
      <div class="bill-date-header">
        ${formatDate(group.date)}
        <span class="bill-date-total">¥${group.total.toFixed(2)}</span>
      </div>
      ${group.expenses.map(e => {
        const cat = CATEGORIES.find(c => c.id === e.category) || {};
        return `
          <div class="bill-item" data-id="${e.id}">
            <div class="bill-icon" style="background:${cat.color || '#999'}20">
              ${cat.emoji || '📦'}
            </div>
            <div class="bill-info">
              <div class="bill-category">${e.category}</div>
              ${e.note ? `<div class="bill-note">${escapeHtml(e.note)}</div>` : ''}
            </div>
            <div class="bill-amount">-¥${e.amount.toFixed(2)}</div>
            <button class="bill-delete" data-delete="${e.id}">删除</button>
          </div>
        `;
      }).join('')}
    </div>
  `).join('');
}

function initBillsFilter() {
  const select = document.getElementById('bills-category-filter');
  select.innerHTML = '<option value="all">全部分类</option>' +
    CATEGORIES.map(c => `<option value="${c.id}">${c.emoji} ${c.id}</option>`).join('');
}

// ========== 预算弹窗 ==========

function showBudgetModal() {
  const month = currentMonth;
  const budget = getBudget(month);

  document.getElementById('budget-total-input').value = budget ? budget.total : '';

  const inputs = document.getElementById('budget-category-inputs');
  inputs.innerHTML = CATEGORIES.map(c => {
    const val = (budget && budget.categories && budget.categories[c.id]) || '';
    return `
      <div class="budget-cat-row">
        <span>${c.emoji} ${c.id}</span>
        <input type="number" class="budget-cat-input"
               data-category="${c.id}"
               placeholder="不限制"
               min="0" step="0.01"
               value="${val}">
      </div>
    `;
  }).join('');

  document.getElementById('budget-modal').classList.remove('hidden');
}

function hideBudgetModal() {
  document.getElementById('budget-modal').classList.add('hidden');
}

function saveBudgetFromModal() {
  const total = parseFloat(document.getElementById('budget-total-input').value) || 0;
  const catInputs = document.querySelectorAll('.budget-cat-input');
  const categories = {};

  catInputs.forEach(input => {
    const val = parseFloat(input.value);
    if (val > 0) {
      categories[input.dataset.category] = val;
    }
  });

  saveBudget(currentMonth, total, categories);
  hideBudgetModal();
  renderDashboard();
}

// ========== 确认弹窗 ==========

let confirmCallback = null;

function showConfirm(message, onConfirm) {
  document.getElementById('confirm-message').textContent = message;
  document.getElementById('confirm-modal').classList.remove('hidden');
  confirmCallback = onConfirm;
}

function hideConfirm() {
  document.getElementById('confirm-modal').classList.add('hidden');
  confirmCallback = null;
}

// ========== 月份选择器 ==========

let monthPickerYear = 2026;
let monthPickerCallback = null;

function showMonthPicker(onSelect) {
  monthPickerCallback = onSelect;
  const [y] = currentMonth.split('-').map(Number);
  monthPickerYear = y;
  renderMonthPickerGrid();
  document.getElementById('month-picker-modal').classList.remove('hidden');
}

function hideMonthPicker() {
  document.getElementById('month-picker-modal').classList.add('hidden');
  monthPickerCallback = null;
}

function renderMonthPickerGrid() {
  document.getElementById('mp-year-label').textContent = monthPickerYear + '年';
  const [cy, cm] = currentMonth.split('-').map(Number);
  const todayMonth = getMonthKey(getNow());
  const grid = document.getElementById('month-picker-grid');
  const months = ['1月', '2月', '3月', '4月', '5月', '6月',
                  '7月', '8月', '9月', '10月', '11月', '12月'];

  // 收集有数据的月份
  const allExpenses = loadExpenses();
  const monthsWithData = new Set();
  allExpenses.forEach(e => {
    monthsWithData.add(getMonthKey(e.date));
  });

  grid.innerHTML = months.map((label, i) => {
    const m = i + 1;
    const monthKey = `${monthPickerYear}-${String(m).padStart(2, '0')}`;
    const isSelected = (monthPickerYear === cy && m === cm);
    const isCurrent = (monthKey === todayMonth);
    const hasData = monthsWithData.has(monthKey);

    let cls = 'month-btn';
    if (isSelected) cls += ' selected';
    else if (isCurrent) cls += ' current';
    if (hasData && !isSelected) cls += ' has-data';

    return `<button class="${cls}" data-month="${monthKey}">${label}</button>`;
  }).join('');
}

function selectMonth(monthKey) {
  currentMonth = monthKey;
  const cb = monthPickerCallback;
  hideMonthPicker();
  if (cb) {
    cb(monthKey);
  }
}

// ========== Toast ==========

let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');

  // 强制回流后显示
  void toast.offsetWidth;
  toast.classList.add('show');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.classList.add('hidden'), 300);
  }, 1500);
}

// ========== 主题切换 ==========

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('theme-toggle').textContent = theme === 'dark' ? '🌙' : '☀️';
  setTheme(theme);
}

function toggleTheme() {
  const current = getTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
}

// ========== 工具函数 ==========

function formatDate(dateStr) {
  // "2026-08-10" → "8月10日 周一"（避免 Date 时区问题）
  const [y, m, d] = dateStr.split('-').map(Number);
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const date = new Date(y, m - 1, d);
  const weekday = weekdays[date.getDay()];
  return `${m}月${d}日 周${weekday}`;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getMonthLabel(month) {
  // "2026-08" → "2026年8月"
  const [y, m] = month.split('-');
  return `${y}年${parseInt(m)}月`;
}

function changeMonth(delta) {
  const [y, m] = currentMonth.split('-').map(Number);
  let newM = m + delta;
  let newY = y;
  while (newM < 1) { newM += 12; newY--; }
  while (newM > 12) { newM -= 12; newY++; }
  currentMonth = `${newY}-${String(newM).padStart(2, '0')}`;
  return currentMonth;
}

// ========== 日期选择器 ==========

let dpYear = 2026;
let dpMonth = 8;
let dpSelectedDate = ''; // "2026-08-11"
let dpCallback = null;

function showDatePicker(onSelect) {
  dpCallback = onSelect;
  const [y, m] = (dpSelectedDate || getNow()).split('-').map(Number);
  dpYear = y;
  dpMonth = m;
  renderDatePickerGrid();
  document.getElementById('date-picker-modal').classList.remove('hidden');
}

function hideDatePicker() {
  document.getElementById('date-picker-modal').classList.add('hidden');
  dpCallback = null;
}

function selectDate(dateStr) {
  dpSelectedDate = dateStr;
  const cb = dpCallback;
  hideDatePicker();
  if (cb) cb(dateStr);
}

function renderDatePickerGrid() {
  // 更新月份标签
  document.getElementById('dp-month-label').textContent =
    `${dpYear}年${dpMonth}月`;

  // 计算当月第一天和最后一天
  const firstDay = new Date(dpYear, dpMonth - 1, 1);
  const lastDay = new Date(dpYear, dpMonth, 0);
  const daysInMonth = lastDay.getDate();
  const startWeekday = firstDay.getDay(); // 0=周日

  // 获取今天
  const today = getNow();
  const [ty, tm, td] = today.split('-').map(Number);

  // 上个月的最后几天
  const prevLastDay = new Date(dpYear, dpMonth - 1, 0).getDate();
  const grid = document.getElementById('date-picker-grid');
  let html = '';

  // 填充上个月的日期（空白格）
  for (let i = 0; i < startWeekday; i++) {
    html += `<span class="day-btn other-month">${prevLastDay - startWeekday + 1 + i}</span>`;
  }

  // 当月日期
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${dpYear}-${String(dpMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    let cls = 'day-btn';

    // 今天
    if (dpYear === ty && dpMonth === tm && d === td) {
      cls += ' today';
    }
    // 已选中
    if (dateStr === dpSelectedDate) {
      cls += ' selected';
    }

    html += `<button class="${cls}" data-date="${dateStr}">${d}</button>`;
  }

  // 填充下个月空白（凑满 7 列）
  const totalCells = startWeekday + daysInMonth;
  const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  for (let i = 1; i <= remaining; i++) {
    html += `<span class="day-btn other-month">${i}</span>`;
  }

  grid.innerHTML = html;
}

function dpGoMonth(delta) {
  dpMonth += delta;
  if (dpMonth < 1) { dpMonth = 12; dpYear--; }
  if (dpMonth > 12) { dpMonth = 1; dpYear++; }
  renderDatePickerGrid();
}