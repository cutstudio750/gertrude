/* ============================================================
   GERTRUDE STOCK — achats.js
   Nouvel achat de stock : augmente le stock, met à jour le coût
   d'achat courant, conserve l'historique complet.
   ============================================================ */

const Achats = (() => {
  async function openPurchaseForm() {
    const products = await DB.dbGetAll('products');
    openModal('Nouvel achat de stock', `
      <form id="purchase-form" class="form">
        <div class="form__group">
          <label for="pa-product">Produit</label>
          <select id="pa-product" required>
            <option value="">Sélectionner un produit</option>
            ${products.map((p) => `<option value="${p.id}">${p.name} (${p.color})</option>`).join('')}
          </select>
        </div>
        <div class="form__row">
          <div class="form__group">
            <label for="pa-qty">Quantité</label>
            <input type="number" id="pa-qty" min="1" step="1" value="1" required />
          </div>
          <div class="form__group">
            <label for="pa-price">Prix d'achat unitaire (€)</label>
            <input type="number" id="pa-price" min="0" step="0.01" required />
          </div>
        </div>
        <div class="form__row">
          <div class="form__group">
            <label for="pa-date">Date</label>
            <input type="date" id="pa-date" value="${DB.todayISO()}" required />
          </div>
          <div class="form__group">
            <label for="pa-supplier">Fournisseur</label>
            <input type="text" id="pa-supplier" placeholder="Optionnel" />
          </div>
        </div>
        <div class="form__group">
          <label for="pa-comment">Commentaire</label>
          <textarea id="pa-comment" rows="2" placeholder="Optionnel"></textarea>
        </div>
        <div class="summary-box">
          <div class="summary-box__row"><span>Total de l'achat</span><strong id="pa-total">0,00 €</strong></div>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" id="pa-cancel">Annuler</button>
          <button type="submit" class="btn btn--primary">${ICON('check')} Valider l'achat</button>
        </div>
      </form>
    `);

    const qtyEl = document.getElementById('pa-qty');
    const priceEl = document.getElementById('pa-price');
    const updateTotal = () => {
      const total = (parseFloat(qtyEl.value) || 0) * (parseFloat(priceEl.value) || 0);
      document.getElementById('pa-total').textContent = fmtMoney(total);
    };
    qtyEl.addEventListener('input', updateTotal);
    priceEl.addEventListener('input', updateTotal);

    document.getElementById('pa-cancel').addEventListener('click', closeModal);
    document.getElementById('purchase-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const productId = document.getElementById('pa-product').value;
      if (!productId) { toast('Sélectionnez un produit.', 'warning'); return; }
      const product = await DB.dbGet('products', productId);
      const qty = parseInt(qtyEl.value, 10);
      const price = parseFloat(priceEl.value) || 0;
      if (qty <= 0) { toast('La quantité doit être supérieure à 0.', 'warning'); return; }

      const purchase = {
        id: DB.generateGenericId('A'),
        date: document.getElementById('pa-date').value || DB.todayISO(),
        productId: product.id,
        productName: product.name,
        quantity: qty,
        unitPrice: price,
        total: qty * price,
        supplier: document.getElementById('pa-supplier').value.trim(),
        comment: document.getElementById('pa-comment').value.trim(),
      };
      await DB.dbPut('purchases', purchase);

      const before = DB.computeCurrentStock(product);
      product.purchasedStock = (product.purchasedStock || 0) + qty;
      product.cost = price; // met à jour le coût d'achat courant
      await DB.dbPut('products', product);
      const after = DB.computeCurrentStock(product);

      closeModal();
      toast(`${product.name} : stock ${before} → ${after}`, 'success', '✅ Achat enregistré');
      if (APP.route === 'achats') render();
      if (APP.route === 'stock') window.Stock.render();
      if (APP.route === 'dashboard') window.Dashboard.render();
    });
  }

  async function render() {
    const view = document.getElementById('view');
    const purchases = [...(await DB.dbGetAll('purchases'))].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
    const totalSpent = purchases.reduce((s, p) => s + p.total, 0);

    view.innerHTML = `
      <div class="view-header">
        <div>
          <h2 class="view-header__title">Achats de stock</h2>
          <p class="view-header__subtitle">${fmtNum(purchases.length)} achat(s) · ${fmtMoney(totalSpent)} dépensés</p>
        </div>
        <div class="view-header__actions">
          <button class="btn btn--outline" id="export-purchases-csv">${ICON('download')} CSV</button>
          <button class="btn btn--primary" id="new-purchase-btn">${ICON('plus')} Nouvel achat</button>
        </div>
      </div>

      ${purchases.length ? `
      <div class="table-wrap desktop-only">
        <table class="data-table">
          <thead><tr><th>Date</th><th>Produit</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th><th>Fournisseur</th><th>Commentaire</th></tr></thead>
          <tbody>
            ${purchases.map((p) => `
              <tr>
                <td>${fmtDate(p.date)}</td>
                <td>${p.productName}</td>
                <td>${p.quantity}</td>
                <td>${fmtMoney(p.unitPrice)}</td>
                <td><strong>${fmtMoney(p.total)}</strong></td>
                <td>${p.supplier || '—'}</td>
                <td>${p.comment || '—'}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="card-list mobile-only">
        ${purchases.map((p) => `
          <div class="record-card">
            <div class="record-card__top"><strong>${p.productName}</strong><span class="tag">${fmtDate(p.date)}</span></div>
            <div class="record-card__grid">
              <div><span>Quantité</span>${p.quantity}</div>
              <div><span>Prix unit.</span>${fmtMoney(p.unitPrice)}</div>
              <div><span>Total</span><strong>${fmtMoney(p.total)}</strong></div>
              <div><span>Fournisseur</span>${p.supplier || '—'}</div>
            </div>
          </div>`).join('')}
      </div>
      ` : `<div class="empty-state">${ICON('truck')}<p>Aucun achat enregistré pour le moment.</p></div>`}
    `;

    document.getElementById('new-purchase-btn').addEventListener('click', openPurchaseForm);
    document.getElementById('export-purchases-csv').addEventListener('click', () => {
      exportCsv('achats', purchases, [
        ['date', 'Date'], ['productName', 'Produit'], ['quantity', 'Quantité'], ['unitPrice', 'Prix unitaire'],
        ['total', 'Total'], ['supplier', 'Fournisseur'], ['comment', 'Commentaire'],
      ]);
    });
  }

  return { render, openPurchaseForm };
})();

window.Achats = Achats;
