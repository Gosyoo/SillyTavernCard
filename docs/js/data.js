/**
 * 数据模块：主题 / 作品 / 更多作品 —— 全量可配置
 * -----------------------------------------------------------
 * 设计目标：
 *  - 主题、作品、更多作品均从外部 JSON 配置加载：
 *      · data/themes.json                —— 主题列表（标题/描述/图片/各数据文件路径）
 *      · data/works/<themeId>.json       —— 对应主题的作品列表
 *      · data/more/<themeId>.json        —— 对应主题 "更多作品" 页的分页数据
 *
 *  - 作品可配置项（见 data/works/*.json 中的 works[*]）：
 *      · id / title / description / cover / downloadUrl / filename / tags
 *
 *  - 更多作品可配置项（见 data/more/*.json 中的 items[*]）：
 *      · image / title / description
 *
 *  - 使用 top-level await 保持对调用方的同步导出语义：
 *    `import { themes, moreItems } from './data.js'` 使用方式无需改动。
 * ----------------------------------------------------------- */

// -----------------------------------------------------------
// 配置文件 URL 解析
// -----------------------------------------------------------

/** 以当前模块路径为基准，解析配置文件的绝对 URL。 */
const resolveUrl = (relPath) =>
  new URL(`../data/${relPath}`, import.meta.url).toString();

const THEMES_URL = resolveUrl('themes.json');

// -----------------------------------------------------------
// 兜底配置：加载失败时使用，避免白屏
// -----------------------------------------------------------

const FALLBACK_THEMES = [
  {
    id: 'desert',
    name: '沙漠幻梦',
    subtitle: 'Desert Reverie',
    description: '沙与星的叙事。',
    palette: [],
    decor: 'desert',
    worksFile: '',
    moreFile: '',
  },
];

// -----------------------------------------------------------
// 通用 JSON fetch 工具
// -----------------------------------------------------------

async function fetchJson(url) {
  const resp = await fetch(url, { cache: 'no-cache' });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
  return resp.json();
}

// -----------------------------------------------------------
// 加载主题配置
// -----------------------------------------------------------

async function loadThemesConfig() {
  try {
    const data = await fetchJson(THEMES_URL);
    const list = Array.isArray(data) ? data : data.themes;
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error('themes.json 为空或格式错误');
    }
    return list;
  } catch (err) {
    console.warn('[data.js] 加载主题配置失败，使用内置兜底：', err);
    return FALLBACK_THEMES;
  }
}

// -----------------------------------------------------------
// 加载单个主题对应的「作品」JSON
// -----------------------------------------------------------

async function loadWorksFor(themeCfg) {
  const rel = themeCfg.worksFile;
  if (!rel) return [];
  try {
    const data = await fetchJson(resolveUrl(rel));
    const list = Array.isArray(data) ? data : data.works;
    if (!Array.isArray(list)) return [];
    return list.map((w) => ({
      id: String(w.id || ''),
      title: w.title || '',
      description: w.description || '',
      cover: w.cover || '',
      downloadUrl: w.downloadUrl || w.cover || '',
      filename: w.filename || `${w.title || 'artwork'}.webp`,
      tags: Array.isArray(w.tags) ? w.tags : [],
    }));
  } catch (err) {
    console.warn(
      `[data.js] 主题「${themeCfg.id}」的作品配置加载失败：`,
      err
    );
    return [];
  }
}

// -----------------------------------------------------------
// 加载单个主题对应的「更多作品」JSON
// -----------------------------------------------------------

async function loadMoreItemsFor(themeCfg) {
  const rel = themeCfg.moreFile;
  if (!rel) return [];
  try {
    const data = await fetchJson(resolveUrl(rel));
    const list = Array.isArray(data) ? data : data.items;
    if (!Array.isArray(list)) return [];
    return list.map((it) => ({
      image: it.image || '',
      title: it.title || '',
      description: it.description || '',
    }));
  } catch (err) {
    console.warn(
      `[data.js] 主题「${themeCfg.id}」的更多作品配置加载失败：`,
      err
    );
    return [];
  }
}

// -----------------------------------------------------------
// 并行加载并合并
// -----------------------------------------------------------

const themesConfig = await loadThemesConfig();

const [worksList, moreList] = await Promise.all([
  Promise.all(themesConfig.map((cfg) => loadWorksFor(cfg))),
  Promise.all(themesConfig.map((cfg) => loadMoreItemsFor(cfg))),
]);

/**
 * 最终导出：主题数组（元信息 + 作品列表）
 * 字段兼容之前的 data.js，上层无需改动。
 */
export const themes = themesConfig.map((cfg, i) => ({
  id: cfg.id,
  name: cfg.name,
  subtitle: cfg.subtitle || '',
  description: cfg.description || '',
  image: cfg.image || '',
  palette: Array.isArray(cfg.palette) ? cfg.palette : [],
  decor: cfg.decor || cfg.id,
  works: worksList[i] || [],
}));

/**
 * 以主题 id 为键的 "更多作品" 映射。
 * 结构：{ [themeId: string]: Array<{ image, title, description }> }
 * 与原 `more-data.js` 的 `moreItems` 保持一致，上层调用无需改动。
 */
export const moreItems = themesConfig.reduce((acc, cfg, i) => {
  acc[cfg.id] = moreList[i] || [];
  return acc;
}, {});
