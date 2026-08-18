/* ============================================================
   GERTRUDE STOCK — ventes.js
   Nouvelle vente (formulaire rapide + calculs automatiques),
   historique des ventes avec recherche / filtres / tri.
   ============================================================ */

const Ventes = (() => {
  let filters = { search: '', platform: '', product: '', dateFrom: '', dateTo: '' };
  let sortBy = 'date-desc';

  /* ---------- Formulaire nouvelle vente ---------- */
  async function openSaleForm() {
    const products = await DB.dbGetAll('products');
    const settings = await DB.dbGet('settings', 'app');
    const platforms = settings?.platforms || ['Vinted', 'Instagram', 'Autre'];

    const body = `
      <form id="sale-form" class="form">
        <div class="form__group">
          <label for="f-product">Produit</label>
          <select id="f-product" required>
            <option value="">Sélectionner un produit</option>
            ${products.map((p) => {
              const cur = DB.computeCurrentStock(p);
              return `<option value="${p.id}" ${cur <= 0 ? 'disabled' : ''}>${p.name} (${p.color}) — stock ${cur}</option>`;
            }).join('')}
          </select>
        </div>

        <div class="product-preview" id="product-preview" hidden>
          <img id="pp-image" alt="" />
          <div class="product-preview__info">
            <div class="product-preview__row"><span>Prix</span><strong id="pp-price">—</strong></div>
            <div class="product-preview__row"><span>Stock disponible</span><strong id="pp-stock">—</strong></div>
            <div class="product-preview__row"><span>Coût d'achat</span><strong id="pp-cost">—</strong></div>
            <div class="product-preview__row"><span>Bénéfice estimé</span><strong id="pp-profit" class="text-green">—</strong></div>
          </div>
        </div>

        <div class="form__row">
          <div class="form__group">
            <label for="f-qty">Quantité</label>
            <input type="number" id="f-qty" min="1" step="1" value="1" required />
          </div>
          <div class="form__group">
            <label for="f-price">Prix (€)</label>
            <input type="number" id="f-price" min="0" step="0.01" required />
          </div>
        </div>

        <div class="form__row">
          <div class="form__group">
            <label for="f-platform">Plateforme</label>
            <select id="f-platform" required>
              ${platforms.map((p) => `<option value="${p}">${p}</option>`).join('')}
            </select>
          </div>
          <div class="form__group">
            <label for="f-order">Numéro de commande</label>
            <input type="text" id="f-order" placeholder="Optionnel" />
          </div>
        </div>

        <div class="form__row">
          <div class="form__group">
            <label for="f-fees">Frais (€)</label>
            <input type="number" id="f-fees" min="0" step="0.01" value="0" />
          </div>
          <div class="form__group">
            <label for="f-date">Date</label>
            <input type="date" id="f-date" value="${DB.todayISO()}" required />
          </div>
        </div>

        <div class="form__group">
          <label for="f-comment">Commentaire</label>
          <textarea id="f-comment" rows="2" placeholder="Optionnel"></textarea>
        </div>

        <div class="summary-box">
          <div class="summary-box__row"><span>Total</span><strong id="calc-total">0,00 €</strong></div>
          <div class="summary-box__row"><span>Bénéfice</span><strong id="calc-profit" class="text-green">0,00 €</strong></div>
        </div>

        <div id="stock-error" class="form-error" hidden></div>

        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" id="sale-cancel">Annuler</button>
          <button type="submit" class="btn btn--primary">${ICON('check')} Enregistrer la vente</button>
        </div>
      </form>
    `;
    openModal('Nouvelle vente', body);

    const productSelect = document.getElementById('f-product');
    const qtyInput = document.getElementById('f-qty');
    const priceInput = document.getElementById('f-price');
    const feesInput = document.getElementById('f-fees');
    let selectedProduct = null;

    function updatePreview() {
      const p = selectedProduct;
      const preview = document.getElementById('product-preview');
      if (!p) { preview.hidden = true; return; }
      preview.hidden = false;
      document.getElementById('pp-image').src = p.imageUrl || placeholderImage();
      document.getElementById('pp-image').onerror = (e) => { e.target.src = placeholderImage(); };
      document.getElementById('pp-price').textContent = fmtMoney(p.price);
      document.getElementById('pp-stock').textContent = fmtNum(DB.computeCurrentStock(p));
      document.getElementById('pp-cost').textContent = fmtMoney(p.cost);
      updateCalc();
    }

    function updateCalc() {
      const p = selectedProduct;
      const qty = Math.max(0, parseInt(qtyInput.value, 10) || 0);
      const price = parseFloat(priceInput.value) || 0;
      const fees = parseFloat(feesInput.value) || 0;
      const total = qty * price;
      const cost = p ? qty * p.cost : 0;
      const profit = total - cost - fees;
      document.getElementById('calc-total').textContent = fmtMoney(total);
      const profitEl = document.getElementById('calc-profit');
      profitEl.textContent = fmtMoney(profit);
      profitEl.className = profit >= 0 ? 'text-green' : 'text-red';
      if (p) document.getElementById('pp-profit').textContent = fmtMoney((p.price * qty) - cost - fees);

      const errorBox = document.getElementById('stock-error');
      if (p && qty > DB.computeCurrentStock(p)) {
        const avail = DB.computeCurrentStock(p);
        errorBox.hidden = false;
        errorBox.textContent = avail <= 0
          ? 'Stock insuffisant. Il reste 0 exemplaire.'
          : `Stock insuffisant. Il reste ${avail} exemplaire(s).`;
      } else {
        errorBox.hidden = true;
      }
    }

    productSelect.addEventListener('change', async () => {
      selectedProduct = productSelect.value ? await DB.dbGet('products', productSelect.value) : null;
      if (selectedProduct) priceInput.value = selectedProduct.price;
      updatePreview();
    });
    [qtyInput, priceInput, feesInput].forEach((el) => el.addEventListener('input', updateCalc));

    document.getElementById('sale-cancel').addEventListener('click', closeModal);
    document.getElementById('sale-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedProduct) { toast('Sélectionnez un produit.', 'warning'); return; }
      const qty = parseInt(qtyInput.value, 10);
      const currentStock = DB.computeCurrentStock(selectedProduct);
      if (qty <= 0) { toast('La quantité doit être supérieure à 0.', 'warning'); return; }
      if (currentStock <= 0) { toast('Stock insuffisant. Il reste 0 exemplaire.', 'error'); return; }
      if (qty > currentStock) { toast(`Stock insuffisant. Il reste ${currentStock} exemplaire(s).`, 'error'); return; }

      const price = parseFloat(priceInput.value) || 0;
      const fees = parseFloat(feesInput.value) || 0;
      const date = document.getElementById('f-date').value || DB.todayISO();
      const total = qty * price;
      const costTotal = qty * selectedProduct.cost;
      const profit = total - costTotal - fees;

      const saleId = await DB.generateSaleId(date);
      const sale = {
        id: saleId,
        date,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        color: selectedProduct.color,
        quantity: qty,
        unitPrice: price,
        total,
        platform: document.getElementById('f-platform').value,
        orderNumber: document.getElementById('f-order').value.trim(),
        fees,
        unitCost: selectedProduct.cost,
        costTotal,
        profit,
        comment: document.getElementById('f-comment').value.trim(),
      };
      await DB.dbPut('sales', sale);

      selectedProduct.soldStock = (selectedProduct.soldStock || 0) + qty;
      await DB.dbPut('products', selectedProduct);

      closeModal();
      showSaleConfirmation(sale, DB.computeCurrentStock(selectedProduct));
      if (APP.route === 'ventes') render();
      if (APP.route === 'dashboard') window.Dashboard.render();
      if (APP.route === 'stock') window.Stock.render();
    });
  }

  function placeholderImage() {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
        <rect width="200" height="200" fill="#F1F1EE"/>
        <text x="50%" y="50%" font-family="sans-serif" font-size="12" fill="#9A9A94" text-anchor="middle" dy=".3em">IMAGE NON DISPONIBLE</text>
      </svg>`);
  }
  window.placeholderImage = placeholderImage;

  function showSaleConfirmation(sale, remainingStock) {
    openModal('', `
      <div class="confirm-success">
        <div class="confirm-success__icon">${ICON('check-circle-2')}</div>
        <h3>Vente enregistrée</h3>
        <div class="confirm-success__grid">
          <div><span>Produit</span><strong>${sale.productName}</strong></div>
          <div><span>Quantité</span><strong>${sale.quantity}</strong></div>
          <div><span>Total</span><strong>${fmtMoney(sale.total)}</strong></div>
          <div><span>Stock restant</span><strong>${fmtNum(remainingStock)}</strong></div>
        </div>
        <button class="btn btn--primary" id="confirm-close-btn" style="width:100%">Fermer</button>
      </div>
    `);
    document.getElementById('confirm-close-btn').addEventListener('click', closeModal);
    toast(`${sale.productName} × ${sale.quantity} — ${fmtMoney(sale.total)}`, 'success', '✅ Vente enregistrée');
  }

  /* ---------- Suppression d'une vente (recrédite le stock) ---------- */
  async function deleteSale(saleId) {
    const sale = await DB.dbGet('sales', saleId);
    if (!sale) return;
    const ok = await confirmDialog(
      `Supprimer la vente <strong>${sale.id}</strong> (${sale.productName} × ${sale.quantity}) ? Le stock sera recrédité de ${sale.quantity} exemplaire(s).`,
      { danger: true }
    );
    if (!ok) return;

    const product = await DB.dbGet('products', sale.productId);
    if (product) {
      product.soldStock = Math.max(0, (product.soldStock || 0) - sale.quantity);
      await DB.dbPut('products', product);
    }
    await DB.dbDelete('sales', saleId);

    toast('Vente supprimée, stock recrédité.', 'success');
    render();
    if (APP.route === 'dashboard') window.Dashboard.render();
    if (APP.route === 'stock') window.Stock.render();
    if (APP.route === 'statistiques') window.Statistiques.render();
  }

  /* ---------- Liste / historique ---------- */
  async function getFilteredSales() {
    let sales = await DB.dbGetAll('sales');
    const f = filters;
    if (f.search) {
      const t = f.search.toLowerCase();
      sales = sales.filter((s) =>
        s.productName.toLowerCase().includes(t) ||
        (s.orderNumber || '').toLowerCase().includes(t) ||
        s.platform.toLowerCase().includes(t) ||
        s.id.toLowerCase().includes(t));
    }
    if (f.platform) sales = sales.filter((s) => s.platform === f.platform);
    if (f.product) sales = sales.filter((s) => s.productId === f.product);
    if (f.dateFrom) sales = sales.filter((s) => s.date >= f.dateFrom);
    if (f.dateTo) sales = sales.filter((s) => s.date <= f.dateTo);

    const sorters = {
      'date-desc': (a, b) => (b.date + b.id).localeCompare(a.date + a.id),
      'date-asc': (a, b) => (a.date + a.id).localeCompare(b.date + b.id),
      'total-desc': (a, b) => b.total - a.total,
      'total-asc': (a, b) => a.total - b.total,
      'profit-desc': (a, b) => b.profit - a.profit,
    };
    sales.sort(sorters[sortBy] || sorters['date-desc']);
    return sales;
  }

  async function render() {
    const view = document.getElementById('view');
    const products = await DB.dbGetAll('products');
    const sales = await getFilteredSales();
    const platforms = [...new Set((await DB.dbGetAll('sales')).map((s) => s.platform))];

    view.innerHTML = `
      <div class="view-header">
        <div>
          <h2 class="view-header__title">Ventes</h2>
          <p class="view-header__subtitle">${fmtNum(sales.length)} vente(s)</p>
        </div>
        <button class="btn btn--primary" id="new-sale-btn">${ICON('plus')} Nouvelle vente</button>
      </div>

      <div class="filter-bar">
        <input type="text" id="f-search" placeholder="Rechercher (produit, commande, plateforme...)" value="${filters.search}" />
        <select id="f-platform-sel">
          <option value="">Toutes plateformes</option>
          ${platforms.map((p) => `<option value="${p}" ${filters.platform === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
        <select id="f-product-sel">
          <option value="">Tous produits</option>
          ${products.map((p) => `<option value="${p.id}" ${filters.product === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}
        </select>
        <input type="date" id="f-date-from" value="${filters.dateFrom}" />
        <input type="date" id="f-date-to" value="${filters.dateTo}" />
        <select id="f-sort">
          <option value="date-desc" ${sortBy === 'date-desc' ? 'selected' : ''}>Plus récent</option>
          <option value="date-asc" ${sortBy === 'date-asc' ? 'selected' : ''}>Plus ancien</option>
          <option value="total-desc" ${sortBy === 'total-desc' ? 'selected' : ''}>Total ↓</option>
          <option value="total-asc" ${sortBy === 'total-asc' ? 'selected' : ''}>Total ↑</option>
          <option value="profit-desc" ${sortBy === 'profit-desc' ? 'selected' : ''}>Bénéfice ↓</option>
        </select>
        <button class="btn btn--outline btn--sm" id="export-sales-csv">${ICON('download')} CSV</button>
      </div>

      ${sales.length ? `
      <div class="table-wrap desktop-only">
        <table class="data-table">
          <thead><tr>
            <th>Date</th><th>ID vente</th><th>Produit</th><th>Qté</th><th>Prix unit.</th><th>Total</th>
            <th>Plateforme</th><th>Commande</th><th>Frais</th><th>Coût</th><th>Bénéfice</th><th>Commentaire</th><th></th>
          </tr></thead>
          <tbody>
            ${sales.map((s) => `
              <tr>
                <td>${fmtDate(s.date)}</td>
                <td class="mono">${s.id}</td>
                <td>${s.productName}</td>
                <td>${s.quantity}</td>
                <td>${fmtMoney(s.unitPrice)}</td>
                <td><strong>${fmtMoney(s.total)}</strong></td>
                <td><span class="tag">${s.platform}</span></td>
                <td>${s.orderNumber || '—'}</td>
                <td>${fmtMoney(s.fees)}</td>
                <td>${fmtMoney(s.costTotal)}</td>
                <td class="${s.profit >= 0 ? 'text-green' : 'text-red'}"><strong>${fmtMoney(s.profit)}</strong></td>
                <td>${s.comment || '—'}</td>
                <td><button class="icon-btn icon-btn--danger" data-delete-sale="${s.id}" aria-label="Supprimer la vente">${ICON('trash-2')}</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="card-list mobile-only">
        ${sales.map((s) => `
          <div class="record-card">
            <div class="record-card__top">
              <strong>${s.productName}</strong>
              <span class="tag">${s.platform}</span>
            </div>
            <div class="record-card__grid">
              <div><span>Date</span>${fmtDate(s.date)}</div>
              <div><span>Qté</span>${s.quantity}</div>
              <div><span>Total</span>${fmtMoney(s.total)}</div>
              <div><span>Bénéfice</span><span class="${s.profit >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(s.profit)}</span></div>
            </div>
            ${s.orderNumber ? `<div class="record-card__meta">Commande : ${s.orderNumber}</div>` : ''}
            <button class="btn btn--ghost btn--sm" data-delete-sale="${s.id}">${ICON('trash-2')} Supprimer</button>
          </div>`).join('')}
      </div>
      ` : `<div class="empty-state">${ICON('inbox')}<p>Aucune vente ne correspond à ces critères.</p></div>`}
    `;

    document.getElementById('new-sale-btn').addEventListener('click', openSaleForm);
    document.querySelectorAll('[data-delete-sale]').forEach((btn) => {
      btn.addEventListener('click', () => deleteSale(btn.dataset.deleteSale));
    });
    document.getElementById('f-search').addEventListener('input', (e) => { filters.search = e.target.value; render(); });
    document.getElementById('f-platform-sel').addEventListener('change', (e) => { filters.platform = e.target.value; render(); });
    document.getElementById('f-product-sel').addEventListener('change', (e) => { filters.product = e.target.value; render(); });
    document.getElementById('f-date-from').addEventListener('change', (e) => { filters.dateFrom = e.target.value; render(); });
    document.getElementById('f-date-to').addEventListener('change', (e) => { filters.dateTo = e.target.value; render(); });
    document.getElementById('f-sort').addEventListener('change', (e) => { sortBy = e.target.value; render(); });
    document.getElementById('export-sales-csv').addEventListener('click', async () => {
      const all = await getFilteredSales();
      exportCsv('ventes', all, [
        ['date', 'Date'], ['id', 'ID vente'], ['productId', 'ID produit'], ['productName', 'Produit'],
        ['quantity', 'Quantité'], ['unitPrice', 'Prix unitaire'], ['total', 'Total'], ['platform', 'Plateforme'],
        ['orderNumber', 'Numéro commande'], ['fees', 'Frais'], ['costTotal', "Coût d'achat"], ['profit', 'Bénéfice'], ['comment', 'Commentaire'],
      ]);
    });
  }

  return { render, openSaleForm, deleteSale };
})();

window.Ventes = Ventes;

/* ---------- Export CSV générique (utilisé par plusieurs pages) ---------- */
function exportCsv(baseName, rows, columns) {
  if (!rows.length) { toast('Aucune donnée à exporter.', 'warning'); return; }
  const header = columns.map((c) => c[1]).join(';');
  const lines = rows.map((r) => columns.map((c) => {
    let v = r[c[0]];
    if (v === undefined || v === null) v = '';
    v = String(v).replaceAll('"', '""');
    if (v.includes(';') || v.includes('"') || v.includes('\n')) v = `"${v}"`;
    return v;
  }).join(';'));
  const csv = '\uFEFF' + [header, ...lines].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${baseName}-${DB.todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Export CSV généré.', 'success');
}
window.exportCsv = exportCsv;
