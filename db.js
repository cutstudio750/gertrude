/* ============================================================
   GERTRUDE STOCK — db.js
   Couche d'accès aux données. Toute l'application passe par ce
   fichier pour lire/écrire dans IndexedDB. Aucune autre partie
   du code ne doit ouvrir de transaction IndexedDB directement.
   ============================================================ */

const DB_NAME = 'gertrude-stock-db';
const DB_VERSION = 1;

const STORES = ['products', 'sales', 'purchases', 'expenses', 'settings', 'stockHistory'];

let dbInstance = null;

/* ---------- Produits de départ (35 casquettes au total) ---------- */
const INITIAL_PRODUCTS = [
  { id: 'GT001', name: 'Casquette Gertrude noire', color: 'Noir', logo: 'Logo', price: 25, cost: 2.88, initialStock: 5, imageUrl: '' },
  { id: 'GT002', name: 'Casquette Gertrude bleu/gris', color: 'Bleu / Gris', logo: 'Écriture Gertrude', price: 25, cost: 0, initialStock: 5, imageUrl: '' },
  { id: 'GT003', name: 'Casquette Gertrude grise', color: 'Gris', logo: 'Écriture Gertrude', price: 25, cost: 0, initialStock: 5, imageUrl: '' },
  { id: 'GT004', name: 'Casquette Gertrude rose poudré', color: 'Rose poudré', logo: 'Écriture Gertrude', price: 25, cost: 0, initialStock: 10, imageUrl: '' },
  { id: 'GT005', name: 'Casquette Gertrude rose/gris', color: 'Rose / Gris', logo: 'Logo', price: 25, cost: 0, initialStock: 5, imageUrl: '' },
  { id: 'GT006', name: 'Casquette Gertrude blanche', color: 'Blanc', logo: 'Écriture Gertrude', price: 25, cost: 0, initialStock: 5, imageUrl: '' },
];

const DEFAULT_SETTINGS = {
  id: 'app',
  lowStockThreshold: 2,
  platforms: ['Vinted', 'Instagram', 'Autre'],
  expenseCategories: ['Achat stock', 'Emballage', 'Livraison', 'Publicité', 'Vinted', 'Autre'],
};

/* ---------- Ouverture / migration ---------- */
function openDB() {
  if (dbInstance) return Promise.resolve(dbInstance);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('products')) {
        db.createObjectStore('products', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sales')) {
        const s = db.createObjectStore('sales', { keyPath: 'id' });
        s.createIndex('date', 'date');
        s.createIndex('productId', 'productId');
        s.createIndex('platform', 'platform');
      }
      if (!db.objectStoreNames.contains('purchases')) {
        const p = db.createObjectStore('purchases', { keyPath: 'id' });
        p.createIndex('date', 'date');
        p.createIndex('productId', 'productId');
      }
      if (!db.objectStoreNames.contains('expenses')) {
        const ex = db.createObjectStore('expenses', { keyPath: 'id' });
        ex.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('stockHistory')) {
        const sh = db.createObjectStore('stockHistory', { keyPath: 'id' });
        sh.createIndex('date', 'date');
      }
    };

    req.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

/* ---------- Primitives génériques ---------- */
function tx(storeName, mode) {
  return dbInstance.transaction(storeName, mode).objectStore(storeName);
}

async function dbGetAll(storeName) {
  await openDB();
  return new Promise((resolve, reject) => {
    const req = tx(storeName, 'readonly').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGet(storeName, key) {
  await openDB();
  return new Promise((resolve, reject) => {
    const req = tx(storeName, 'readonly').get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(storeName, value) {
  await openDB();
  return new Promise((resolve, reject) => {
    const req = tx(storeName, 'readwrite').put(value);
    req.onsuccess = () => { resolve(value); notifyDataChanged(storeName); };
    req.onerror = () => reject(req.error);
  });
}

async function dbDelete(storeName, key) {
  await openDB();
  return new Promise((resolve, reject) => {
    const req = tx(storeName, 'readwrite').delete(key);
    req.onsuccess = () => { resolve(true); notifyDataChanged(storeName); };
    req.onerror = () => reject(req.error);
  });
}

async function dbClear(storeName) {
  await openDB();
  return new Promise((resolve, reject) => {
    const req = tx(storeName, 'readwrite').clear();
    req.onsuccess = () => { resolve(true); notifyDataChanged(storeName); };
    req.onerror = () => reject(req.error);
  });
}

// Déclenche un envoi automatique (débounced) vers le cloud si la synchronisation est activée.
// N'est jamais appelé pendant un import (voir importAllData) pour éviter les boucles.
let _syncSuspended = false;
function notifyDataChanged(storeName) {
  if (_syncSuspended) return;
  if (storeName === 'settings') return; // évite de re-déclencher en boucle lors des sauvegardes de config sync
  if (window.Sync && window.Sync.scheduleAutoPush) window.Sync.scheduleAutoPush();
}

/* ---------- Amorçage des données initiales ---------- */
async function seedIfEmpty() {
  await openDB();
  const products = await dbGetAll('products');
  if (products.length === 0) {
    for (const p of INITIAL_PRODUCTS) {
      await dbPut('products', {
        ...p,
        purchasedStock: 0,
        soldStock: 0,
      });
    }
  }
  const settings = await dbGet('settings', 'app');
  if (!settings) {
    await dbPut('settings', { ...DEFAULT_SETTINGS });
  }
}

async function resetApp() {
  for (const s of STORES) await dbClear(s);
  await seedIfEmpty();
}

/* ---------- Helpers métier partagés ---------- */

// Stock actuel = initial + acheté - vendu (JAMAIS saisi manuellement)
function computeCurrentStock(product) {
  return (product.initialStock || 0) + (product.purchasedStock || 0) - (product.soldStock || 0);
}

function stockStatus(currentStock, threshold) {
  if (currentStock <= 0) return { label: 'RUPTURE', level: 'danger' };
  if (currentStock <= threshold) return { label: 'STOCK FAIBLE', level: 'warning' };
  return { label: 'STOCK OK', level: 'ok' };
}

// Génère un ID de vente unique du jour : V-AAAAMMJJ-001
async function generateSaleId(dateStr) {
  const ymd = dateStr.replaceAll('-', '');
  const sales = await dbGetAll('sales');
  const todays = sales.filter((s) => s.id.startsWith(`V-${ymd}-`));
  let max = 0;
  todays.forEach((s) => {
    const n = parseInt(s.id.split('-')[2], 10);
    if (n > max) max = n;
  });
  const next = String(max + 1).padStart(3, '0');
  return `V-${ymd}-${next}`;
}

function generateGenericId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* ---------- Export / Import ---------- */
async function exportAllData() {
  const [products, sales, purchases, expenses, settings, stockHistory] = await Promise.all([
    dbGetAll('products'),
    dbGetAll('sales'),
    dbGetAll('purchases'),
    dbGetAll('expenses'),
    dbGetAll('settings'),
    dbGetAll('stockHistory'),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    app: 'gertrude-stock',
    version: DB_VERSION,
    data: { products, sales, purchases, expenses, settings, stockHistory },
  };
}

async function importAllData(payload) {
  if (!payload || !payload.data) throw new Error('Fichier de sauvegarde invalide.');
  const { products, sales, purchases, expenses, settings, stockHistory } = payload.data;
  _syncSuspended = true;
  try {
    for (const s of STORES) await dbClear(s);
    for (const p of products || []) await dbPut('products', p);
    for (const s of sales || []) await dbPut('sales', s);
    for (const p of purchases || []) await dbPut('purchases', p);
    for (const e of expenses || []) await dbPut('expenses', e);
    for (const st of settings || []) await dbPut('settings', st);
    for (const h of stockHistory || []) await dbPut('stockHistory', h);
    if (!settings || settings.length === 0) await dbPut('settings', { ...DEFAULT_SETTINGS });
  } finally {
    _syncSuspended = false;
  }
}

/* Exposition globale (l'app n'utilise pas de bundler / modules ES) */
window.DB = {
  openDB, seedIfEmpty, resetApp,
  dbGetAll, dbGet, dbPut, dbDelete, dbClear,
  computeCurrentStock, stockStatus,
  generateSaleId, generateGenericId, todayISO,
  exportAllData, importAllData,
  DEFAULT_SETTINGS,
};
