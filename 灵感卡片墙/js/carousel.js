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
   * 判断卡片是否需要滚动（卡片总宽度是否超过容器宽度）
   * @param {Array} cards - 卡片数组（含 width 字段）
   */
  function needsScroll(cards) {
    if (!track || !cards || cards.length <= 0) return false;

    const container = track.parentElement;
    if (!container) return false;

    const containerWidth = container.clientWidth;
    const trackStyle = getComputedStyle(track);
    const gap = parseInt(trackStyle.columnGap) || parseInt(trackStyle.gap) || 20;
    const paddingLeft = parseInt(trackStyle.paddingLeft) || 0;

    // 按每张卡片的实际宽度求和
    const totalWidth = cards.reduce((sum, c) => sum + (c.width || 280), 0)
      + gap * (cards.length - 1) + paddingLeft;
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

    // 计算原始卡片总宽度（卡片被复制了2份，取前一半求和）
    const totalCards = Math.floor(cards.length / 2);
    if (totalCards === 0) return;

    const trackStyle = getComputedStyle(track);
    const gap = parseInt(trackStyle.columnGap) || parseInt(trackStyle.gap) || 20;

    let totalWidth = 0;
    for (let i = 0; i < totalCards; i++) {
      totalWidth += cards[i].offsetWidth + gap;
    }
    totalWidth -= gap; // 最后一个卡片不需要尾部间距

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
    track.style.animationPlayState = 'paused';
    track.classList.add('carousel-track--paused');
  }

  /**
   * 恢复滚动
   */
  function resume() {
    if (!track || !isScrolling) return;
    isPaused = false;
    track.style.animationPlayState = 'running';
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