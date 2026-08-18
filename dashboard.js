/* ============================================================
   GERTRUDE STOCK — dashboard.js
   Page d'accueil : indicateurs clés, graphiques Chart.js,
   dernières ventes, filtres de période.
   ============================================================ */

const Dashboard = (() => {
  let charts = {};

  function destroyCharts() {
    Object.values(charts).forEach((c) => c && c.destroy());
    charts = {};
  }

  async function computeMetrics(period) {
    const [products, sales, expenses, settings] = await Promise.all([
      DB.dbGetAll('products'), DB.dbGetAll('sales'), DB.dbGetAll('expenses'), DB.dbGet('settings', 'app'),
    ]);
    const filteredSales = sales.filter((s) => dateInPeriod(s.date, period));
    const filteredExpenses = expenses.filter((e) => dateInPeriod(e.date, period));

    const ca = filteredSales.reduce((sum, s) => sum + s.total, 0);
    const salesProfit = filteredSales.reduce((sum, s) => sum + s.profit, 0);
    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = salesProfit - totalExpenses;
    const nbSales = filteredSales.length;
    const capsSold = filteredSales.reduce((sum, s) => sum + s.quantity, 0);

    const stockTotal = products.reduce((sum, p) => sum + DB.computeCurrentStock(p), 0);
    const stockValue = products.reduce((sum, p) => sum + DB.computeCurrentStock(p) * p.price, 0);

    return {
      ca, netProfit, nbSales, capsSold, stockTotal, stockValue, totalExpenses,
      products, sales: filteredSales, expenses: filteredExpenses, settings,
    };
  }

  function kpiCard({ icon, label, value, tone = '' }) {
    return `
      <div class="kpi-card ${tone}">
        <div class="kpi-card__icon">${ICON(icon)}</div>
        <div class="kpi-card__label">${label}</div>
        <div class="kpi-card__value">${value}</div>
      </div>`;
  }

  function periodFilterHtml(period) {
    const options = [
      ['today', "Aujourd'hui"], ['7', '7 jours'], ['30', '30 jours'], ['year', 'Cette année'], ['all', 'Tout'],
    ];
    return `
      <div class="period-filter" id="period-filter">
        ${options.map(([val, label]) => `
          <button class="period-filter__btn ${period === val ? 'is-active' : ''}" data-period="${val}">${label}</button>
        `).join('')}
      </div>`;
  }

  function groupByDay(items, dateKey, valueFn) {
    const map = {};
    items.forEach((it) => {
      map[it[dateKey]] = (map[it[dateKey]] || 0) + valueFn(it);
    });
    const days = Object.keys(map).sort();
    return { labels: days.map(fmtDate), values: days.map((d) => map[d]) };
  }

  function topEntries(items, keyFn, valueFn, limit = 8) {
    const map = {};
    items.forEach((it) => {
      const k = keyFn(it);
      map[k] = (map[k] || 0) + valueFn(it);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, limit);
  }

  const CHART_COLORS = ['#1E8E5A', '#14161A', '#B08D3E', '#D8402F', '#6B7280', '#3E7CB1', '#8A5FB0', '#C97A2B'];

  function renderCharts(m) {
    const gridColor = 'rgba(20,22,26,0.06)';
    const baseOpts = {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { grid: { display: false } }, y: { grid: { color: gridColor }, beginAtZero: true } },
    };

    // CA par jour
    const caDay = groupByDay(m.sales, 'date', (s) => s.total);
    charts.ca = new Chart(document.getElementById('chart-ca'), {
      type: 'line',
      data: { labels: caDay.labels, datasets: [{ data: caDay.values, borderColor: '#14161A', backgroundColor: 'rgba(20,22,26,0.06)', fill: true, tension: 0.35, pointRadius: 2 }] },
      options: baseOpts,
    });

    // Bénéfice par jour
    const salesByDay = groupByDay(m.sales, 'date', (s) => s.profit);
    const expByDay = groupByDay(m.expenses, 'date', (e) => e.amount);
    const allDays = Array.from(new Set([...m.sales.map((s) => s.date), ...m.expenses.map((e) => e.date)])).sort();
    const profitValues = allDays.map((d) => {
      const salesProfit = m.sales.filter((s) => s.date === d).reduce((sum, s) => sum + s.profit, 0);
      const exp = m.expenses.filter((e) => e.date === d).reduce((sum, e) => sum + e.amount, 0);
      return salesProfit - exp;
    });
    charts.profit = new Chart(document.getElementById('chart-profit'), {
      type: 'bar',
      data: { labels: allDays.map(fmtDate), datasets: [{ data: profitValues, backgroundColor: profitValues.map((v) => v >= 0 ? '#1E8E5A' : '#D8402F'), borderRadius: 4 }] },
      options: baseOpts,
    });

    // Ventes par produit
    const byProduct = topEntries(m.sales, (s) => s.productName, (s) => s.quantity);
    charts.product = new Chart(document.getElementById('chart-product'), {
      type: 'bar',
      data: { labels: byProduct.map((e) => e[0]), datasets: [{ data: byProduct.map((e) => e[1]), backgroundColor: '#1E8E5A', borderRadius: 4 }] },
      options: { ...baseOpts, indexAxis: 'y', scales: { x: { grid: { color: gridColor }, beginAtZero: true }, y: { grid: { display: false } } } },
    });

    // Ventes par couleur (donut)
    const byColor = topEntries(m.sales, (s) => s.color || '—', (s) => s.quantity);
    charts.color = new Chart(document.getElementById('chart-color'), {
      type: 'doughnut',
      data: { labels: byColor.map((e) => e[0]), datasets: [{ data: byColor.map((e) => e[1]), backgroundColor: CHART_COLORS, borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, padding: 12, font: { size: 11 } } } } },
    });

    // Ventes par plateforme (donut)
    const byPlatform = topEntries(m.sales, (s) => s.platform, (s) => s.quantity);
    charts.platform = new Chart(document.getElementById('chart-platform'), {
      type: 'doughnut',
      data: { labels: byPlatform.map((e) => e[0]), datasets: [{ data: byPlatform.map((e) => e[1]), backgroundColor: CHART_COLORS, borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, padding: 12, font: { size: 11 } } } } },
    });

    // Évolution du stock (cumul achats - ventes dans le temps)
    const events = [];
    m.sales.forEach((s) => events.push({ date: s.date, delta: -s.quantity }));
    // toutes les ventes (pas seulement filtrées) pour une courbe cohérente si "Tout" choisi ; sinon on garde la période
    events.sort((a, b) => a.date.localeCompare(b.date));
    let running = m.stockTotal - events.reduce((sum, e) => sum + e.delta, 0);
    // Pour rester simple et fidèle aux données affichées, on trace le stock total courant par jour cumulé sur la période
    const stockLabels = [];
    const stockValues = [];
    let cum = m.products.reduce((sum, p) => sum + p.initialStock, 0);
    const evByDay = {};
    m.sales.forEach((s) => { evByDay[s.date] = (evByDay[s.date] || 0) - s.quantity; });
    Object.keys(evByDay).sort().forEach((d) => {
      cum += evByDay[d];
      stockLabels.push(fmtDate(d));
      stockValues.push(cum);
    });
    if (stockLabels.length === 0) { stockLabels.push('—'); stockValues.push(m.stockTotal); }
    charts.stock = new Chart(document.getElementById('chart-stock'), {
      type: 'line',
      data: { labels: stockLabels, datasets: [{ data: stockValues, borderColor: '#B08D3E', backgroundColor: 'rgba(176,141,62,0.08)', fill: true, tension: 0.35, pointRadius: 2 }] },
      options: baseOpts,
    });
  }

  async function render() {
    const view = document.getElementById('view');
    const m = await computeMetrics(APP.period);
    const threshold = m.settings?.lowStockThreshold ?? 2;
    const lowStock = m.products.filter((p) => {
      const cur = DB.computeCurrentStock(p);
      return cur <= threshold;
    });

    const recentSales = [...(await DB.dbGetAll('sales'))]
      .sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id))
      .slice(0, 10);

    view.innerHTML = `
      <div class="view-header">
        <div>
          <h2 class="view-header__title">Vue d'ensemble</h2>
          <p class="view-header__subtitle">Suivi en temps réel de votre activité Gertrude</p>
        </div>
        ${periodFilterHtml(APP.period)}
      </div>

      <div class="kpi-grid">
        ${kpiCard({ icon: 'euro', label: "Chiffre d'affaires", value: fmtMoney(m.ca) })}
        ${kpiCard({ icon: 'trending-up', label: 'Bénéfice net', value: fmtMoney(m.netProfit), tone: m.netProfit >= 0 ? 'kpi-card--positive' : 'kpi-card--negative' })}
        ${kpiCard({ icon: 'receipt', label: 'Nombre de ventes', value: fmtNum(m.nbSales) })}
        ${kpiCard({ icon: 'shopping-bag', label: 'Casquettes vendues', value: fmtNum(m.capsSold) })}
        ${kpiCard({ icon: 'boxes', label: 'Stock total', value: fmtNum(m.stockTotal) })}
        ${kpiCard({ icon: 'package', label: 'Valeur du stock', value: fmtMoney(m.stockValue) })}
        ${kpiCard({ icon: 'wallet', label: 'Dépenses totales', value: fmtMoney(m.totalExpenses) })}
      </div>

      ${lowStock.length ? `
      <div class="alert-banner">
        ${ICON('alert-triangle')}
        <span><strong>${lowStock.length} produit${lowStock.length > 1 ? 's' : ''}</strong> en stock faible ou en rupture — <a href="#stock">voir le stock</a></span>
      </div>` : ''}

      <div class="quick-actions">
        <button class="btn btn--primary" id="qa-vente">${ICON('plus')} Nouvelle vente</button>
        <button class="btn btn--outline" id="qa-achat">${ICON('truck')} Achat stock</button>
        <button class="btn btn--outline" id="qa-depense">${ICON('wallet')} Dépense</button>
      </div>

      <div class="chart-grid">
        <div class="chart-card chart-card--wide">
          <h3>CA par jour</h3>
          <div class="chart-holder"><canvas id="chart-ca"></canvas></div>
        </div>
        <div class="chart-card chart-card--wide">
          <h3>Bénéfice par jour</h3>
          <div class="chart-holder"><canvas id="chart-profit"></canvas></div>
        </div>
        <div class="chart-card">
          <h3>Ventes par produit</h3>
          <div class="chart-holder"><canvas id="chart-product"></canvas></div>
        </div>
        <div class="chart-card">
          <h3>Ventes par couleur</h3>
          <div class="chart-holder"><canvas id="chart-color"></canvas></div>
        </div>
        <div class="chart-card">
          <h3>Ventes par plateforme</h3>
          <div class="chart-holder"><canvas id="chart-platform"></canvas></div>
        </div>
        <div class="chart-card chart-card--wide">
          <h3>Évolution du stock</h3>
          <div class="chart-holder"><canvas id="chart-stock"></canvas></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Dernières ventes</h3><a href="#ventes" class="link">Tout voir</a></div>
        ${recentSales.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Produit</th><th>Qté</th><th>Total</th><th>Plateforme</th></tr></thead>
            <tbody>
              ${recentSales.map((s) => `
                <tr>
                  <td>${fmtDate(s.date)}</td>
                  <td>${s.productName}</td>
                  <td>${s.quantity}</td>
                  <td>${fmtMoney(s.total)}</td>
                  <td><span class="tag">${s.platform}</span></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : `<div class="empty-state">${ICON('inbox')}<p>Aucune vente enregistrée pour le moment.</p></div>`}
      </div>
    `;

    renderIcons();
    destroyCharts();
    renderCharts(m);

    document.getElementById('period-filter').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-period]');
      if (!btn) return;
      APP.period = btn.dataset.period;
      render();
    });
    document.getElementById('qa-vente').addEventListener('click', () => window.Ventes.openSaleForm());
    document.getElementById('qa-achat').addEventListener('click', () => window.Achats.openPurchaseForm());
    document.getElementById('qa-depense').addEventListener('click', () => window.Depenses.openExpenseForm());
  }

  return { render };
})();

window.Dashboard = Dashboard;
