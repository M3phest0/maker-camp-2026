/* ============================================
   app.js — 主入口，初始化与事件绑定
   ============================================ */

const App = (() => {

  let currentKeyword = '';
  let currentCategory = 'all';

  /**
   * 初始化
   */
  function init() {
    UI.cacheDom();
    const els = UI.getEls();

    // 加载配置
    const config = Store.getConfig();

    // 初始化传送带
    Carousel.init(els.carouselTrack, config.scrollSpeed);

    // 渲染卡片初始化拖拽
    DragManager.init(els.carouselTrack, handleReorder);

    // 渲染卡片
    refreshCards();

    // 绑定事件
    bindEvents(els);

    // 键盘快捷键
    document.addEventListener('keydown', handleKeyboard);

    // 窗口 resize 时重新计算滚动状态
    window.addEventListener('resize', Utils.debounce(() => {
      refreshCards();
    }, 150));
  }

  /**
   * 刷新卡片渲染
   */
  function refreshCards() {
    const allCards = CardManager.getAllCards();
    const filtered = SearchManager.filterCards(allCards, currentKeyword, currentCategory);
    UI.renderCards(filtered, currentKeyword);
  }

  /**
   * 绑定所有事件
   */
  function bindEvents(els) {
    // 新建卡片
    document.getElementById('btnNew').addEventListener('click', () => {
      UI.showNewCardForm();
    });

    // 表单提交
    els.cardForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleFormSubmit();
    });

    // 取消表单
    document.getElementById('btnCancelForm').addEventListener('click', () => {
      UI.hideModal(els.modalForm);
    });

    // 关闭表单弹窗
    document.getElementById('btnCloseForm').addEventListener('click', () => {
      UI.hideModal(els.modalForm);
    });

    // 点击弹窗遮罩关闭
    els.modalForm.addEventListener('click', (e) => {
      if (e.target === els.modalForm) UI.hideModal(els.modalForm);
    });

    // 渐变类型切换
    els.modalForm.querySelectorAll('.gradient-editor__btn').forEach(btn => {
      btn.addEventListener('click', () => {
        UI.setGradientType(btn.dataset.type);
      });
    });

    // 角度滑块实时更新
    els.formAngle.addEventListener('input', () => {
      els.angleValue.textContent = els.formAngle.value;
    });

    // 删除确认
    document.getElementById('btnConfirmDelete').addEventListener('click', () => {
      const id = UI.getPendingDeleteId();
      if (id) {
        CardManager.deleteCard(id);
        UI.clearPendingDelete();
        UI.hideModal(els.modalDelete);
        refreshCards();
      }
    });

    document.getElementById('btnCancelDelete').addEventListener('click', () => {
      UI.clearPendingDelete();
      UI.hideModal(els.modalDelete);
    });

    document.getElementById('btnCloseDelete').addEventListener('click', () => {
      UI.clearPendingDelete();
      UI.hideModal(els.modalDelete);
    });

    els.modalDelete.addEventListener('click', (e) => {
      if (e.target === els.modalDelete) {
        UI.clearPendingDelete();
        UI.hideModal(els.modalDelete);
      }
    });

    // 卡片上的编辑/删除按钮（事件委托）
    els.carouselTrack.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      e.stopPropagation();
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === 'edit') {
        const card = CardManager.getCardById(id);
        if (card) UI.showEditCardForm(card);
      } else if (action === 'delete') {
        UI.showDeleteConfirm(id);
      }
    });

    // 搜索输入
    els.searchInput.addEventListener('input', Utils.debounce(() => {
      currentKeyword = els.searchInput.value;
      updateClearSearchVisibility();
      refreshCards();
    }, 200));

    // 清除搜索
    els.clearSearch.addEventListener('click', () => {
      els.searchInput.value = '';
      currentKeyword = '';
      updateClearSearchVisibility();
      refreshCards();
      els.searchInput.focus();
    });

    // 分类筛选
    els.categoryFilter.addEventListener('click', (e) => {
      const btn = e.target.closest('.category-filter__item');
      if (!btn) return;
      currentCategory = btn.dataset.category;
      UI.setActiveCategory(currentCategory);
      refreshCards();
    });

    // 卡片悬停暂停/恢复
    els.carouselTrack.addEventListener('mouseenter', (e) => {
      const card = e.target.closest('.card');
      if (card) Carousel.pause();
    });

    els.carouselTrack.addEventListener('mouseleave', (e) => {
      const card = e.target.closest('.card');
      if (card) Carousel.resume();
    });

    // 导入
    document.getElementById('btnImport').addEventListener('click', () => {
      UI.showImportDialog();
    });

    document.getElementById('btnCloseImport').addEventListener('click', () => {
      UI.resetImportDialog();
      UI.hideModal(els.modalImport);
    });

    els.modalImport.addEventListener('click', (e) => {
      if (e.target === els.modalImport) {
        UI.resetImportDialog();
        UI.hideModal(els.modalImport);
      }
    });

    els.importFileInput.addEventListener('change', (e) => {
      handleImportFile(e.target.files[0]);
    });

    document.getElementById('btnImportMerge').addEventListener('click', () => {
      importCards('merge');
    });

    document.getElementById('btnImportReplace').addEventListener('click', () => {
      importCards('replace');
    });

    // 导出
    document.getElementById('btnExport').addEventListener('click', () => {
      const cards = CardManager.getAllCards();
      if (cards.length === 0) {
        alert('没有卡片可以导出');
        return;
      }
      UI.exportCards(cards);
    });
  }

  /**
   * 处理表单提交
   */
  function handleFormSubmit() {
    const els = UI.getEls();
    const data = UI.getFormData();

    if (!data.title) {
      els.formTitle.focus();
      return;
    }
    if (!data.content) {
      els.formContent.focus();
      return;
    }

    const cardId = els.formCardId.value;
    if (cardId) {
      CardManager.updateCard(cardId, data);
    } else {
      CardManager.createCard(data);
    }

    UI.hideModal(els.modalForm);
    refreshCards();
  }

  /**
   * 处理拖拽排序完成
   */
  function handleReorder(ids) {
    refreshCards();
  }

  /**
   * 处理导入文件
   */
  let importData = null;

  function handleImportFile(file) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!Array.isArray(data)) {
          alert('文件格式不正确：需要是一个卡片数组');
          return;
        }
        // 校验基本结构
        const valid = data.every(item => item && typeof item === 'object' && item.id);
        if (!valid) {
          alert('文件格式不正确：卡片数据缺少必要字段');
          return;
        }
        importData = data;
        UI.showImportPreview(data.length);
      } catch (err) {
        alert('文件格式不正确，请选择有效的 JSON 文件');
        console.error('导入解析失败:', err);
      }
    };
    reader.readAsText(file);
  }

  /**
   * 执行导入
   */
  function importCards(mode) {
    if (!importData || !importData.length) return;

    const els = UI.getEls();

    if (mode === 'replace') {
      // 清理并重新设置 order
      importData.forEach((c, i) => { c.order = i; });
      Store.saveCards(importData);
    } else if (mode === 'merge') {
      const existing = Store.getCards();
      const existingIds = new Set(existing.map(c => c.id));
      const newCards = importData.filter(c => !existingIds.has(c.id));
      if (newCards.length === 0) {
        alert('没有新的卡片可以导入（所有卡片已存在）');
        UI.resetImportDialog();
        UI.hideModal(els.modalImport);
        importData = null;
        return;
      }
      const merged = [...existing, ...newCards];
      merged.forEach((c, i) => { c.order = i; });
      Store.saveCards(merged);
    }

    UI.resetImportDialog();
    UI.hideModal(els.modalImport);
    importData = null;
    refreshCards();
  }

  /**
   * 键盘快捷键
   */
  function handleKeyboard(e) {
    const els = UI.getEls();

    // Escape 关闭弹窗
    if (e.key === 'Escape') {
      if (els.modalForm.classList.contains('modal-overlay--visible')) {
        UI.hideModal(els.modalForm);
      } else if (els.modalDelete.classList.contains('modal-overlay--visible')) {
        UI.clearPendingDelete();
        UI.hideModal(els.modalDelete);
      } else if (els.modalImport.classList.contains('modal-overlay--visible')) {
        UI.resetImportDialog();
        UI.hideModal(els.modalImport);
      }
    }

    // Ctrl+N 新建
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      UI.showNewCardForm();
    }

    // Ctrl+K 聚焦搜索
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      els.searchInput.focus();
    }
  }

  /**
   * 更新清除搜索按钮可见性
   */
  function updateClearSearchVisibility() {
    const els = UI.getEls();
    if (currentKeyword.trim()) {
      els.clearSearch.classList.add('search-box__clear--visible');
    } else {
      els.clearSearch.classList.remove('search-box__clear--visible');
    }
  }

  return { init };

})();

// 启动
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});