/* ============================================
   DokiDoki 记账 — 主逻辑 (app.js)
   应用初始化、Tab 路由、事件绑定
   ============================================ */

// ========== 初始化 ==========

document.addEventListener('DOMContentLoaded', () => {
  // 应用主题
  applyTheme(getTheme());

  // 初始化记账 Tab
  initAddTab();

  // 初始化账单筛选
  initBillsFilter();

  // 切换到当前月份
  currentMonth = getMonthKey(getNow());
  updateMonthLabels();

  // 渲染仪表盘
  renderDashboard();
  renderBills(currentMonth, 'all');

  // 绑定事件
  bindTabBar();
  bindNumpad();
  bindAddStepEvents();
  bindDashboardEvents();
  bindBillsEvents();
  bindModalEvents();
  bindMonthPickerEvents();
  bindConfirmEvents();
  bindDatePickerEvents();
  bindThemeToggle();
  bindDatePicker();
});

// ========== Tab 切换 ==========

function bindTabBar() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;

      // 更新按钮状态
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // 切换内容
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      document.getElementById('tab-' + tab).classList.add('active');

      // 切换到仪表盘时刷新
      if (tab === 'dashboard') {
        renderDashboard();
      }
      // 切换到账单时刷新
      if (tab === 'bills') {
        renderBills(currentMonth,
          document.getElementById('bills-category-filter').value);
      }
      // 切换到记账时重置
      if (tab === 'add') {
        initAddTab();
      }
    });
  });
}

// ========== 数字键盘 ==========

function bindNumpad() {
  const display = document.getElementById('amount-display');
  const nextBtn = document.getElementById('btn-step-1-next');

  function updateNextBtn() {
    const val = parseFloat(display.textContent.replace('¥', ''));
    nextBtn.disabled = isNaN(val) || val <= 0;
  }

  document.getElementById('numpad').addEventListener('click', (e) => {
    const btn = e.target.closest('.numpad-btn');
    if (!btn) return;

    const key = btn.dataset.key;
    let current = display.textContent.replace('¥', '');

    if (key === 'del') {
      current = current.slice(0, -1);
      if (current === '' || current === '0') {
        current = '0';
      }
    } else if (key === '.') {
      if (current.includes('.')) return;
      if (current === '0') {
        current = '0.';
      } else {
        current += '.';
      }
    } else {
      // 数字 0-9
      if (current === '0' || current === '0.00') {
        current = key;
      } else {
        // 限制小数点后两位
        if (current.includes('.')) {
          const decimal = current.split('.')[1];
          if (decimal && decimal.length >= 2) return;
        }
        // 限制总长度
        if (current.replace('.', '').length >= 8) return;
        current += key;
      }
    }

    // 格式化显示
    if (current === '' || current === '0') {
      display.textContent = '¥0.00';
      display.classList.remove('has-value');
    } else {
      // 简单显示
      display.textContent = '¥' + current;
      display.classList.add('has-value');
    }

    updateNextBtn();
  });

  // 键盘输入支持
  document.addEventListener('keydown', (e) => {
    const addTab = document.getElementById('tab-add');
    if (!addTab.classList.contains('active')) return;

    const key = e.key;
    if (key >= '0' && key <= '9') {
      document.querySelector(`.numpad-btn[data-key="${key}"]`)?.click();
    } else if (key === '.') {
      document.querySelector('.numpad-btn[data-key="."]')?.click();
    } else if (key === 'Backspace') {
      document.querySelector('.numpad-btn[data-key="del"]')?.click();
      e.preventDefault();
    }
  });
}

// ========== 记账步骤流程 ==========

let addAmount = 0;
let addCategory = '';

function goToStep(step) {
  // 更新步骤指示器
  document.querySelectorAll('.step-dot').forEach((dot, i) => {
    dot.classList.remove('active', 'done');
    if (i + 1 === step) dot.classList.add('active');
    else if (i + 1 < step) dot.classList.add('done');
  });
  document.querySelectorAll('.step-line').forEach((line, i) => {
    line.classList.toggle('done', i + 1 < step);
  });

  // 切换步骤面板
  document.querySelectorAll('.add-step').forEach(s => s.classList.remove('active'));
  document.getElementById('add-step-' + step).classList.add('active');

  // 步骤 3：填入备注预览
  if (step === 3) {
    document.getElementById('step3-amount').textContent = '¥' + addAmount.toFixed(2);
    document.getElementById('step3-category').textContent = addCategory;
    document.getElementById('note-input-add').value = '';
    setTimeout(() => document.getElementById('note-input-add').focus(), 100);
  }

  // 步骤 4：填入确认卡片
  if (step === 4) {
    document.getElementById('confirm-amount').textContent = '¥' + addAmount.toFixed(2);
    document.getElementById('confirm-category').textContent = addCategory;
    document.getElementById('confirm-date').textContent =
      document.getElementById('add-date-label').textContent;
    const note = document.getElementById('note-input-add').value.trim();
    document.getElementById('confirm-note').textContent = note || '';
  }
}

function resetAddFlow() {
  addAmount = 0;
  addCategory = '';
  document.getElementById('amount-display').textContent = '¥0.00';
  document.getElementById('amount-display').classList.remove('has-value');
  document.getElementById('btn-step-1-next').disabled = true;
  document.getElementById('note-input-add').value = '';
  goToStep(1);
}

function bindAddStepEvents() {
  // 步骤 1 → 步骤 2：点击"下一步：选择分类"
  document.getElementById('btn-step-1-next').addEventListener('click', () => {
    const display = document.getElementById('amount-display');
    const amount = parseFloat(display.textContent.replace('¥', ''));
    if (isNaN(amount) || amount <= 0) return;
    addAmount = amount;
    document.getElementById('step2-amount').textContent = '¥' + amount.toFixed(2);
    goToStep(2);
  });

  // 步骤 2：点击分类 → 步骤 3
  document.getElementById('category-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.category-btn');
    if (!btn) return;
    addCategory = btn.dataset.category;
    goToStep(3);
  });

  // 步骤 2 → 步骤 1：上一步
  document.getElementById('btn-step-2-prev').addEventListener('click', () => {
    goToStep(1);
  });

  // 步骤 3：跳过 → 步骤 4
  document.getElementById('btn-step-3-skip').addEventListener('click', () => {
    goToStep(4);
  });

  // 步骤 3 → 步骤 2：上一步
  document.getElementById('btn-step-3-prev').addEventListener('click', () => {
    goToStep(2);
  });

  // 步骤 3：回车 → 步骤 4
  document.getElementById('note-input-add').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      goToStep(4);
    }
  });

  // 步骤 4：确认记账
  document.getElementById('btn-step-4-confirm').addEventListener('click', () => {
    const note = document.getElementById('note-input-add').value.trim();
    const date = document.getElementById('add-date-label').dataset.date || getNow();

    addExpense(addAmount, addCategory, date, note);
    showToast(`已记一笔 ${addCategory} ¥${addAmount.toFixed(2)}`);

    // 重置
    resetAddFlow();

    // 刷新仪表盘
    if (document.getElementById('tab-dashboard').classList.contains('active')) {
      renderDashboard();
    }
  });

  // 步骤 4 → 步骤 3：上一步
  document.getElementById('btn-step-4-prev').addEventListener('click', () => {
    goToStep(3);
  });
}

// ========== 仪表盘事件 ==========

function bindDashboardEvents() {
  // 月份选择器 → 弹出月份选择弹窗
  document.getElementById('month-picker').addEventListener('click', () => {
    showMonthPicker((month) => {
      updateMonthLabels();
      renderDashboard();
      renderBills(month,
        document.getElementById('bills-category-filter').value);
    });
  });

  // 设置预算
  document.getElementById('btn-set-budget').addEventListener('click', () => {
    showBudgetModal();
  });
}

// ========== 账单事件 ==========

function bindBillsEvents() {
  // 月份筛选 → 弹出月份选择弹窗
  document.getElementById('bills-month-picker').addEventListener('click', () => {
    showMonthPicker((month) => {
      updateMonthLabels();
      renderBills(month,
        document.getElementById('bills-category-filter').value);
      if (document.getElementById('tab-dashboard').classList.contains('active')) {
        renderDashboard();
      }
    });
  });

  // 分类筛选
  document.getElementById('bills-category-filter').addEventListener('change', (e) => {
    renderBills(currentMonth, e.target.value);
  });

  // 删除按钮
  document.getElementById('bills-list').addEventListener('click', (e) => {
    const deleteBtn = e.target.closest('[data-delete]');
    if (deleteBtn) {
      e.stopPropagation();
      const id = deleteBtn.dataset.delete;
      showConfirm('确定删除这条记录吗？', () => {
        deleteExpense(id);
        renderBills(currentMonth,
          document.getElementById('bills-category-filter').value);
        if (document.getElementById('tab-dashboard').classList.contains('active')) {
          renderDashboard();
        }
        showToast('已删除');
      });
    }
  });
}

// ========== 弹窗事件 ==========

function bindModalEvents() {
  // 关闭预算弹窗
  document.getElementById('modal-close').addEventListener('click', hideBudgetModal);
  document.getElementById('budget-modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('budget-modal')) {
      hideBudgetModal();
    }
  });

  // 保存预算
  document.getElementById('btn-save-budget').addEventListener('click', saveBudgetFromModal);
}

// ========== 月份选择器事件 ==========

function bindMonthPickerEvents() {
  // 关闭按钮
  document.getElementById('mp-close').addEventListener('click', hideMonthPicker);

  // "今天" 按钮
  document.getElementById('mp-today').addEventListener('click', () => {
    const todayMonth = getMonthKey(getNow());
    selectMonth(todayMonth);
  });

  // 点击遮罩关闭
  document.getElementById('month-picker-modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('month-picker-modal')) {
      hideMonthPicker();
    }
  });

  // 上一年
  document.getElementById('mp-year-prev').addEventListener('click', () => {
    monthPickerYear--;
    renderMonthPickerGrid();
  });

  // 下一年
  document.getElementById('mp-year-next').addEventListener('click', () => {
    monthPickerYear++;
    renderMonthPickerGrid();
  });

  // 月份按钮点击
  document.getElementById('month-picker-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.month-btn');
    if (!btn) return;
    selectMonth(btn.dataset.month);
  });
}

// ========== 确认弹窗事件 ==========

function bindConfirmEvents() {
  document.getElementById('btn-confirm-cancel').addEventListener('click', hideConfirm);
  document.getElementById('confirm-modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('confirm-modal')) {
      hideConfirm();
    }
  });
  document.getElementById('btn-confirm-ok').addEventListener('click', () => {
    if (confirmCallback) {
      confirmCallback();
    }
    hideConfirm();
  });
}

// ========== 主题切换 ==========

function bindThemeToggle() {
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
}

// ========== 日期选择 ==========

function bindDatePicker() {
  const btn = document.getElementById('btn-date-picker');
  const label = document.getElementById('add-date-label');

  // 初始化
  dpSelectedDate = getNow();
  label.textContent = formatDate(dpSelectedDate);
  label.dataset.date = dpSelectedDate;

  btn.addEventListener('click', () => {
    showDatePicker((dateStr) => {
      label.textContent = formatDate(dateStr);
      label.dataset.date = dateStr;
    });
  });
}

// ========== 日期选择器弹窗事件 ==========

function bindDatePickerEvents() {
  // 关闭
  document.getElementById('dp-close').addEventListener('click', hideDatePicker);
  document.getElementById('date-picker-modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('date-picker-modal')) {
      hideDatePicker();
    }
  });

  // 今天
  document.getElementById('dp-today').addEventListener('click', () => {
    selectDate(getNow());
  });

  // 上月 / 下月
  document.getElementById('dp-month-prev').addEventListener('click', () => dpGoMonth(-1));
  document.getElementById('dp-month-next').addEventListener('click', () => dpGoMonth(1));

  // 日期点击
  document.getElementById('date-picker-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.day-btn');
    if (!btn || !btn.dataset.date) return;
    selectDate(btn.dataset.date);
  });
}

// ========== 月份标签更新 ==========

function updateMonthLabels() {
  const label = getMonthLabel(currentMonth);
  document.getElementById('month-label').textContent = label;
  document.getElementById('bills-month-label').textContent = label;
}