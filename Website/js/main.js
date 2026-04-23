/**
 * 主入口：启动初始化、主题切换、全局事件调度
 * -----------------------------------------------------------
 * 本模块仅负责：
 *  1. 维护全局状态 & DOM 引用；
 *  2. 协调各子模块（渲染 / 导航 / 下载 / 搜索 / 提示）；
 *  3. 使用"点击策略表"实现可扩展的全局点击委托；
 *  4. 绑定全局键盘与 resize 事件。
 */
import { themes, moreItems } from './data.js';
import {
  renderThemeTabs,
  renderThemeIntro,
  renderWorks,
  updateThemeTabsScrollable,
} from './render.js';
import {
  renderNav,
  bindNavClick,
  observeActiveSection,
  setupMobileDrawer,
  scrollToSection,
  pagingSection,
} from './nav.js';
import { handleDownload } from './download.js';
import {
  buildSearchIndex,
  bindTopbarSearch,
  focusSearch,
  focusWork,
} from './search.js';
import { $, isEditableTarget } from './utils.js';
import { showToast } from './toast.js';

// -----------------------------------------------------------
// 全局状态 & DOM 引用
// -----------------------------------------------------------

const state = {
  activeThemeId: themes[0]?.id,
  observer: null,
};

// 主题 id → 主题对象，O(1) 查询
const themeMap = new Map(themes.map((t) => [t.id, t]));

const refs = {
  tabs: $('#theme-tabs'),
  intro: $('#theme-intro'),
  worksRoot: $('#works-sections'),
  rail: $('#rail-list'),
  mobileNavList: $('#mobile-nav-list'),
  searchInput: $('.topbar-search-input'),
  searchIcon: $('.topbar-search-icon'),
  searchKbd: $('.topbar-search-kbd'),
};

// -----------------------------------------------------------
// 主题切换（核心行为）
// -----------------------------------------------------------

/**
 * @param {string} themeId
 * @param {{ scrollToIntro?: boolean }} [opts]
 */
function switchTheme(themeId, opts = {}) {
  const theme = themeMap.get(themeId);
  if (!theme) return;

  state.activeThemeId = themeId;
  document.body.setAttribute('data-theme', themeId);

  renderThemeTabs(refs.tabs, themes, themeId);
  renderThemeIntro(refs.intro, theme);
  renderWorks(refs.worksRoot, theme);

  // 作品区每次重新生成，需要重新监听
  state.observer?.disconnect();
  requestAnimationFrame(() => {
    state.observer = observeActiveSection([refs.rail, refs.mobileNavList]);
  });

  if (opts.scrollToIntro) {
    requestAnimationFrame(() => scrollToSection('section-intro'));
  }
}

// -----------------------------------------------------------
// 点击委托：基于"选择器 → 处理器"策略表
// -----------------------------------------------------------

/**
 * 每一条策略：{ selector, handler(el, event) }
 * 由上至下匹配，首个命中即执行，命中后立即 return；
 * handler 返回 true 表示已处理（对应 preventDefault 由处理器自己控制）。
 */
const CLICK_STRATEGIES = [
  {
    selector: '.topbar-nav-item',
    handler: onTopbarNavClick,
  },
  {
    selector: '.theme-tab-card',
    handler: onThemeCardClick,
  },
  {
    selector: '[data-scroll-to]',
    handler: (el) => scrollToSection(el.dataset.scrollTo),
  },
  {
    selector: '.js-next-work',
    handler: (el) => scrollToSection(el.dataset.next),
  },
  {
    selector: '.js-download',
    handler: (el, e) => {
      e.preventDefault();
      handleDownload(el);
    },
  },
  {
    selector: '.js-learn-more',
    handler: onLearnMoreClick,
  },
];

function onGlobalClick(e) {
  for (const { selector, handler } of CLICK_STRATEGIES) {
    const el = e.target.closest(selector);
    if (el) {
      handler(el, e);
      return;
    }
  }
}

function onTopbarNavClick(el) {
  el.closest('.topbar-nav')
    ?.querySelectorAll('.topbar-nav-item')
    .forEach((btn) => btn.classList.toggle('is-active', btn === el));
}

function onThemeCardClick(el) {
  const id = el.dataset.themeId;
  if (!id) return;
  const isSame = id === state.activeThemeId;
  switchTheme(id, { scrollToIntro: true });
  if (isSame) scrollToSection('section-intro');
}

function onLearnMoreClick(el, e) {
  e.preventDefault();
  const themeId = el.dataset.themeId || state.activeThemeId;
  const items = moreItems?.[themeId];
  if (!Array.isArray(items) || items.length === 0) {
    showToast('暂无更多内容', 'warn');
    return;
  }
  window.location.assign(`more.html?theme=${encodeURIComponent(themeId)}`);
}

// -----------------------------------------------------------
// 键盘快捷键
// -----------------------------------------------------------

const PAGING_KEYS_DOWN = new Set(['ArrowDown', 'PageDown']);
const PAGING_KEYS_UP = new Set(['ArrowUp', 'PageUp']);

function onGlobalKeydown(e) {
  // "/" 聚焦搜索框
  if (e.key === '/' && !isEditableTarget(e.target)) {
    e.preventDefault();
    focusSearch(refs.searchInput);
    return;
  }
  // 输入框内不拦截方向键
  if (isEditableTarget(e.target)) return;

  const down = PAGING_KEYS_DOWN.has(e.key);
  const up = PAGING_KEYS_UP.has(e.key);
  if (!down && !up) return;

  if (pagingSection(down ? 1 : -1)) e.preventDefault();
}

// -----------------------------------------------------------
// 搜索命中处理
// -----------------------------------------------------------

/**
 * 搜索命中：非当前主题时先切换，等渲染完成再定位作品
 * @param {{ themeId: string, work: Object }} hit
 */
function onSearchHit({ themeId, work }) {
  if (themeId === state.activeThemeId) {
    focusWork(work.id);
    return;
  }
  switchTheme(themeId);
  // 等作品 DOM 渲染 + 动画帧后再定位
  requestAnimationFrame(() => requestAnimationFrame(() => focusWork(work.id)));
}

// -----------------------------------------------------------
// 事件绑定 & 启动
// -----------------------------------------------------------

function bindEvents() {
  document.addEventListener('click', onGlobalClick);
  document.addEventListener('keydown', onGlobalKeydown);

  const drawer = setupMobileDrawer();
  bindNavClick([refs.rail, refs.mobileNavList], () => drawer.close());

  bindTopbarSearch(refs, onSearchHit);

  window.addEventListener('resize', () => updateThemeTabsScrollable(refs.tabs));
}

function init() {
  // 固定导航项：仅渲染一次
  renderNav(refs.rail, refs.mobileNavList);

  buildSearchIndex(themes);
  bindEvents();

  if (state.activeThemeId) switchTheme(state.activeThemeId);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
