/* ============================================================
   GERTRUDE STOCK — parametres.js
   Réglages produits, seuil de stock faible, plateformes,
   export/import de sauvegarde, exports CSV, réinitialisation.
   ============================================================ */

const Parametres = (() => {
  function syncStatusText(cfg) {
    if (!cfg || !cfg.enabled) return 'Synchronisation désactivée sur cet appareil.';
    if (!cfg.code || !cfg.firebaseConfig) return 'Configuration incomplète.';
    if (cfg.lastSyncedAt) {
      const d = new Date(cfg.lastSyncedAt);
      return `Dernière synchronisation : ${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.`;
    }
    return 'Synchronisation activée, en attente du premier envoi.';
  }

  async function render() {
    const view = document.getElementById('view');
    const [products, settings] = await Promise.all([DB.dbGetAll('products'), DB.dbGet('settings', 'app')]);
    const s = settings || { ...DB.DEFAULT_SETTINGS };
    const syncCfg = await Sync.getSyncConfig();

    view.innerHTML = `
      <div class="view-header">
        <div>
          <h2 class="view-header__title">Paramètres</h2>
          <p class="view-header__subtitle">Configuration de l'application et de vos produits</p>
        </div>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Produits</h3></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>Produit</th><th>Prix</th><th>Coût</th><th>URL image</th><th></th></tr></thead>
            <tbody>
              ${products.map((p) => `
                <tr>
                  <td class="mono">${p.id}</td>
                  <td>${p.name}</td>
                  <td>${fmtMoney(p.price)}</td>
                  <td>${fmtMoney(p.cost)}</td>
                  <td class="truncate">${p.imageUrl || '—'}</td>
                  <td><button class="icon-btn" data-edit-p="${p.id}">${ICON('pencil')}</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Seuil de stock faible</h3></div>
        <form id="threshold-form" class="form form--inline">
          <div class="form__group">
            <label for="threshold-input">Alerte "stock faible" si le stock ≤</label>
            <input type="number" id="threshold-input" min="0" step="1" value="${s.lowStockThreshold}" style="max-width:120px" />
          </div>
          <button type="submit" class="btn btn--primary">${ICON('check')} Enregistrer</button>
        </form>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Plateformes de vente</h3></div>
        <div class="chip-list" id="platform-chips">
          ${s.platforms.map((p) => `<span class="chip">${p}<button data-remove-platform="${p}">${ICON('x')}</button></span>`).join('')}
        </div>
        <form id="add-platform-form" class="form form--inline">
          <input type="text" id="new-platform" placeholder="Ajouter une plateforme..." />
          <button type="submit" class="btn btn--outline">${ICON('plus')} Ajouter</button>
        </form>
      </div>

      <div class="panel panel--sync">
        <div class="panel__header"><h3>${ICON('refresh-cw')} Synchronisation entre appareils</h3></div>
        <p class="form-hint">${ICON('info')} Par défaut, vos données restent uniquement sur cet appareil (IndexedDB). Pour les voir sur votre téléphone <strong>et</strong> votre ordinateur, activez la synchronisation cloud ci-dessous sur <strong>chaque appareil</strong>, avec le <strong>même code de synchronisation</strong>. Voir le README pour la création (gratuite) d'un projet Firebase.</p>
        <form id="sync-form" class="form">
          <label class="switch-row">
            <input type="checkbox" id="sync-enabled" ${syncCfg?.enabled ? 'checked' : ''} />
            <span>Activer la synchronisation cloud sur cet appareil</span>
          </label>
          <div class="form__group">
            <label for="sync-code">Code de synchronisation (identique sur tous vos appareils)</label>
            <div class="form__row" style="grid-template-columns:1fr auto">
              <input type="text" id="sync-code" placeholder="Ex : gertrude-a1b2c3d4e5f6" value="${syncCfg?.code || ''}" />
              <button type="button" class="btn btn--outline" id="sync-generate-code">${ICON('sparkles')} Générer</button>
            </div>
          </div>
          <div class="form__group">
            <label for="sync-device-name">Nom de cet appareil</label>
            <input type="text" id="sync-device-name" placeholder="Ex : iPhone de Claire" value="${syncCfg?.deviceName || ''}" />
          </div>
          <div class="form__group">
            <label for="sync-config">Configuration Firebase (collée depuis la console Firebase)</label>
            <textarea id="sync-config" rows="5" placeholder='{"apiKey":"...","projectId":"...","authDomain":"...", ...}'>${syncCfg?.firebaseConfig ? JSON.stringify(syncCfg.firebaseConfig, null, 2) : ''}</textarea>
          </div>
          <p class="sync-status" id="sync-status-text">${syncStatusText(syncCfg)}</p>
          <div class="modal__actions" style="justify-content:flex-start">
            <button type="submit" class="btn btn--primary">${ICON('check')} Enregistrer et activer</button>
            <button type="button" class="btn btn--outline" id="sync-now-btn">${ICON('cloud')} Synchroniser maintenant</button>
            <button type="button" class="btn btn--ghost" id="sync-test-btn">${ICON('stethoscope')} Tester la connexion</button>
          </div>
        </form>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Sauvegarde manuelle des données</h3></div>
        <div class="settings-actions">
          <button class="btn btn--outline" id="export-json">${ICON('download')} Exporter mes données (JSON)</button>
          <label class="btn btn--outline file-btn">
            ${ICON('upload')} Importer une sauvegarde
            <input type="file" id="import-json" accept="application/json" hidden />
          </label>
        </div>
      </div>

      <div class="panel">
        <div class="panel__header"><h3>Exports CSV</h3></div>
        <div class="settings-actions">
          <button class="btn btn--outline" id="csv-ventes">${ICON('download')} Ventes</button>
          <button class="btn btn--outline" id="csv-achats">${ICON('download')} Achats</button>
          <button class="btn btn--outline" id="csv-depenses">${ICON('download')} Dépenses</button>
          <button class="btn btn--outline" id="csv-produits">${ICON('download')} Produits</button>
        </div>
      </div>

      <div class="panel panel--danger">
        <div class="panel__header"><h3>${ICON('alert-triangle')} Zone de danger</h3></div>
        <p class="form-hint">Cette action supprimera toutes les ventes, achats et dépenses, puis restaurera les 6 produits et les 35 casquettes initiales.</p>
        <button class="btn btn--danger" id="reset-app">${ICON('trash-2')} Réinitialiser l'application</button>
      </div>
    `;

    /* Édition produit */
    document.querySelectorAll('[data-edit-p]').forEach((btn) => {
      btn.addEventListener('click', () => window.Stock.openEditModal(btn.dataset.editP));
    });

    /* Seuil stock faible */
    document.getElementById('threshold-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      s.lowStockThreshold = Math.max(0, parseInt(document.getElementById('threshold-input').value, 10) || 0);
      await DB.dbPut('settings', s);
      toast('Seuil de stock faible mis à jour.', 'success');
    });

    /* Plateformes */
    document.getElementById('add-platform-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('new-platform');
      const val = input.value.trim();
      if (!val) return;
      if (!s.platforms.includes(val)) s.platforms.push(val);
      await DB.dbPut('settings', s);
      render();
    });
    document.querySelectorAll('[data-remove-platform]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        s.platforms = s.platforms.filter((p) => p !== btn.dataset.removePlatform);
        await DB.dbPut('settings', s);
        render();
      });
    });

    /* Export / import JSON */
    document.getElementById('export-json').addEventListener('click', async () => {
      const data = await DB.exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gertrude-stock-backup-${DB.todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Sauvegarde exportée.', 'success');
    });

    document.getElementById('import-json').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const payload = JSON.parse(text);
        const ok = await confirmDialog(`Importer "${file.name}" remplacera <strong>toutes</strong> les données actuelles. Continuer ?`, { danger: true });
        if (!ok) { e.target.value = ''; return; }
        await DB.importAllData(payload);
        toast('Sauvegarde importée avec succès.', 'success');
        render();
      } catch (err) {
        console.error(err);
        toast("Le fichier sélectionné n'est pas une sauvegarde valide.", 'error');
      }
      e.target.value = '';
    });

    /* Exports CSV */
    document.getElementById('csv-ventes').addEventListener('click', async () => {
      exportCsv('ventes', await DB.dbGetAll('sales'), [
        ['date', 'Date'], ['id', 'ID vente'], ['productId', 'ID produit'], ['productName', 'Produit'],
        ['quantity', 'Quantité'], ['unitPrice', 'Prix unitaire'], ['total', 'Total'], ['platform', 'Plateforme'],
        ['orderNumber', 'Numéro commande'], ['fees', 'Frais'], ['costTotal', "Coût d'achat"], ['profit', 'Bénéfice'], ['comment', 'Commentaire'],
      ]);
    });
    document.getElementById('csv-achats').addEventListener('click', async () => {
      exportCsv('achats', await DB.dbGetAll('purchases'), [
        ['date', 'Date'], ['productName', 'Produit'], ['quantity', 'Quantité'], ['unitPrice', 'Prix unitaire'],
        ['total', 'Total'], ['supplier', 'Fournisseur'], ['comment', 'Commentaire'],
      ]);
    });
    document.getElementById('csv-depenses').addEventListener('click', async () => {
      exportCsv('depenses', await DB.dbGetAll('expenses'), [
        ['date', 'Date'], ['category', 'Catégorie'], ['description', 'Description'], ['amount', 'Montant'], ['comment', 'Commentaire'],
      ]);
    });
    document.getElementById('csv-produits').addEventListener('click', async () => {
      const prods = (await DB.dbGetAll('products')).map((p) => ({ ...p, current: DB.computeCurrentStock(p) }));
      exportCsv('produits', prods, [
        ['id', 'ID'], ['name', 'Produit'], ['color', 'Couleur'], ['logo', 'Logo'], ['price', 'Prix'], ['cost', 'Coût'],
        ['initialStock', 'Stock initial'], ['purchasedStock', 'Stock acheté'], ['soldStock', 'Stock vendu'], ['current', 'Stock actuel'],
      ]);
    });

    /* Synchronisation cloud */
    document.getElementById('sync-generate-code').addEventListener('click', () => {
      document.getElementById('sync-code').value = `gertrude-${Sync.randomCode()}`;
    });
    document.getElementById('sync-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const enabled = document.getElementById('sync-enabled').checked;
      const code = document.getElementById('sync-code').value.trim();
      const deviceName = document.getElementById('sync-device-name').value.trim();
      const rawConfig = document.getElementById('sync-config').value.trim();

      if (enabled) {
        if (!code) { toast('Indiquez ou générez un code de synchronisation.', 'warning'); return; }
        let firebaseConfig;
        try {
          firebaseConfig = rawConfig ? JSON.parse(rawConfig) : null;
        } catch (err) {
          toast('La configuration Firebase collée n\'est pas un JSON valide.', 'error');
          return;
        }
        if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.projectId) {
          toast('Configuration Firebase incomplète (apiKey / projectId requis). Voir le README.', 'error');
          return;
        }
        await Sync.saveSyncConfig({ enabled: true, code, deviceName, firebaseConfig });
        toast('Connexion au cloud en cours...', 'info');
        try {
          await Sync.initialSync();
          await Sync.startAutoSync();
        } catch (err) {
          // Le message d'erreur détaillé a déjà été affiché par initialSync().
          // On laisse la synchronisation activée : l'utilisateur peut corriger la
          // configuration puis réessayer via "Synchroniser maintenant".
        }
      } else {
        await Sync.saveSyncConfig({ enabled: false });
        Sync.stopAutoSync();
        toast('Synchronisation désactivée sur cet appareil.', 'info');
      }
      render();
    });
    document.getElementById('sync-now-btn').addEventListener('click', async () => {
      // Important : on récupère d'abord les éventuelles nouveautés du cloud (pour ne
      // pas les écraser), puis on envoie l'état local (qui inclut ce qu'on vient de
      // récupérer + toute modification locale non encore synchronisée).
      await Sync.pullFromCloud({ confirmFirst: true });
      await Sync.pushToCloud();
      render();
    });
    document.getElementById('sync-test-btn').addEventListener('click', async () => {
      // Sauvegarde la config saisie (sans forcément activer) avant de tester,
      // pour pouvoir diagnostiquer même si "Enregistrer" n'a pas encore été cliqué.
      const code = document.getElementById('sync-code').value.trim();
      const rawConfig = document.getElementById('sync-config').value.trim();
      let firebaseConfig = null;
      try { firebaseConfig = rawConfig ? JSON.parse(rawConfig) : null; } catch (err) { /* géré ci-dessous */ }
      if (!code || !firebaseConfig) {
        toast('Renseignez un code de synchronisation et une configuration Firebase valide (JSON) avant de tester.', 'warning');
        return;
      }
      await Sync.saveSyncConfig({ code, firebaseConfig, deviceName: document.getElementById('sync-device-name').value.trim() });
      await Sync.testConnection();
    });

    /* Réinitialisation (double confirmation) */
    document.getElementById('reset-app').addEventListener('click', async () => {
      const step1 = await confirmDialog('Cette action supprimera toutes les ventes, achats et dépenses. Voulez-vous continuer ?', { danger: true });
      if (!step1) return;
      const step2 = await confirmDialog('Dernière confirmation : toutes les données seront définitivement perdues et remplacées par les 35 casquettes initiales. Confirmez-vous ?', { danger: true });
      if (!step2) return;
      await DB.resetApp();
      toast('Application réinitialisée.', 'success');
      location.hash = '#dashboard';
      window.Dashboard.render();
    });
  }

  return { render };
})();

window.Parametres = Parametres;
