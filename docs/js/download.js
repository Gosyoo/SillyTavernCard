/**
 * 下载模块：作品卡片"下载原图"按钮的交互与文件下载
 * -----------------------------------------------------------
 * - 优先使用 fetch + blob 触发下载，以避免跨标签跳转；
 * - fetch 失败（常见于 CORS 限制）时降级为直接打开链接。
 */

import { showToast } from './toast.js';

const DEFAULT_ICON = 'ri-download-cloud-2-line';
const DEFAULT_LABEL = '下载原图';
const RESET_DELAY = 2200;
const BLOB_REVOKE_DELAY = 4000;

/**
 * 处理点击下载按钮
 * @param {HTMLElement} btn - 触发下载的按钮，带 data-url/filename/title
 */
export async function handleDownload(btn) {
  const { url, filename = 'artwork.webp', title = '作品' } = btn.dataset;
  if (!url) {
    showToast('下载链接暂未配置', 'warn');
    return;
  }

  const label = btn.querySelector('.btn-label');
  const icon = btn.querySelector('i');

  setButtonState(btn, label, icon, {
    busy: true,
    labelText: '下载中',
    iconClass: 'ri-loader-4-line ri-spin',
  });

  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (!resp.ok) throw new Error('network error');
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);
    triggerDownload(objectUrl, filename);
    setTimeout(() => URL.revokeObjectURL(objectUrl), BLOB_REVOKE_DELAY);

    markDone(btn, label, icon, '已下载', 'ri-check-line');
    showToast(`「${title}」已送达你的设备 ✦`);
  } catch (_) {
    // 跨域或网络失败 → 降级打开链接
    try {
      triggerDownload(url, filename);
      markDone(btn, label, icon, '已触发', 'ri-external-link-line');
      showToast(`「${title}」已在新标签页打开，可右键保存图像`);
    } catch (_e) {
      resetButton(btn, label, icon);
      showToast('下载失败，请稍后再试', 'warn');
    }
  }
}

// ---------- 内部工具 ----------

function triggerDownload(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.rel = 'noopener';
  a.target = '_self';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => a.remove(), 100);
}

function setButtonState(btn, label, icon, { busy, labelText, iconClass }) {
  btn.classList.toggle('is-downloading', busy);
  btn.disabled = busy;
  if (label && labelText) label.textContent = labelText;
  if (icon && iconClass) icon.className = iconClass;
}

function markDone(btn, label, icon, text, iconClass) {
  btn.classList.remove('is-downloading');
  btn.classList.add('is-done');
  if (label) label.textContent = text;
  if (icon) icon.className = iconClass;
  setTimeout(() => resetButton(btn, label, icon), RESET_DELAY);
}

function resetButton(btn, label, icon) {
  btn.classList.remove('is-downloading', 'is-done');
  btn.disabled = false;
  if (label) label.textContent = DEFAULT_LABEL;
  if (icon) icon.className = DEFAULT_ICON;
}
