# Tempersmith

Crafting assistant for **Path of Exile 1 and 2** on Windows. Point at an item, press Ctrl+C, and a panel opens next to your cursor: what to use next, the odds, the cost, and when to stop. [Tiếng Việt](README.vi.md)

![The item drawn as a blade: gold segments are done, the glowing one is the next step](docs/item.png)

<img src="docs/panel.png" width="460" align="right" alt="The panel shown next to the cursor">

- **Modifier by modifier.** Modifier 3 needs a Greater Essence of the Body, modifier 4 an Exalted Orb or a Preserved Rib, each with the chance of every useful result.
- **"I want this one."** Pick Life, a resistance or a skill level and see every sensible way to get it, best first.
- **Tells you why.** Every step comes with its reason, where to get the material, the cost of the whole route, and what to do if it misses.
- **Knows when to stop.** Continuing, stopping and starting over are compared within your budget, and checked by simulation.
- **Fits your character.** Class, damage type, armour, the resistances you still lack and what you already wear.
- **Plans from a white base** for any slot.
- **Hardcore trade prices** of both games, refreshed hourly from poe.ninja and editable.
- Vietnamese and English.

<br clear="right">

![Materials by item state, with what each one does on your item type](docs/materials.png)

## Which gems help, which do nothing?

![A Demon Magus setup: Remnant Resonance fits but does next to nothing, and the app says why](docs/gems.png)

- **Every support that fits** a skill, explained and ranked by how much damage it adds.
- **Supports that do nothing are called out**, with the reason: wrong damage type, turns off your Infusions, needs a Charge nobody makes.
- **Your setups**, Meta gems such as Demon Magus included: which support reaches which skill, who makes and who uses each Infusion, what to put in the open slot.
- **In game:** point at a gem and press Ctrl+C. For an Uncut Support Gem you see what to cut.

The × figure is an estimate on top of ordinary gear and passives. Use it to compare supports, not as real DPS.

## Install

Download `Tempersmith.exe` from [Releases](../../releases) and run it. No installer. Needs Windows 10 or 11 with the WebView2 runtime (included in Windows 11; without it the app opens in your browser).

The file is not code-signed, so SmartScreen may warn you. Compare it with `SHA256SUMS.txt`, or build it yourself. Every release is built from this repository by GitHub Actions.

Run the game in *Windowed Fullscreen* so the panel can appear on top. **Ctrl+Alt+C** copies tiers and affix types too and gives the most accurate read.

## Fair play

- Reads the clipboard **once per Ctrl+C that you press**, only after you turn it on, and keeps item text only.
- Never sends input to the game, never reads its memory, files or screen.
- Everything runs on your PC. The app only downloads from GitHub: the price file when yours is over 3 hours old, and new modifier data when you press the button. poe.ninja asks desktop apps not to call its API from user machines, so a scheduled job in this repository does it once an hour (`ci/prices.mjs`).

Grinding Gear Games does not approve individual tools and can change its policy. You use this at your own risk.

## How it decides

1. **Pool.** Every modifier that can roll on the base at its item level, minus groups already present, minus tiers below the orb's minimum modifier level (a modifier family always keeps its best tier).
2. **Score.** Each modifier is weighted by your character (0 to 100 for six ideal top-tier modifiers). Harmful lines count against the item.
3. **Decision.** For every legal action: expected final score, including what the remaining open slots are worth, minus cost scaled by your budget. When to drop a Magic item is solved as an optimal stopping problem, then the value of starting over is measured by simulation.

### How accurate are the odds?

| | PoE1 | PoE2 |
|---|---|---|
| Modifiers, tiers, item levels | game data via Path of Building | game data via Path of Building |
| Spawn weights | real values from the game | **not published by GGG**: community estimates |

For PoE2, pool totals match published community measurements exactly for Evasion boots and within 1% for one-hand maces (`test/core.test.mjs`). Other weapon and caster weights are less certain. Trust the ranking of methods more than the last digit.

### What is covered

| | Used in the advice | Explained in Materials only |
|---|---|---|
| PoE2 | orbs of every grade, essences, bones with side, lord and Echoes omens, alloys, Liquid Emotions, forgemarks, Fluxes, runes, catalysts | Bloodvials, Fracturing Orb, Coronation, Homogenising and Sanctification omens, Sanguar, Vaal |
| PoE1 | orbs, essences, fossils (1 or 2 at a time), Harvest reforges and resistance swaps, bench, multiple bench crafts, side locks, Eldritch, influence and veiled orbs, catalysts | special fossils, Harvest enchants, Awakener's Orb, Orb of Dominance, Fracturing Orb, Vaal |

A method only shows up in the advice when it has a current Hardcore price, or one you typed in. Recombinators are not covered. Assumptions are marked `[giả định]` in the rules files.

## Develop

```sh
node --test test/*.test.mjs             # engine: rules, odds, item reader, simulation, gems
go test ./...                           # local server; on Windows also the clipboard rule
node test/make-data.mjs poe1=<PathOfBuilding> poe2=<PathOfBuilding-PoE2>   # rebuild modifier data from local clones
node ci/make-gems.mjs poe1=<PathOfBuilding> poe2=<PathOfBuilding-PoE2>     # rebuild gem data
GOOS=windows go build -trimpath -ldflags "-s -w -H windowsgui" -o Tempersmith.exe .
```

`web/core.js` is game-independent, `web/advice.js` turns it into advice, `web/catalog.js` holds the Materials page, `web/gems.js` holds the gem rules and `web/gem-vi*.js` the Vietnamese wording. Each game has its own rules file (`rules-poe1.js`, `rules-poe2.js`) and data file. CI also runs the real program on Windows, simulates a copy, and checks the panel (`ci/smoke.ps1`).

## Credits

Modifier and gem data: [Path of Building](https://github.com/PathOfBuildingCommunity) (MIT), game data © Grinding Gear Games. Prices: [poe.ninja](https://poe.ninja). PoE2 weight estimates follow figures published by [ConquestCapped](https://conquestcapped.com/guides/path-of-exile-2/mod-weights/), based on Prohibited Library measurements. For deep manual simulation use [Craft of Exile](https://www.craftofexile.com); none of its data is included here. Fossil weights: [RePoE](https://github.com/lvlvllvlvllvlvl/RePoE). Item texts checked on [poe2db.tw](https://poe2db.tw) and [poedb.tw](https://poedb.tw). Fonts: Be Vietnam Pro and Grenze (OFL). Forge artwork generated with Canva.

Code: MIT. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
