/**
 * 渲染模块：主题标签、主题简介、作品网格
 * -----------------------------------------------------------
 * 设计要点：
 *  - 纯函数渲染：renderXxx(root, data) 仅更新 root.innerHTML；
 *  - 轮播逻辑已剥离到 carousel.js，本模块只负责模板拼装；
 *  - 所有 HTML 片段通过 escapeHtml/escapeAttr 做安全转义；
 *  - 导出 getThemeById 便于外部 O(1) 查找主题。
 */
import { escapeHtml, escapeAttr } from './utils.js';
import { createIntroCarousel } from './carousel.js';

// -----------------------------------------------------------
// 常量：占位 SVG / 主题图标
// -----------------------------------------------------------

/** 图片加载失败时的占位线稿 */
const PLACEHOLDER_SVG = `
<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="8" y="8" width="104" height="74" rx="4" stroke-dasharray="4 4"/>
  <circle cx="38" cy="38" r="6"/>
  <path d="M18 70 L 44 48 L 66 64 L 84 48 L 104 70"/>
</svg>`;

/** 主题卡片封面加载失败时展示的线稿图标 */
const THEME_ICONS = {
  desert: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="36" cy="16" r="6"/>
    <path d="M4 34 Q 14 28, 24 34 T 44 34"/>
    <path d="M4 40 Q 14 36, 24 40 T 44 40" opacity="0.6"/>
  </svg>`,
  cosmos: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="24" cy="24" r="10"/>
    <ellipse cx="24" cy="24" rx="18" ry="4" stroke-dasharray="2 3"/>
  </svg>`,
  oasis: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
    <path d="M24 42 L 24 22"/>
    <path d="M24 22 Q 14 18, 10 8 Q 20 12, 24 22"/>
    <path d="M24 22 Q 34 18, 38 8 Q 28 12, 24 22"/>
  </svg>`,
  horizon: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="24" cy="22" r="8"/>
    <line x1="14" y1="30" x2="34" y2="30"/>
    <path d="M4 38 L 14 32 L 24 38 L 34 32 L 44 38"/>
  </svg>`,
};

// -----------------------------------------------------------
// 主题卡片横向滚动列表
// -----------------------------------------------------------

/**
 * 渲染主题导航
 * @param {HTMLElement} root
 * @param {Array} themes
 * @param {string} activeId
 */
export function renderThemeTabs(root, themes, activeId) {
  if (!root) return;

  root.innerHTML = themes.map((t) => renderThemeTabCard(t, activeId)).join('');

  // 异步判断：内容是否溢出容器，以决定对齐方式
  requestAnimationFrame(() => updateThemeTabsScrollable(root));
}

function renderThemeTabCard(t, activeId) {
  const coverImg = t.image || t.works?.[0]?.cover || '';
  const isActive = t.id === activeId;
  return `
    <button
      type="button"
      class="theme-tab-card${isActive ? ' active' : ''}"
      data-theme-id="${escapeAttr(t.id)}"
      aria-pressed="${isActive}"
    >
      <span class="tab-card-cover" aria-hidden="true">
        <img
          src="${escapeAttr(coverImg)}"
          alt=""
          loading="lazy"
          decoding="async"
          onerror="this.style.display='none'"
        />
        <span class="tab-card-cover-fallback">${THEME_ICONS[t.id] || ''}</span>
      </span>
      <span class="tab-card-body">
        <span class="tab-card-name">${escapeHtml(t.name)}</span>
        <span class="tab-card-sub">${escapeHtml(t.subtitle)}</span>
        <span class="tab-card-cta">查看作品 <i class="ri-arrow-right-line"></i></span>
      </span>
    </button>`;
}

/** 根据内容是否溢出切换对齐方式（溢出则左对齐+可滚动，否则居中） */
export function updateThemeTabsScrollable(root) {
  if (!root) return;
  const isScrollable = root.scrollWidth - root.clientWidth > 1;
  root.classList.toggle('is-scrollable', isScrollable);
}

// -----------------------------------------------------------
// 主题简介（左右分栏 + 右侧图片轮播）
// -----------------------------------------------------------

// 轮播实例销毁器：同一时间只存在一个
let destroyCarousel = null;

/**
 * 渲染主题简介
 * @param {HTMLElement} root
 * @param {Object} theme
 */
export function renderThemeIntro(root, theme) {
  if (!root) return;

  // 取前 4 张作品作为轮播图与文案联动
  const slides = (theme.works || []).slice(0, 4).map((w) => ({
    cover: w.cover,
    title: w.title || theme.name || '',
    desc: w.description || theme.description || '',
  }));
  const first = slides[0] || { title: theme.name || '', desc: theme.description || '' };

  root.innerHTML = renderIntroShell(theme, first, slides);

  // 先销毁旧实例再创建新实例
  destroyCarousel?.();
  destroyCarousel = createIntroCarousel(root, slides);
}

function renderIntroShell(theme, first, slides) {
  return `
    <div class="intro-shell fade-in-up">
      <div class="intro-col intro-col-left">
        <p class="intro-sub">${escapeHtml(theme.subtitle)}</p>
        <h2 class="intro-title js-intro-title">${escapeHtml(first.title)}</h2>
        <p class="intro-desc js-intro-desc">${escapeHtml(first.desc)}</p>
        <div class="intro-actions">
          <button type="button" class="btn-learn-more js-learn-more" data-theme-id="${escapeAttr(theme.id)}">
            <span class="btn-learn-more-label">LEARN MORE</span>
            <i class="ri-arrow-right-line"></i>
          </button>
        </div>
      </div>

      <div class="intro-col intro-col-right">
        <div class="intro-carousel" data-carousel>
          <div class="intro-carousel-frame">
            <div class="intro-carousel-track">
              ${slides.map(renderIntroSlide).join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderIntroSlide(s, idx) {
  return `
    <div class="intro-slide" data-slide-index="${idx}">
      <img
        src="${escapeAttr(s.cover)}"
        alt="${escapeHtml(s.title)}"
        loading="lazy"
        decoding="async"
        draggable="false"
        onerror="this.style.display='none'"
      />
    </div>`;
}

// -----------------------------------------------------------
// 作品网格
// -----------------------------------------------------------

/**
 * 渲染作品区块
 * @param {HTMLElement} root
 * @param {Object} theme
 */
export function renderWorks(root, theme) {
  if (!root) return;

  const total = theme.works.length;
  const cards = theme.works.map(renderWorkCard).join('');

  root.innerHTML = `
    <section class="page-section section-works-grid" id="section-works" data-section-key="works">
      <div class="section-inner works-grid-inner">
        <p class="section-eyebrow font-hand">◦ 作品集 · Gallery</p>
        <h2 class="section-heading font-display">${escapeHtml(theme.name)} · Works</h2>
        <p class="section-lead font-serif_cn">
          共 ${String(total).padStart(2, '0')} 件作品 — 轻触卡片，聆听每一帧画面背后的故事。
        </p>
        <div class="works-grid">${cards}</div>
      </div>
    </section>
  `;
}

/** 渲染单张作品卡片 */
function renderWorkCard(w) {
  const filename = w.filename || `${w.title}.webp`;
  return `
    <article class="work-card fade-in-up" id="work-${escapeAttr(w.id)}" data-work-id="${escapeAttr(w.id)}">
      <img
        class="work-card-img"
        src="${escapeAttr(w.cover)}"
        alt="${escapeHtml(w.title)}"
        loading="lazy"
        decoding="async"
        onload="this.classList.add('loaded')"
        onerror="this.onerror=null; this.classList.remove('loaded'); this.style.display='none';"
      />
      <div class="work-card-placeholder">${PLACEHOLDER_SVG}</div>
      <div class="work-card-mask" aria-hidden="true"></div>
      <div class="work-card-content">
        <h3 class="work-card-title">${escapeHtml(w.title)}</h3>
        <p class="work-card-desc">${escapeHtml(w.description)}</p>
        <div class="work-card-actions">
          <button
            type="button"
            class="btn-outline-light js-download"
            data-url="${escapeAttr(w.downloadUrl)}"
            data-filename="${escapeAttr(filename)}"
            data-title="${escapeAttr(w.title)}"
            aria-label="下载 ${escapeHtml(w.title)}"
          >
            <i class="ri-download-cloud-2-line"></i>
            <span class="btn-label">下载原图</span>
          </button>
        </div>
      </div>
    </article>`;
}
