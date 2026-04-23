/**
 * 搜索模块：顶栏搜索框的输入与跨主题定位
 * -----------------------------------------------------------
 * 设计要点：
 *  1. 扁平化索引：themes × works → flat array，避免每次搜索都嵌套遍历；
 *  2. DOM 副作用（focus/scroll）与纯查找逻辑解耦；
 *  3. 外部可通过 rebuildSearchIndex 在数据源变化后重建索引；
 *  4. 查询关键词以 "\u0001" 分隔各字段，避免跨字段误匹配。
 */

import { showToast } from './toast.js';
import { scrollToElement } from './utils.js';

const FIELD_SEP = ' \u0001 ';
const HIT_HIGHLIGHT_MS = 2600;
const TOPBAR_OFFSET_EXTRA = 16;
const DEFAULT_TOPBAR_HEIGHT = 64;

// 扁平化索引：{ themeId, themeName, work, haystack }
let searchIndex = [];

/**
 * 构建/重建搜索索引
 * @param {Array} themes
 */
export function buildSearchIndex(themes) {
  const next = [];
  for (const theme of themes) {
    for (const work of theme.works || []) {
      const parts = [
        work.title || '',
        work.description || '',
        ...(Array.isArray(work.tags) ? work.tags : []),
      ];
      next.push({
        themeId: theme.id,
        themeName: theme.name,
        work,
        haystack: parts.join(FIELD_SEP).toLowerCase(),
      });
    }
  }
  searchIndex = next;
}

/** 别名：语义更清晰 */
export const rebuildSearchIndex = buildSearchIndex;

/**
 * 绑定顶栏搜索框交互
 * @param {Object} refs - { searchInput, searchIcon, searchKbd }
 * @param {Function} onHit - 命中后的回调 (hit) => void
 */
export function bindTopbarSearch(refs, onHit) {
  const { searchInput, searchIcon, searchKbd } = refs;
  if (!searchInput) return;

  const submit = () => performSearch(searchInput.value, onHit, searchInput);

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'Escape') {
      searchInput.blur();
    }
  });

  const triggerFromAffordance = (e) => {
    e.preventDefault();
    if (searchInput.value.trim()) submit();
    else searchInput.focus();
  };
  searchIcon?.addEventListener('click', triggerFromAffordance);
  searchKbd?.addEventListener('click', triggerFromAffordance);
}

/** 将焦点聚焦到搜索框（"/" 快捷键用） */
export function focusSearch(searchInput) {
  if (!searchInput) return;
  searchInput.focus();
  searchInput.select?.();
}

/**
 * 执行搜索并回调
 * @param {string} rawQuery
 * @param {Function} onHit
 * @param {HTMLInputElement} searchInput
 */
function performSearch(rawQuery, onHit, searchInput) {
  const query = (rawQuery || '').trim();
  if (!query) {
    showToast('请输入搜索关键词', 'warn');
    return;
  }

  const q = query.toLowerCase();
  const hit = searchIndex.find((item) => item.haystack.includes(q));

  if (!hit) {
    showToast(`未找到与「${query}」相关的作品`, 'warn');
    return;
  }

  showToast(`找到「${hit.work.title}」· ${hit.themeName}`);
  onHit?.(hit);
  searchInput?.blur();
}

/**
 * 滚动到指定作品卡片并添加高亮动画
 * @param {string} workId
 */
export function focusWork(workId) {
  const el = document.getElementById(`work-${workId}`);
  if (!el) return;

  // 留出 sticky 顶栏高度 + 16px 富余
  const topbar = document.querySelector('.topbar');
  const offset =
    (topbar?.getBoundingClientRect().height || DEFAULT_TOPBAR_HEIGHT) +
    TOPBAR_OFFSET_EXTRA;
  scrollToElement(el, offset);

  // 清除上一次高亮再添加，确保动画重新播放
  document
    .querySelectorAll('.work-card.is-search-hit')
    .forEach((c) => c.classList.remove('is-search-hit'));

  requestAnimationFrame(() => {
    el.classList.add('is-search-hit');
    setTimeout(() => el.classList.remove('is-search-hit'), HIT_HIGHLIGHT_MS);
  });
}
