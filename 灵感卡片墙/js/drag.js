/* ============================================
   drag.js — 拖拽排序
   ============================================ */

const DragManager = (() => {

  let dragCardId = null;
  let onReorderCallback = null;

  /**
   * 初始化拖拽
   * @param {HTMLElement} container - 卡片容器
   * @param {Function} onReorder - 排序完成回调，参数为排序后的 ID 数组
   */
  function init(container, onReorder) {
    onReorderCallback = onReorder;

    container.addEventListener('dragstart', handleDragStart);
    container.addEventListener('dragover', handleDragOver);
    container.addEventListener('dragenter', handleDragEnter);
    container.addEventListener('dragleave', handleDragLeave);
    container.addEventListener('drop', handleDrop);
    container.addEventListener('dragend', handleDragEnd);
  }

  function handleDragStart(e) {
    const card = e.target.closest('.card');
    if (!card) return;

    dragCardId = card.dataset.id;
    card.classList.add('card--dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragCardId);

    // 暂停传送带
    const track = document.getElementById('carouselTrack');
    if (track) track.classList.add('carousel-track--paused');
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function handleDragEnter(e) {
    e.preventDefault();
    const card = e.target.closest('.card');
    if (card && card.dataset.id !== dragCardId) {
      card.classList.add('card--drag-over');
    }
  }

  function handleDragLeave(e) {
    const card = e.target.closest('.card');
    if (card) {
      card.classList.remove('card--drag-over');
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    const targetCard = e.target.closest('.card');
    if (!targetCard || !dragCardId || targetCard.dataset.id === dragCardId) return;

    targetCard.classList.remove('card--drag-over');

    // 获取当前排序
    const cards = CardManager.getAllCards();
    const ids = cards.map(c => c.id);

    // 移除拖拽的卡片
    const dragIdx = ids.indexOf(dragCardId);
    if (dragIdx === -1) return;
    ids.splice(dragIdx, 1);

    // 插入到目标位置
    const targetIdx = ids.indexOf(targetCard.dataset.id);
    ids.splice(targetIdx, 0, dragCardId);

    // 更新顺序
    CardManager.updateOrder(ids);

    // 恢复传送带
    const track = document.getElementById('carouselTrack');
    if (track) track.classList.remove('carousel-track--paused');

    if (onReorderCallback) onReorderCallback(ids);
  }

  function handleDragEnd(e) {
    const card = e.target.closest('.card');
    if (card) card.classList.remove('card--dragging');

    // 清除所有 drag-over 状态
    document.querySelectorAll('.card--drag-over').forEach(el => el.classList.remove('card--drag-over'));

    // 恢复传送带
    const track = document.getElementById('carouselTrack');
    if (track) track.classList.remove('carousel-track--paused');

    dragCardId = null;
  }

  /**
   * 销毁拖拽事件
   */
  function destroy(container) {
    container.removeEventListener('dragstart', handleDragStart);
    container.removeEventListener('dragover', handleDragOver);
    container.removeEventListener('dragenter', handleDragEnter);
    container.removeEventListener('dragleave', handleDragLeave);
    container.removeEventListener('drop', handleDrop);
    container.removeEventListener('dragend', handleDragEnd);
  }

  return { init, destroy };

})();