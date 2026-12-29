<img src="ui/icon.svg" width="96" alt="">

# Startuner

**Mod Settings for No Man's Sky**, formerly NMS Mod Config Menu

**English** | [Français](README.fr.md)

A settings menu for your No Man's Sky mods. Change a value, flip a switch, save, play. No more hunting through files with a text editor.

![The settings of a mod, with an explanation next to the selected one](docs/settings-en.png)

**[Download the latest version](https://github.com/asterhall-nms/startuner/releases/latest)** (Windows, free, a single file with no installer)

## What it does

- **Finds your mods by itself.** Open it and your installed mods are listed, with the ones you can adjust at the top.
- **Explains the settings.** Point at one to read what it does, its original value and, when known, the value without mods. If the tool is only guessing from a setting's name, it says so.
- **Has profiles.** Keep one set of settings for solo and another for multiplayer, each with its own colour, and switch in a second.
- **Finds the troublemaker.** If the game crashes, the Help page narrows down which mod is behind it.
- **Has presets and sliders** for mods that support them. A small one comes free: **No Man's Bill** sets how much power each part of your base uses.
- **Turns mods on and off** with a switch, without deleting anything.
- **It cleans up** when you ask: mods you no longer want go to the Windows Recycle Bin, and it can put them back from there. You can also just hide them from the list.
- **It sorts your mods** into folders of your own, and can suggest some. The home page keeps the mods and settings you pin to it close at hand.
- **Lets you go back.** Every change is backed up first, and you can undo it from the Backups page.
- **Keeps your settings** when a mod is updated. If an update resets them, one click puts them back.
- **Sorts out conflicts.** It compares your mods value by value, shows which one wins, and lets you give priority to another in one click.
- **Loads a mod first** when that helps, for example if its building parts won't snap together. The other mods keep their order, and you can go back.
- **Warns you** when the game has turned all your mods off.
- **Rebuilds script mods for you.** Some mods come as scripts for AMUMSS. The tool runs it in the background, shows the progress, then lets you choose what to install.
- **Speaks your language**: English, French, Spanish, Portuguese and German.
- **Offers its own updates**, and installs them only when you say yes.

## Getting started

1. Download the `.exe` file from the [latest release](https://github.com/asterhall-nms/startuner/releases/latest) and put it in a folder of your own, such as Documents.
2. Open it. If it can't find the game, it asks you for the folder.
3. Pick a mod, change what you like, then click Save.
4. Launch the game and enjoy! Your changes are already in place.

**Do I need anything else?** Not for most mods. Only mods that come as scripts need [AMUMSS](https://github.com/HolterPhylo/AMUMSS), a free tool made by other people that you download separately. If you don't have any, you can ignore it.

## Is it safe?

**Windows shows a warning the first time.** The tool isn't signed, because a signing certificate costs money every year. If you downloaded it from this page, choose *More info*, then *Run anyway*. If you'd rather check first, all the code is here, and GitHub builds the file you download directly from it.

**Your antivirus blocks the file?** [Here is why, and what to do](#if-your-antivirus-reacts).

- **Your saves are never touched.** The tool only changes mod files and the game's mod list: which ones are on, and in what order.
- **It won't save while the game is running**, so it can't get in its way.
- **It checks every value** and refuses one that doesn't make sense.
- **Nothing about you is sent anywhere.** It only goes online to check GitHub for updates and new explanations.
- **To remove it**, delete the file. Its backups are in `%LOCALAPPDATA%\NMSModConfig`, which you can delete too.

## If your antivirus reacts

Microsoft Defender may block Startuner, sometimes right at the download. Here is why, and what to do.

**Why?** Microsoft doesn't give the exact reason. The most likely one: our tools are recent, not downloaded much yet, and not signed, because a signing certificate costs money every year. An antivirus is more wary of what it doesn't know well, and it can be wrong. To it, every new version is an unknown file.

**What has happened so far**

- **Startuner 1.16.0** was blocked under the name `Trojan:Win32/Bearfoos.A!ml`. Microsoft examined the file, answered that it is not malware, and removed the detection.
- **Asterhall 1.0.2** was blocked under the name `Trojan:Script/Wacatac.B!ml`. I found nothing abnormal in the file, and I sent it to Microsoft on December 29, 2026. Its answer isn't known yet: this page will be updated.

Each answer from Microsoft covers only the file it examined, not other versions or other tools.

**If it happens to you**

1. Keep your antivirus on, and don't open the blocked file.
2. Make sure it came from [the official download page](https://github.com/asterhall-nms/startuner/releases/latest).
3. If you still have the file, you can [check your download](#check-your-download). This proves where it comes from, not that it is harmless.
4. [Tell me what you saw](https://github.com/asterhall-nms/startuner/issues), with the exact name of the alert and the version. If in doubt, wait for the answer before opening the file.

## Check your download

From 1.17.2 on, every version carries a **GitHub attestation**. It is a proof of origin: it shows that GitHub built the file from the code on this page, and that nobody has changed it since. It doesn't say the program is free of flaws or danger: to judge that, the code is here for anyone to read.

This is optional. To check, install [GitHub CLI](https://cli.github.com), a free tool from GitHub, and sign in with `gh auth login`. Then open a terminal in your download folder and type:

```
gh attestation verify Startuner.exe --repo asterhall-nms/startuner
```

If the file is the original one, the command shows `Verification succeeded!`. All attestations are also [listed on GitHub](https://github.com/asterhall-nms/startuner/attestations).

## Help explain a mod

[![Document a mod](https://img.shields.io/badge/Document_a_mod-1d7f78?style=for-the-badge)](https://github.com/asterhall-nms/startuner/issues/new?template=document-a-mod.yml)

Are you a mod author, or do you know a mod well? Fill in a table with its settings: what each one does, its default value, its hard limits and its recommended range. You can add translations if you like. No code needed, just a GitHub account.

The easiest way is the **Document this mod** button in the tool: it opens the form with the settings already listed. Each proposal is reviewed before it reaches other players.

## Do you make mods?

Yours probably works already. To make it fully compatible, let its files talk to the tool: write a few keywords in a text file named `nmsMCM_infos.txt`, in your mod's folder.

```
@author You
@about Fly higher, for longer.

@setting JetpackMaxUpSpeed
  @label Climb speed
  @info Higher makes you climb faster.
  @range 10..200
  @step 5
```

Your code stays as it is. If you prefer, the same keywords also work in comments, beside each value or at the top of the file.

The tool turns them into a page with your explanations, warnings, sliders, presets and name. Set one step for the whole mod, or give each setting its own: one can move by 0.1 and the next by 1000. Everything is optional, and the game ignores it.

**Watch the bolt** beside your mod's name. It starts at 50% for an ordinary mod and fills up with each thing you add. At 100%, it's supercharged. Click it to see what's missing.

**You don't have to start from a blank page.** Click the bolt, then **Prepare the info file**: the tool lists all your settings in it, and you just write your sentences. Then include that file in the archive you publish, so players get your explanations with the mod.

The **[guide for mod authors](docs/mod-authors.md)** lists every keyword, with examples to copy.

## Good to know

- It adjusts mods, it doesn't download or install them, apart from the small one it offers. It works alongside Vortex and mods you installed by hand.
- Some mods have nothing to adjust, such as a new model or colour. They are listed so you can turn them on or off.
- Mods delivered as `.pak` or `.MBIN` files can't be read, so their settings don't appear.
- With AMUMSS, all your active scripts are rebuilt each time, which can take a few minutes. Nothing goes into the game until you confirm.
- The tool is young. If a mod is shown wrongly, or an explanation is off, [tell us here](https://github.com/asterhall-nms/startuner/issues).

## You may also like

**[Starwright](https://github.com/asterhall-nms/starwright)** (first called NMS Save Editor), my other No Man's Sky tool, one click away with the button at the bottom left: a graphical save editor. Equip your ship in one click, build a new one in 3D, find any item, save, play.

## Licence

© 2026 Clément Gagnot. You can use, change and share the tool freely for any noncommercial purpose, under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). If you share it, changed or not, include that license and the "Required Notice" line that comes with it: it says who made the tool. Nobody may sell it. A question? [Write to me here](https://github.com/asterhall-nms/startuner/issues).

---

Unofficial project, not affiliated with Hello Games. Fonts: Red Hat Display and Red Hat Text, SIL Open Font License. Smooth scrolling: Lenis; window: go-webview2; icons: Tabler Icons; all MIT License.
