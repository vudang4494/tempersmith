# Tempersmith

Upgrade planner and crafting assistant for **Path of Exile 1 and 2** Hardcore on Windows, in English and Vietnamese. Paste your character and it answers three questions: what will kill you, which map tier you can run, and what to buy first. Play with a small board on top of the game: next steps, what is dangerous where you stand, your next passive. Point at an item, press Ctrl+C, and a panel at your cursor says whether to wear it, what it is worth and which craft pays off. [Tiếng Việt](README.vi.md)

![Your character as in the game: worn gear, a Life globe filled as far as you are safe, and what to do next on the right](docs/character.webp)

![The board over the game, with its setup page and a working preview](docs/board.webp)

![Pointing at a step puts the new helmet on the character: the Life globe rises and the damage changes](docs/hover.webp)

![A levelling character: the next act boss, what is wrong with the build, and the cheapest fix](docs/campaign.webp)

![First run: type your account name, paste a code or try a sample](docs/start.webp)

## One figure, one panel

The app has five sections: Character, Craft, Prices, Builds and Path of Building. Each page has one place.

- **Your character stands in the middle**, laid out like the inventory in the game. The Life globe is full when you are tough enough for the map tier or act boss you aim for. The number inside is how many hits you survive.
- **Click anything to see only that.** A piece of gear: what it does, how to improve it, what to look for. A skill: its supports and which swap is stronger. The Life globe: every damage type. The Mana globe: what your skills cost and when you run dry. Click nothing and the panel is your list of things to do.
- **Point at a step and the character tries it on.** The new item appears in its slot, the globe rises, the damage changes. Nothing is applied until you press *Done*.
- **Numbers on the gear match the list**, so you see at a glance which slots matter.
- **Never an empty page.** Gear shows at once; results appear while the app is still testing.

## Follow a build

![A guide build: pick a level range, read how to play it, its skills and its gear](docs/guide.webp)

- **Every level range in one code.** A Path of Building code with several loadouts shows a strip of levels. Each one opens the right gear, gems, tree and notes. *Earthshatter Master at Arms* for Hardcore comes with the app.
- **Follow.** Open your own character and the app lists the passives, gems and items of the build you are missing at your level.
- **The tree goes step by step.** It fills the page, and the arrows take you to the next point.
- **Attributes are checked, not assumed.** The Gear page says how much Strength, Dexterity and Intelligence you need, which item asks for it and which of your items you must not lose. Weapon Sets I, II and III are read apart.
- **Write your own guide text.** Add `<Guide lang="en" stage="Level 60">` elements to the .xml file. Path of Building ignores them, the app reads them.

## Your character, really calculated

![Every character of an account by league, with one button to import](docs/account.webp)

The app runs the calculation code of Path of Building ([PoE1](https://github.com/PathOfBuildingCommunity/PathOfBuilding), [PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2)) itself, on your exact character. No scoring table in between.

- **All your characters by account name** (Windows app). Type `Name#1234` once: the app opens your public poe.ninja profile in its own window and lists every character with its league, Hardcore or not. Pick one, click *Copy PoB code* on that page, done. Connect your account at poe.ninja once if it does not know you yet.
- **Or bring any build.** Paste a Path of Building code, drop the .xml file, or (Windows app) paste a pobb.in, maxroll, pob.codes, poedb, pastebin or rentry link. Keep as many as you like, rename them, save the list to a file and load it elsewhere. Two samples and a guide build to try first. Characters stay on your computer.
- **Paste a code** from Path of Building or poe.ninja. Hundreds to more than a thousand changes are tried on it. PoE2: quality, sockets, runes, soul cores, idols, anoints. PoE1: quality, bench crafts for every open prefix and suffix, oils. Both: catalysts, support gems, new items.
- **The road to tier 16.** The headline names the damage type that kills you first. Pick a goal and the list becomes the shopping list for it: every map tier comes with its price, free steps such as unspent passive points come first, and a green line marks where each lower tier becomes safe. "Safe" means that fewer than 2% of random rare maps of that tier hold a boss hit that kills you in one blow, and the app checks it by sending the character through random maps with the whole set on.
- **From act 1, not only in maps.** A character that is still levelling gets the acts ahead instead: each act boss with its area level, whether you are tough enough, and the cheapest fix. The hits come from the monsters of those areas, so a Rare that hits harder than the boss is named. Path of Building uses the resistance penalty of your act, and every later stage counts the penalty you will have by then.
- **It learns from what really happens.** With the game log turned on, the app counts the maps you ran per tier and warns when you keep running above what the character can take. After a death it shows what was missing in that area. If it had called the area safe, it asks for 15% more toughness from then on.
- **First answers in seconds.** A table learned from 28 very different builds per game (`ci/make-prior.mjs`) decides what to try first. About 170 trials already contain most of the best changes; everything else is still tried afterwards. What was calculated once is kept, so opening the app later, or getting new prices, only recounts the money.
- **Drag a budget.** Prefer to start from the money? You get the best set of steps for that money at current Hardcore prices, in order, with what each adds. Resistances count only up to the cap, Mana only as far as it protects you, and a plan never breaks resistances, attribute requirements, Spirit, auras or movement speed.
- **No imaginary gains.** Codes from poe.ninja assume that enemies are bleeding, ignited and chilled. Lines that only work against such enemies, or "recently", are left out of the gain and marked.
- **Keep or replace.** For every slot: the three modifiers that would beat what you wear, and the average cost to craft them. *Find something better* opens the trade site with up to 24 modifiers weighted by what each does for this character, within your budget, best upgrade first. Items weaker than yours are left out.
- **+Level of Skills.** What one more skill level is worth on this character, which slots can still give more, what crafting that line costs, and a trade link. Slots that can never roll it are named.
- **Which Rares to back off from (PoE2).** Count the "Extra … Damage" lines above a Rare: the app says how many this character can take at the map tier you aim for, before and after the plan.
- **Passive tree.** The tree is drawn by Path of Building's own drawing code with the game's own art. Hover any passive to read it and see what it does for your character; search by name or stat. You get the points to move, step by step, what to do with unspent points, both together in one plan, and what to take on the next levels. Recovery, free Mana and ailment protection are guarded. Codes from earlier leagues are moved to the current tree, and the app says how many points were lost.
- **Unique items.** Every Unique on sale in the Hardcore league is really equipped in Path of Building, including the skills it grants, and priced. Good ones enter the budget plan next to crafts and gems. The price includes six-linking when the item you replace holds a six-link. Items that leave you short of resistances, hurt you, have no sockets for your gems or turn them into traps or totems are kept apart, with the reason. PoE1 Foulborn versions are tried with the exact lines that are on sale, unique jewels go into your open sockets, and an item with hundreds of versions (Replica Dragonfang's Flight, Prism of Belief) is tried in the version of the skills you use.
- **Only what exists in this version.** The app never offers a unique in stats it no longer has, or one that stopped dropping. *All uniques this league* is a picture library: what is new, what just changed (old value struck through next to the new one), what is on sale and what is gone, with a one-click trial on your character. If a code you paste wears an item from an older version, the app names the item and the outdated lines.
- **Wear it or not.** Copy any item: damage and toughness change, resistances lost, and whether the asking price beats spending the same currency elsewhere.
- **Crafting advice follows the same numbers.** Modifiers are ranked by what Path of Building measured on your character. On six Hardcore ladder characters the best four modifiers reach 95% of the possible gain this way, against 84% with a general table.

Checked: 1,440 numbers on ten Hardcore characters of both games are identical to the original program, and `test/engine.test.mjs` and `test/engine-poe1.test.mjs` repeat the comparison on made-up characters. Path of Building cannot value everything (Demon Magus and Spectre damage, for example); the app says so where it matters. Timeless Jewels are not included.

![The passive tree drawn by Path of Building, with the points to take highlighted](docs/tree.webp)

![Uniques on sale in Hardcore, ranked by what they do for this character](docs/uniques.webp)

![Every unique of the league: the ones changed in 3.30, with old and new values side by side](docs/library.webp)

## The whole Path of Building, inside

![The original Path of Building interface inside the app, with the build check on the right](docs/pob.webp)

Open *Path of Building* at the top and you get the original interface: tree, Skills, Items, Calcs, Configuration, Party, Compare, Import/Export, for both games. It is the real program running in the app, so every number and every button behaves as you know it.

What it gains by living here:

- **Build check.** While you edit, the app reads the build and lists what is wrong or wasted: attributes that are short, Mana that runs dry and after how many seconds, Spirit over the limit, supports that do nothing or cost damage, unspent passive, weapon set and Ascendancy points, empty rune and jewel sockets, two modifiers that can never share an item, and how much of the damage number depends on boxes ticked in Configuration. The same list appears on your character page.
- **Copy an item in game** while this page is open and it lands in the Items tab, compared with what you wear. One button shows its price and how to craft it.
- **Hardcore prices** in the tooltip of every Unique.
- **Save goes back to your character**, so the upgrade plan, maps and the board beside the game use it at once.
- **Send to the game** writes the build for the Build Planner of Path of Exile 2, every loadout, with notes for weapon sets and Ascendancy choices.
- **Your build folder is shared** with the original program if you have it installed. Its settings are left alone.

The app does not sign in to GGG for you and does not call the trade site; the trade button opens ready-made searches in your browser instead.

## Can I run this map?

Press Ctrl+C on a map (PoE1) or a waystone (PoE2). Every modifier goes into Path of Building on your exact character, and the panel next to your cursor says "Safe to run", "Runnable, but be careful" or "Do not run it", with the reason for each modifier.

![A copied waystone, the verdict, what each modifier does to this character, and a stash search string](docs/map.webp)

![Share of random rare maps this character can run, per tier](docs/tiers.webp)

- **Which tier should I run?** The app rolls a few hundred random rare maps by the rules of the game (modifier weights, groups, how many modifiers an orb gives), sends your character through them and shows for all 16 tiers how many are safe, how many need care and how many you should not run, with and without the search string.
- **Your budget in maps.** Next to the gear plan: "Do not run: 13% now, 8% after spending 79 Chaos".
- **For your character, not in general.** All map modifiers of your tier are tried one by one and ranked. "Monsters cannot be Leeched from" may be harmless to you and deadly to someone else.
- **A stash search made for you.** One button copies a string of 250 characters at most that lights up only the maps you can run, or only the dangerous ones. The phrases never match another modifier (`test/maps.test.mjs`).
- **What to upgrade.** Too dangerous? The app tries the items of your gear plan inside that map and lists the cheapest set that fixes it, or says that gear will not.
- **It does not guess.** Unidentified and Unique maps get "Cannot tell yet". Influence, guardians, tier 17 bosses, Blighted maps, PoE2 Delirious waystones and unknown lines never get a plain "Safe to run". Fewer than 1.2 average hits means no, because monster damage varies by 20%.

Boss hits are average estimates from Path of Building. Combos, rare monster modifiers and telegraphed pinnacle attacks are not included, and dangers that cannot be calculated (volatile monsters, less vision) carry a hand-set rating and say so.

## Build from scratch

No character yet, or just died? Pick a game and a goal and choose a skill. The app shows a complete character: ascendancy, passive tree, gems, Uniques with prices, every modifier on every rare, jewels, flasks, resistances and the biggest hit it survives. One button opens it as your character, so the planner, the forge and the tree page work on it.

- **Nobody wrote these builds.** `web/engine/forge.lua` drives Path of Building itself: it compares weapons, tries every support, fits rares from modifiers that can really appear on that base, equips every Unique on sale, compares ascendancies by growing their trees, and then goes over everything again. A typical build takes 20,000 to 45,000 calculations.
- **Sturdy ones first.** Every build shows how many average map-boss hits its weakest damage type survives. Suggestions skip thin builds.
- **Three goals.** Early maps: level 85, cheap Uniques, low-tier rares. Hardcore: level 94, tough enough first, nothing that hurts you. All damage: level 98 with perfect rolls and no budget, the most the app has found for that skill.
- **Gear you can really find.** Two modifiers of the same group never share an item; the groups come straight from the game files (`ci/make-groups.mjs`). In PoE2 a rare may not be harder to find than what Hardcore players wear: the reference is 254 rares on 30 ladder characters (`web/scarce.js`). Every rare says how hard it is to find.
- **Always there.** GitHub machines rebuild the library in turns about every four hours with new prices and new Path of Building releases (`ci/forge.py`, `.github/workflows/builds.yml`). The app only downloads the result.
- **Your way.** Prefer another ascendancy? The same code runs on your computer, starting from the strongest builds in the library. A first complete version shows after about half a minute, the finished one after 5 to 10 minutes.
- **What it refuses to count.** Rage from sources that are not steady, Charges without a source, "maximum stacks" modes, Uniques that only work part of the time, skills that cost more Life or Mana than the character can keep up. Where Path of Building itself was too generous, the packaged engine is patched (`ci/engine/fixes.py`) and `test/fixes.test.mjs` checks the result.

![A complete character built from nothing: skill, ascendancy, damage, resistances, gems and gear](docs/new-build.webp)

**It keeps up by itself.** A job looks for new releases of both Path of Building projects every six hours, rebuilds engine, tree, modifiers, gems and monsters from their source, recalculates the reference numbers with the original program and publishes only when every test passes (`.github/workflows/pob.yml`). The app then fetches the package, checks its SHA-256 and uses it without reinstalling.

## Beside the game

**In Path of Exile 2 the guide is inside the game itself.** The app writes your next steps to the game's own Build Planner, in the format GGG [documents](https://www.pathofexile.com/developer/docs/game). Press **P**, click *Build Planner* at the top left and choose *Tempersmith* once. From then on:

- **The real passive tree lights up the points to take.** Points you can take now show first; later ones appear at the level where you get them, even when the app is closed. Hover a point to read its number and what it leads to.
- **Gemcutting marks the gems and supports to cut**, including swaps that measure better on your character.
- **Your gear slots carry a note** with the modifiers to look for and which slot to replace first.

**Starting a new character?** Open *Builds*, choose one and press **Play this build from level 1**. The app orders the whole tree from the class start to the finished build, one step per level, and puts it in the game: passives with the level you get them, points to refund when a later stage drops them, each gem from the level you can cut it, lower support tiers until then, and a skill to fight with before the main one is available. F4 shows the same for your current level. Import the character later and it keeps following that build.

The file is `Documents\My Games\Path of Exile 2\BuildPlanner\Tempersmith.build`. The app touches no other file there, and turning the guide off removes it.

**Everything else is one short list.** A small tab sits at the edge of the game window. Click it, or press **F4**: at most six lines, most urgent first, each with one button. Click a line for the details. The game keeps the keyboard and mouse. Drag the tab to either side; it is only there while the game is in front.

- **Level up**: a one-line message names the point to take. Points of the level before count as taken, so there is nothing to tick. If you did something else, correct the number of unspent points.
- **Entering an area**: a warning if it can kill you, or a note if a permanent campaign reward waits there (+30 Spirit, +10% resistance, passive points). Rewards your import does not have yet are listed too.
- **Back in town while levelling**: one button copies a search string that lights up good items at vendors.
- **Ctrl+C on an item**: wear, sell or craft, at your cursor. *I am wearing it now* updates your character on the spot.

![The board: what to do now, then passives, gear, gems and area in detail](docs/board-tabs.webp)

The board follows whichever game is in front, PoE1 or PoE2, and shows the character you play there.

## What is this drop worth?

<img src="docs/panel.webp" width="460" align="right" alt="A looted sceptre: what it is worth at most, one craft worth trying, how often it hits and when that pays off">

Press **Ctrl+C** on any item in game. The card answers with one line, in the same layout for every item:

- **The answer** is at the top: *Wear it*, *Sell it*, *Try one craft, then sell*, *Identify it first*, *Leave it*. The number next to it is what the item is worth, at most.
- **Three doors** below it: *Wear*, *Sell*, *Craft*. The recommended one is open. Click another to see why it lost.
  - *Wear* compares the item with the one you have on: damage, toughness, resistances that drop below the cap.
  - *Sell* names the modifiers a buyer pays for and opens the live listings.
  - *Craft* names one craft: what to use, how often it hits ("about 4 in 10"), what a miss costs you, and how much more a hit has to sell for before the craft pays off. One click opens the listings for a hit, so you can check.
- **Everything else stays folded** under *Show every modifier*.

Uniques, orbs, runes, essences and Lineage supports show their Hardcore price at once, multiplied by the stack, with the last 14 days of prices when GGG publishes them. An unidentified Unique lists what it could be.

For Magic and Rare items the value is what it costs on average to craft the same good modifiers again. That is a ceiling, not a price: few people pay more than it costs to make their own. The app does not promise a profit from crafting, because nobody but the buyers knows what a hit sells for. Items it cannot price (influence, cluster jewels, modifiers normal orbs cannot roll) say so instead of being called worthless. **See live listings** opens the real trade site in a window beside the game; the app does not read that page.

<br clear="right">

## Loot on the ground: what is worth picking up?

![Prices drawn next to loot labels over the game](docs/loot.webp)

*A scene drawn for this page, not a game screenshot.*

Stand at a pile of loot and press **F3**. The app captures the game window once, reads the item names and draws a price next to each label, right on the game. Anything worth a Divine or more is ringed. The prices disappear when you move, or after 7 seconds.

- **Every item with a price**: orbs, runes, essences, omens, splinters, uncut gems, Uniques. Stacks are multiplied: "12x Exalted Orb" shows the price of all twelve.
- **An unidentified Unique** shows only its base, so you get the range of what it can be: a Heavy Belt says "4 Exalted to 106 Divine, 1 of 3 Uniques".
- **Works with your loot filter** and without one. Your mouse and keys go straight through to the game.
- **It does not guess.** Item names are a closed list and the game always writes them in one font, so the app compares whole names by shape instead of running general text recognition. The seven real screenshots used while building it hold 69 labels with known names: it reads 65 correctly and none wrongly. The four it skips are three stash or waypoint signs and one plain staff. Text that is too small or blurry is left without a price.
- **Try it without the game**: paste a screenshot on the *Beside the game* page. Works in the browser too.

Off until you turn it on, under *Beside the game* or on the board. English game client only. Rare and Magic items get no price here: point at them and press Ctrl+C. Prices come from the Hardcore market.

## Market: which orb pays more?

Every hour GGG publishes a file with everything traded on the Currency Exchange, open to anyone. The app reads that file directly, so prices of orbs, omens, essences, runes and gems are about an hour old at most, and they are what people really paid, not what someone asks.

![The market page: what sells for more in another orb, how to set the order, and the price history](docs/market.webp)

- **Which orb to sell for.** The same item sold for Divine or for Exalted can differ by tens of percent, because most people only sell it one way. The app compares every way from the last 24 hours of real trades and shows how to set the order, how many sell per day and how many are queued.
- **Tested on real trades.** Standing at each hour from 18 to 25 December 2026 in Hardcore PoE2 and seeing only earlier data: 6 hours later the selling advice still held 86 to 90% of the time, the buying advice 76 to 91%. Run it again with `node ci/market.mjs check`. Ways that few people trade are listed apart as *Long shots*.
- **Rising and falling.** Against 3 days ago, measured in Divine so a falling Exalted does not hide the picture. Every item has a daily price chart.
- **Where you need it.** Ctrl+C on a stack of runes and the panel tells you what to sell them for. The board beside the game lists the best ones right now. The Materials page marks what costs less when paid in another orb.

The Hardcore market is thin: prices of rarely traded items jump around, and every trade costs Gold that the app does not subtract. Hardcore PoE1 trades so little that such advice is rare there.

## In game

![The item drawn as a blade: gold segments are done, the glowing one is the next step](docs/item.webp)

- **Modifier by modifier.** Modifier 3 needs a Greater Essence of Grounding because this character is weak to lightning, modifier 4 an Exalted Orb or a Preserved Rib, each with the chance of every useful result.
- **"I want this one."** Pick Life, a resistance or a skill level and see every sensible way to get it, best first.
- **Tells you why.** Every step comes with its reason, where to get the material, the cost of the whole route, and what to do if it misses.
- **Knows when to stop.** Continuing, stopping and starting over are compared within your budget, and checked by simulation.
- **Fits your character.** Measured on it when you pasted a code, otherwise from class, level, damage type and what you wear.
- **Plans from a white base** for any slot.
- **Hardcore trade prices** of both games, orbs and materials from the Currency Exchange figures GGG publishes every hour, uniques from poe.ninja, editable.
- English and Vietnamese. English shows modifiers, items and mechanics exactly as the game writes them. Vietnamese keeps every item, gem and currency name in English, because the game has no Vietnamese client, and can leave modifier lines in the original English too.

![Materials by item state, with what each one does on your item type](docs/materials.webp)

## The forge: practise first, pay later

![The anvil: the item in the middle, judged materials on the left, cost and luck on the right](docs/forge.webp)

- **Strike with real odds.** Pick an item and 1 to 3 modifiers, press Space to craft, or let the app forge to the end.
- **Every material is judged.** Which one is cheapest right now, and how much each of the others would waste.
- **Know whether you are lucky.** What you have spent is placed on the spread of 800 trial runs of the same item.
- **Continue a real item.** Copy it in game and press "Try the next strikes": the anvil starts from that exact item.
- **Buy or craft?** The app gives the highest price worth paying, then opens the official trade site with the modifiers and minimums filled in.

## The cheapest recipe, solved

![The recipe in order, cost by item level, and what the other routes cost](docs/force.png)

- Every crafting step of that game is combined and solved for the cheapest route from a white base, **at every item level**. The wrong item level can cost twice as much.
- **PoE1:** Alterations, Regals, Exalts, Annulments, fossils, Essences, Harvest (including "add a new X modifier") and the bench metamods, with the real limit of three crafted modifiers.
- **PoE2:** every grade of Transmutation to Exalted, side omens, Essences, Abyss bones, Annulment, Chaos and Forgemarks.
- **Track while crafting.** Copy the item you are working on: the panel gives the exact next step, the expected cost left, and what the half-finished item is worth.
- **Impossible pairs are called out.** Two modifiers of one family never share an item.

The numbers are checked by rolling real modifiers one at a time (`web/craft.js`, written separately from the solver): fixed cases agree within 6% or four standard errors, and 137 random modifier sets show no difference beyond sampling noise.

## Finds: the app hunts for you

- **What to craft first.** For characters without a Path of Building code: every pair and trio of useful modifiers on every slot, solved for cost and ranked by gain per currency spent. With a code, the Character page answers this from real calculations.
- **100% Harvest crafts (PoE1).** All item types, all craft types and all ways of closing off slots, searched for the cases where one modifier family is left. For example +1 to all Lightning Skill Gems on an amulet.
- **Near-certain omens (PoE2).** A lord omen plus a side omen: the combinations with only one or two outcomes.
- **3 for 1 profit (PoE2).** Forgemaster's Bench upgrades compared at Hardcore prices and trade volume, so you see what really pays and what to buy outright.

![100% Harvest crafts: odds, conditions and price](docs/harvest.webp)

## Forgemarks

![Every modifier of the item with its marks: raise a tier, replace, or keep](docs/forgemark.png)

- **Pick the mark for every modifier**: keep, raise a tier (Sanguar), replace (three grades) or Bloodvial. The app proposes a set and shows the odds, the cost and the score before and after. You can change any of it.
- **In the right order.** An item can be reforged only once, so open slots come first. Magic items and Desecrated modifiers can be marked too.
- **"I have it."** Marks usually cost more than they give when you buy them, and are worth a lot when you looted them. One click tells the app which ones you own and the whole route is recalculated.
- **Raises ignore the item level cap.** +2 Minion Skills on an item level 30 sceptre becomes +3 and can be worn at level 21 instead of 44. The level rule (a raised modifier counts for half its level) was worked out from four real items; GGG has not documented it.
- **Against every other way.** Each item lists every crafting method, with its result, its price and why it is not the choice.

## Tricks, checked

![Tricks from streamers with a verdict, evidence and numbers](docs/tricks.webp)

What a video says is only a claim. Each trick here is recalculated from game data and the current Hardcore prices, and gets a verdict: true, overstated, depends, or outdated.

## What kills this character?

![The Survival page: the biggest hit you survive per damage type, against the boss and monsters of the area you are in](docs/survival.webp)

- **The biggest hit you survive** of each damage type, next to the boss and Rare monster hits **of the area you are in**. Covers over 300 PoE2 areas and 700 PoE1 areas.
- **Every crafting tip follows your weakest spot.** Copy an item and see "Lightning +55%, Fire −15%" against what you wear.
- **Follows your area and level** from the game's log file, if you turn it on. Enter an area that can kill you and a warning shows at the screen edge for a few seconds, with the same numbers as the Character page.
- **Damage over time.** What you regenerate each second, how much a bleeding boss hit takes over the next 5 seconds, and which ground effects you can stand in.
- **What killed you?** After a death the app asks: one big hit, many hits, damage over time, or a mistake. Only the first one raises the toughness it asks for; the others get the cure that fits.
- **Import a whole character** by pasting a Path of Building code: level, stats, equipment and gems.

Boss hits are average values estimated by Path of Building. Critical hits and modifiers are not included on that page (the Map page adds them for a map you copy), so treat no number here as a promise of safety.

## Which gems help, which do nothing?

![A Demon Magus setup: Remnant Resonance supports nothing here, and the app says so](docs/gems.webp)

- **Every support that fits** a skill, explained and ranked by how much damage it adds.
- **Supports that do nothing are called out**, with the reason: wrong damage type, turns off your Infusions, needs a Charge nobody makes.
- **Your setups**, Meta gems such as Demon Magus included: which support reaches which skill, who makes and who uses each Infusion, what to put in the open slot.
- **In game:** point at a gem and press Ctrl+C. For an Uncut Support Gem you see what to cut.

The × figure is an estimate on top of ordinary gear and passives. Use it to compare supports, not as real DPS.

## Install

Download `Tempersmith.exe` from [Releases](../../releases) and run it. No installer. Needs Windows 10 or 11 with the WebView2 runtime (included in Windows 11; without it the app opens in your browser).

The file is not code-signed, so SmartScreen may warn you. Compare it with `SHA256SUMS.txt`, or build it yourself. Every release is built from this repository by GitHub Actions.

**Updates.** From 0.27.0 the app updates itself: it checks when it starts and every half hour, downloads the new version in the background, checks its SHA-256, runs it once to make sure it works, then swaps the program file. The next start is the new version, or press *Restart* at the top. It never closes while you play, and your characters stay. Turn it off under *Settings*. Version 0.26.0 and older need one last download by hand.

Run the game in *Windowed Fullscreen* so the board and the panel can appear on top. **Ctrl+Alt+C** copies tiers and affix types too and gives the most accurate read.

## Fair play

- Reads the clipboard **once per Ctrl+C that you press**, only after you turn it on, and keeps item text only.
- Never sends input to the game, never reads its memory.
- Captures the game window **once per press of the loot key** (F3), only after you turn that feature on, to read item names. The image stays in this computer's memory, is deleted as soon as it has been read, and is never saved or sent. Nothing is captured on a timer or without a key press, which is what [GGG's rules](https://www.pathofexile.com/developer/docs#policy) ask for.
- While prices are on screen, the app checks whether a mouse button or a movement key (WASD, arrows) is down, so that prices do not stay in the wrong place once you move.
- To place the board it asks Windows which window is in front and where it is, by its title. It checks whether the hotkey you chose (F4) is down, only while the game is in front. After you click the board, it hands the keyboard back to the game.
- Writes the clipboard only when you press a *Copy* button.
- Writes one file for the Build Planner of Path of Exile 2, in the folder the game reads such files from. Turn it off under *Beside the game*.
- If you turn on "Follow my area and level", the app reads the `Client.txt` log the game writes and keeps three things only: the area you enter, level-ups and deaths. From these it counts maps per tier for each character. Everything else, chat included, is skipped. Off by default.
- The account list opens poe.ninja's own page in a window you can see and reads the character table shown there. The app calls no poe.ninja API, presses nothing on the page and never sees a password. The clipboard is read only while that window is in front and only if a Path of Building code was just copied.
- The trade button only opens the real trade site with a prepared link, in a window beside the game or in your browser. The app does not call the trade API and does not read the page. GGG's terms do not allow undocumented endpoints, so there are no live asking prices in the panel itself.
- Everything runs on your PC. The app downloads from GitHub: unique prices, a ready-made 48 hours of the Currency Exchange, the build library and new modifier data. Hours still missing are read straight from GGG's public files ([documentation](https://www.pathofexile.com/developer/docs/reference#currencyexchange)): one file per hour, at most 24 at a time, with the app named in the request. poe.ninja asks desktop apps not to call its API from user machines, so a scheduled job in this repository does it once an hour (`ci/prices.mjs`).

Grinding Gear Games does not approve individual tools and can change its policy. You use this at your own risk.

## How it decides

1. **Pool.** Every modifier that can roll on the base at its item level, minus groups already present, minus tiers below the orb's minimum modifier level (a modifier family always keeps its best tier).
2. **Score.** Each modifier is worth what Path of Building measured on your character; without a code, a general table for your class and damage type is used (0 to 100 for six ideal top-tier modifiers). Harmful lines count against the item.
3. **Survival.** With your Life and resistances known, defensive modifiers are weighted by how much they raise the hits you survive in your current area. Formulas follow Path of Building's `CalcDefence.lua`: armour A / (A + 10 × hit) in PoE2 and A / (A + 5 × hit) in PoE1; chaos takes double Energy Shield in PoE2 and bypasses it in PoE1. The score is measured against the best item at the item level your character can find.
4. **Decision.** For every legal action: expected final score, including what the remaining open slots are worth, minus cost scaled by your budget. When to drop a Magic item is solved as an optimal stopping problem, then the value of starting over is measured by simulation.

### How accurate are the odds?

| | PoE1 | PoE2 |
|---|---|---|
| Modifiers, tiers, item levels | game data via Path of Building | game data via Path of Building |
| Spawn weights | real values from the game, with the halved attack weights on caster weapons | **not published by GGG**: community estimates |

For PoE2, pool totals match published community measurements exactly for Evasion boots and within 1% for one-hand maces (`test/core.test.mjs`). Other weapon and caster weights are less certain. Trust the ranking of methods more than the last digit.

### What is covered

| | Used in the advice | Explained in Materials only |
|---|---|---|
| PoE2 | orbs of every grade, essences, bones with side, lord and Echoes omens, alloys, Liquid Emotions, Forgemarks of every grade, Sanguar, Bloodvials (you choose), Fluxes, runes, catalysts | Fracturing Orb, Coronation, Homogenising and Sanctification omens, Runeforging, Hinekora's Lock, Vaal and post-corruption orbs |
| PoE1 | orbs, essences, fossils (1 or 2 at a time), Harvest reforges and resistance swaps, bench, multiple bench crafts, side locks, Eldritch, influence and veiled orbs, catalysts | special fossils, Harvest enchants, Awakener's Orb, Orb of Dominance, Fracturing Orb, Vaal |

A method only shows up in the advice when it has a current Hardcore price, or one you typed in. Every material with a price on the Hardcore market is explained in Materials, and a test fails if one is missing. Recombinators are not covered. The odds of single Bloodforged modifiers have not been measured by anyone, so they are treated as equal. Assumptions are marked `[giả định]` in the rules files.

## Develop

```sh
node --test test/*.test.mjs             # Path of Building engine, plans, rules, odds, item reader, simulation, gems, survival, Forgemarks, tricks, route solver
go test ./...                           # local server; on Windows also the clipboard rule
node test/make-data.mjs poe1=<PathOfBuilding> poe2=<PathOfBuilding-PoE2>   # rebuild modifier data from local clones
python3 ci/make-glyphs.py <PathOfBuilding>/runtime/SimpleGraphic/Fonts web/glyphs.json   # letter shapes for loot labels
node ci/make-gems.mjs poe1=<PathOfBuilding> poe2=<PathOfBuilding-PoE2>     # rebuild gem data
node ci/make-areas.mjs poe1=<PathOfBuilding> poe2=<PathOfBuilding-PoE2>    # rebuild areas and monster hits
node ci/follow.mjs build                # all of the above plus engine and reference numbers, from the newest releases (needs python3 with lupa)
GOOS=windows go build -trimpath -ldflags "-s -w -H windowsgui" -o Tempersmith.exe .
```

`web/plan.js` builds the upgrade plan from Path of Building results (`web/engine/`, built as described in [ci/engine](ci/engine/README.md)), `web/tree.js` searches the passive tree, `web/worth.js` values a copied item, `web/brief.js` sums up the character for the board over the game (`web/dock-ui.js`, `dock_windows.go`), `web/unique.js` tries on Uniques, `web/book.js` knows which version each one belongs to (`ci/make-uniques.mjs` writes `web/uniques/` from Path of Building's own item texts), `pob.go` fetches new engine packages, `web/me-ui.js` knows what the character needs and `web/hero-ui.js` draws the page, `web/menu.js` holds the five sections, `web/maps.js` and `web/map-ui.js` rate maps (`ci/make-maps.mjs` builds their modifier list from [RePoE](https://github.com/repoe-fork/repoe-fork.github.io)), `web/new-ui.js` the build library, `web/art.js` and `web/doll.js` draw the game's own item pictures (`python3 ci/make-art.py poe1|poe2 <cache> web/art` collects them again), `builds.go` its download and `node ci/webapp.mjs <folder>` makes a version that runs in any browser. `web/core.js` is game-independent, `web/advice.js` turns it into advice, `web/catalog.js` holds the Materials page, `web/forge-ui.js` the Forgemark table, `web/tricks.js` the checked tricks, `web/survive.js` holds the survival formulas, `web/pob.js` reads Path of Building codes, `gamelog.go` reads the game log, `web/gems.js` holds the gem rules and `web/gem-vi*.js` the Vietnamese wording. Each game has its own rules file (`rules-poe1.js`, `rules-poe2.js`) and data file. CI also runs the real program on Windows, simulates a copy, and checks the panel (`ci/smoke.ps1`).

## Credits

The interface pictures and bitmap fonts in `web/desk/` come from Path of Building Community; the drawing functions follow [SimpleGraphic](https://github.com/PathOfBuildingCommunity/PathOfBuilding-SimpleGraphic) (MIT). Compression: [fflate](https://github.com/101arrowz/fflate) (MIT).

Letter shapes for reading loot labels: Fontin SmallCaps by Jos Buivenga (exljbris), from the bitmap font shipped with Path of Building.

Character calculations: [Path of Building Community](https://github.com/PathOfBuildingCommunity) (MIT) on [Lua](https://www.lua.org) (MIT), licences in `web/engine/LICENSE.txt`. Modifier and gem data: [Path of Building](https://github.com/PathOfBuildingCommunity) (MIT), game data © Grinding Gear Games. Prices: the Currency Exchange data of Grinding Gear Games and [poe.ninja](https://poe.ninja). PoE2 weight estimates follow figures published by [ConquestCapped](https://conquestcapped.com/guides/path-of-exile-2/mod-weights/), based on Prohibited Library measurements. For deep manual simulation use [Craft of Exile](https://www.craftofexile.com); none of its data is included here. Fossil weights: [RePoE](https://github.com/lvlvllvlvllvlvl/RePoE). PoE1 bench costs: [poedb.tw](https://poedb.tw/us/Crafting_Bench). Modifier families and item texts checked on [poe2db.tw](https://poe2db.tw) and [poedb.tw](https://poedb.tw). Fonts: Be Vietnam Pro and Grenze (OFL). Item, currency, rune, gem, map and skill pictures are the property of Grinding Gear Games, exported from the game files by [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) and packed by `ci/make-art.py`; see `web/art/README.txt`. Forge and workbench artwork generated with Canva.

Code: MIT. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
