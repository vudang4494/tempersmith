# Tempersmith

Crafting assistant for **Path of Exile 1 and 2** on Windows. Point at an item, press Ctrl+C, and a panel opens next to your cursor: what to add next, which orb, essence, omen or bone to use, the exact odds, and the cost. [Tiếng Việt](README.vi.md)

![The panel shown next to the cursor](docs/overlay.png)

- **Fills in the empty slots for you.** Each open prefix or suffix shows the recommended step ("Mod 4: Preserved Jawbone", "Mod 5: Exalted Orb") with the chance of every useful result.
- **"I want this modifier."** Pick Life, a resistance, +skill levels and so on, and compare every way to get it: chance per use, cost per use, cost divided by chance, and what you may lose.
- **Knows when to stop.** Compares continuing, stopping and starting over within your budget.
- **Plans from a white base.** Base choice, when to keep or drop a Magic item, and simulated cost for any class, damage type, defence and weapon.
- **Current prices** for the Hardcore trade leagues of both games, from poe.ninja, refreshed hourly and editable.
- Interface in Vietnamese and English.

![Every way to get a modifier, compared](docs/item.png)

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

Not modelled yet: alloys, catalysts, recombinators, Fracturing Orb, Bloodvials, Homogenising omens (PoE2); fossils, Harvest, Eldritch implicits, metamods, veiled orbs, influence orbs (PoE1).

## Develop

```sh
node --test test/core.test.mjs          # engine: rules, odds, item reader, simulation
go test ./...                           # local server; on Windows also the clipboard rule
node test/make-data.mjs poe1=<PathOfBuilding> poe2=<PathOfBuilding-PoE2>   # rebuild data from local clones
GOOS=windows go build -trimpath -ldflags "-s -w -H windowsgui" -o Tempersmith.exe .
```

`web/core.js` is game-independent. Each game has its own rules file (`rules-poe1.js`, `rules-poe2.js`) and data file. CI also runs the real program on Windows, simulates a copy, and checks the panel (`ci/smoke.ps1`).

## Credits

Modifier data: [Path of Building](https://github.com/PathOfBuildingCommunity) (MIT), game data © Grinding Gear Games. Prices: [poe.ninja](https://poe.ninja). PoE2 weight estimates follow figures published by [ConquestCapped](https://conquestcapped.com/guides/path-of-exile-2/mod-weights/), based on Prohibited Library measurements. For deep manual simulation use [Craft of Exile](https://www.craftofexile.com); none of its data is included here. Font: Be Vietnam Pro (OFL).

Code: MIT. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
