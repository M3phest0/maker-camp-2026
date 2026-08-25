/* ============================================
   ui.js — DOM 渲染、弹窗、表单
   ============================================ */

const UI = (() => {

  // DOM 缓存
  let els = {};

  /**
   * 初始化 DOM 引用
   */
  function cacheDom() {
    els = {
      carouselTrack: document.getElementById('carouselTrack'),
      emptyState: document.getElementById('emptyState'),
      cardCount: document.getElementById('cardCount'),
      searchInput: document.getElementById('searchInput'),
      clearSearch: document.getElementById('clearSearch'),
      categoryFilter: document.getElementById('categoryFilter'),
      // 弹窗
      modalForm: document.getElementById('modalForm'),
      modalDelete: document.getElementById('modalDelete'),
      modalImport: document.getElementById('modalImport'),
      // 表单
      cardForm: document.getElementById('cardForm'),
      formCardId: document.getElementById('formCardId'),
      formTitle: document.getElementById('formTitle'),
      formContent: document.getElementById('formContent'),
      formSource: document.getElementById('formSource'),
      formCategory: document.getElementById('formCategory'),
      modalFormTitle: document.getElementById('modalFormTitle'),
      btnDeleteCard: document.getElementById('btnDeleteCard'),
      // 导入
      importFileInput: document.getElementById('importFileInput'),
      importPreview: document.getElementById('importPreview'),
      importActions: document.getElementById('importActions'),
      exportLink: document.getElementById('exportLink'),
    };
  }

  /**
   * 渲染所有卡片到传送带
   * @param {Array} cards - 卡片数组
   * @param {string} keyword - 搜索关键词（用于高亮）
   */
  function renderCards(cards, keyword, scrollToId) {
    const track = els.carouselTrack;
    if (!track) return;

    track.innerHTML = '';

    if (cards.length === 0) {
      showEmptyState();
      Carousel.destroy();
      return;
    }

    hideEmptyState();

    // 空分类切换回来时 track 引用可能已被 destroy 清空，重新绑定
    Carousel.init(track, Carousel.getSpeed());

    const shouldScroll = Carousel.needsScroll(cards);

    // 渲染卡片 HTML
    const renderSet = () => {
      return cards.map(card => {
        const bg = CardManager.getCardBackground(card);
        const titleHtml = SearchManager.highlightText(card.title, keyword);
        const contentHtml = SearchManager.highlightText(card.content, keyword);
        const sourceHtml = card.source ? SearchManager.highlightText(card.source, keyword) : '';

        return `
          <div class="card"
               data-id="${Utils.escapeHtml(card.id)}"
               draggable="true"
               style="--card-bg-override: ${Utils.escapeHtml(bg)}; width: ${card.width || 280}px; height: ${card.height || 180}px">
            <span class="card__category">${Utils.escapeHtml(card.category)}</span>
            <h3 class="card__title">${titleHtml}</h3>
            <div class="card__body">
              <p class="card__content">${contentHtml}</p>
            </div>
            ${sourceHtml ? `<span class="card__source">${sourceHtml}</span>` : ''}
          </div>`;
      }).join('');
    };

    // 需要滚动时渲染两套用于无缝循环，否则只渲染一套静态展示
    track.innerHTML = shouldScroll ? renderSet() + renderSet() : renderSet();

    // 更新卡片计数
    updateCardCount(cards.length);

    // 更新传送带动画
    Carousel.updateAnimation(shouldScroll);

    // 滚动到指定卡片
    if (scrollToId) {
      scrollToCard(scrollToId);
    }
  }

  /**
   * 显示空状态
   */
  function showEmptyState() {
    if (els.emptyState) els.emptyState.classList.add('empty-state--visible');
    updateCardCount(0);
  }

  /**
   * 隐藏空状态
   */
  function hideEmptyState() {
    if (els.emptyState) els.emptyState.classList.remove('empty-state--visible');
  }

  /**
   * 更新卡片计数
   */
  function updateCardCount(count) {
    if (els.cardCount) {
      els.cardCount.textContent = `共 ${count} 张卡片`;
    }
  }

  /**
   * 高亮分类筛选
   * @param {string} activeCategory - 当前激活的分类
   */
  function setActiveCategory(activeCategory) {
    const items = els.categoryFilter?.querySelectorAll('.category-filter__item');
    if (!items) return;
    items.forEach(item => {
      const cat = item.dataset.category;
      if (cat === activeCategory) {
        item.classList.add('category-filter__item--active');
      } else {
        item.classList.remove('category-filter__item--active');
      }
    });
  }

  /* ========== 弹窗管理 ========== */

  /**
   * 显示弹窗
   */
  function showModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.add('modal-overlay--visible');
    document.body.style.overflow = 'hidden';
  }

  /**
   * 隐藏弹窗
   */
  function hideModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.remove('modal-overlay--visible');
    document.body.style.overflow = '';
  }

  /**
   * 关闭所有弹窗
   */
  function closeAllModals() {
    hideModal(els.modalForm);
    hideModal(els.modalDelete);
    hideModal(els.modalImport);
  }

  /* ========== 卡片表单 ========== */

  /**
   * 打开新建卡片表单
   */
  function showNewCardForm() {
    resetForm();
    els.modalFormTitle.textContent = '新建卡片';
    els.formCardId.value = '';
    els.btnDeleteCard.style.display = 'none';

    showModal(els.modalForm);
    els.formTitle.focus();
  }

  /**
   * 打开编辑卡片表单
   */
  function showEditCardForm(card) {
    if (!card) return;
    resetForm();
    els.modalFormTitle.textContent = '编辑卡片';
    els.formCardId.value = card.id;
    els.btnDeleteCard.style.display = '';
    els.formTitle.value = card.title || '';
    els.formContent.value = card.content || '';
    els.formSource.value = card.source || '';
    els.formCategory.value = card.category || '灵感';

    showModal(els.modalForm);
    els.formTitle.focus();
  }

  /**
   * 重置表单
   */
  function resetForm() {
    els.cardForm?.reset();
    els.formCardId.value = '';
  }

  /**
   * 获取表单数据
   */
  function getFormData() {
    return {
      title: els.formTitle.value.trim(),
      content: els.formContent.value.trim(),
      source: els.formSource.value.trim(),
      category: els.formCategory.value,
    };
  }

  /* ========== 删除确认 ========== */

  let pendingDeleteId = null;

  function showDeleteConfirm(cardId) {
    pendingDeleteId = cardId;
    showModal(els.modalDelete);
  }

  function getPendingDeleteId() {
    return pendingDeleteId;
  }

  function clearPendingDelete() {
    pendingDeleteId = null;
  }

  /* ========== 导入 ========== */

  function showImportDialog() {
    els.importFileInput.value = '';
    els.importPreview.textContent = '';
    els.importActions.style.display = 'none';
    showModal(els.modalImport);
  }

  function showImportPreview(cardCount) {
    els.importPreview.textContent = `检测到 ${cardCount} 张卡片，请选择导入方式：`;
    els.importActions.style.display = 'flex';
  }

  function resetImportDialog() {
    els.importFileInput.value = '';
    els.importPreview.textContent = '';
    els.importActions.style.display = 'none';
  }

  /* ========== 导出 ========== */

  function exportCards(cards) {
    const data = JSON.stringify(cards, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    els.exportLink.href = url;
    els.exportLink.click();
    URL.revokeObjectURL(url);
  }

  /* ========== 滚动定位 ========== */

  function scrollToCard(cardId) {
    if (!cardId) return;
    requestAnimationFrame(() => {
      const card = document.querySelector(`.card[data-id="${cardId}"]`);
      if (!card) return;
      const container = document.getElementById('carouselContainer');
      if (!container) return;

      container.style.overflowX = 'auto';
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      setTimeout(() => {
        container.style.overflowX = '';
      }, 600);
    });
  }

  return {
    cacheDom,
    renderCards,
    showEmptyState,
    hideEmptyState,
    updateCardCount,
    setActiveCategory,
    showModal,
    hideModal,
    closeAllModals,
    showNewCardForm,
    showEditCardForm,
    getFormData,
    showDeleteConfirm,
    getPendingDeleteId,
    clearPendingDelete,
    showImportDialog,
    showImportPreview,
    resetImportDialog,
    exportCards,
    getEls: () => els,
  };

})();