# Cahier des charges GNAKRYID Business V1

25 déc. 2026 · @Popy

GNAKRYID donne un seul compte pour tous les produits GNAKRY et vérifie les entreprises qui encaissent avec GnakryPay. L’IA croise les données : si elles concordent, elle valide ; sinon, elle rejette. GnakryPay reçoit un statut sans jamais recevoir les documents.

## Périmètre

La V1 relie GnakryPay et GNAKRYSMS par un compte unique, et vérifie les marchands GnakryPay immatriculés en Guinée.

| Dans la V1 | Plus tard |
| --- | --- |
| KYB des marchands immatriculés en afrique |  |
| Contrôle d’identité du représentant légal | KYC des particuliers (GNAKRYCARD) |
| Lecture, croisement des données et décision par l’IA | Surveillance continue des marchands vérifiés |
| Tableau de bord de supervision du système | Visite du local par TÉMOIN |
| Statut transmis à GnakryPay par API, rapport PDF par dossier | Badge WatsShop, puis API pour clients externes |
| Compte unique pour GnakryPay et GNAKRYSMS | Compte unique étendu à tous les autres produits GNAKRY |

Trois rôles utilisent le système :

- **Marchand** : dépose son dossier, suit son statut, corrige les pièces refusées.
- **Superviseur du système** : règle les seuils, suit les indicateurs et peut mettre le service en pause ; il n’examine aucun dossier.
- **Administrateur technique** : gère les accès et les clés API, sans voir les documents.

## Parcours

![Diagram: L’IA valide si tout concorde, sinon elle rejette (parcours KYB · 4 étapes, 3 issues)](images/chart-1d0bf0dac19c5575.png)

+ Dépôt du dossier · pièces, photo en direct
+ Lecture par l’IA · deux modèles séparés
+ Contrôles · données croisées
+ Décision IA (highlighted)
+ Pièce rejetée · raison envoyée
+ Refusé · risque ou 3 échecs
+ Validé · date d’expiration
+ GnakryPay reçoit le statut · jamais les documents
+ Dépôt du dossier → Lecture par l’IA
+ Lecture par l’IA → Contrôles
+ Contrôles → Décision IA
+ Pièce rejetée → Dépôt du dossier: nouvel envoi
+ Refusé → GnakryPay reçoit le statut
+ Validé → GnakryPay reçoit le statut
+ Décision IA → Pièce rejetée, Refusé, Validé

Le marchand peut quitter le formulaire et reprendre plus tard. Il est prévenu par SMS (GNAKRYSMS) et par e-mail à chaque changement de statut.

- **Consentement** : le marchand l’accorde avant tout envoi, avec un texte séparé pour le selfie.
- **Correction** : l’IA rejette la pièce qui ne correspond pas, donne la raison et la redemande, sans faire recommencer tout le dossier.
- **Recours** : un marchand refusé peut ajouter des preuves et demander une nouvelle analyse, faite par un autre modèle d’IA.
- **Renouvellement** : le statut expire après 12 mois, ou dès qu’une pièce d’identité expire. Un changement de dirigeant déclenche une nouvelle vérification.

## Compte unique GNAKRY

Un client inscrit sur GnakryPay entre dans GNAKRYSMS sans créer de compte ni ressaisir ses informations. La même règle vaut dans les deux sens et pour tous les produits GNAKRY : une inscription suffit.

1. Le client crée son compte GNAKRYID au premier produit utilisé, avec un e-mail ou un téléphone vérifié par code.
2. Sur GNAKRYSMS, il clique sur « Continuer avec GNAKRY ID ».
3. S’il est déjà connecté, il ne saisit rien. Sinon, il se connecte une seule fois.
4. Aucun écran d’accord ne s’ajoute : le partage du nom, de l’entreprise et des contacts entre les produits GNAKRY est accepté une seule fois, à la création du compte.
5. GNAKRYSMS crée son espace automatiquement et l’ouvre.

Chaque produit GNAKRY affiche un seul bouton, « Continuer avec GNAKRY ID », pour s’inscrire comme pour se connecter. Il n’a pas de formulaire d’inscription propre. Pendant la transition, un petit lien « J’ai un ancien compte » reste visible sous le bouton.

Le texte accepté à la création liste les produits concernés et les données partagées. Il est à faire valider par un juriste guinéen. Les pièces d’identité ne sont jamais partagées entre les produits.

### Ce que chaque produit exige

Le compte est commun, mais le niveau de vérification dépend du produit.

| Niveau | Preuve | Ouvre |
| --- | --- | --- |
| 1 | E-mail ou téléphone vérifié | Connexion à tous les produits, essai GNAKRYSMS |
| 2 | Identité vérifiée | Produits réservés aux particuliers vérifiés, plus tard |
| 3 | Entreprise validée par l’IA | Encaissement GnakryPay |

Un client GNAKRYSMS qui veut encaisser avec GnakryPay garde son compte et passe seulement la vérification d’entreprise.

### Code de connexion selon le pays

GNAKRYSMS envoie tous les codes : SMS, WhatsApp et e-mail. Un canal est proposé seulement quand GNAKRYSMS livre réellement dans le pays du client.

| Client | Canal proposé en premier | Secours |
| --- | --- | --- |
| Guinée (+224) | SMS par GNAKRYSMS | E-mail |
| Autre pays, numéro WhatsApp | WhatsApp par GNAKRYSMS | E-mail |
| Autre pays, sans WhatsApp | E-mail | Clé d’accès du téléphone |

- Le canal est choisi d’après l’indicatif du numéro, et le client peut en changer.
- Un pays passe au SMS dans les réglages, après un test de livraison réussi, sans modifier le code.
- Après la première connexion, le client peut activer une clé d’accès : empreinte, visage ou code du téléphone. Il n’attend alors plus de code.
- Le client est invité à ajouter un second canal, pour ne pas perdre son compte s’il change de numéro.

GNAKRYSMS doit fournir une API de codes commune aux trois canaux, avec le statut de livraison. Au 25 décembre 2026, gnakrysms.com affiche le SMS comme disponible en Guinée, et WhatsApp et l’e-mail comme « bientôt ».

1. **Guinée** : ouverture avec le SMS.
2. **Tous les pays** : ouverture dès que l’e-mail de GNAKRYSMS est en production.
3. **WhatsApp** : ajout après l’approbation du modèle de message par Meta.

Si GNAKRYSMS tombe, aucun code ne part. Un envoi d’e-mail direct, activé seulement en cas de panne, et la clé d’accès permettent de garder la connexion ouverte.

### Espace Mon compte

Le client gère tout depuis id.gnakry.africa. Une modification est transmise à chaque produit.

| Rubrique | Actions |
| --- | --- |
| Mes informations | Nom, e-mail, téléphone, langue ; un nouveau contact est vérifié par code |
| Mes produits | Entrer en un clic, voir les produits utilisés |
| Mes entreprises | Ajouter une entreprise, inviter un membre, choisir son rôle |
| Vérification | Statut, pièce à renvoyer, date d’expiration |
| Sécurité | Clés d’accès, second canal, appareils connectés, fermeture de toutes les sessions |
| Mes données | Télécharger ses données, demander la suppression du compte |

- Chaque changement de contact envoie une alerte à l’ancien contact.
- Les produits reçoivent les mises à jour par un webhook signé `account.updated`.
- Une suppression est bloquée tant qu’un solde ou un reversement reste ouvert dans un produit.

### Page publique

Une page présente GNAKRY ID avec une promesse, les produits accessibles, les trois étapes, la vérification d’entreprise, la sécurité et les questions fréquentes. Elle s’ouvre au public quand la connexion fonctionne sur GNAKRYSMS et GnakryPay.

### Comptes déjà existants

Les clients inscrits séparément sur les deux produits rattachent leurs comptes, sans rien perdre.

- Le client prouve par OTP qu’il possède le téléphone ou l’adresse e-mail de chaque compte.
- Deux comptes ne sont jamais fusionnés sur la seule ressemblance d’un nom ou d’un e-mail non vérifié.
- Les soldes, crédits SMS, clés API et historiques restent dans leur produit d’origine.
- L’ancienne connexion reste active pendant la transition, puis elle est retirée.

### Règles techniques

- **Protocole** : OpenID Connect, avec code d’autorisation et PKCE, sur un serveur d’identité open source éprouvé. Aucune authentification codée à la main.
- **Adresse centrale** : une seule page de connexion, sur id.gnakry.africa. Les produits ont des domaines différents et ne peuvent pas partager leurs cookies.
- **Bases séparées** : chaque produit garde sa base et enregistre seulement l’identifiant GNAKRYID du client.
- **Entreprise et équipe** : une personne peut gérer plusieurs entreprises, avec un rôle différent dans chaque produit.
- **Actions sensibles** : un reversement, une clé API ou un changement de numéro demande un nouveau code sur un canal déjà vérifié, même si le client est connecté.
- **Déconnexion** : le client peut fermer toutes ses sessions GNAKRY en un clic.
- **Panne** : une session déjà ouverte continue, et les API de paiement et de SMS ne dépendent pas de GNAKRYID.
- **Essai GNAKRYSMS** : les 5 SMS offerts sont accordés une seule fois par compte GNAKRYID.

| Table ajoutée | Contenu principal |
| --- | --- |
| `users` | Téléphone, e-mail, dates de vérification |
| `memberships` | Utilisateur, entreprise, rôle |
| `product_links` | Utilisateur, produit, identifiant local, date de rattachement |
| `sessions` | Utilisateur, appareil, dernière activité, fin |

### Ordre de livraison

Le compte unique ne dépend pas de l’IA : il peut être livré avant la vérification d’entreprise.

1. Serveur d’identité et page de connexion.
2. GNAKRYSMS et GnakryPay : bouton « Continuer avec GNAKRY ID » pour les nouveaux clients, puis rattachement des comptes existants.
3. WatsShop, avec le rattachement de ses vendeurs déjà inscrits.
4. TÉMOIN, GNAKRYTALENT et gnakry.dev.
5. GNAKRYCARD, avec GNAKRYID dès son lancement.
6. Retrait des anciennes inscriptions, produit par produit.

Tout nouveau produit GNAKRY utilise GNAKRYID dès le premier jour et ne crée pas son propre système d’inscription.

## Dossier marchand

Un dossier est complet quand toutes les pièces obligatoires sont lisibles et que le représentant légal a réussi le contrôle du visage.

| Pièce | Obligatoire | Données extraites | Contrôle |
| --- | --- | --- | --- |
| RCCM | Oui | Numéro, dénomination, forme, date, dirigeant | Format, doublon, concordance avec les statuts |
| NIF | Oui | Numéro, dénomination | Concordance avec le RCCM |
| Statuts | Oui | Associés, parts, gérant, objet social | Bénéficiaires effectifs, activité autorisée |
| Pièce d’identité du représentant | Oui | Nom, date de naissance, numéro, expiration | Validité, concordance avec le RCCM et le selfie |
| Photo en direct, carte ou passeport à côté du visage | Oui | Visage, photo de la pièce, nom et numéro visibles | Même personne, même pièce que le scan, personne vivante |
| Pouvoir signé | Si le déposant n’est pas le dirigeant | Mandant, mandataire, date | Signature présente, identités concordantes |
| Justificatif d’adresse | Si risque moyen | Adresse, date | Concordance avec l’adresse déclarée |

Le marchand déclare aussi son activité, son site ou sa page, son volume mensuel estimé et ses bénéficiaires effectifs. Le seuil de détention proposé est de 25 %, à faire valider par un juriste guinéen.

Formats acceptés : PDF, JPG et PNG, 10 Mo maximum par fichier. Une photo floue ou coupée est refusée dès l’envoi, avec la raison affichée.

### Photo avec la pièce à côté du visage

La photo est prise en direct dans le parcours ; l’import depuis la galerie est bloqué.

1. Le représentant scanne le recto et le verso de sa carte, ou la page photo de son passeport.
2. Il tient la même pièce à côté de son visage, dans le cadre affiché à l’écran.
3. Il suit un geste demandé au hasard, par exemple tourner la tête, pour prouver qu’il est vivant.
4. L’IA compare le visage en direct, la photo de la pièce tenue et la photo de la pièce scannée.
5. Elle vérifie que le nom et le numéro sont les mêmes sur la pièce tenue, le scan et le RCCM pour le nom.

La photo seule ne suffit pas, car elle peut être truquée. Le geste en direct et la détection de caméra virtuelle sont donc obligatoires.

## Rôle de l’IA

L’IA traite chaque dossier de bout en bout : elle croise les données, puis valide ou rejette, sans intervention humaine.

| Tâche | Réalisée par | Résultat |
| --- | --- | --- |
| Reconnaître le type de document | Modèle de vision | Type et niveau de confiance |
| Extraire les données | Modèle de vision | JSON à schéma fixe, avec la zone source de chaque champ |
| Comparer les pièces entre elles | Règles codées | Liste des écarts |
| Repérer des traces de modification | Modèle de vision et règles | Signal compté dans le score |
| Comparer le visage et détecter le vivant | Prestataire spécialisé | Réussi, échoué ou incertain |
| Rechercher dans les listes de sanctions | Prestataire spécialisé | Aucune correspondance, possible ou confirmée |
| Expliquer la décision | Modèle de langage | Motif clair, tiré des règles déclenchées |

### Score de risque

Le score va de 0 à 100 et vient de règles codées, pas du modèle de langage. Chaque point est donc explicable. Barème de départ, à ajuster pendant le pilote :

| Signal | Points |
| --- | --- |
| Correspondance confirmée sur une liste de sanctions (nom et date de naissance) | 100 |
| Correspondance possible sur une liste de sanctions | 40 |
| RCCM déjà utilisé par un autre marchand | 40 |
| Donnée clé différente entre deux pièces (numéro, dénomination, dirigeant) | 30 |
| Visage ou pièce tenue : contrôle échoué ou incertain | 30 |
| Trace possible de modification | 30 |
| Activité sensible ou mal décrite | 20 |
| Entreprise créée depuis moins de 3 mois | 10 |

- **0 à 29, faible** : les données concordent, l’entreprise est validée.
- **30 à 59, moyen** : les pièces en cause sont rejetées et redemandées, avec un justificatif d’adresse.
- **60 à 100, élevé** : le dossier est refusé, avec possibilité de recours.

### Décision automatique

Deux modèles d’IA différents lisent chaque dossier séparément. Un moteur de règles compare leurs résultats et décide.

1. **Tout concorde** : l’entreprise est validée.
2. **Une donnée ne correspond pas** : la pièce est rejetée, la raison est affichée et le marchand peut la renvoyer.
3. **Les deux modèles ne sont pas d’accord** : la pièce est traitée comme non lisible et redemandée.
4. **Troisième échec** : le dossier est refusé. Un doute n’est jamais validé.

Une nouvelle pièce concordante annule les points du signal concerné.

### Garde-fous

- Un champ lu avec une confiance inférieure à 90 % n’est jamais utilisé seul : la pièce est redemandée si le second modèle ne le confirme pas.
- Le texte contenu dans un document est traité comme une donnée, jamais comme une instruction au modèle.
- Le système dit « cohérent », pas « authentique », tant qu’aucune source officielle n’a confirmé le RCCM ou le NIF.
- Chaque décision garde ses règles et ses versions de modèle, pour être rejouée et expliquée. Si le taux de refus ou de désaccord sort des limites fixées, les décisions se mettent en pause automatiquement.

## Architecture et base de données

GNAKRYID est un service séparé de GnakryPay, avec sa propre base, son propre stockage et ses propres clés.

- **Interface marchand et tableau de bord** : Next.js, à partir de composants shadcn/ui existants.
- **API et traitements** : Node.js, avec une file Redis et Bull pour les analyses longues.
- **Base** : PostgreSQL, avec droits par rôle.
- **Fichiers** : stockage objet privé et chiffré, ouvert par des liens valables 5 minutes.
- **IA et prestataires** : appelés à travers un connecteur interne, pour pouvoir en changer sans toucher au reste.

| Table | Contenu principal |
| --- | --- |
| `businesses` | Dénomination, forme, RCCM, NIF, activité, pays |
| `persons` | Représentants et bénéficiaires effectifs, rôle, part détenue |
| `verifications` | Entreprise, produit demandeur, statut, score, niveau, expiration |
| `documents` | Type, chemin chiffré, empreinte SHA-256, date de suppression prévue |
| `extractions` | Champ, valeur lue, confiance, valeur du second modèle, version du modèle |
| `checks` | Contrôle, résultat, points, détail |
| `decisions` | Décision, motif, règles déclenchées, versions des modèles, date |
| `consents` | Texte accepté, version, date, produit autorisé |
| `api_clients` | Produit, clé hachée, droits, adresse de webhook |
| `audit_logs` | Acteur, action, objet, date ; ajout seul, sans modification |

Statuts possibles d’une vérification : `draft`, `submitted`, `processing`, `reanalysis`, `needs_correction`, `verified`, `rejected`, `expired`, `revoked`.

## API et webhooks

GnakryPay crée une vérification, redirige le marchand vers GNAKRYID, puis attend le webhook.

| Méthode | Route | Usage |
| --- | --- | --- |
| POST | `/v1/verifications` | Créer une vérification et obtenir le lien du parcours |
| GET | `/v1/verifications/{id}` | Lire le statut |
| POST | `/v1/verifications/{id}/renew` | Lancer un renouvellement |
| GET | `/v1/businesses/{id}/status` | Lire le statut en cours d’une entreprise |

Réponse type :

```json
{
  "id": "ver_123",
  "external_id": "merchant_456",
  "status": "verified",
  "level": "business_standard",
  "verified_at": "2027-01-15T10:00:00Z",
  "expires_at": "2028-01-15T10:00:00Z"
}
```

La réponse ne contient ni document, ni numéro de pièce, ni selfie, ni détail du score.

- **Événements** : `verification.submitted`, `verification.needs_correction`, `verification.verified`, `verification.rejected`, `verification.expired`, `verification.revoked`.
- **Signature** : chaque webhook est signé en HMAC-SHA256 et daté ; un message de plus de 5 minutes est rejeté.
- **Reprise** : 5 nouvelles tentatives espacées en cas d’échec, avec un identifiant unique contre les doublons.
- **Création** : l’en-tête `Idempotency-Key` est obligatoire.

## Sécurité et conformité

Aucun dossier réel n’entre dans le système avant la validation juridique et le test de sécurité.

- Chiffrement TLS en transit et AES-256 au repos, avec des clés gérées hors de la base.
- Double authentification obligatoire pour tous les comptes internes.
- Chaque ouverture de document est inscrite au journal, avec le compte ou le service et l’heure.
- Aucun document réel en environnement de test, dans les journaux techniques ou dans une messagerie.
- Les fichiers envoyés passent un antivirus avant toute lecture.
- Les prestataires d’IA s’engagent par contrat à ne pas entraîner leurs modèles sur les documents.
- Aucun compte interne ne peut modifier une décision à la main ; seule une nouvelle analyse la remplace.

Durées de conservation proposées, à faire valider par un juriste guinéen :

| Donnée | Durée |
| --- | --- |
| Dossier abandonné | 30 jours |
| Selfie et données du visage | Supprimés 30 jours après la décision |
| Pièces d’un marchand vérifié ou refusé | Durée fixée par la loi anti-blanchiment |
| Journal des accès | 5 ans |

### Textes à faire examiner

- [Loi L/2023/019 sur l’identification des personnes physiques](https://journal-officiel.sgg.gov.gn/textes-officiels/lois/2023/Guinee-Loi-2023-19.pdf)
- [Décret D/2025/053 du 14 avril 2025 sur la protection des données personnelles](https://natlex.ilo.org/dyn/natlex2/r/natlex/fe/details?p3_isn=118840)
- [Loi de 2021 contre le blanchiment, publiée par la BCRG](https://www.bcrg-guinee.org/wp-content/uploads/2021/09/LOI_LBCFT_0024_AN-2021-V.pdf)

Le juriste doit répondre à quatre points : le droit d’accepter ou de refuser une entreprise sans intervention humaine, l’autorisation nécessaire pour traiter des données du visage, l’hébergement hors de Guinée, et la responsabilité de GNAKRY GROUP si un statut « vérifié » se révèle faux.

## Lots de livraison et recette

Le lot 1 décide de la suite : si la lecture des documents guinéens n’est pas assez fiable, le reste attend.

1. **Test de lecture** : 20 à 30 dossiers, avec l’accord des marchands ou des données masquées, hors production.
2. **Dossier et tableau de bord** : dépôt, stockage chiffré, suivi, journal.
3. **IA et score** : double lecture, croisement des données, barème, décision automatique.
4. **Visage et sanctions** : photo en direct avec la pièce, branchement des prestataires.
5. **Branchement GnakryPay** : API, webhooks, rapport PDF.
6. **Pilote** : mode silencieux ; l’IA décide sans effet réel et ses résultats sont comparés au KYC actuel de GnakryPay avant l’ouverture.

Objectifs proposés pour ouvrir le service après le pilote :

| Critère | Objectif |
| --- | --- |
| Champs clés lus correctement (RCCM, NIF, dénomination, dirigeant) | 95 % ou plus |
| Analyse automatique d’un dossier complet | Moins de 2 minutes |
| Décision finale, hors attente d’une nouvelle pièce | Moins de 5 minutes |
| Faux dossiers validés, sur un jeu de 300 dossiers piégés | 0 |
| Bons dossiers refusés à tort | Moins de 5 % |
| Décisions avec motif et versions des modèles enregistrés | 100 % |
| Documents exposés à GnakryPay | 0 |

## Décisions avant le développement

- [ ] Choisir le prestataire pour le visage et les sanctions, après un essai sur des pièces guinéennes et un devis écrit
- [ ] Choisir les deux modèles d’IA, de fournisseurs différents, selon les résultats du lot 1 et leurs conditions de confidentialité
- [ ] Choisir l’hébergement, après l’avis du juriste sur la localisation des données
- [ ] Demander un accès de vérification aux organismes qui gèrent le RCCM et le NIF
- [ ] Obtenir l’accord écrit des partenaires de paiement sur un KYB entièrement automatique, et nommer le superviseur du système
- [ ] Décider si le KYB reste inclus dans les frais d’activation GnakryPay
- [ ] Créer le sous-domaine id.gnakry.africa, adresse centrale de connexion retenue
