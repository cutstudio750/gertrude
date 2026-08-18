/* ============================================================
   GERTRUDE STOCK — stock.js
   Tableau du stock (desktop) / cartes (mobile), badges de statut,
   édition rapide des informations produit.
   ============================================================ */

const Stock = (() => {
  let search = '';

  function statusBadge(status) {
    const cls = { ok: 'badge--ok', warning: 'badge--warning', danger: 'badge--danger' }[status.level];
    return `<span class="badge ${cls}">${status.label}</span>`;
  }

  async function computeRows() {
    const [products, sales, settings] = await Promise.all([
      DB.dbGetAll('products'), DB.dbGetAll('sales'), DB.dbGet('settings', 'app'),
    ]);
    const threshold = settings?.lowStockThreshold ?? 2;
    return products.map((p) => {
      const current = DB.computeCurrentStock(p);
      const productSales = sales.filter((s) => s.productId === p.id);
      const ca = productSales.reduce((sum, s) => sum + s.total, 0);
      const profit = productSales.reduce((sum, s) => sum + s.profit, 0);
      return { ...p, current, ca, profit, status: DB.stockStatus(current, threshold) };
    });
  }

  async function render() {
    const view = document.getElementById('view');
    let rows = await computeRows();
    if (search.trim()) {
      const t = search.toLowerCase();
      rows = rows.filter((r) => r.name.toLowerCase().includes(t) || r.id.toLowerCase().includes(t) || r.color.toLowerCase().includes(t));
    }
    const totalStock = rows.reduce((s, r) => s + r.current, 0);
    const totalValue = rows.reduce((s, r) => s + r.current * r.price, 0);

    view.innerHTML = `
      <div class="view-header">
        <div>
          <h2 class="view-header__title">Stock</h2>
          <p class="view-header__subtitle">${fmtNum(totalStock)} casquette(s) · valeur ${fmtMoney(totalValue)}</p>
        </div>
        <div class="view-header__actions">
          <button class="btn btn--outline" id="export-stock-csv">${ICON('download')} CSV</button>
        </div>
      </div>

      <div class="filter-bar">
        <input type="text" id="stock-search" placeholder="Rechercher un produit..." value="${search}" />
      </div>

      <div class="table-wrap desktop-only">
        <table class="data-table data-table--stock">
          <thead><tr>
            <th>Image</th><th>ID</th><th>Produit</th><th>Couleur</th><th>Logo</th><th>Prix</th><th>Coût</th>
            <th>Stock init.</th><th>Acheté</th><th>Vendu</th><th>Stock actuel</th><th>CA</th><th>Bénéfice</th><th>Statut</th><th></th>
          </tr></thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td><img class="thumb" src="${r.imageUrl || placeholderImage()}" onerror="this.src=placeholderImage()" alt="${r.name}" /></td>
                <td class="mono">${r.id}</td>
                <td>${r.name}</td>
                <td>${r.color}</td>
                <td>${r.logo}</td>
                <td>${fmtMoney(r.price)}</td>
                <td>${fmtMoney(r.cost)}</td>
                <td>${r.initialStock}</td>
                <td>${r.purchasedStock}</td>
                <td>${r.soldStock}</td>
                <td><strong>${r.current}</strong></td>
                <td>${fmtMoney(r.ca)}</td>
                <td class="${r.profit >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(r.profit)}</td>
                <td>${statusBadge(r.status)}</td>
                <td><button class="icon-btn" data-edit="${r.id}" aria-label="Modifier">${ICON('pencil')}</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div class="card-list mobile-only">
        ${rows.map((r) => `
          <div class="record-card">
            <div class="record-card__top">
              <img class="thumb thumb--sm" src="${r.imageUrl || placeholderImage()}" onerror="this.src=placeholderImage()" alt="${r.name}" />
              <div style="flex:1">
                <strong>${r.name}</strong>
                <div class="record-card__meta">${r.id} · ${r.color}</div>
              </div>
              ${statusBadge(r.status)}
            </div>
            <div class="record-card__grid">
              <div><span>Stock actuel</span><strong>${r.current}</strong></div>
              <div><span>Prix</span>${fmtMoney(r.price)}</div>
              <div><span>CA</span>${fmtMoney(r.ca)}</div>
              <div><span>Bénéfice</span><span class="${r.profit >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(r.profit)}</span></div>
            </div>
            <button class="btn btn--ghost btn--sm" data-edit="${r.id}">${ICON('pencil')} Modifier</button>
          </div>`).join('')}
      </div>

      ${rows.length === 0 ? `<div class="empty-state">${ICON('search-x')}<p>Aucun produit trouvé.</p></div>` : ''}
    `;

    document.getElementById('stock-search').addEventListener('input', (e) => { search = e.target.value; render(); });
    document.getElementById('export-stock-csv').addEventListener('click', () => {
      exportCsv('produits', rows, [
        ['id', 'ID'], ['name', 'Produit'], ['color', 'Couleur'], ['logo', 'Logo'], ['price', 'Prix'], ['cost', 'Coût'],
        ['initialStock', 'Stock initial'], ['purchasedStock', 'Stock acheté'], ['soldStock', 'Stock vendu'],
        ['current', 'Stock actuel'], ['ca', 'CA'], ['profit', 'Bénéfice'],
      ]);
    });
    document.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => openEditModal(btn.dataset.edit));
    });
  }

  async function openEditModal(productId) {
    const p = await DB.dbGet('products', productId);
    if (!p) return;
    openModal(`Modifier ${p.name}`, `
      <form id="edit-product-form" class="form">
        <div class="form__group">
          <label for="ep-image">URL de l'image</label>
          <input type="url" id="ep-image" placeholder="https://..." value="${p.imageUrl || ''}" />
        </div>
        <div class="form__row">
          <div class="form__group">
            <label for="ep-price">Prix de vente (€)</label>
            <input type="number" id="ep-price" min="0" step="0.01" value="${p.price}" required />
          </div>
          <div class="form__group">
            <label for="ep-cost">Coût d'achat (€)</label>
            <input type="number" id="ep-cost" min="0" step="0.01" value="${p.cost}" required />
          </div>
        </div>
        <p class="form-hint">${ICON('info')} Le stock actuel se calcule automatiquement (initial + acheté − vendu). Utilisez la page Achats pour ajouter du stock.</p>
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" id="edit-cancel">Annuler</button>
          <button type="submit" class="btn btn--primary">${ICON('check')} Enregistrer</button>
        </div>
      </form>
    `);
    document.getElementById('edit-cancel').addEventListener('click', closeModal);
    document.getElementById('edit-product-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      p.imageUrl = document.getElementById('ep-image').value.trim();
      p.price = parseFloat(document.getElementById('ep-price').value) || 0;
      p.cost = parseFloat(document.getElementById('ep-cost').value) || 0;
      await DB.dbPut('products', p);
      closeModal();
      toast('Produit mis à jour.', 'success');
      render();
    });
  }

  return { render, openEditModal };
})();

window.Stock = Stock;
