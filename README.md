# GERTRUDE STOCK

Application web de gestion de stock et de comptabilité pour la vente de casquettes Gertrude sur Vinted.

100 % HTML / CSS / JavaScript, sans backend, sans serveur, sans Node, sans base de données externe. Toutes les données sont stockées **sur l'appareil**, dans **IndexedDB**. Compatible **GitHub Pages**.

---

## 1. Architecture

```
gertrude-stock/
├── index.html          → structure de la page, navigation, chargement des scripts
├── styles.css           → design system complet (couleurs, typographie, responsive)
├── app.js                → routeur, toasts, recherche globale, modales, init
├── db.js                 → couche IndexedDB (produits, ventes, achats, dépenses, réglages, historique stock)
├── sync.js                → synchronisation cloud optionnelle entre appareils (Firebase Firestore)
├── dashboard.js         → indicateurs clés + graphiques Chart.js + dernières ventes
├── ventes.js             → formulaire de vente + historique + filtres + export CSV
├── stock.js              → tableau du stock + édition produit
├── achats.js             → formulaire d'achat de stock + historique
├── depenses.js           → formulaire de dépense + historique
├── statistiques.js       → statistiques complètes + compte de résultat
├── parametres.js         → réglages, sauvegarde/restauration, réinitialisation
├── manifest.json         → configuration PWA
├── sw.js                 → service worker (fonctionnement hors-ligne)
├── icons/                → icônes de l'application (192px, 512px, maskable)
└── README.md
```

Aucune route serveur, aucun `/api/`, aucun chemin absolu : tout fonctionne en chemins relatifs, donc directement sous `https://VOTRE-USERNAME.github.io/gertrude-stock/`.

---

## 2. Mettre le projet sur GitHub

1. Créez un compte GitHub si vous n'en avez pas : https://github.com
2. Cliquez sur **New repository** (bouton `+` en haut à droite → *New repository*).
3. Nom du repository : `gertrude-stock` (le nom exact n'a pas d'importance, mais gardez-le simple).
4. Laissez-le en **Public** (nécessaire pour GitHub Pages gratuit), ne cochez aucune case d'initialisation.
5. Cliquez sur **Create repository**.
6. Sur la page qui s'affiche, cliquez sur **uploading an existing file**.
7. Glissez-déposez **tous les fichiers et dossiers** de `gertrude-stock/` (y compris le dossier `icons/`) dans la zone d'upload.
8. En bas de page, cliquez sur **Commit changes**.

---

## 3. Activer GitHub Pages

1. Dans votre repository, allez dans l'onglet **Settings**.
2. Dans le menu de gauche, cliquez sur **Pages**.
3. Sous **Build and deployment** → **Source**, sélectionnez **Deploy from a branch**.
4. Sous **Branch**, choisissez **main** et le dossier **/ (root)**.
5. Cliquez sur **Save**.
6. Patientez 1 à 2 minutes. Une bannière verte affichera votre URL :

```
https://VOTRE-USERNAME.github.io/gertrude-stock/
```

C'est votre application, accessible depuis n'importe quel appareil connecté à Internet.

---

## 4. Installer sur iPhone (Safari)

1. Ouvrez `https://VOTRE-USERNAME.github.io/gertrude-stock/` dans **Safari** (pas Chrome, pour l'installation PWA sur iOS).
2. Appuyez sur le bouton **Partager** (carré avec une flèche vers le haut).
3. Faites défiler et appuyez sur **Sur l'écran d'accueil**.
4. Validez avec **Ajouter**.

L'application s'ouvre désormais comme une vraie app, en plein écran, avec sa propre icône.

Sur Android (Chrome) ou sur PC, un bandeau ou une icône d'installation peut également apparaître dans la barre d'adresse.

---

## 5. Faire votre première vente

1. Ouvrez l'application, vous arrivez sur le **Dashboard**.
2. Appuyez sur **+ Nouvelle vente** (bouton en haut de la barre latérale, ou bouton flottant sur mobile).
3. Choisissez un produit (par exemple *Casquette Gertrude noire*) : le prix, le stock disponible, le coût d'achat et le bénéfice estimé s'affichent automatiquement.
4. Ajustez la quantité, la plateforme (Vinted, Instagram, Autre), les frais éventuels et la date.
5. Le **total** et le **bénéfice** se recalculent en direct.
6. Appuyez sur **Enregistrer la vente**.
7. Une confirmation ✅ s'affiche avec le stock restant. La vente apparaît immédiatement dans **Ventes**, dans le **Dashboard** et dans les **Statistiques**.

Si le stock est insuffisant, l'application refuse la vente et affiche le nombre d'exemplaires restants — il est impossible de passer en stock négatif.

---

## 6. Sauvegarder et restaurer vos données

### Exporter (sauvegarde)
1. Allez dans **Paramètres**.
2. Appuyez sur **Exporter mes données (JSON)**.
3. Un fichier `gertrude-stock-backup-AAAA-MM-JJ.json` est téléchargé. Conservez-le en lieu sûr (email, cloud, ordinateur).

### Importer (restauration)
1. Allez dans **Paramètres**.
2. Appuyez sur **Importer une sauvegarde**.
3. Sélectionnez votre fichier `.json`.
4. Une confirmation vous prévient que les données actuelles seront remplacées. Confirmez pour restaurer.

### Exports CSV (Excel)
Dans **Paramètres** ou en haut des pages **Ventes / Achats / Dépenses / Stock**, un bouton **CSV** exporte les données correspondantes dans un fichier compatible Excel.

---

## 7. Synchroniser vos données entre appareils (iPhone, PC, tablette...)

Par défaut, GitHub Pages héberge uniquement les **fichiers** de l'application. Les **données** (ventes, stock, achats, dépenses) sont stockées localement dans **IndexedDB**, directement dans le navigateur de chaque appareil. Une vente enregistrée sur votre iPhone reste sur l'iPhone tant que vous n'avez pas synchronisé.

**Aucune application ne peut faire apparaître les mêmes données sur deux appareils sans passer par un point de stockage commun quelque part sur Internet** — c'est une contrainte technique incontournable, pas une limitation de cette application en particulier. Gertrude Stock propose donc une synchronisation cloud **optionnelle et gratuite**, toujours sans backend à héberger : elle utilise **Firebase Firestore** (service cloud de Google), chargé uniquement via JavaScript côté client.

### 7.1 Créer votre espace cloud gratuit (5 minutes, à faire une seule fois)

1. Allez sur https://console.firebase.google.com et connectez-vous avec un compte Google.
2. Cliquez sur **Ajouter un projet**, donnez-lui un nom (ex : `gertrude-stock`), puis validez les étapes (vous pouvez désactiver Google Analytics, non nécessaire).
3. Une fois le projet créé, dans le menu de gauche, allez dans **Build → Firestore Database**.
4. Cliquez sur **Créer une base de données**, choisissez une région proche de vous, puis démarrez en **mode production**.
5. Une fois la base créée, allez dans l'onglet **Règles** et remplacez le contenu par :

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /gertrude-stock-sync/{code} {
      allow read, write: if true;
    }
  }
}
```

   ⚠️ Ces règles ouvrent l'accès à quiconque connaît votre **code de synchronisation** (généré à l'étape suivante, très long et aléatoire). C'est le même niveau de sécurité qu'un lien de partage privé : ne le communiquez pas publiquement.

6. Cliquez sur **Publier**.
7. Retournez à la page d'accueil du projet (icône ⚙️ → **Paramètres du projet**), descendez jusqu'à **Vos applications**, cliquez sur l'icône **`</>`** (Web), donnez un nom à l'application, puis **Enregistrer l'application** (pas besoin de configurer l'hébergement Firebase).
8. Firebase affiche un bloc `firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", ... }`. **Copiez cet objet.**

### 7.2 Activer la synchronisation dans Gertrude Stock (sur chaque appareil)

1. Ouvrez l'application → **Paramètres** → section **Synchronisation entre appareils**.
2. Cochez **Activer la synchronisation cloud sur cet appareil**.
3. Sur le **premier appareil uniquement**, cliquez sur **Générer** pour créer un code de synchronisation aléatoire (ex : `gertrude-8dd701a48e13`). Notez ce code.
4. Collez l'objet `firebaseConfig` copié à l'étape 7.1.8 dans le champ **Configuration Firebase** (au format JSON : remplacez les noms de propriétés par des guillemets doubles si besoin, ex. `{"apiKey":"...","authDomain":"...","projectId":"...", ...}`).
5. Donnez un nom à l'appareil (ex : `iPhone`), puis **Enregistrer et activer**. Vos données sont envoyées vers le cloud.
6. Sur **chaque autre appareil** (PC, tablette...), répétez l'opération en Paramètres, mais collez le **même code de synchronisation** généré à l'étape 3 (ne cliquez pas sur "Générer" à nouveau). Une fois activé, l'appareil récupère automatiquement les données existantes.

### 7.3 Fonctionnement

- Un petit indicateur ☁️ apparaît en haut de l'application (vert = à jour, orange = synchronisation en cours, rouge = erreur, gris = désactivée).
- Chaque vente, achat, dépense ou modification de stock est **automatiquement envoyée** vers le cloud quelques secondes après l'action.
- L'application **vérifie automatiquement** toutes les 20 secondes si des données plus récentes existent sur le cloud (par exemple une vente enregistrée entre-temps sur un autre appareil), et les récupère.
- Le bouton **Synchroniser maintenant** dans Paramètres force un envoi + une récupération immédiate.
- ⚠️ Cette synchronisation fonctionne en **« dernier écrit gagne »** (chaque appareil envoie l'intégralité de ses données, et le plus récent l'emporte). Évitez d'enregistrer une vente en même temps sur deux appareils différents ; en usage normal (un seul appareil à la fois), cela ne pose aucun problème.
- La sauvegarde/restauration manuelle par fichier JSON (section suivante) reste disponible et fonctionne indépendamment, avec ou sans synchronisation cloud activée.

### 7.4 Ça ne fonctionne pas ? Diagnostiquer avec le bouton « Tester la connexion »

Dans **Paramètres → Synchronisation entre appareils**, un bouton **Tester la connexion** envoie une requête minimale vers votre projet Firebase et affiche le message d'erreur exact si quelque chose ne va pas — utilisez-le en premier avant de chercher plus loin.

Erreurs les plus fréquentes :

| Message affiché | Cause probable | Solution |
|---|---|---|
| Accès refusé par Firestore | Les règles Firestore n'ont pas été publiées, ou sont restées sur le mode par défaut (tout refuser) | Firestore Database → Règles → recollez les règles de la section 7.1.5 → cliquez sur **Publier** (pas seulement enregistrer) |
| Projet Firebase introuvable | Le `projectId` collé ne correspond à aucun projet | Revérifiez le `firebaseConfig` copié depuis Firebase → Paramètres du projet |
| La base Firestore n'a peut-être pas encore été créée | Vous avez créé le projet mais pas activé Firestore | Build → Firestore Database → **Créer une base de données** |
| La configuration Firebase collée n'est pas un JSON valide | Le texte collé est au format JavaScript (`apiKey: "..."`) et non JSON (`"apiKey": "..."`) | Ajoutez des guillemets doubles autour de chaque nom de propriété, ou demandez à l'assistant de le reformater pour vous |
| Rien ne se passe / les deux appareils affichent des données différentes | Le code de synchronisation n'est pas rigoureusement identique sur les deux appareils (espace, majuscule...) | Recopiez le code exact affiché sur le premier appareil, sans le retaper à la main |

**Bon à savoir sur l'ordre des opérations :** quand vous activez la synchronisation sur un nouvel appareil avec un code déjà utilisé ailleurs, l'application vérifie **toujours** d'abord si des données existent dans le cloud pour ce code, et les récupère en priorité plutôt que d'écraser le cloud avec les données (vides) du nouvel appareil. C'est également le cas pour le bouton **Synchroniser maintenant**, qui récupère d'abord les nouveautés avant d'envoyer les vôtres.

### 7.5 Après une mise à jour des fichiers sur GitHub : videz le cache

Cette application fonctionne hors-ligne grâce à un **Service Worker**, qui garde une copie des fichiers (HTML/CSS/JS) sur l'appareil pour un chargement rapide. C'est très pratique au quotidien, mais ça a un effet de bord : **après avoir remplacé les fichiers sur GitHub, votre navigateur peut continuer à afficher l'ancienne version pendant un moment**, même si le nouveau code est bien en ligne.

Si vous venez de mettre à jour les fichiers et que les nouveautés (nouveaux boutons, corrections...) n'apparaissent pas, videz le cache sur **chaque appareil** :

**Sur ordinateur (Chrome/Edge/Firefox) :**
1. Ouvrez l'application, puis faites **Ctrl+Maj+R** (Windows) ou **Cmd+Maj+R** (Mac) pour un rechargement forcé.
2. Si ça ne suffit pas : ouvrez les outils développeur (F12) → onglet **Application** (Chrome) → **Service Workers** → cliquez sur **Unregister**, puis rechargez normalement.

**Sur iPhone (Safari) :**
1. Réglages → Safari → **Effacer historique et données de site**. (Cette action efface les données de *tous* les sites dans Safari ; si vous utilisez la synchronisation, vos données restent en sécurité dans le cloud et seront re-téléchargées automatiquement.)
2. Si l'application est installée sur l'écran d'accueil, supprimez l'icône et refaites l'installation (section 4) après cette étape.
3. Rouvrez le site : il doit maintenant charger la dernière version.

**Sur Android (Chrome) :** Réglages Chrome → Confidentialité → **Effacer les données de navigation** → cochez « Images et fichiers en cache » → Effacer.

💡 Pensez à refaire cette opération à chaque fois que je vous fournis un nouveau ZIP à déployer.

---

## 8. Résultats des tests de validation

| # | Scénario | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Stock GT001 = 5, vente de 1 | Stock = 4 | ✅ `soldStock` incrémenté, stock recalculé automatiquement |
| 2 | Stock = 0, tentative de vente de 1 | Vente refusée | ✅ blocage avant écriture, message "Stock insuffisant. Il reste 0 exemplaire." |
| 3 | Stock = 2, tentative de vente de 3 | Vente refusée | ✅ message "Stock insuffisant. Il reste 2 exemplaire(s)." |
| 4 | Stock = 2, achat de 10 | Stock = 12 | ✅ `purchasedStock += 10` |
| 5 | Vente de 2 à 25 € | CA = 50 € | ✅ `total = quantité × prix` |
| 6 | Coût 2,88 €, qté 2, frais 5 € | Bénéfice = 39,24 € | ✅ `50 − 5,76 − 5 = 39,24` |
| 7 | Dépense de 10 € ajoutée | Bénéfice net −10 € | ✅ dépenses déduites du bénéfice net, séparément du COGS |
| 8 | Rechargement de la page | Données conservées | ✅ IndexedDB persiste entre sessions |
| 9 | Export JSON → réinitialisation → import JSON | Données restaurées | ✅ `exportAllData` / `importAllData` |
| 10 | Safari iPhone | Interface utilisable | ✅ navigation par onglets inférieurs, cartes responsives, formulaire de vente en une page |

---

## 9. Notes techniques

- **IndexedDB** : stores `products`, `sales`, `purchases`, `expenses`, `settings`, `stockHistory`.
- Le **stock actuel** n'est jamais saisi manuellement : il est toujours recalculé (`stock initial + stock acheté − stock vendu`).
- Le **bénéfice net** du dashboard/statistiques = bénéfice des ventes (déjà net des frais) − dépenses. Les achats de stock ne sont **pas** comptés une seconde fois : ils sont intégrés au coût des marchandises vendues au moment de la vente.
- Les graphiques utilisent **Chart.js** (CDN), les icônes **Lucide** (CDN). Une connexion Internet est nécessaire au premier chargement ; le service worker met ensuite en cache les fichiers propres à l'application pour un usage hors-ligne partiel.
