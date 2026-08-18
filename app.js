/* ============================================================
   GERTRUDE STOCK — app.js
   Point d'entrée : routeur (hash), navigation, toasts, recherche
   globale, filtres de période partagés par le dashboard.
   ============================================================ */

const ICON = (name, extra = '') =>
  `<i data-lucide="${name}" ${extra}></i>`;

const APP = {
  route: 'dashboard',
  period: 'all', // 'today' | '7' | '30' | 'year' | 'all'
  searchTerm: '',
};

const ROUTES = {
  dashboard: { label: 'Dashboard', icon: 'layout-dashboard', render: () => window.Dashboard.render() },
  ventes: { label: 'Ventes', icon: 'shopping-bag', render: () => window.Ventes.render() },
  stock: { label: 'Stock', icon: 'boxes', render: () => window.Stock.render() },
  achats: { label: 'Achats', icon: 'truck', render: () => window.Achats.render() },
  depenses: { label: 'Dépenses', icon: 'wallet', render: () => window.Depenses.render() },
  statistiques: { label: 'Stats', icon: 'bar-chart-3', render: () => window.Statistiques.render() },
  parametres: { label: 'Paramètres', icon: 'settings', render: () => window.Parametres.render() },
};

const PRIMARY_MOBILE = ['dashboard', 'ventes', 'stock', 'statistiques'];
const MORE_MOBILE = ['achats', 'depenses', 'parametres'];

/* ---------- Toasts ---------- */
function toast(message, type = 'info', title = '') {
  const wrap = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  const icons = { success: 'check-circle-2', error: 'x-circle', warning: 'alert-triangle', info: 'info' };
  el.innerHTML = `
    <div class="toast__icon">${ICON(icons[type] || 'info')}</div>
    <div class="toast__body">
      ${title ? `<div class="toast__title">${title}</div>` : ''}
      <div class="toast__msg">${message}</div>
    </div>
    <button class="toast__close" aria-label="Fermer">${ICON('x')}</button>
  `;
  wrap.appendChild(el);
  renderIcons();
  requestAnimationFrame(() => el.classList.add('is-visible'));
  const remove = () => {
    el.classList.remove('is-visible');
    setTimeout(() => el.remove(), 250);
  };
  el.querySelector('.toast__close').addEventListener('click', remove);
  setTimeout(remove, 4200);
}
window.toast = toast;

/* ---------- Icônes (Lucide) ---------- */
function renderIcons() {
  if (window.lucide) window.lucide.createIcons();
}
window.renderIcons = renderIcons;

/* ---------- Formatage ---------- */
const fmtMoney = (n) =>
  (Number(n) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const fmtNum = (n) => (Number(n) || 0).toLocaleString('fr-FR');
const fmtDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};
window.fmtMoney = fmtMoney;
window.fmtNum = fmtNum;
window.fmtDate = fmtDate;

/* ---------- Navigation / routeur ---------- */
function currentRouteFromHash() {
  const h = (location.hash || '#dashboard').replace('#', '');
  return ROUTES[h] ? h : 'dashboard';
}

function buildNav() {
  const desktop = document.getElementById('sidebar-nav');
  desktop.innerHTML = Object.entries(ROUTES).map(([key, r]) => `
    <a href="#${key}" class="sidenav__link" data-route="${key}">
      ${ICON(r.icon)}<span>${r.label}</span>
    </a>`).join('');

  const bottom = document.getElementById('bottom-nav');
  bottom.innerHTML = PRIMARY_MOBILE.map((key) => {
    const r = ROUTES[key];
    return `<a href="#${key}" class="bottomnav__link" data-route="${key}">
      ${ICON(r.icon)}<span>${r.label}</span>
    </a>`;
  }).join('') + `
    <button class="bottomnav__link" id="more-toggle" type="button">
      ${ICON('more-horizontal')}<span>Plus</span>
    </button>`;

  const moreMenu = document.getElementById('more-menu');
  moreMenu.innerHTML = MORE_MOBILE.map((key) => {
    const r = ROUTES[key];
    return `<a href="#${key}" class="more-menu__link" data-route="${key}">
      ${ICON(r.icon)}<span>${r.label}</span>
    </a>`;
  }).join('');

  document.getElementById('more-toggle').addEventListener('click', () => {
    moreMenu.classList.toggle('is-open');
  });
}

function highlightNav(route) {
  document.querySelectorAll('[data-route]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.route === route);
  });
  document.getElementById('more-menu').classList.remove('is-open');
  const isMore = MORE_MOBILE.includes(route);
  document.getElementById('more-toggle').classList.toggle('is-active', isMore);
}

async function navigate() {
  const route = currentRouteFromHash();
  APP.route = route;
  highlightNav(route);
  document.getElementById('page-title').textContent = ROUTES[route].label;
  const main = document.getElementById('view');
  main.classList.add('is-loading');
  try {
    await ROUTES[route].render();
  } catch (err) {
    console.error(err);
    main.innerHTML = `<div class="empty-state">${ICON('alert-triangle')}<p>Une erreur est survenue lors du chargement de la page.</p></div>`;
    renderIcons();
  }
  main.classList.remove('is-loading');
  renderIcons();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ---------- Recherche globale ---------- */
async function globalSearch(term) {
  term = term.trim().toLowerCase();
  if (!term) return { products: [], sales: [] };
  const [products, sales] = await Promise.all([DB.dbGetAll('products'), DB.dbGetAll('sales')]);
  const matchProducts = products.filter((p) =>
    p.name.toLowerCase().includes(term) || p.id.toLowerCase().includes(term) || p.color.toLowerCase().includes(term));
  const matchSales = sales.filter((s) =>
    (s.orderNumber || '').toLowerCase().includes(term) ||
    (s.platform || '').toLowerCase().includes(term) ||
    (s.productName || '').toLowerCase().includes(term) ||
    s.id.toLowerCase().includes(term));
  return { products: matchProducts, sales: matchSales };
}

function setupGlobalSearch() {
  const input = document.getElementById('global-search');
  const panel = document.getElementById('search-results');
  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const val = input.value;
    timer = setTimeout(async () => {
      if (!val.trim()) { panel.classList.remove('is-open'); panel.innerHTML = ''; return; }
      const { products, sales } = await globalSearch(val);
      const rows = [
        ...products.slice(0, 5).map((p) => `
          <a href="#stock" class="search-result">
            ${ICON('box')}<div><strong>${p.name}</strong><span>${p.id} · Produit</span></div>
          </a>`),
        ...sales.slice(0, 5).map((s) => `
          <a href="#ventes" class="search-result">
            ${ICON('receipt')}<div><strong>${s.productName}</strong><span>${s.id} · ${s.platform} · ${fmtDate(s.date)}</span></div>
          </a>`),
      ];
      panel.innerHTML = rows.length ? rows.join('') : `<div class="search-result search-result--empty">Aucun résultat</div>`;
      panel.classList.add('is-open');
      renderIcons();
    }, 180);
  });
  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && e.target !== input) panel.classList.remove('is-open');
  });
}

/* ---------- Modales génériques ---------- */
let modalGeneration = 0;

function openModal(title, bodyHtml, { size = '' } = {}) {
  const myGeneration = ++modalGeneration;
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-overlay" id="modal-overlay">
      <div class="modal ${size}" role="dialog" aria-modal="true">
        <div class="modal__header">
          <h3>${title}</h3>
          <button class="modal__close" id="modal-close" aria-label="Fermer">${ICON('x')}</button>
        </div>
        <div class="modal__body">${bodyHtml}</div>
      </div>
    </div>`;
  renderIcons();
  const overlay = document.getElementById('modal-overlay');
  requestAnimationFrame(() => overlay.classList.add('is-visible'));
  document.getElementById('modal-close').addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', escCloseOnce);
}
function escCloseOnce(e) {
  if (e.key === 'Escape') closeModal();
}
function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay) return;
  const generationAtClose = modalGeneration;
  overlay.classList.remove('is-visible');
  document.removeEventListener('keydown', escCloseOnce);
  setTimeout(() => {
    // N'efface le contenu que si aucun nouveau modal n'a été ouvert entre-temps
    // (évite qu'une fermeture différée n'efface la modale suivante, ex: confirmation de vente).
    if (modalGeneration === generationAtClose) {
      document.getElementById('modal-root').innerHTML = '';
    }
  }, 200);
}
window.openModal = openModal;
window.closeModal = closeModal;

/* ---------- Confirmation élégante ---------- */
function confirmDialog(message, { danger = false } = {}) {
  return new Promise((resolve) => {
    openModal('Confirmation', `
      <p class="confirm-text">${message}</p>
      <div class="modal__actions">
        <button class="btn btn--ghost" id="confirm-cancel">Annuler</button>
        <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" id="confirm-ok">Confirmer</button>
      </div>
    `);
    document.getElementById('confirm-cancel').addEventListener('click', () => { closeModal(); resolve(false); });
    document.getElementById('confirm-ok').addEventListener('click', () => { closeModal(); resolve(true); });
  });
}
window.confirmDialog = confirmDialog;

/* ---------- Filtre de période (dashboard) ---------- */
function dateInPeriod(dateStr, period) {
  if (period === 'all') return true;
  const d = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'today') return d.getTime() === startOfDay.getTime();
  if (period === '7') { const from = new Date(startOfDay); from.setDate(from.getDate() - 6); return d >= from && d <= startOfDay; }
  if (period === '30') { const from = new Date(startOfDay); from.setDate(from.getDate() - 29); return d >= from && d <= startOfDay; }
  if (period === 'year') return d.getFullYear() === now.getFullYear();
  return true;
}
window.dateInPeriod = dateInPeriod;

/* ---------- Init ---------- */
async function initApp() {
  await DB.openDB();
  await DB.seedIfEmpty();
  buildNav();
  setupGlobalSearch();
  window.addEventListener('hashchange', navigate);
  if (!location.hash) location.hash = '#dashboard';
  await navigate();
  if (window.Sync) Sync.startAutoSync();
}

document.addEventListener('DOMContentLoaded', initApp);
