/**
 * Toast 轻提示模块
 * -----------------------------------------------------------
 * 从 main.js 中剥离的独立模块，仅负责显示短暂的消息提示。
 */

const DEFAULT_DURATION = 2400;
const FADE_DURATION = 400;

// 延迟获取容器，避免模块加载时 DOM 尚未就绪
function getRoot() {
  return document.getElementById('toast-root');
}

/**
 * 显示 toast
 * @param {string} msg - 提示文本
 * @param {'info'|'warn'} type - 类型
 */
export function showToast(msg, type = 'info') {
  const root = getRoot();
  if (!root) return;

  const iconClass = type === 'warn' ? 'ri-error-warning-line' : 'ri-sparkling-2-line';

  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<i class="${iconClass}"></i><span></span>`;
  // 文本使用 textContent 注入，避免 XSS
  el.querySelector('span').textContent = msg;

  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));

  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), FADE_DURATION);
  }, DEFAULT_DURATION);
}
