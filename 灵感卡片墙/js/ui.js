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
      formColor1: document.getElementById('formColor1'),
      formColor2: document.getElementById('formColor2'),
      formAngle: document.getElementById('formAngle'),
      angleValue: document.getElementById('angleValue'),
      gradientColor2Group: document.getElementById('gradientColor2Group'),
      gradientAngleGroup: document.getElementById('gradientAngleGroup'),
      modalFormTitle: document.getElementById('modalFormTitle'),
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
  function renderCards(cards, keyword) {
    const track = els.carouselTrack;
    if (!track) return;

    track.innerHTML = '';

    if (cards.length === 0) {
      showEmptyState();
      Carousel.destroy();
      return;
    }

    hideEmptyState();

    const shouldScroll = Carousel.needsScroll(cards.length);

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
               style="--card-bg-override: ${Utils.escapeHtml(bg)}">
            <div class="card__actions">
              <button class="card__action-btn card__action-btn--edit" data-action="edit" data-id="${Utils.escapeHtml(card.id)}" title="编辑">✎</button>
              <button class="card__action-btn card__action-btn--delete" data-action="delete" data-id="${Utils.escapeHtml(card.id)}" title="删除">✕</button>
            </div>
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

    // 设置默认渐变
    const config = Store.getConfig();
    const dg = config.defaultGradient;
    els.formColor1.value = dg.color1 || '#181715';
    els.formColor2.value = dg.color2 || '#252320';
    els.formAngle.value = dg.angle || 135;
    els.angleValue.textContent = dg.angle || 135;
    setGradientType(dg.type || 'gradient');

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
    els.formTitle.value = card.title || '';
    els.formContent.value = card.content || '';
    els.formSource.value = card.source || '';
    els.formCategory.value = card.category || '灵感';

    const g = card.gradient;
    if (g) {
      els.formColor1.value = g.color1 || '#181715';
      els.formColor2.value = g.color2 || '#252320';
      els.formAngle.value = g.angle || 135;
      els.angleValue.textContent = g.angle || 135;
      setGradientType(g.type || 'gradient');
    }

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
      gradient: {
        type: els.gradientColor2Group.style.display === 'none' ? 'solid' : 'gradient',
        color1: els.formColor1.value,
        color2: els.gradientColor2Group.style.display === 'none' ? els.formColor1.value : els.formColor2.value,
        angle: parseInt(els.formAngle.value) || 135,
      },
    };
  }

  /**
   * 设置渐变类型
   */
  function setGradientType(type) {
    const buttons = els.modalForm?.querySelectorAll('.gradient-editor__btn');
    buttons?.forEach(btn => {
      btn.classList.toggle('gradient-editor__btn--active', btn.dataset.type === type);
    });

    if (type === 'solid') {
      els.gradientColor2Group.style.display = 'none';
      els.gradientAngleGroup.style.display = 'none';
    } else {
      els.gradientColor2Group.style.display = '';
      els.gradientAngleGroup.style.display = '';
    }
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
    setGradientType,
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