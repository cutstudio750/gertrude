/* ============================================================
   GERTRUDE STOCK — statistiques.js
   Page de statistiques et comptabilité complète.
   ============================================================ */

const Statistiques = (() => {
  function statCard(label, value, tone = '') {
    return `<div class="stat-card ${tone}"><div class="stat-card__label">${label}</div><div class="stat-card__value">${value}</div></div>`;
  }

  async function render() {
    const view = document.getElementById('view');
    const [products, sales, expenses] = await Promise.all([
      DB.dbGetAll('products'), DB.dbGetAll('sales'), DB.dbGetAll('expenses'),
    ]);

    const ca = sales.reduce((s, x) => s + x.total, 0);
    const cogs = sales.reduce((s, x) => s + x.costTotal, 0);
    const fees = sales.reduce((s, x) => s + x.fees, 0);
    const totalExpenses = expenses.reduce((s, x) => s + x.amount, 0);
    const grossProfit = ca - cogs; // bénéfice brut (avant frais et dépenses)
    const salesProfit = sales.reduce((s, x) => s + x.profit, 0); // déjà net des frais de vente
    const netProfit = salesProfit - totalExpenses; // net des dépenses (les achats de stock ne sont pas comptés deux fois : ils vivent dans 'purchases', pas dans 'expenses')
    const nbOrders = sales.length;
    const capsSold = sales.reduce((s, x) => s + x.quantity, 0);
    const avgBasket = nbOrders ? ca / nbOrders : 0;
    const margin = ca ? (grossProfit / ca) * 100 : 0;
    const stockValue = products.reduce((s, p) => s + DB.computeCurrentStock(p) * p.price, 0);

    const byProductQty = {};
    sales.forEach((s) => { byProductQty[s.productName] = (byProductQty[s.productName] || 0) + s.quantity; });
    const topProduct = Object.entries(byProductQty).sort((a, b) => b[1] - a[1])[0];

    const byColorQty = {};
    sales.forEach((s) => { byColorQty[s.color || '—'] = (byColorQty[s.color || '—'] || 0) + s.quantity; });
    const topColor = Object.entries(byColorQty).sort((a, b) => b[1] - a[1])[0];

    const byPlatform = {};
    sales.forEach((s) => { byPlatform[s.platform] = byPlatform[s.platform] || { profit: 0, ca: 0, n: 0 }; byPlatform[s.platform].profit += s.profit; byPlatform[s.platform].ca += s.total; byPlatform[s.platform].n += 1; });
    const topPlatform = Object.entries(byPlatform).sort((a, b) => b[1].profit - a[1].profit)[0];

    view.innerHTML = `
      <div class="view-header">
        <div>
          <h2 class="view-header__title">Statistiques</h2>
          <p class="view-header__subtitle">Vue complète de la comptabilité Gertrude Stock</p>
        </div>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Indicateurs généraux</h3></div>
        <div class="stat-grid">
          ${statCard('CA total', fmtMoney(ca))}
          ${statCard('Bénéfice total', fmtMoney(netProfit), netProfit >= 0 ? 'stat-card--positive' : 'stat-card--negative')}
          ${statCard('Nombre de commandes', fmtNum(nbOrders))}
          ${statCard('Casquettes vendues', fmtNum(capsSold))}
          ${statCard('Panier moyen', fmtMoney(avgBasket))}
          ${statCard('Produit le plus vendu', topProduct ? `${topProduct[0]} (${topProduct[1]})` : '—')}
          ${statCard('Couleur la plus vendue', topColor ? `${topColor[0]} (${topColor[1]})` : '—')}
          ${statCard('Plateforme la plus rentable', topPlatform ? `${topPlatform[0]} (${fmtMoney(topPlatform[1].profit)})` : '—')}
          ${statCard('Dépenses totales', fmtMoney(totalExpenses))}
          ${statCard('Valeur du stock', fmtMoney(stockValue))}
          ${statCard('Marge moyenne', `${margin.toFixed(1)} %`)}
        </div>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Compte de résultat</h3></div>
        <div class="pl-table">
          <div class="pl-row"><span>Chiffre d'affaires</span><strong>${fmtMoney(ca)}</strong></div>
          <div class="pl-row pl-row--sub"><span>− Coût des marchandises vendues</span><strong class="text-red">${fmtMoney(cogs)}</strong></div>
          <div class="pl-row pl-row--total"><span>= Bénéfice brut</span><strong>${fmtMoney(grossProfit)}</strong></div>
          <div class="pl-row pl-row--sub"><span>− Frais (vente/plateforme)</span><strong class="text-red">${fmtMoney(fees)}</strong></div>
          <div class="pl-row pl-row--sub"><span>− Dépenses (hors achats de stock)</span><strong class="text-red">${fmtMoney(totalExpenses)}</strong></div>
          <div class="pl-row pl-row--total pl-row--final"><span>= Bénéfice net</span><strong class="${netProfit >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(netProfit)}</strong></div>
        </div>
        <p class="form-hint">${ICON('info')} Les achats de stock apparaissent dans le coût des marchandises vendues au moment de la vente, et ne sont pas comptés une seconde fois dans les dépenses.</p>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Rentabilité par plateforme</h3></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Plateforme</th><th>Commandes</th><th>CA</th><th>Bénéfice</th></tr></thead>
            <tbody>
              ${Object.entries(byPlatform).sort((a, b) => b[1].profit - a[1].profit).map(([name, v]) => `
                <tr><td>${name}</td><td>${v.n}</td><td>${fmtMoney(v.ca)}</td><td class="${v.profit >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(v.profit)}</td></tr>
              `).join('') || `<tr><td colspan="4">Aucune donnée</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  return { render };
})();

window.Statistiques = Statistiques;
