/**
 * 导航模块：右侧细导航 + 移动端抽屉 + 滚动联动 + 区块翻页
 * -----------------------------------------------------------
 * 设计要点：
 *  - NAV_ITEMS 固定，仅在首次调用 renderNav 时渲染 DOM；
 *  - 导出 getPageSections 与 pagingSection，供 main.js 键盘翻页复用；
 *  - 抽屉控制抽为小工厂，返回 { open, close }；
 *  - 观察者实现中使用 Map 缓存可见度，避免每次遍历 DOM。
 */
import { escapeHtml, escapeAttr, scrollToElement } from './utils.js';

// 固定区块列表（与 HTML 中 data-section-key 保持一致）
const NAV_ITEMS = [
  { key: 'themes', target: 'section-themes', label: '主题选择', sub: 'Themes', icon: 'ri-grid-line' },
  { key: 'intro', target: 'section-intro', label: '主题简介', sub: 'Prologue', icon: 'ri-book-open-line' },
  { key: 'works', target: 'section-works', label: '作品集', sub: 'Gallery', icon: 'ri-gallery-line' },
  { key: 'footer', target: 'section-footer', label: '终章', sub: 'Finale', icon: 'ri-star-line' },
];

const OBSERVER_OPTIONS = {
  rootMargin: '-30% 0px -40% 0px',
  threshold: [0, 0.2, 0.4, 0.6, 0.8, 1],
};

// -----------------------------------------------------------
// 渲染
// -----------------------------------------------------------

export function renderNav(railRoot, drawerRoot) {
  if (railRoot) railRoot.innerHTML = NAV_ITEMS.map(renderRailItem).join('');
  if (drawerRoot) drawerRoot.innerHTML = NAV_ITEMS.map(renderDrawerItem).join('');
}

function renderRailItem(it) {
  return `
    <li class="rail-item" data-target="${escapeAttr(it.target)}" data-key="${escapeAttr(it.key)}">
      <button type="button" class="rail-btn" aria-label="${escapeAttr(it.label)}">
        <span class="rail-dot" aria-hidden="true"></span>
        <span class="rail-pill">
          <span class="rail-pill-label">${escapeHtml(it.sub)}</span>
        </span>
      </button>
    </li>`;
}

function renderDrawerItem(it) {
  return `
    <li class="m-nav-item" data-target="${escapeAttr(it.target)}" data-key="${escapeAttr(it.key)}">
      <button type="button" class="m-nav-btn">
        <i class="${escapeAttr(it.icon)}"></i>
        <span class="m-nav-label">${escapeHtml(it.label)}</span>
        <span class="m-nav-sub">${escapeHtml(it.sub)}</span>
      </button>
    </li>`;
}

// -----------------------------------------------------------
// 点击 & 跳转
// -----------------------------------------------------------

/**
 * 绑定导航点击事件（平滑滚动到目标区块）
 * @param {HTMLElement[]} roots - 多个导航容器
 * @param {Function} [onJump] - 点击后的回调
 */
export function bindNavClick(roots, onJump) {
  roots.filter(Boolean).forEach((root) => {
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-target]');
      if (!btn) return;
      scrollToSection(btn.dataset.target);
      onJump?.();
    });
  });
}

/** 平滑滚动到区块 */
export function scrollToSection(sectionId) {
  scrollToElement(sectionId);
}

// -----------------------------------------------------------
// 观察者：滚动高亮
// -----------------------------------------------------------

/**
 * 观察全部区块，实时高亮激活项 & 触发入场动画
 * @param {HTMLElement[]} navRoots
 * @returns {IntersectionObserver|null}
 */
export function observeActiveSection(navRoots) {
  const sections = getPageSections();
  if (!sections.length) return null;

  const navs = navRoots.filter(Boolean);
  const visibleMap = new Map();

  const setActive = (key) => {
    for (const root of navs) {
      root.querySelectorAll('[data-key]').forEach((item) => {
        item.classList.toggle('active', item.dataset.key === key);
      });
    }
  };

  const pickBestKey = () => {
    let bestKey = null;
    let bestRatio = 0;
    visibleMap.forEach((ratio, key) => {
      if (ratio > bestRatio) {
        bestRatio = ratio;
        bestKey = key;
      }
    });
    return bestKey;
  };

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const key = entry.target.dataset.sectionKey;
      if (entry.isIntersecting) {
        visibleMap.set(key, entry.intersectionRatio);
        entry.target.classList.add('is-visible');
      } else {
        visibleMap.delete(key);
      }
    }
    const bestKey = pickBestKey();
    if (bestKey) setActive(bestKey);
  }, OBSERVER_OPTIONS);

  sections.forEach((s) => observer.observe(s));
  return observer;
}

// -----------------------------------------------------------
// 区块翻页（由键盘方向键调用）
// -----------------------------------------------------------

/** 获取当前页面内全部 .page-section 元素（每次调用都重新查询，支持动态作品区块） */
export function getPageSections() {
  return Array.from(document.querySelectorAll('.page-section'));
}

/**
 * 根据当前滚动位置返回视口中心最近的区块索引
 * @param {HTMLElement[]} sections
 */
export function findCurrentSectionIdx(sections) {
  const viewCenter = window.innerHeight / 2;
  let bestIdx = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < sections.length; i++) {
    const rect = sections[i].getBoundingClientRect();
    const score = -Math.abs(rect.top + rect.height / 2 - viewCenter);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * 向上/向下翻至相邻区块
 * @param {1|-1} direction
 * @returns {boolean} 是否确实发生了切换
 */
export function pagingSection(direction) {
  const sections = getPageSections();
  if (!sections.length) return false;

  const currentIdx = findCurrentSectionIdx(sections);
  const targetIdx =
    direction > 0
      ? Math.min(sections.length - 1, currentIdx + 1)
      : Math.max(0, currentIdx - 1);

  if (targetIdx === currentIdx) return false;
  sections[targetIdx].scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

// -----------------------------------------------------------
// 移动端抽屉
// -----------------------------------------------------------

/**
 * 初始化移动端抽屉控件
 * @returns {{open: Function, close: Function}}
 */
export function setupMobileDrawer() {
  const btn = document.getElementById('mobile-nav-btn');
  const drawer = document.getElementById('mobile-nav-drawer');
  const mask = drawer?.querySelector('.mobile-nav-mask');
  const closeBtn = document.getElementById('mobile-nav-close');

  const open = () => drawer?.classList.add('open');
  const close = () => drawer?.classList.remove('open');

  btn?.addEventListener('click', open);
  mask?.addEventListener('click', close);
  closeBtn?.addEventListener('click', close);

  return { open, close };
}
