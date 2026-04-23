/**
 * more.js — "更多作品"页（分页加载 + 可配置数据源）
 * -----------------------------------------------------------
 * - 从 URL ?theme=xxx 读取主题 id；
 * - 从 data.js 的 moreItems 取得该主题条目数组；
 * - 首屏渲染第一页（每页 PAGE_SIZE 条），点击"加载更多"追加下一页；
 * - 条目以"左图右文 / 右文左图"交替布局展示；
 * - IntersectionObserver 在条目进入视口时触发淡入。
 */

import { themes, moreItems } from './data.js';
import { escapeHtml, escapeAttr } from './utils.js';

const PAGE_SIZE = 10;
const REVEAL_OPTIONS = { rootMargin: '0px 0px -10% 0px', threshold: 0.05 };

// -----------------------------------------------------------
// 工具函数
// -----------------------------------------------------------

/** 根据 URL 参数选择主题，未找到则回退到第一个 */
function pickTheme() {
  const params = new URLSearchParams(location.search);
  const id = params.get('theme');
  return themes.find((t) => t.id === id) || themes[0];
}

/** 构建单条条目节点 */
function buildItemNode(item, globalIndex) {
  const reverse = globalIndex % 2 === 1;
  const article = document.createElement('article');
  article.className = 'more-item' + (reverse ? ' reverse' : '');
  article.innerHTML = `
    <div class="more-item-media">
      <img
        src="${escapeAttr(item.image)}"
        alt="${escapeHtml(item.title)}"
        loading="lazy"
        decoding="async"
        draggable="false"
      />
    </div>
    <div class="more-item-text">
      <h2 class="more-item-title">${escapeHtml(item.title)}</h2>
      <p class="more-item-desc">${escapeHtml(item.description || '')}</p>
    </div>
  `;
  return article;
}

// -----------------------------------------------------------
// 初始化主题与标题
// -----------------------------------------------------------

const theme = pickTheme();
document.title = `${theme.name} · 更多作品`;
document.body.setAttribute('data-theme', theme.id);

const titleEl = document.getElementById('more-title');
const subEl = document.getElementById('more-sub');
if (titleEl) titleEl.textContent = `${theme.name} · 更多作品`;
if (subEl) subEl.textContent = theme.subtitle || 'Infinite Gallery';

// -----------------------------------------------------------
// 数据源 & DOM 引用
// -----------------------------------------------------------

const allItems = Array.isArray(moreItems[theme.id]) ? moreItems[theme.id] : [];

const listEl = document.getElementById('more-list');
const loadMoreBtn = document.getElementById('more-load-more');
const loadMoreLabel = document.getElementById('more-load-more-label');
const endTipEl = document.getElementById('more-end-tip');

let renderedCount = 0;

// -----------------------------------------------------------
// 视口淡入观察者
// -----------------------------------------------------------

const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  }
}, REVEAL_OPTIONS);

// -----------------------------------------------------------
// 分页加载
// -----------------------------------------------------------

function loadNextPage() {
  if (!listEl) return;

  const slice = allItems.slice(renderedCount, renderedCount + PAGE_SIZE);
  if (slice.length === 0) {
    markAllLoaded();
    return;
  }

  const frag = document.createDocumentFragment();
  slice.forEach((item, i) => {
    const node = buildItemNode(item, renderedCount + i);
    frag.appendChild(node);
    revealObserver.observe(node);
  });
  listEl.appendChild(frag);

  renderedCount += slice.length;
  updateLoadMoreButton();
}

function updateLoadMoreButton() {
  if (!loadMoreBtn) return;

  const remaining = allItems.length - renderedCount;
  if (remaining <= 0) {
    markAllLoaded();
    return;
  }

  if (loadMoreLabel) {
    const nextCount = Math.min(PAGE_SIZE, remaining);
    loadMoreLabel.textContent = `加载更多（还剩 ${remaining} 件，下一页 ${nextCount} 件）`;
  }
  loadMoreBtn.disabled = false;
  loadMoreBtn.hidden = false;
  loadMoreBtn.style.display = '';
}

/** 数据耗尽：彻底隐藏按钮 + 显示结束提示 */
function markAllLoaded() {
  if (loadMoreBtn) {
    loadMoreBtn.hidden = true;
    loadMoreBtn.disabled = true;
    // 双保险：避免 hidden 被其它样式覆盖，导致残留按钮
    loadMoreBtn.style.display = 'none';
    if (loadMoreLabel) loadMoreLabel.textContent = '加载更多';
  }
  if (endTipEl) {
    endTipEl.hidden = false;
    endTipEl.textContent =
      renderedCount === 0
        ? '该主题暂无更多作品 · Empty Gallery'
        : '已抵达本次旅程的尽头 · End of Journey';
  }
}

// -----------------------------------------------------------
// 事件绑定
// -----------------------------------------------------------

function onLoadMoreClick() {
  if (!loadMoreBtn || loadMoreBtn.disabled) return;

  // 预判：本次点击是否会吃掉最后一批数据
  const willBeLast = allItems.length - renderedCount <= PAGE_SIZE;

  // 临时置灰防止连点
  loadMoreBtn.disabled = true;

  // 仅当"还有下一批"时显示"加载中…"中间态
  if (!willBeLast && loadMoreLabel) {
    loadMoreLabel.textContent = '加载中…';
  }

  // 放到下一帧，保证按钮态先刷新
  requestAnimationFrame(loadNextPage);
}

function bindEvents() {
  loadMoreBtn?.addEventListener('click', onLoadMoreClick);
}

// -----------------------------------------------------------
// 启动
// -----------------------------------------------------------

function init() {
  if (allItems.length === 0) {
    markAllLoaded();
    return;
  }
  bindEvents();
  loadNextPage(); // 首屏一页
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
