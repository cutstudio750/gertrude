/* ============================================================
   GERTRUDE STOCK — sync.js
   Synchronisation entre appareils (optionnelle).
   Utilise Firebase Firestore comme point de stockage partagé.
   Reste 100% "sans backend à gérer" : Firebase est un service
   cloud gratuit, chargé uniquement via <script> côté client.
   Fonctionne toujours sans configuration (mode local seul).
   ============================================================ */

const Sync = (() => {
  let firestoreDb = null;
  let pushTimer = null;
  let pollTimer = null;

  const SDK_URLS = [
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js',
  ];
  const COLLECTION = 'gertrude-stock-sync';

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error(`Impossible de charger ${src}`));
      document.head.appendChild(el);
    });
  }

  async function ensureFirestore(config) {
    if (firestoreDb) return firestoreDb;
    await loadScript(SDK_URLS[0]);
    await loadScript(SDK_URLS[1]);
    const fb = window.firebase;
    const app = fb.apps && fb.apps.length ? fb.app() : fb.initializeApp(config);
    firestoreDb = fb.firestore(app);
    return firestoreDb;
  }

  async function getSettings() {
    const s = await DB.dbGet('settings', 'app');
    return s || { ...DB.DEFAULT_SETTINGS };
  }

  async function getSyncConfig() {
    const s = await getSettings();
    return s.sync || null;
  }

  async function saveSyncConfig(patch) {
    const s = await getSettings();
    s.sync = { ...(s.sync || {}), ...patch };
    await DB.dbPut('settings', s);
    return s.sync;
  }

  function randomCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function isConfigured(sync) {
    return !!(sync && sync.enabled && sync.code && sync.firebaseConfig);
  }

  function setStatusIndicator(state) {
    // state: 'idle' | 'syncing' | 'error' | 'off'
    const el = document.getElementById('sync-indicator');
    if (!el) return;
    el.dataset.state = state;
    el.title = {
      idle: 'Synchronisation à jour',
      syncing: 'Synchronisation en cours...',
      error: 'Échec de synchronisation',
      off: 'Synchronisation désactivée',
    }[state] || '';
  }

  function friendlyError(err) {
    const code = err && err.code ? String(err.code) : '';
    const msg = (err && err.message) || '';
    const map = {
      'permission-denied': "Accès refusé par Firestore. Vérifiez que les règles ont bien été collées ET publiées (Firestore Database → Règles → Publier).",
      'unavailable': 'Service Firebase momentanément injoignable. Vérifiez votre connexion Internet et réessayez.',
      'not-found': "Projet Firebase introuvable. Vérifiez le champ « projectId » dans la configuration collée.",
      'failed-precondition': "La base Firestore n'a peut-être pas encore été créée pour ce projet (Build → Firestore Database → Créer une base de données).",
      'invalid-argument': 'Configuration Firebase invalide (un champ est manquant ou incorrect).',
      'unauthenticated': "Accès non autorisé. Vérifiez les règles Firestore.",
    };
    if (map[code]) return map[code];
    if (/api key not valid|api-key-not-valid/i.test(msg)) return "La clé « apiKey » semble invalide ou incomplète. Recopiez-la entièrement depuis Firebase.";
    if (/quota/i.test(msg)) return 'Quota gratuit Firebase dépassé pour aujourd\'hui.';
    if (/network|fetch/i.test(msg)) return 'Impossible de joindre Firebase — vérifiez votre connexion Internet.';
    return msg || 'Erreur inconnue.';
  }

  /* ---------- Envoi vers le cloud ---------- */
  async function pushToCloud({ silent = false } = {}) {
    const sync = await getSyncConfig();
    if (!isConfigured(sync)) return;
    try {
      setStatusIndicator('syncing');
      const db = await ensureFirestore(sync.firebaseConfig);
      const payload = await DB.exportAllData();
      // La configuration de synchronisation est propre à chaque appareil : on ne l'envoie pas.
      payload.data.settings = (payload.data.settings || []).map((s) => {
        if (s.id !== 'app') return s;
        const { sync: _omit, ...rest } = s;
        return rest;
      });
      const updatedAt = new Date().toISOString();
      await db.collection(COLLECTION).doc(sync.code).set({
        payload,
        updatedAt,
        device: sync.deviceName || 'Appareil',
      });
      await saveSyncConfig({ lastSyncedAt: updatedAt });
      setStatusIndicator('idle');
      if (!silent) toast('Données envoyées vers le cloud.', 'success');
    } catch (err) {
      console.error(err);
      setStatusIndicator('error');
      if (!silent) toast(friendlyError(err), 'error', "Échec de l'envoi vers le cloud");
    }
  }

  /* ---------- Récupération depuis le cloud ---------- */
  async function pullFromCloud({ confirmFirst = true, silent = false } = {}) {
    const sync = await getSyncConfig();
    if (!isConfigured(sync)) {
      if (!silent) toast('Configurez la synchronisation dans Paramètres.', 'warning');
      return;
    }
    try {
      setStatusIndicator('syncing');
      const db = await ensureFirestore(sync.firebaseConfig);
      const docSnap = await db.collection(COLLECTION).doc(sync.code).get();
      if (!docSnap.exists) {
        setStatusIndicator('idle');
        if (!silent) toast('Aucune donnée trouvée pour ce code de synchronisation.', 'warning');
        return;
      }
      const remote = docSnap.data();

      // Ne propose/n'applique que si le cloud contient réellement quelque chose de plus
      // récent que la dernière synchronisation connue sur CET appareil. Sans cette
      // vérification, chaque appareil redemande confirmation à chaque clic, même quand
      // rien n'a changé — ce qui donne l'impression trompeuse que "les deux ont du nouveau".
      const isNewer = !sync.lastSyncedAt || (remote.updatedAt && remote.updatedAt > sync.lastSyncedAt);
      if (!isNewer) {
        setStatusIndicator('idle');
        if (!silent) toast('Vos données sont déjà à jour avec le cloud.', 'info');
        return;
      }

      if (confirmFirst) {
        const ok = await confirmDialog(
          `Des données plus récentes ont été trouvées sur le cloud (appareil : ${remote.device || 'inconnu'}). Les récupérer remplacera les données de cet appareil. Continuer ?`,
          { danger: true }
        );
        if (!ok) { setStatusIndicator('idle'); return; }
      }

      await DB.importAllData(remote.payload);
      await saveSyncConfig({ ...sync, lastSyncedAt: remote.updatedAt });
      setStatusIndicator('idle');
      if (!silent) toast('Données récupérées depuis le cloud.', 'success');
      else toast('Nouvelles données synchronisées depuis un autre appareil.', 'info');

      if (window.APP) {
        location.hash = '#dashboard';
        window.Dashboard.render();
      }
    } catch (err) {
      console.error(err);
      setStatusIndicator('error');
      if (!silent) toast(friendlyError(err), 'error', 'Échec de la récupération');
    }
  }

  /* ---------- Synchronisation initiale (à l'activation) ----------
     Corrige le bug d'écrasement : sur un nouvel appareil, on regarde
     d'abord si des données existent déjà dans le cloud pour ce code.
     - Si oui  : on les récupère (l'appareil local s'aligne dessus).
     - Si non  : on envoie les données locales (premier appareil du groupe).
     On ne pousse JAMAIS en aveugle avant d'avoir vérifié le cloud. ---------- */
  async function initialSync() {
    const sync = await getSyncConfig();
    if (!isConfigured(sync)) throw new Error('Configuration de synchronisation incomplète.');
    setStatusIndicator('syncing');
    const db = await ensureFirestore(sync.firebaseConfig);
    const docSnap = await db.collection(COLLECTION).doc(sync.code).get();
    if (docSnap.exists) {
      const remote = docSnap.data();
      await DB.importAllData(remote.payload);
      await saveSyncConfig({ ...sync, lastSyncedAt: remote.updatedAt });
      setStatusIndicator('idle');
      toast(`Données récupérées depuis le cloud (envoyées par : ${remote.device || 'un autre appareil'}).`, 'success', '☁️ Synchronisation réussie');
      if (window.APP) { location.hash = '#dashboard'; window.Dashboard.render(); }
    } else {
      await pushToCloud({ silent: true });
      setStatusIndicator('idle');
      toast('Aucune donnée existante trouvée pour ce code : vos données locales ont été envoyées vers le cloud.', 'info', '☁️ Synchronisation réussie');
    }
  }

  /* ---------- Test de connexion (diagnostic) ---------- */
  async function testConnection() {
    const sync = await getSyncConfig();
    if (!sync || !sync.code || !sync.firebaseConfig) {
      toast('Renseignez le code de synchronisation et la configuration Firebase avant de tester.', 'warning');
      return;
    }
    try {
      setStatusIndicator('syncing');
      const db = await ensureFirestore(sync.firebaseConfig);
      const ref = db.collection(COLLECTION).doc(sync.code);
      const testValue = new Date().toISOString();
      await ref.set({ _pingAt: testValue }, { merge: true });
      const snap = await ref.get();
      setStatusIndicator(sync.enabled ? 'idle' : 'off');
      if (snap.exists && snap.data()._pingAt === testValue) {
        toast('Connexion au cloud réussie : écriture et lecture fonctionnent.', 'success', '✅ Test de connexion');
      } else {
        toast("L'écriture a réussi mais la relecture ne renvoie pas la bonne valeur. Vérifiez les règles Firestore.", 'warning', 'Test de connexion');
      }
    } catch (err) {
      console.error(err);
      setStatusIndicator('error');
      toast(friendlyError(err), 'error', '❌ Test de connexion échoué');
    }
  }

  /* ---------- Déclenché automatiquement à chaque écriture locale ---------- */
  function scheduleAutoPush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => pushToCloud({ silent: true }), 2000);
  }

  /* ---------- Vérification périodique (silencieuse) ---------- */
  async function startAutoSync() {
    stopAutoSync();
    const sync = await getSyncConfig();
    if (!isConfigured(sync)) { setStatusIndicator('off'); return; }
    setStatusIndicator('idle');
    await pullFromCloud({ confirmFirst: false, silent: true });
    pollTimer = setInterval(() => pullFromCloud({ confirmFirst: false, silent: true }), 20000);
  }

  function stopAutoSync() {
    clearInterval(pollTimer);
    pollTimer = null;
  }

  return {
    getSyncConfig, saveSyncConfig, randomCode, isConfigured,
    pushToCloud, pullFromCloud, initialSync, testConnection,
    scheduleAutoPush, startAutoSync, stopAutoSync, friendlyError,
  };
})();

window.Sync = Sync;
