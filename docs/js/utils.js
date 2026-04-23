/**
 * 通用工具模块：DOM 查询、HTML/属性转义、节流防抖
 * -----------------------------------------------------------
 * 目标：为所有业务模块提供统一、零依赖的基础能力，消除重复代码。
 */

/** HTML 文本转义（用于插入到元素正文） */
export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 属性值转义（用于插入到属性中） */
export function escapeAttr(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');
}

/** 单元素查询 */
export const $ = (sel, root = document) => root.querySelector(sel);
/** 多元素查询（返回真数组） */
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/**
 * 判断事件目标是否为可输入元素（input/textarea/select/contenteditable）
 * 用于全局快捷键避免拦截用户正常输入。
 */
export function isEditableTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return !!el.isContentEditable;
}

/**
 * 用 rAF 合并高频事件（如 resize、pointermove）
 * @param {Function} fn
 */
export function rafThrottle(fn) {
  let ticking = false;
  let lastArgs = null;
  return function throttled(...args) {
    lastArgs = args;
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      fn.apply(this, lastArgs);
    });
  };
}

/**
 * 平滑滚动到指定元素顶部（可指定额外偏移，用于 sticky 头部）
 * @param {HTMLElement|string} target - 元素或其 id
 * @param {number} offset - 额外向上偏移像素（默认 0）
 */
export function scrollToElement(target, offset = 0) {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
}
