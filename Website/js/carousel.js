/**
 * 轮播模块：左右滑动 + 自动播放 + 文案联动
 * -----------------------------------------------------------
 * 设计要点：
 *  - 采用工厂函数 createIntroCarousel(root, slides, opts) 返回 destroy；
 *  - 同一时刻允许存在多个实例；调用方负责在重建时调用 destroy()；
 *  - 将指针拖动、自动播放、可见性暂停等副作用封装在闭包中，互不干扰；
 *  - 对高频 pointermove 使用 rAF 节流，避免重绘抖动。
 */

import { rafThrottle } from './utils.js';

const TRANSITION = 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)';
const DEFAULT_AUTO_INTERVAL = 5000;
const FADE_MS = 180;
const DRAG_THRESHOLD_RATIO = 0.12;
const DRAG_THRESHOLD_MAX = 80;

/**
 * 创建轮播实例
 * @param {HTMLElement} root - 介绍区根节点（需包含 [data-carousel] 以及 .js-intro-title / .js-intro-desc）
 * @param {Array<{cover:string,title:string,desc:string}>} slides
 * @param {{ autoInterval?: number }} [opts]
 * @returns {() => void} destroy —— 调用后清除定时器与事件监听
 */
export function createIntroCarousel(root, slides, opts = {}) {
  const carousel = root?.querySelector('[data-carousel]');
  const track = carousel?.querySelector('.intro-carousel-track');
  const total = slides?.length ?? 0;
  if (!carousel || !track || total === 0) return noop;

  const titleEl = root.querySelector('.js-intro-title');
  const descEl = root.querySelector('.js-intro-desc');
  const autoInterval = opts.autoInterval ?? DEFAULT_AUTO_INTERVAL;

  // ---- 状态 ----
  let current = 0;
  let autoTimer = null;
  let dragging = false;
  let startX = 0;
  let deltaX = 0;
  let frameWidth = 1;

  // ---- 画面切换 ----
  const applyTransform = (withTransition = true) => {
    track.style.transition = withTransition ? TRANSITION : 'none';
    track.style.transform = `translate3d(${-current * 100}%, 0, 0)`;
  };

  const applyText = (el, text) => {
    if (!el || el.textContent === text) return;
    el.classList.add('is-fading');
    setTimeout(() => {
      el.textContent = text;
      el.classList.remove('is-fading');
    }, FADE_MS);
  };

  const updateCaption = () => {
    const s = slides[current];
    if (!s) return;
    applyText(titleEl, s.title);
    applyText(descEl, s.desc);
  };

  const goTo = (next) => {
    const n = ((next % total) + total) % total;
    if (n === current) {
      applyTransform(true);
      return;
    }
    current = n;
    applyTransform(true);
    updateCaption();
  };

  // ---- 自动播放 ----
  const startAuto = () => {
    stopAuto();
    if (total > 1) autoTimer = setInterval(() => goTo(current + 1), autoInterval);
  };
  const stopAuto = () => {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  };

  // ---- 指针拖动 ----
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    startX = e.clientX;
    deltaX = 0;
    frameWidth = carousel.getBoundingClientRect().width || 1;
    track.style.transition = 'none';
    carousel.setPointerCapture?.(e.pointerId);
    carousel.classList.add('is-dragging');
    stopAuto();
  };

  const onPointerMove = rafThrottle((e) => {
    if (!dragging) return;
    deltaX = e.clientX - startX;
    const pct = ((-current * frameWidth + deltaX) / frameWidth) * 100;
    track.style.transform = `translate3d(${pct}%, 0, 0)`;
  });

  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    carousel.releasePointerCapture?.(e.pointerId);
    carousel.classList.remove('is-dragging');
    const threshold = Math.min(DRAG_THRESHOLD_MAX, frameWidth * DRAG_THRESHOLD_RATIO);
    if (deltaX <= -threshold) goTo(current + 1);
    else if (deltaX >= threshold) goTo(current - 1);
    else applyTransform(true);
    deltaX = 0;
    startAuto();
  };

  // ---- 环境事件 ----
  const onVisibility = () => (document.hidden ? stopAuto() : startAuto());
  const onResize = () => applyTransform(false);
  const preventDrag = (e) => e.preventDefault();

  // ---- 初始化 ----
  applyTransform(false);
  updateCaption();
  startAuto();

  carousel.addEventListener('pointerdown', onPointerDown);
  carousel.addEventListener('pointermove', onPointerMove);
  carousel.addEventListener('pointerup', onPointerUp);
  carousel.addEventListener('pointercancel', onPointerUp);
  carousel.addEventListener('mouseenter', stopAuto);
  carousel.addEventListener('mouseleave', startAuto);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', onResize);

  const images = track.querySelectorAll('img');
  images.forEach((img) => img.addEventListener('dragstart', preventDrag));

  // ---- 销毁 ----
  return function destroy() {
    stopAuto();
    carousel.removeEventListener('pointerdown', onPointerDown);
    carousel.removeEventListener('pointermove', onPointerMove);
    carousel.removeEventListener('pointerup', onPointerUp);
    carousel.removeEventListener('pointercancel', onPointerUp);
    carousel.removeEventListener('mouseenter', stopAuto);
    carousel.removeEventListener('mouseleave', startAuto);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', onResize);
    images.forEach((img) => img.removeEventListener('dragstart', preventDrag));
  };
}

function noop() {}
