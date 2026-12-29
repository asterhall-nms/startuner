<img src="ui/icon.svg" width="96" alt="">

# Startuner

**Réglages de mods pour No Man's Sky**, anciennement NMS Mod Config Menu

[English](README.md) | **Français**

Un menu de réglages pour tes mods No Man's Sky. Change une valeur, bascule un interrupteur, enregistre, joue. Plus besoin de fouiller dans des fichiers avec un éditeur de texte.

![Les réglages d'un mod, avec l'explication de celui qui est sélectionné](docs/settings-fr.png)

**[Télécharger la dernière version](https://github.com/asterhall-nms/startuner/releases/latest)** (Windows, gratuit, un seul fichier, sans installateur)

## Ce qu'il fait

- **Il trouve tes mods tout seul.** Ouvre-le : tes mods installés sont là, avec en tête ceux que tu peux régler.
- **Il explique les réglages.** Survole-en un pour lire à quoi il sert, sa valeur de départ et, quand elle est connue, sa valeur sans mod. Si l'outil devine seulement d'après le nom, il le dit.
- **Il a des profils.** Garde des réglages pour le solo et d'autres pour le multijoueur, chacun avec sa couleur, et passe de l'un à l'autre en une seconde.
- **Il trouve le fauteur de troubles.** Si le jeu plante, la page Aide cherche avec toi le mod en cause.
- **Il a des préréglages et des curseurs** pour les mods qui les prévoient. Un petit mod est offert avec : **No Man's Bill** règle ce que chaque élément de ta base consomme.
- **Il active ou désactive un mod** d'un clic, sans rien supprimer.
- **Il fait le ménage** quand tu le demandes : les mods dont tu ne veux plus partent à la Corbeille de Windows, d'où il peut les remettre en place. Tu peux aussi seulement les masquer dans la liste.
- **Il range tes mods** dans des dossiers à ton goût, et peut t'en proposer. L'accueil garde sous la main les mods et les réglages que tu y épingles.
- **Il permet de revenir en arrière.** Chaque changement est précédé d'une copie, et s'annule depuis la page Copies de sécurité.
- **Il conserve tes réglages** quand un mod est mis à jour. Si la mise à jour les efface, un clic suffit pour les remettre.
- **Il démêle les conflits.** Il compare tes mods valeur par valeur, montre lequel l'emporte, et te laisse donner la priorité à un autre en un clic.
- **Il charge un mod en premier** quand c'est utile, par exemple si ses pièces de construction ne s'accrochent pas. Les autres mods gardent leur ordre, et tu peux revenir en arrière.
- **Il te prévient** quand le jeu a désactivé tous tes mods.
- **Il recrée les mods en script à ta place.** Certains mods sont fournis en script pour AMUMSS. L'outil le lance en arrière-plan, montre l'avancement, puis te laisse choisir ce qu'il installe.
- **Il parle ta langue** : français, anglais, espagnol, portugais et allemand.
- **Il propose ses mises à jour**, et ne les installe qu'avec ton accord.

## Pour commencer

1. Télécharge le fichier `.exe` de la [dernière version](https://github.com/asterhall-nms/startuner/releases/latest) et range-le dans un dossier à toi, comme Documents.
2. Ouvre-le. S'il ne trouve pas le jeu, il te demande son dossier.
3. Choisis un mod, change ce que tu veux, puis clique sur Enregistrer.
4. Lance le jeu et profite ! Tes changements sont déjà en place.

**Faut-il autre chose ?** Pas pour la plupart des mods. Seuls ceux fournis en script ont besoin d'[AMUMSS](https://github.com/HolterPhylo/AMUMSS), un outil gratuit, fait par d'autres, à télécharger à part. Si tu n'en as pas, tu peux l'ignorer.

## Est-ce sans risque ?

**Windows affiche un avertissement la première fois.** L'outil n'est pas signé, car un certificat de signature se paie chaque année. Si tu l'as téléchargé depuis cette page, choisis *Informations complémentaires*, puis *Exécuter quand même*. Si tu préfères vérifier d'abord, tout le code est ici, et c'est GitHub qui en tire directement le fichier que tu télécharges.

**Ton antivirus bloque le fichier ?** [Voici pourquoi, et quoi faire](#si-ton-antivirus-réagit).

- **Tes sauvegardes ne sont jamais touchées.** L'outil ne modifie que les fichiers des mods et la liste des mods du jeu : lesquels sont activés, et dans quel ordre.
- **Il n'enregistre rien pendant que le jeu tourne**, pour ne pas le perturber.
- **Il vérifie chaque valeur** et refuse celles qui n'ont pas de sens.
- **Rien sur toi n'est envoyé.** Il ne va sur Internet que pour chercher sur GitHub ses mises à jour et les nouvelles explications.
- **Pour le supprimer**, efface le fichier. Ses copies de sécurité sont dans `%LOCALAPPDATA%\NMSModConfig`, que tu peux effacer aussi.

## Si ton antivirus réagit

Microsoft Defender peut bloquer Startuner, parfois dès le téléchargement. Voici pourquoi, et quoi faire.

**Pourquoi ?** Microsoft ne donne pas la raison exacte. La plus probable : nos outils sont récents, encore peu téléchargés et pas signés, car un certificat de signature se paie chaque année. Un antivirus se méfie davantage de ce qu'il connaît mal, et peut se tromper. Chaque nouvelle version est pour lui un fichier inconnu.

**Ce qui s'est passé jusqu'ici**

- **Startuner 1.16.0** a été bloqué sous le nom `Trojan:Win32/Bearfoos.A!ml`. Microsoft a examiné le fichier, a répondu que ce n'est pas un logiciel malveillant et a retiré la détection.
- **Asterhall 1.0.2** a été bloqué sous le nom `Trojan:Script/Wacatac.B!ml`. Je n'ai rien trouvé d'anormal dans le fichier, et je l'ai envoyé à Microsoft le 29 décembre 2026. Sa réponse n'est pas encore connue : cette page sera mise à jour.

Chaque réponse de Microsoft ne vaut que pour le fichier examiné, pas pour les autres versions ni les autres outils.

**Si cela t'arrive**

1. Garde ton antivirus activé, et n'ouvre pas le fichier bloqué.
2. Assure-toi qu'il vient bien de [la page de téléchargement officielle](https://github.com/asterhall-nms/startuner/releases/latest).
3. Si tu as encore le fichier, tu peux [vérifier ton téléchargement](#vérifier-ton-téléchargement). Cela prouve d'où il vient, pas qu'il est sans danger.
4. [Dis-moi ce que tu as vu](https://github.com/asterhall-nms/startuner/issues), avec le nom exact de l'alerte et la version. Dans le doute, attends la réponse avant d'ouvrir le fichier.

## Vérifier ton téléchargement

À partir de la 1.17.2, chaque version porte une **attestation GitHub**. C'est une preuve d'origine : elle montre que GitHub a fabriqué le fichier à partir du code de cette page, et que personne ne l'a modifié depuis. Elle ne dit pas que le programme est sans défaut ni sans danger : pour en juger, le code est ici, ouvert à la lecture.

C'est facultatif. Pour vérifier, installe [GitHub CLI](https://cli.github.com), un outil gratuit de GitHub, et connecte-toi avec `gh auth login`. Puis ouvre un terminal dans le dossier du téléchargement et tape :

```
gh attestation verify Startuner.exe --repo asterhall-nms/startuner
```

Si le fichier est bien celui d'origine, la commande affiche `Verification succeeded!`. Toutes les attestations sont aussi [listées sur GitHub](https://github.com/asterhall-nms/startuner/attestations).

## Aide à expliquer un mod

[![Documenter un mod](https://img.shields.io/badge/Documenter_un_mod-1d7f78?style=for-the-badge)](https://github.com/asterhall-nms/startuner/issues/new?template=document-a-mod.yml)

Tu crées des mods, ou tu en connais bien un ? Remplis un tableau avec ses réglages : ce que fait chacun, sa valeur par défaut, ses bornes absolues et sa plage conseillée. Tu peux ajouter des traductions si tu veux. Pas de code, juste un compte GitHub.

Le plus simple est le bouton **Documenter ce mod** dans l'outil : il ouvre le formulaire avec les réglages déjà listés. Chaque proposition est relue avant d'arriver chez les autres joueurs.

## Tu crées des mods ?

Le tien marche sans doute déjà. Pour le rendre pleinement compatible, laisse ses fichiers parler à l'outil : écris quelques mots-clés dans un fichier texte nommé `nmsMCM_infos.txt`, dans le dossier de ton mod.

```
@author You
@about Fly higher, for longer.

@setting JetpackMaxUpSpeed
  @label Climb speed
  @info Higher makes you climb faster.
  @range 10..200
  @step 5
```

Ton code reste tel quel. Si tu préfères, les mêmes mots-clés marchent aussi en commentaire, à côté de chaque valeur ou en haut du fichier.

L'outil en fait une page avec tes explications, tes avertissements, des curseurs, des préréglages et ton nom. Donne un pas à tout le mod, ou un pas à chaque réglage : l'un peut avancer de 0,1 et le suivant de 1000. Tout est facultatif, et le jeu n'en tient pas compte.

**Regarde l'éclair** à côté du nom de ton mod. Il part de 50 % pour un mod ordinaire et se remplit à chaque ajout. À 100 %, il crépite. Clique dessus pour voir ce qui manque.

**Tu ne pars pas d'une page blanche.** Clique sur l'éclair, puis sur **Préparer le fichier d'infos** : l'outil y liste tous tes réglages, et tu n'as plus qu'à écrire tes phrases. Mets ensuite ce fichier dans l'archive que tu publies, pour que les joueurs reçoivent tes explications avec le mod.

Le **[guide pour les auteurs de mods](docs/createurs-de-mods.md)** donne tous les mots-clés, avec des exemples à copier.

## Bon à savoir

- Il règle les mods, il ne les télécharge pas et ne les installe pas, à part le petit mod qu'il offre. Il fonctionne avec Vortex comme avec les mods installés à la main.
- Certains mods n'ont rien à régler, comme un nouveau modèle ou une couleur. Ils sont listés pour que tu puisses les activer ou les désactiver.
- Les mods livrés en fichiers `.pak` ou `.MBIN` ne sont pas lisibles : leurs réglages n'apparaissent pas.
- Avec AMUMSS, tous tes scripts actifs sont recréés à chaque fois, ce qui peut prendre quelques minutes. Rien n'entre dans le jeu sans ton accord.
- L'outil est jeune. Si un mod s'affiche mal ou qu'une explication est fausse, [dis-le ici](https://github.com/asterhall-nms/startuner/issues).

## Tu aimeras peut-être aussi

**[Starwright](https://github.com/asterhall-nms/starwright/blob/main/README.fr.md)** (d'abord nommé NMS Save Editor), mon autre outil pour No Man's Sky, à un clic d'ici grâce au bouton en bas à gauche : un éditeur de sauvegarde graphique. Équipe ton vaisseau en un clic, construis-en un nouveau en 3D, retrouve n'importe quel objet, enregistre, joue.

## Licence

© 2026 Clément Gagnot. Tu peux utiliser l'outil, le modifier et le partager librement pour tout usage non commercial, selon la [licence PolyForm Noncommercial 1.0.0](LICENSE.md). Si tu le partages, modifié ou non, joins cette licence et la ligne « Required Notice » qui l'accompagne : elle dit qui a fait l'outil. Personne ne peut le vendre. Une question ? [Écris-moi ici](https://github.com/asterhall-nms/startuner/issues).

---

Projet non officiel, sans lien avec Hello Games. Polices : Red Hat Display et Red Hat Text, sous licence SIL Open Font License. Défilement : Lenis, fenêtre : go-webview2, icônes : Tabler Icons, sous licence MIT.
