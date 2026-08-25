/* ============================================
   carousel.js — 传送带滚动逻辑
   ============================================ */

const Carousel = (() => {

  let track = null;
  let speed = 35; // px/s
  let isPaused = false;
  let animationDuration = 30;
  let isScrolling = false;

  /**
   * 初始化传送带
   */
  function init(trackEl, speedValue) {
    track = trackEl;
    speed = speedValue || 35;
  }

  /**
   * 判断卡片是否需要滚动（原始卡片总宽度是否超过容器宽度）
   */
  function needsScroll(cardCount) {
    if (!track || cardCount <= 0) return false;

    const container = track.parentElement;
    if (!container) return false;

    const containerWidth = container.clientWidth;
    const cardWidth = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--card-width').trim()) || 280;

    // 从 track 的 computed style 读取 gap 和 padding
    const trackStyle = getComputedStyle(track);
    const gap = parseInt(trackStyle.columnGap) || parseInt(trackStyle.gap) || 20;
    const paddingLeft = parseInt(trackStyle.paddingLeft) || 0;

    // 卡片实际占用宽度 = 卡片宽度 × 数量 + 间距 × (数量 - 1) + 左padding
    const totalWidth = cardWidth * cardCount + gap * (cardCount - 1) + paddingLeft;
    return totalWidth >= containerWidth;
  }

  /**
   * 更新动画参数
   * @param {boolean} shouldScroll - 是否需要滚动
   */
  function updateAnimation(shouldScroll) {
    if (!track) return;

    isScrolling = shouldScroll;

    if (!shouldScroll) {
      track.style.animation = 'none';
      track.style.removeProperty('--scroll-duration');
      track.classList.add('carousel-track--static');
      track.classList.remove('carousel-track--paused');
      return;
    }

    track.classList.remove('carousel-track--static');

    const cards = track.querySelectorAll('.card');
    if (cards.length === 0) {
      track.style.animation = 'none';
      return;
    }

    // 计算原始卡片总宽度（卡片被复制了2份，除以2）
    const totalCards = cards.length / 2;
    if (totalCards === 0) return;

    const firstCard = cards[0];
    const cardWidth = firstCard.offsetWidth;
    const trackStyle = getComputedStyle(track);
    const gap = parseInt(trackStyle.columnGap) || parseInt(trackStyle.gap) || 20;

    const itemWidth = cardWidth + gap;
    const totalWidth = itemWidth * totalCards;

    animationDuration = Math.max(totalWidth / speed, 5);

    track.style.setProperty('--scroll-duration', `${animationDuration}s`);
    track.style.animation = 'none';
    track.offsetHeight;
    track.style.animation = `scroll ${animationDuration}s linear infinite`;

    if (isPaused) {
      track.classList.add('carousel-track--paused');
    }
  }

  /**
   * 暂停滚动
   */
  function pause() {
    if (!track || !isScrolling) return;
    isPaused = true;
    track.classList.add('carousel-track--paused');
  }

  /**
   * 恢复滚动
   */
  function resume() {
    if (!track || !isScrolling) return;
    isPaused = false;
    track.classList.remove('carousel-track--paused');
  }

  /**
   * 设置滚动速度
   */
  function setSpeed(newSpeed) {
    speed = newSpeed;
    Store.saveConfig({ ...Store.getConfig(), scrollSpeed: newSpeed });
    updateAnimation(isScrolling);
  }

  /**
   * 获取当前速度
   */
  function getSpeed() {
    return speed;
  }

  /**
   * 销毁
   */
  function destroy() {
    if (track) {
      track.style.animation = 'none';
      track.classList.remove('carousel-track--paused', 'carousel-track--static');
    }
    track = null;
    isScrolling = false;
  }

  return { init, needsScroll, updateAnimation, pause, resume, setSpeed, getSpeed, destroy };

})();