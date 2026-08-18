/* ============================================================
   GERTRUDE STOCK — depenses.js
   Nouvelle dépense (hors achats de stock) + historique.
   ============================================================ */

const Depenses = (() => {
  async function openExpenseForm() {
    const settings = await DB.dbGet('settings', 'app');
    const categories = settings?.expenseCategories || ['Achat stock', 'Emballage', 'Livraison', 'Publicité', 'Vinted', 'Autre'];
    openModal('Nouvelle dépense', `
      <form id="expense-form" class="form">
        <div class="form__row">
          <div class="form__group">
            <label for="de-date">Date</label>
            <input type="date" id="de-date" value="${DB.todayISO()}" required />
          </div>
          <div class="form__group">
            <label for="de-category">Catégorie</label>
            <select id="de-category" required>
              ${categories.map((c) => `<option value="${c}">${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form__group">
          <label for="de-desc">Description</label>
          <input type="text" id="de-desc" placeholder="Ex : Rouleau de pochettes kraft" required />
        </div>
        <div class="form__group">
          <label for="de-amount">Montant (€)</label>
          <input type="number" id="de-amount" min="0" step="0.01" required />
        </div>
        <div class="form__group">
          <label for="de-comment">Commentaire</label>
          <textarea id="de-comment" rows="2" placeholder="Optionnel"></textarea>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" id="de-cancel">Annuler</button>
          <button type="submit" class="btn btn--primary">${ICON('check')} Enregistrer la dépense</button>
        </div>
      </form>
    `);
    document.getElementById('de-cancel').addEventListener('click', closeModal);
    document.getElementById('expense-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = parseFloat(document.getElementById('de-amount').value) || 0;
      if (amount <= 0) { toast('Le montant doit être supérieur à 0.', 'warning'); return; }
      const expense = {
        id: DB.generateGenericId('D'),
        date: document.getElementById('de-date').value || DB.todayISO(),
        category: document.getElementById('de-category').value,
        description: document.getElementById('de-desc').value.trim(),
        amount,
        comment: document.getElementById('de-comment').value.trim(),
      };
      await DB.dbPut('expenses', expense);
      closeModal();
      toast(`${expense.description} — ${fmtMoney(amount)}`, 'success', '✅ Dépense enregistrée');
      if (APP.route === 'depenses') render();
      if (APP.route === 'dashboard') window.Dashboard.render();
    });
  }

  async function render() {
    const view = document.getElementById('view');
    const expenses = [...(await DB.dbGetAll('expenses'))].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
    const total = expenses.reduce((s, e) => s + e.amount, 0);

    const byCategory = {};
    expenses.forEach((e) => { byCategory[e.category] = (byCategory[e.category] || 0) + e.amount; });

    view.innerHTML = `
      <div class="view-header">
        <div>
          <h2 class="view-header__title">Dépenses</h2>
          <p class="view-header__subtitle">${fmtNum(expenses.length)} dépense(s) · ${fmtMoney(total)} au total</p>
        </div>
        <div class="view-header__actions">
          <button class="btn btn--outline" id="export-expenses-csv">${ICON('download')} CSV</button>
          <button class="btn btn--primary" id="new-expense-btn">${ICON('plus')} Nouvelle dépense</button>
        </div>
      </div>

      ${Object.keys(byCategory).length ? `
      <div class="kpi-grid kpi-grid--compact">
        ${Object.entries(byCategory).map(([cat, amt]) => `
          <div class="kpi-card kpi-card--compact">
            <div class="kpi-card__label">${cat}</div>
            <div class="kpi-card__value">${fmtMoney(amt)}</div>
          </div>`).join('')}
      </div>` : ''}

      ${expenses.length ? `
      <div class="table-wrap desktop-only">
        <table class="data-table">
          <thead><tr><th>Date</th><th>Catégorie</th><th>Description</th><th>Montant</th><th>Commentaire</th><th></th></tr></thead>
          <tbody>
            ${expenses.map((e) => `
              <tr>
                <td>${fmtDate(e.date)}</td>
                <td><span class="tag">${e.category}</span></td>
                <td>${e.description}</td>
                <td><strong class="text-red">${fmtMoney(e.amount)}</strong></td>
                <td>${e.comment || '—'}</td>
                <td><button class="icon-btn icon-btn--danger" data-delete-expense="${e.id}" aria-label="Supprimer la dépense">${ICON('trash-2')}</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="card-list mobile-only">
        ${expenses.map((e) => `
          <div class="record-card">
            <div class="record-card__top"><strong>${e.description}</strong><span class="tag">${e.category}</span></div>
            <div class="record-card__grid">
              <div><span>Date</span>${fmtDate(e.date)}</div>
              <div><span>Montant</span><span class="text-red">${fmtMoney(e.amount)}</span></div>
            </div>
            <button class="btn btn--ghost btn--sm" data-delete-expense="${e.id}">${ICON('trash-2')} Supprimer</button>
          </div>`).join('')}
      </div>
      ` : `<div class="empty-state">${ICON('wallet')}<p>Aucune dépense enregistrée pour le moment.</p></div>`}
    `;

    document.getElementById('new-expense-btn').addEventListener('click', openExpenseForm);
    document.querySelectorAll('[data-delete-expense]').forEach((btn) => {
      btn.addEventListener('click', () => deleteExpense(btn.dataset.deleteExpense));
    });
    document.getElementById('export-expenses-csv').addEventListener('click', () => {
      exportCsv('depenses', expenses, [
        ['date', 'Date'], ['category', 'Catégorie'], ['description', 'Description'], ['amount', 'Montant'], ['comment', 'Commentaire'],
      ]);
    });
  }

  /* ---------- Suppression d'une dépense ---------- */
  async function deleteExpense(expenseId) {
    const expense = await DB.dbGet('expenses', expenseId);
    if (!expense) return;
    const ok = await confirmDialog(
      `Supprimer la dépense « ${expense.description} » (${fmtMoney(expense.amount)}) ?`,
      { danger: true }
    );
    if (!ok) return;
    await DB.dbDelete('expenses', expenseId);
    toast('Dépense supprimée.', 'success');
    render();
    if (APP.route === 'dashboard') window.Dashboard.render();
    if (APP.route === 'statistiques') window.Statistiques.render();
  }

  return { render, openExpenseForm, deleteExpense };
})();

window.Depenses = Depenses;
