# La Baston du Midi : jeu de combat de plateforme en ligne

Statut : spec de conception (2026-11-13), branche `baston`. Rien n'est encore construit.

Demande de l'utilisateur : « un petit jeu type Smash Bros, avec juste un perso de chaque archétype : un représentant des restos du site, un tigre, Elsa du truck, un zombie […]. Utilise les frame data de PM ou P+ pour assurer un équilibrage déjà fait, axé compétitif, avec les mécaniques de Melee mais avec le L-cancel automatique. » Puis : « essaie de coller Link et Falco à des persos », « chacun sa machine », approche A validée, Macron validé, sur Captain Falcon avec un « Macron Punch », puis un chef du Trèfle en Marth (6ᵉ perso). Enfin (2026-11-13) : le Zombie est remplacé par Sylvain Durif, sur la même base (Peach).

## 1. Intention

Un jeu de combat de plateforme compétitif façon Melee, joué en ligne entre collègues, chacun sur sa machine. Le casting est au thème du site, mais le ressenti et l'équilibrage sont ceux de Project+ (P+) : on emprunte des frame data déjà rodées en tournoi au lieu d'équilibrer à la main. La seule entorse volontaire à Melee : le L-cancel est toujours appliqué, sans input.

Réussi si deux joueurs de Melee s'y retrouvent (wavedash, DI, tech, edgeguard se comportent comme ils l'attendent) et si un match en ligne à 30–60 ms de ping se joue sans saccade visible.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs (v1)**
- En ligne, de 2 à **6 joueurs** : 1v1, free for all, et équipes de composition libre (2v2, 3v3, 2v2v2, 3v2, 2v1…), chaque joueur choisit sa couleur d'équipe dans le salon.
- Règles par défaut en 1v1 = tournoi : 4 stocks, 8 minutes, égalité départagée au pourcentage puis sudden death. L'hôte règle stocks (1 à 99) et durée (2 à 99 min, ou sans limite) pour tous les formats.
- Équipes : tir allié activé par défaut comme en doubles compétitif (réglable), emprunt d'un stock à un coéquipier (un joueur éliminé appuie sur A, refusé si le coéquipier n'a qu'un stock), réapparition sur les plateformes de respawn.
- **Le MVP est la spec complète** : tout ce document est livré ensemble.
- 6 persos, 3 stages, mode entraînement local.
- Mécaniques de Melee / P+ listées au § 5.
- Manette Xbox / standard et clavier, touches modifiables.

**Non-objectifs (v1)** : objets de stage (les objets créés par les persos sont DANS la v1 : carottes et tirages rares de Sylvain Durif, cocotte-minute et burgers d'Elsa qu'on rattrape, relance et Z-drop, comme dans P+), IA de combat, classement, spectateurs, chat, rejeux enregistrés, mobile / tactile, musique.

**Anti-objectifs** (ce qui ferait échouer le projet même s'il marche)
- Une recréation de Smash : aucun nom, son, musique, modèle, icône, stage ou interface de Nintendo. Les persos ne doivent pas ressembler à Falco, Link, etc. : seuls les chiffres (frame data, attributs) et la logique des coups sont repris, l'habillage est entièrement au thème du site.
- Du code de la décompilation de Melee (doldecomp) copié dans le dépôt : c'est du code Nintendo rétro-ingénié. Les formules sont réécrites à partir de documentations publiques (§ 5.1).
- Un jeu « inspiré » dont les mécaniques s'écartent de P+ au point qu'un joueur compétitif ne les reconnaît plus.
- Alourdir le premier chargement du site (même règle que Rocket Muche : tout derrière `import()`).

## 3. Approche choisie

Trois approches considérées :

- **A. Serveur autoritaire + client à prédiction et rollback, sur le modèle de Rocket Muche en ligne.** Retenue. Réutilise ce qui tourne déjà en prod (`serveur-fps`, salons à code, reprise, anti-flood, horloge, prédicteur). Une divergence de calcul entre navigateurs est sans conséquence : chaque instantané du serveur recale le client. Coût : un aller-retour serveur de plus que le pair à pair, masqué par le rollback.
- **B. Pair à pair GGPO en WebRTC (façon Slippi).** Latence minimale, mais exige un moteur identique au bit près sur tous les navigateurs (Rocket a mesuré que Node et Chromium divergent sur `exp`, `log`, la trigo) donc de la virgule fixe partout, et une désynchro tue la partie. Écartée pour la v1 ; le moteur pur et déterministe la garde possible plus tard.
- **C. Délai fixe sans rollback.** Simple mais 4 à 6 frames de retard, incompatible avec des mécaniques à la frame près. Écartée.

## 4. Casting

Chaque perso reprend **les attributs et les frame data d'un perso de P+** (version 3.x la plus récente au moment de la construction). Habillage, noms des coups et effets sont au thème du site.

| Perso | Base P+ | Archétype | Adaptations d'habillage |
|---|---|---|---|
| Le Tigre | Falco | rushdown, chute rapide, combos en piliers | laser = rugissement projectile ; shine = coup de griffe réflecteur ; side-B = bond griffu ; up-B = saut enflammé |
| Elsa (Truck Muche) | Link | zoner, arsenal de projectiles, grappin | flèche = frite tirée (chargée, elle part plus loin) ; boomerang = burger lancé qui revient ; bombe = cocotte-minute ; grappin = chaîne du passe-plat ; épée = louche |
| Le chef de La Mijote | Ganondorf | poids lourd, gros dégâts, mobilité faible | coups de cocotte et de poing ; warlock punch = coup de cocotte en fonte |
| Sylvain Durif | Peach | flotteur, contrôle au sol | float = lévitation cosmique ; navets = carottes bio arrachées au sol (tirages rares : cristal, pierre de lune) ; toad = halo cosmique qui contre ; parasol = cape blanche ouverte ; peach bomber = plongeon du Grand Monarque |
| Le chef du Bistrot Trèfle | Marth | épéiste, contrôle de l'espace, tipper | lame = grand couteau de chef (tipper à la pointe) ; counter = parade à la planche ; shieldbreaker = coup de couteau chargé ; dolphin slash = taillade montante |
| Macron | Captain Falcon | rapide, punitions lourdes, gros combos | neutral-B = **Macron Punch** (charge, cri « En marche ! ») ; down-B = glissade en costume ; side-B = uppercut « Jupiter » ; up-B = saisie qui grimpe |

Pour chaque perso, on reprend tel quel : poids, gravité, vitesse de chute et de fast-fall, jump squat, hauteurs de saut, vitesses au sol et en l'air, traction, friction, dash, run, tailles des hurtboxes (redimensionnées si la silhouette l'impose, cf. § 10), et pour chaque coup les frames d'activité, l'IASA, le landing lag (déjà divisé, § 5.2), et pour chaque hitbox : dégâts, angle, BKB, KBG, WDSK, taille, position, effet, priorité.

### 4.1 Clins d'œil au lore (demande de l'utilisateur, 2026-11-13)

Chaque perso porte des clins d'œil à son lore sur le site, **sans jamais toucher aux chiffres** (frame data et attributs restent ceux de la base) : noms des coups, provocation (taunt de P+, croix directionnelle, sans effet de jeu), entrée sur le stage, pose et réplique de victoire, sous-titre à la sélection, bulles de texte courtes. **Ton : rigolo avant tout** (demande de l'utilisateur). Noms des coups en jeux de mots, répliques absurdes, bulles qui tombent au bon moment (KO, tipper, parade, Macron Punch raté), petits gags visuels (la pancarte qui tombe, la carotte qui a une tête). Les gags ne touchent jamais le jeu : chiffres et timings restent ceux de P+. Minimum par perso :

- **Le Tigre** : entrée en parachute largué par l'avion de l'arène ; provocation = il tend la patte pour serrer la main (le chat « shake my hand ») ; victoire « Tié un tigre ?! » ; smash avant = coup de batte « BONK ! » (bulle) ; un lasso pend à sa ceinture.
- **Elsa** : entrée déposée par le Truck Muche qui passe ; provocation = la patronne crie « Oh Elsa, prépare-moi ça ! » ; victoire « Formule du jour ! » ; les noms des coups suivent le passe-plat (offre, formule, burger).
- **Le chef de La Mijote** : provocation = il brandit la pancarte « Pas de plat du jour » ; victoire « Y a que la carte. » ; entrée en soulevant le couvercle de sa cocotte.
- **Sylvain Durif** : entrée en descendant du ciel bras en croix, halo ; provocation = bras en croix, halo cosmique ; victoire « Je suis le Christ cosmique. » ; noms des coups au thème du Grand Monarque et des cristaux.
- **Le chef du Bistrot Trèfle** : tipper nommé « Goulaf » (bulle à la pointe), coup sans tipper « Sportif » ; provocation = trèfle à quatre feuilles brandi ; victoire « Commande passée ! » ; entrée en sortant d'une commande en ligne (ticket qui s'imprime).
- **Macron** : neutral-B « Macron Punch » qui crie « En marche ! » ; provocation = « Je traverse la rue… » ; victoire « Jupiter ! » ; mis KO (étoile de la blast zone) : bulle « En… marche… ? » ; lasso au poignet en pose d'attente.
- **Easter eggs du site** (demande de l'utilisateur, 2026-11-13) : clins d'œil aux autres easter eggs du projet, toujours sans effet de jeu. Tigre tapi en attente comme dans la chasse au tigre du Palantir ; Macron qui traverse le fond du stage en courant (code `macron`) ; répliques du lasso au KO (« tié un tigre », clichés d'arrestation) ; provocation du Tigre qui fait passer une seconde le chat « shake my hand » en fond (code `cat`) ; myrtille cachée dans le décor du Toit (code `myrtille`) ; noms de coups chargés qui citent le Micro-ondes Gratinator des zombies tigres.
- **Charlie Kirk** (demande de l'utilisateur, 2026-11-13) : clin d'œil à sa table de débat de campus, en décor du Parking Sud (table pliante et pancarte « Prove me wrong » version cantine, ex. « Le Trèfle c'est surcoté, prouve-moi le contraire ») et en réplique de provocation. Aucune allusion à sa mort.
- **Les personnages qui commentent le site** (demande de l'utilisateur, 2026-11-13) : les 16 personnages de `lib/characters.ts` (Jimmy, Nova, Philippe Hetschebest, Hervé, Niclawd…) sont en tribune au fond des stages et un fil de commentaires écrits à l'avance, dans le style de chacun, tombe aux moments forts (KO, tipper, Macron Punch raté, shield break, sudden death). Aucun appel au LLM, aucun effet de jeu, ton gentil envers les collègues réels (Hervé râle sans vulgarité).
- **Croisés** : le Tigre qui achève Macron d'un smash avant affiche « BONK ! » en plus gros ; Elsa et le chef de La Mijote se reconnaissent en écran de victoire (« Toi aussi tu fais à manger ? »).

**Positions des hitboxes (décision du rédacteur)** : on n'extrait aucun fichier de jeu (`.pac`, animations), ce sont des données Nintendo. Timings, dégâts, angles, BKB, KBG, WDSK et tailles viennent des fiches publiques ; les positions sont placées à la main sur nos squelettes, en visant la portée et la trajectoire de la base (vérifiées contre les vidéos et visualiseurs de hitboxes publics). L'équilibrage reste celui de P+ à la frame près, la portée est approchée. Même chose pour les hurtboxes du § 10 : leurs tailles suivent la base, leur placement nos squelettes.

**Source des chiffres** : frame data de P+ (changelog officiel et fiches de la communauté). Chaque table de perso cite sa source en tête de fichier ; un chiffre introuvable est marqué `// estimé` et listé dans un `MANQUES.md`.

## 5. Mécaniques

**Référence (décision du rédacteur)** : partout où Melee et P+ divergent (shield, powershield, rebord, hitlag, ASDI, tech, facteurs de knockback), **P+ prime**. Les formules ci-dessous sont celles de Melee que P+ reproduit ; là où P+ les retouche, on suit P+.

### 5.1 Physique de base (Melee, réécrite à partir de documentations publiques)

- Boucle à **60 frames/s**, tout est compté en frames comme dans Melee.
- Formule de knockback de Melee (pourcentage, dégâts, poids, BKB, KBG, WDSK, ratio), seuil de tumble à 80, hitstun = ⌊KB × 0,4⌋, décroissance de vitesse de knockback (0,051 par frame), vitesse de lancement = KB × 0,03.
- Hitlag (freeze frames) selon les dégâts, avec le multiplicateur électrique.
- DI (±18°), SDI et ASDI, crouch cancel (KB × 2/3), staling (file des 9 derniers coups), angle Sakurai (361).
- Shield : santé, régénération, shield stun, shield push, powershield (réflexion des projectiles), shield break, shield drop.
- ECB (environment collision box) pour le sol et les bords.
- Sources acceptées : SmashWiki, documentations communautaires des mécaniques de Melee et de P+. **Jamais le code de la décompilation.**

### 5.2 L-cancel automatique

Tout aérien qui atterrit pendant son animation prend **le landing lag L-cancelé de P+** (déjà la moitié du lag normal), sans aucun input. Le bouton de shield n'a aucun effet de L-cancel. Aucun indicateur à l'écran.

### 5.3 Techniques à reproduire

Wavedash, waveland, edge cancel (aérien qui atterrit au bord et le dépasse : landing lag annulé, il passe en chute ; spécial qui glisse hors du bord : chute ; demande de l'utilisateur, 2026-11-13), dash dance, foxtrot, moonwalk si P+ le permet, short hop et full hop, fast-fall, double saut, tech (sur place, roulade, mur, plafond), missed tech, jab reset, edgeguard, règles de rebord de P+ (invincibilité, ledge hog, limite de prises de rebord en v1 seulement si P+ l'impose), ledge dash, shield drop, grab, pummel, lancers, grab release, chaînes de throws, crouch cancel, pivot, reverse aerial rush, B-reverse et wavebounce, réflecteurs, projectiles, et toutes les techniques propres aux 5 bases de P+ (shine des spacies, float de Peach, grappin de Link, etc.).

## 6. Stages

Trois tracés **originaux**, dimensions dans la plage des stages légaux de P+ (blast zones, longueur de plateforme principale, hauteur des plateformes). Aucun tracé de Nintendo recopié à l'identique.

- **Toit du Pôle R&D** : plateforme principale avec 3 plateformes traversables.
- **Parking Sud** : une seule plateforme plate, sans plateformes flottantes.
- **Truck Muche** : 2 plateformes basses ; le camion qui roule au fond est un décor pur, sans effet sur le jeu.

Chaque stage a 6 points d'apparition et 6 positions de respawn. Les tracés restent dans les dimensions de P+ (pensés pour 4) : à 6, c'est le chaos assumé d'un free for all. L'hôte choisit le stage ou le laisse au hasard.

## 7. Réseau (approche A)

- Chemin WebSocket **`/baston`** sur `serveur-fps`, aiguillé comme `/rocket`. Protocole propre `VERSION_BASTON = 1`, indépendant de `VERSION_PROTOCOLE` (arène) et de `VERSION_ROCKET`.
- Le serveur exécute le moteur pur à 60 frames/s. Les clients envoient leurs entrées numérotées par frame (stick analogique quantifié, gâchettes analogiques, boutons), avec redondance des dernières frames comme Rocket.
- Le client prédit sa propre entrée et répète la dernière entrée connue de l'adversaire, puis rejoue depuis chaque instantané du serveur (rollback du monde entier, au plus un par image).
- **Entrée tardive (décision du rédacteur)** : le serveur rembobine dans une fenêtre bornée (8 frames, à mesurer) comme Rocket, refusé au travers d'une perte de stock ; au-delà, l'entrée est appliquée à la frame courante. Le délai d'entrée ci-dessous réduit le besoin de rembobiner.
- **Délai d'entrée réglable** de 0 à 4 frames (défaut 1), comme sur Slippi : moins de rollbacks visibles en échange d'un peu de retard.
- Salons à code de 4 lettres de 2 à 6 joueurs, liste des salons ouverts, choix d'équipe dans le salon, reprise par jeton (20 s), revanche, comme Rocket en ligne. Une déconnexion non reprise retire le joueur (ses stocks tombent à 0) ; s'il ne reste qu'un camp, il gagne. Pas de bot.
- À 6 joueurs, la prédiction répète la dernière entrée de 5 adversaires : plus de rollbacks qu'en 1v1, à mesurer ; l'instantané doit rester sous 4 ko.
- La factorisation avec `lib/rocket/reseau/` (horloge, limiteur, registre, client) est laissée au constructeur : soit extraire un socle commun, soit copier les modules. Contrainte : Rocket en ligne ne doit pas changer de comportement, ses tests restent verts.
- Déploiement : `serveur-fps` reconstruit et redéployé **avant** la fusion du client, jamais `docker compose down -v`.

## 8. Rendu, son, interface

- three.js, **filaire dans le style du Palantir**, tokens `--ag-*`. Le jeu est strictement 2D ; la caméra 3D suit les deux persos et zoome selon leur écart, comme Melee.
- **Le Tigre et Macron utilisent les modèles du site** (demande de l'utilisateur) : `public/tigre/tigre.glb` en tigre bipède, sur le modèle des bots du Battle Royale (`lib/fps/bot-tigre-anim.ts`, `lib/tigre3d/`), et `public/macron/macron.glb` (squelette de `lib/macron3d/os.ts`, IK de `pose.ts`). Chaque coup = poses clés sur les os du GLB, calées sur les frames d'activité ; chargement par `chargerModele` / cache partagé comme l'arène, jamais `libererModele`.
- Les quatre autres (Elsa, chefs de La Mijote et du Trèfle, Sylvain Durif : cheveux et barbe longs, tenue blanche) : modèles filaires low-poly construits dans le code (Elsa peut partir de `lib/fps/vendeuses.ts` / `rendu-vendeuses.ts`), squelette simple et poses clés par coup.
- **Animations très fluides** (demande de l'utilisateur) : rendu interpolé entre deux frames logiques à la fréquence de l'écran ; poses clés mélangées (fondus entre actions, courbes d'accélération) ; **cinématique inverse** partout où elle aide : pieds plantés au sol et sur les plateformes, mains sur l'arme (louche, couteau, cocotte), regard vers l'adversaire, et membre qui frappe guidé vers la position de la hitbox active (le visuel colle exactement aux hitboxes) ; secondaires à ressort (queue et oreilles du tigre, tablier, cravate) avec `lib/tigre3d/ressorts.ts`. L'animation ne pilote jamais la logique : elle lit l'état du moteur.
- **Jeux de lumière style anime** (demande de l'utilisateur, 2026-11-13) : rim light coloré qui découpe chaque perso sur le fond, impact frames sur les gros coups (une à trois images en contraste inversé ou silhouettes noires sur fond blanc, calées sur le hitlag), lignes de vitesse radiales sur les coups qui tuent et les dashs, éclairs et rayons de lumière (god rays) au KO et au Macron Punch, flash de lumière qui illumine la scène à chaque impact selon les dégâts, aura lumineuse pendant la charge des smashes et des coups chargés, smears (déformations de mouvement) sur les frappes rapides, ombres franches à deux tons. Tout est généré par le code (nuanceurs, post-traitement), dans le budget de 2 Mo, réduit avec prefers-reduced-motion (pas d'impact frames clignotantes, pas de lignes de vitesse) et jamais au point de masquer une hitbox.
- Option d'entraînement : afficher hitboxes et hurtboxes.
- Effets : flash de hitlag, éjection, étoile de blast zone, shield en bulle filaire.
- **VFX et SFX de niveau AAA** (demande de l'utilisateur, 2026-11-13 : « que ça passe pour du AAA », rien de cartoon). VFX : particules GPU instanciées, étincelles d'impact orientées selon l'angle de knockback et graduées selon les dégâts, onde de choc et distorsion d'écran sur les gros coups, traînées d'arme (louche, couteau, cocotte, rugissement), bloom maîtrisé, tremblement de caméra et gel d'image calés sur le hitlag, éclair et colonne de lumière à la blast zone, poussière d'atterrissage et de wavedash, éclats du shield qui casse, lumière dynamique des effets sur les persos ; tout reste lisible (le gameplay prime, rien ne masque une hitbox). SFX : sons en couches (attaque transitoire, corps, queue) avec variation de hauteur et de gain à chaque lecture, son par coup et par matière (lame, métal de la cocotte, poing, griffe, feu, électrique), intensité selon les dégâts, panoramique selon la position à l'écran, réverbération par stage, ducking des ambiances sur les gros impacts, voix courtes des persos (répliques du § 4.1). Fichiers **libres de droits** (CC0 de préférence : Kenney, OpenGameArt, Freesound CC0 ; CC BY accepté avec crédit), traités (normalisation, coupe du silence) ; budget total ≤ 2 Mo dans `public/baston/` (sons courts, compressés, textures de particules petites, l'essentiel des VFX est procédural en nuanceurs), chargés seulement au lancement du jeu (jamais au premier chargement du site), crédits dans `public/baston/CREDITS.txt` (aucune mention à l'écran, site privé). Repli synthétisé WebAudio de bonne facture si un fichier ne charge pas. Aucun son ni effet de Nintendo.
- Décor : le Truck Muche réutilise `creerModeleTruckMuche` de `lib/fps/rendu-monde.ts`.
- HUD : pourcentage et stocks pour 2 à 6 joueurs (couleur d'équipe en équipes, couleur de port en FFA), chrono, indicateur réseau (ping, rollbacks).
- Caméra : cadre tous les joueurs vivants, zoom borné.
- Accès : bouton dans la vue Palantir à côté de Rocket Muche, panneau Hors ligne (entraînement) / En ligne, sélection de perso et de stage, écran de fin.

## 9. Contrôles

- Gamepad API, cible principale : **manette Xbox / standard** (personne n'utilise d'adaptateur GameCube). Un adaptateur GameCube marche au mieux par la Gamepad API, avec calibration des sticks ; pas de WebHID / WebUSB.
- Gâchettes analogiques Xbox pour le shield léger, stick gauche pour wavedash et DI : zone morte et quantification calées pour que les angles de wavedash de P+ restent atteignables.
- Clavier : stick numérique plus une touche « tilt » (stick à mi-course) et une touche d'angle pour le wavedash ; le clavier reste un second choix assumé.
- Toutes les touches modifiables, sur le modèle de `lib/rocket/liaisons.ts` ; Échap / Start toujours sur la pause (menu sans gel en ligne).

## 10. Contraintes techniques

- Moteur pur dans **`lib/baston/`** : sans DOM, sans `three`, sans horloge ni hasard globaux, `Rng` injecté, déterministe, testé avec vitest à côté de chaque module. Tourne sous Node (serveur) et dans le navigateur.
- UI dans `app/components/baston/`. Seuls les modules purs de configuration et l'UI sont importés statiquement par `Agroparc3D.tsx` ; le jeu et le réseau passent par `import()`, test de garde comme `ui-rocket.test.ts`.
- Hurtboxes : si une silhouette au thème diffère trop du perso de base, les hurtboxes restent celles de la base (l'équilibrage prime sur le visuel).
- Crochet hors production `window.__baston` (état, avancer, geler, entrées, téléporter), e2e Playwright en ligne à deux Chromium sur des ports libres, comme `e2e_rocket_en_ligne.mjs`.
- CLAUDE.md mis à jour à la fin.
- **Recette** : pas de P+ sous Dolphin pour comparer. Fidélité vérifiée par des tests sur les chiffres (attributs, frames, formules) et par des sessions de jeu de l'utilisateur, joueur de Melee, une fois tout livré (aucun point d'arrêt intermédiaire).

## 11. Ce qui reste au constructeur

- Les noms des coups (le nom « La Baston du Midi » est validé).
- La factorisation réseau avec Rocket (§ 7).
- Le format exact des tables de frame data et de l'état sérialisé.
- La cadence des instantanés (20 Hz comme Rocket au départ, à mesurer).
- Les tracés précis des stages dans les plages de P+.
- L'ordre de construction (moteur et entraînement local d'abord, réseau ensuite, est conseillé).
