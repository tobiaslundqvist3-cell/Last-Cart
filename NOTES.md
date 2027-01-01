# The Last Cart: agreed notes

## Opening escape (not built yet)
- He flees the house on foot. There is no cart yet: it is crafted later.
- He carries only the 3 things chosen from the 10 at home.
- Many corrupted around, so it is played by sneaking, not fighting.
- It doubles as the tutorial: crouch, hide in tall grass, crawl, noise, breath limit when running.

## The corrupted
- Three looks so far (`kind` in game.js): 0 crowned, 1 hooded and overgrown, 2 long and pale. Same strength for now.
- Later: each kind gets its own traits and abilities.

## Later
- Crawling will matter more (reason to come).

## Decided 28 Dec 2026
- Fire = safety, crafting, "Rest and save" as often as you like. Tent = sleep, heals fully and saves (accepted exception to "only food heals").
- Ghillie suit from the vine bushes (4 vines + 1 cloth): harder to see; crouched and still for a moment = hidden anywhere, unless something is very close.
- Hole in the road near the end breaks a wheel at once. 2 wood to mend; if no wood is left in the world, whatever he has is enough.
- Tall grass never on the road. Trees themselves are the walking border.

## Decided 29 Dec 2026
- Walk 85, run 151 (monsters chase at 93), 6 seconds of running. Dark boots, brown trousers.
- Two trees to fell with the axe (5 blows). The crash is heard from far away. Each gives 4 logs, carried one per shoulder (two = no running). A log = 3 wood = 3 spaces on the cart.
- Cart holds 50.
- Stones can be thrown: 5 metres (1 m = 35 units), distracts for 4 s, then alert for 12 s and hears from 1.8 times as far. Monsters already chasing ignore it.
- Logs are the same size on the ground as on the shoulder. A tree never gives more than 4.
- "Drop items": anything can be taken off the cart (standing by it) or out of the bag. It lies on the ground in piles of up to 5, is saved, and can be picked up and moved.
- Lantern: bright glow when lit. Only reachable from the back of the cart, not while pulling.

## User's direction for the full game (29 Dec 2026) - not built yet
- Camps: slightly bigger, ringed by at least 2 rows of trees that can be cut down, for material and to make room to expand and build.
- Near camps: side roads meant for exploring on foot.
- After the escape: a DARK FOREST section, seen from above the treetops, where the cart's lantern matters a lot.
- The cart is FOUND at the beginning of the map after the escape (replaces "crafted later").
- Progression is key: always forward, better wagon, more material, bigger kit. Backtracking not important. Should feel like a smooth endless scroller but has a real end, and tells a little story.
- Proposed by Claude, awaiting answer: separate sections joined seamlessly, the way back closes behind you at each camp exit.
- Open questions asked: what happens to camp buildings on leaving, free or fixed placement, what to build, cart upgrades, are camps ever attacked.
- ANSWERED 30 Dec: camps are where you work on the wagon. Workbench = crafting table, better tools, cart upgrades (bigger, stronger wheels...). Storage unit. Bench and storage are loaded on the wagon and come along. Section order approved: escape, dark forest (find cart at start), first big camp, then road/danger/camp to an ending.
- UI: small, very see-through, colour-coded buttons, smart layout; small tappable counters that open one full-screen menu for everything.
- BUILT 30 Dec: full-screen menu (Items, Craft, Cart, Buttons; world stands still in it), small coloured see-through buttons with pictures (words vanish after 3 uses), tiny Bag/Cart counters that open it.
- Workbench (made at fire, 8 cart spaces), storage chest (made at bench, holds 20, takes 6 spaces, keeps contents on the cart). Both can be packed and set down. They survive a destroyed cart; cart upgrades do not.
- Cart upgrades at bench, all visible: high sides (80), strong wheels (hole-proof, rough ground), stone plates (half damage). Sharp axe: 3 blows.
- Last camp bigger, two rows of trees, stumps can be cleared for building room, foot path to a small clearing with stones/vines. Firelight there keeps monsters out of the whole camp.
- Next: dark forest section (seen from above the treetops, lantern matters), sections joined without loading, then the escape.

## BUILT 29 Dec: the opening (escape, dark forest, open road)
- One world, 6480 wide. Opening lies east of the camp level (x > 2440); `toCamp()` fades and moves hero + cart to the camp level start. `index.html#camp` starts in the camp level (all old tests use it). Save is v:4 (older saves ignored); nothing is saved during the opening, first save is on reaching the camp level.
- House (HOME, WALLS, DOOR): outside shot of three monsters walking then running (tap skips), chest with 3 of 10 (KIT; bow, trap kit, rope have no use yet and say so), they pound the front door ~4 s then break in; back door, tall grass, two sentinels on the foot path (FOOT).
- Dark forest (ROAD2, darkAt): cart found at its start with lit lantern; lantern pool ~3.5 m plus wide soft glow; eyes adapt a little with lantern out; 4 extra HOLES; wolves = kind 3 (drawWolf, 45 hp, 13 dmg, speed 126, amber eyes): two only watch unless you come within ~2 m, three sleep (wake by lantern light within ~3.7 m, close noise, or walking up uncrouched); humanoid at the exit facing away (post).
- Open road (ROAD3, COTS, SMOKE): fences, fields, five cottages (some smoking), one burnt and smoking; camera looks north there; end of road = transition.
- Hero walks in 32 directions on foot (cart unchanged). Lantern 20% dimmer.
- Tests: lib2.js, to1 (house), to2 sneak|stand, to3 [lit] (forest drive), to4 (exit + road + handover + reload), to5 (directions, frame time, deaths, restart).

## BUILT 29 Dec (2): deep forest, homesteads, side paths and cave
- Forest road: no holes (the one hole in the camp level stays); nine boulders (STONES) to steer round; leaf litter, painted sticks and TWIGS that snap; TALL trees = foot + leaning trunk + crown drawn above the light layer with parallax, thinning over hero, cart and road.
- Wolf eyes drawn by wolfEyes() (smooth, 1-2 blinks per ~10 s); two watchers pace alongside, one each side (side, k0, k1).
- Open road lighter; COTS/YARDS/LANES/YARD/GARDENS/SHADE/FENCE = two homesteads and a burnt one.
- Camp level: SIDE paths north (graves, broken wagon) and south (farm), joined by a cave (MOUTHS, CAVES, x > 6720). FINDS: miner's lantern; miner's chest (bag 10 + 2 bandages). GLOW mushrooms light it. Cart stays outside.
- Save v:5. Tests added: to6 (eyes), to7 (cave + side paths + save), reachx (cave reachability), perf/perf2.

## BUILT 29 Dec (3): wolf outlines, stone, deaths
- Wolves: outline over the darkness (Raster.outline, wolfLine, MOOD): pale unaware, amber suspicious, red hunting; strongest with the lantern out. Watching wolves give way when the hero comes near and attack only within 34.
- Stone: lured creatures see and hear nothing else for LURE_TIME 4 s. Afterwards alert 6 s (was 12) at 1.25x hearing (was 1.8x). Hearing reach: walk 50, run 110, crouch 11, crawl 5, cart 75-120.
- Deaths (DIE, breakUp in rig.js): knees 0.4 s, head off 0.85, arm 1.05, topple 1.2-1.6, breaks up; fades after 6.5 s. Wolf: front legs, hind legs, rolls over, kicks, still; fades after 4.5 s.
- Tests: td1 (filmstrips), td2 (outlines, kill, 4 s stone), to3j (drive with jams and reverse).
- Wolf redrawn: taller, deep chest and shoulders, lean waist, thick legs, mane of heavy locks (MANE, FUR ramps) that stands out when roused; eyes in wolfEyes follow the new head (h 25.2, z 25). Test: tw3 (all sides).
- Fixed: frames slower than 0.2 s now also count towards lowering SUB (very slow phones never dropped before).

## BUILT 29 Dec (4): the wolf den
- Forest order: boulders (5) -> den (DEN, denIn: opening of pale sand, sky light, lair, bones) -> two boulders -> guard. PACK = 6 sleeping wolves in three staggered pairs; way through is over, under, over. No wolves on the narrow road any more (watchers removed).
- Sleeping wolves ignore light and cart noise. They wake only when touched (cart or hero) or by a tree crashing near; within 16 they stir ("?"). An awake one that loses him goes home and sleeps again after 3 s. Respawn points: k 0.36 before the den, 0.745 after.
- Wolf bite 18 (was 13; humanoids 24).
- Outlines REMOVED (user's wish): dark wolves on pale sand (sandIn; also under the two on the south path). Sleepers curl up and breathe. Eyes: R.look from drawWolf (fixed to skull, only the side facing us), small.
- Items thinned: bags only at the small camp (3 cloth) and in the cave (plus the miner's chest and lantern); upper paths have 2 scraps of cloth and wood.
- Save v:6. Tests: to3 drive|dark|plough (den), td4 (waking, bite, asleep again), v2/v3 (pictures).

## BUILT 29 Dec (5): horror turn, bigger farms, doubled loads
- Den: 13 sleeping wolves in three rows across the clearing, one gap each (middle, low, middle), gaps about 120 wide. A careful drive stirs some but wakes none.
- Cave: the way in is low. No button; hold Crouch until crawling, crawl in, he fades into the dark, then the cut. "Leave" button inside is unchanged.
- Loads doubled: bag 12 (bigger bag / miner's pack 20), cart 100 (high sides 160), chest 40. Save is v7.
- Farms on the open road rebuilt at the hero's scale (houses 150-160 wide, doors and windows his size, barn, waist-high fences as sorted sprites, gates). Road dips south to make room. Crate to search at the side of the first house; flask of oil behind the burnt house (gear.oil, NO USE YET - ask what oil does).
- Creatures: bent-knee two-bone legs, low hips, uneven lurching step, stop-start wandering, random tics (head/shoulder), slow lean that snaps back, and they whip round (0.2 s) to a sound, a stone or the sight of him.
- PREVIEWS ONLY, not in game, in /home/user/last-cart/previews (designs.js + png): hero looks A ash/ochre, B rust coat, C night blue (drawHero takes p.look); enemies The Hollow, The Stag Widow, The Sack Man (drawGrim); horse, dark brown with dapples and pale mane, hitched to the cart (drawHorse). Horse comes past the middle of the game. Waiting for the user's choice.

## BUILT 29 Dec (6): the three new enemies are in, oil is a material
- drawFoe is now the new art: game kind 0 = Stag Widow, 1 = Sack Man, 2 = the Hollow (same stats and behaviour as before, same falling-apart death). Old art kept as drawOldFoe.
- Oil is a sixth material (bag/cart/chest). The flask behind the burnt house gives 1 oil. Recipe at a fire: Fire flask = 1 oil + 1 cloth. Thrown with the stone button: a flask goes instead of a stone when something is hunting you (or you have no stones). It burns 3 s, 70 damage within about 2 m, very loud. Save is v8.
- DECIDED: oil = lantern fuel + explosive material. Lamps do NOT burn fuel yet (would add load management early; proposed for later levels).
- DECIDED: rust coat and night blue kept as optional clothing further in the game (HERO_LOOKS.rust / .night in rig.js, pass as p.look). Ash/ochre dropped.
- Horse preview: more detailed head (cheek, dark muzzle, nostrils, eye with a light, ears, blaze, forelock). Still preview only, in previews/designs.js.

## PREVIEW 29 Dec (7): light and depth (NOT live yet)
- game/fx.js + hooks in game.js draw(), on only when the address ends in #fx. index.html loads fx.js, so the next upload MUST include fx.js.
- Has: cast shadows (hero, cart, creatures, rocks, trunks, canopy trees, houses, fences, yard props) that fall away from the cart lamp when near it, else from the moon / the low sun; blue moonlight pools + ambient in the forest; slanted moon shafts with dust motes; rim light on hero and creatures; sunrise from the back at the farms (warm back, cool front, sky glow, sun shafts); low drifting mist.
- Clip: previews/light-preview.mp4 (forest then farms). Recorder: scratchpad rec.js.
- Hero remodel preview: previews/hero-model.png, look options head / tall / wide in drawHero (1 smaller hood, 2 leaner, 3 grown man). Waiting for the user's pick.

## LIVE 29 Dec (8): light, leaner hero, new level order
- fx.js is on by default (#nofx turns it off) and MUST be uploaded with the other files. In: moonlight + shafts, drop shadows, sunrise at the farms,
  window light, fire sparks, leaf shadows, falling leaves, rain + ripples (camp country), breath, colour mood per area, swaying grass.
  Skipped on request: creature eyes lighting the ground.
- Leaner hero is the standard (rig.js lk defaults head 0.76, tall 1.1, wide 0.93). Rust coat / night blue kept for later unlocks.
- Level order (save v9): stage 0 house escape on foot (x > 3640 -> toCamp) -> stage 1 camp country, on foot, cart not yet found ->
  base camp = CAMPS[1]: cart, workbench and chest stand there; signpost EXIT east of the fire, button "Set out" needs the cart
  and bench + chest packed on it -> toForest(): stage 2 Black Forest (boulders, den, guard) -> farms -> end card.
- House creatures are removed when he gets away (they were following into the base camp).
- Farmhouses: cottage k = 3.2 (door about hero height); he stops at the front wall.
- Tests: lib2 calls toForest() unless the test name is O1/O2/O5/N9/Q; tn9.js walks the whole new order. to6.js is stale.
- Open: should lamps burn oil later? Camp country has no cart until its far end: wood can only be carried in the bag/as logs.

## LIVE 29 Dec (9): carrying, attack chops, road to the forest
- No Chop button. Attack hits trees: small dead tree gives 1 wood per blow by staff, all with an axe; big trees need the axe (as before). Stump "Clear" still on the context button.
- Crafting only at the workbench (all recipes at:'bench'); the fire button is Light fire / Rest. Fallback: with NO bench owned the fire still offers building one.
- Bench and chest: small buttons on the object (#float: #fa Craft/Open, #fb Pick up). hero.carry = 'bench' (on the shoulder) | 'chest' (in both arms), slow walk,
  Crouch = Put down, at the cart the context button is Load. Menu Cart tab only takes them off the cart now.
- Creatures turn through 32 drawn directions like the hero. Opening cut scene removed: starts in the house at esc.phase 'pick'.
- ROAD runs on past the base camp to GATE [2560,190]; black forest mouth drawn there. Past x 2215 he is stopped unless he holds the cart and bench + chest are on it;
  near the gate -> cut -> toForest(), which keeps cart.held.
- Cave: he crawls under the beam (hero clipped at the lintel), then the cut.
- Ghillie: leaves all over hood, cloak, bedroll. Previews: previews/dunes.png (sand wasteland concept), previews/ghillie.png.
- Tests: tcr.js (chop/craft/float), tc1.js (carry), tcv.js (cave crawl), trd.js/trd2.js (road), tn9.js (whole order). tx.js and to6.js are stale.
- Dunes (concept only, previews/dunes-clean.png, script pvd.js in scratchpad): user wants CLEAN dunes - no dark slip faces, no props, no in-between track.
  Likes the dithered sand texture. Must-haves: deep cart ruts, and sand much harder to drag the cart on. Only a test area, not a whole level.

## LIVE 30 Dec (10): house joined to the camp country; sand = clean, no dunes
- NO cut after the house. ESC trail (game.js, chopped into short pieces) leaves the grass path FOOT at (3400,400), goes north then west at y~95
  and drops onto the north side path at (1490,196). Stage flips 0 -> 1 silently at x < 2200 on the trail (house creatures removed, game saved);
  he cannot go back east past x 2290 on it. FOOT east of 3400 is now a dead end with a hint. toCamp() is only used by tests.
- The only cut so far is the forest mouth: gate road now ends at GATE [2560,250]; cut when he is 34 px inside; arrives holding the cart; first hint teaches the lantern.
- Sand: user dropped dunes. Wants CLEAN flat sand with a little depth, deep ruts, cart much harder to drag. Preview previews/sand.png sent,
  WAITING for approval before building. A dune test area was half-built and removed again (kept in scratchpad game.pre-sand.js is the version WITHOUT it).
- Tests: tes.js runs the escape trail end to end (about 25 s running).

## LIVE 30 Dec (11): sand test area
- Reached ONLY from the start screen link "Sand test area" (#sandb) - user: not in the journey sequence. Farms still end with the end card.
- stage 3, x SAND_X 7700..8800, own ground canvas sandCv baked on first use (flat sand, gentle noise height, ripples; no dunes).
  Cart on sand: speed x0.46 (x0.58 strong wheels), less the fuller it is; hero x0.86. Ruts (sandMark) and footprints are painted into sandCv and stay.
  Starts with bench + chest on the cart and 30 wood. Not saved. Dawn warmth cut to 30% there. Test: tsd.js.

## LIVE 30 Dec (12): first section rebuilt as one road
- Order on one road, no side paths: house (no attack, no hurry; chest: take 3) -> enemy A (1150,505) -> small camp (fire, torn tent, cloth scraps, pack) -> short spur north at x 1484 to a small area (1 real tree for the axe, 3 small dead trees, mushrooms, vine bush) -> enemy B (1800,408) -> big camp (cart at 2072,398 facing the way out, bench, chest) -> road runs on into the Black Forest with NO cut. Past x 3000 stage becomes 2, saved, and he is held east of x 2950 (no return). Still needs cart held + bench and chest loaded to pass x 2215.
- Removed: house attack, escape trail, all side paths, cave mouths (cave ground still exists, unreachable), hut, wreck, graves, side-path foes.
- Light/weather: darkness ramps over x 2420-3400, and all weather/light values ease over ~8-10 s. Rain lighter and fades out into the forest. Ground calmer (less contrast, leaf-shadow pattern only in the forest, crown highlights lower).
- Save version 10 (old saves dropped). Tests: tp.js (whole first section on foot + cart into forest), tr.js (reload/death at forest entry), tb2.js (real tree), tm.js (map picture).

## LIVE 30 Dec (13): sand run-up, hiding under the cart
- Sand: `cart.sandRun` 0..1 builds over 7 s of straight/near-straight pulling (|om| < 0.3), top speed x(1 + 0.2*sandRun); sharp turn bleeds it, stop resets.
- Under the cart: crawling (hold Crouch), he can go in at either short end between the wheels at any cart angle (`hero.under` in clearCart). Hidden while under (unless a foe already chasing is within 60), cannot stand up until out, drawn beneath the cart. Not possible while the cart is held.

## LIVE 30 Dec (14): Dodge button removed; double-tap Crouch = dive and roll
- #dodge never shown (code kept; K key still dives). Two Crouch taps within 450 ms -> `doDodge()`: DIVE 0.66 s, flat dive then one forward roll (rig `p.dive` in bodyFrame), ~120 px, toward the stick or straight ahead, makes no noise, ends crouched. Not while carrying, holding the cart, or under it. tg.js part 2 is stale (taps #dodge).

## LIVE 30 Dec (15): crawl under sooner, furnished house
- Under the cart: a plain crouch is enough; within ~13 px of either short end (|v| < 26) he drops to a crawl, is funnelled between the wheels and drawn beneath the cart (`hero.lane`, `hero.prone`). Double-tap window 450 ms.
- House: chest moved to (HOME.x-14, 413); trap bench, barrel, stool (solids); painted: 2 pictures, weapon rack, firewood, hearth stone, rope/stakes/jaw trap, jar shelf. He is a tinkerer with weapons ("MacGyver type").
- INTRO NOTE from the user (not built yet): hero is building something -> monsters come for the house -> the horse runs off with the cart -> then into gameplay.

## LIVE 30 Dec (16): the intro
- New game opens with a 9.4 s scene (`scene`, startIntro/introTick/endIntro; tap after 0.6 s skips; `#nointro` hash skips): he hammers at the trap bench -> "Something is outside" -> three creatures (f.rush) come out of the west trees to the front door -> the horse (drawHorse now in rig.js, harnessed to the cart outside the back door) stamps, then bolts east along ROAD with the cart -> control inside the house.
- After: the three pound on the front door (esc.phase 'pick'); it holds until he has picked and left by the back (or 75 s), then breakIn(): phase 'in', they roam the house, respawn point moves to (440,472). Cart is found at the big camp; hint says the horse tore loose.
- Save v11. Tests: ti.js (frames), tj.js (door/break-in/respawn); lib2 taps to skip the intro.

## LIVE 30 Dec (17): Cargo button
- Standing by either long side of the cart (`bySide()`), a small "Cargo" button floats over the cart and opens the Items menu (bag / cart / chest). Not at the short ends, not while pulling or under the cart; bench/chest buttons take priority.

## LIVE 30 Dec (18): no intro scene; live horse bolt; roll polish
- Intro scene REMOVED (user: "Remove the intro completely"). New game starts in the house; horse + cart stand harnessed outside the back door (`team`, hitchUp/teamTick/unhitch). Stepping out (x > HOME.x1+8) -> two creatures (f.rush, homes (578,432) and (700,452)) come out of the trees, horse stamps 1.1 s then bolts east along ROAD with the cart, in real time, player keeps control. They then stand on the road as normal foes: fight or sneak through the grass. Cart reappears at the big camp. Front door never breaks now. Save v12.
- Roll: right arm reaches ahead (bent), left tucked low; rounder arc and tighter tuck; he ends in the stance he had before the double-tap (standing or crouched).
- "Your bag is full." only, until the cart is found; after that the longer text about loading the cart.
- (18b) The two opening creatures now come out right by the horse: starts (452,366) and (530,548), homes (476,438) and (552,476); they end facing east, after the horse, backs to the house.

## LIVE 30 Dec (19): reload bug fixed; combat
- BUG the user hit 4 times ("Growing the forest 83%" in mid-play): a new version arriving reloads the page; the hot-reload resume called restore() before the art was baked and crashed (kit solids with no art). Now restore runs after the world is built, bake tolerates unknown kinds, and a local resume snapshot ('last-cart-resume', every 4 s + pagehide, 30 min) resumes after any reload without the title. DO NOT bump the save version unless the save shape really changes: a bump throws away the resume.
- Running within 190 px of a humanoid creature: instant chase, `f.fury` 5 s (speed 168 > his 151, wind-up x0.6, always a second swing, 34 damage).
- Quick blows: the first makes it flinch; for 7 s after (`f.stag`) quick blows do 35% damage, do not stagger, and it strikes back in 0.13 s. Heavy and sneak blows unchanged. Wolves unchanged.
- Repo tobiaslundqvist3-cell/last-cart attached and cloned at /home/user/last-cart-repo (only a README). Nothing pushed yet.
- NEXT (asked): open ground behind the farmhouses, digging spot, shovel + fishing rod as starting items, outback area after the farms (tall grass, cart can go almost anywhere, good gathering, a fine camp spot, river you can take the cart down to, lake with timed fishing), new animal-like monsters.

## LIVE 30 Dec (20): farms open, dig spot, new items, crossbow, no rays
- Farmsteads: the whole ground round and behind the houses is walkable (WALK strips y 102..400, x 5496..6464); houses are solid via HWALL (rect walls, pushOut). Only the two gates join it to the road, so the cart stays on the road there.
- Dig spot behind the first house (FINDS id 'dig1', dig:true, 5776,176): needs the shovel; gives 1 oil, 1 bandage, 4 bolts. Art digSpot(k 0..3).
- Chest now has 12 things: 'bow' replaced by 'stock' (rifle stock), plus 'shovel' and 'rod'. gear: shovel, rod, stock, xbow, bolts, fish.
- Workbench: 'Stock crossbow' (2 wood + 2 vine, needs the stock, comes with 3 bolts), 'Bolts' (1 wood -> 4).
- Crossbow uses the Throw button: aim so the line crosses a creature (ring on it, label "Shoot") and it shoots; otherwise a stone is thrown. 45 damage as a heavy blow, x2.4 if it has not seen him (kills). 1.4 s to draw again. Not drawn in his hands yet.
- User: "I don't like the sunrays shadow. Don't use those" -> dawn ray fan and forest moon shafts removed from fx.js. Never bring them back.
- User wants creative carry-out items in general (things that are fixed/turned into something later).
- Running past creatures is deadly on purpose now; tp.js removes the two opening creatures after the bolt.

## LIVE 30 Dec (21): the outback, fishing, hunting, bow, three trees
- Cave removed for good (CAVES = [], inCave false, cave foes/finds/pond gone). Save version 13 (FOES and RES indices changed).
- Map now 9400 wide (ROAD_END 9340, SAND_X 9700). Outback = x 6480..~8650, continuous after the farms, same stage 2.
  ROAD4 cart track to the river; WALK capsules r 362 from x 6880: open tree line to tree line, cart goes anywhere.
  RIVER polyline + LAKE ellipse, `wet(x,y)` > 0 is water (solid in pushOut, painted via dWet grid, no trees in it). Far bank unreachable.
  BRIDGE [8470,470]: stub painted in paintPlaces; context "Cross" there (with the cart) = the end card for now.
  Third camp CAMPS[2] (8250,640) with tent spot; tent is movable: gear.tentAt + fire recipe "Pitch the tent here".
  OUTRES/OUTGRASS generated by rng(2031): 7 big trees, 24 dead trees, vines, mushrooms, branches, stones (more on the river bank), 17 swathes of tall grass, 13 lone trees.
  Dawn fades to pale day past x 6500..7400; camera centred again in the outback.
- Fishing (needs the rod): "Fish" at the water's edge. cast -> wait (nibbles: float twitches, small ring; tapping now = "Too soon") -> bite (float under, three wide rings, 0.85 s to tap "Strike!") -> fish. gear.fish; fire recipe "Grilled fish" -> a meal.
- Hunting: PREY (6 deer, 11 rabbits, baked sprites deerArt/rabbitArt, not rig). graze/still/flee. Sense radius: running 250, upright 110-150, crouched 60, crawling 38, hidden 24 (deer x1.25). Shot with bow/crossbow via Throw aim; "Take" gives meat (deer 3 + a hide, rabbit 1); fire recipe "Roast meat".
- Bow: in the bundle of the old camp at the outback's edge (pack at 6612,392, rags + wheel). Bow 28 damage, 0.9 s; crossbow 45, 1.4 s. "Arrows and bolts" recipe serves both.
- Ghillie suit: two blows, then destroyed (gear.ghillieHp); can be made again.
- Crafting: consumables (stew, flask, arrows, grilled fish, roast meat) have a "x5" button and show how many you have. Tools/weapons are made once.
- Trees: user wants exactly THREE kinds in total: round (v1/v7), two-headed (v11/v17), narrow (v10/v16); big in the woods, small at edges (DEEP/EDGE/kindOf).
- User: outback monsters should be animal-based. NOT built yet: needs a design round first.
- Stale tests fixed for the resume (to4, tr wait for the game, not the title). New: ta.js farm/dig/crossbow, tob.js + tob2.js outback/fishing/camp/resume, th.js bow/hunt/ghillie, tf.js run-fury/counter, trs.js resume, tm2.js map strip.

## LIVE 30 Dec (22): tracks, wreck, stones by the door, stick breaks trees
- Opening: the cart is no longer left in the big camp. unhitch() puts it at WRECK [2186,444,-2.5]: just past the camp, tail under the trees, handles out towards the road (pull-out and turn tested). CAMPS[1].cartAt is still used by the "New cart" recipe.
- paintTracks(): wheel ruts (swinging side to side) and hoof prints painted on the ground from the house to the wreck, hoof prints alone running on towards the gate. Painted at unhitch and on load when the opening is done. User: "I want the tracks to lead from the start to the end."
- Stones (2) right outside the back door (RES appended last, so save indices hold).
- Small dead trees: two blows with the stick (first gives 1 wood, second the rest), one with an axe; a broken tree no longer blocks walking or the cart. Reach 54, hint 'treehit'.

## LIVE 30 Dec (23): equipped-item slots; beast preview sheet
- #slots: tiny row bottom centre (27 px), only items you have: stones, fire flasks, bow/crossbow (arrow count), food, bandages. gear.slot = chosen; using() falls back to the first. The #toss button follows it: Throw / Shoot / Eat / Bandage. A newly found bow or crossbow is selected by itself. Flask is no longer auto-picked when hunted. Top "Eat" button now only shows "Fed Ns".
- previews/beasts.js + beasts.png (pvb.js in scratchpad): Rooter (boar), Hollow Stag, Grass Stalker, Wader. User feedback so far: Wader darker (done), Stalker more fur (done), Stag more moss and fur (done). None in the game yet; waiting for which to build.

## LIVE 30 Dec (24): outback animals in the game, steady cart arms, carried chest
- User decision: build Hollow Stag (roams tree line and fields), Grass Stalker (in tall grass), Wader (by the water). Do NOT build the boar (keep the design in previews/beasts.js). Deer and rabbits stay as the hunted animals.
- rig.js: drawStag / drawStalker / drawWader appended (from previews, plus die-roll, flash, wind/strike). FOES kinds 4/5/6, cast after the others (save indices hold; restore falls back for missing entries). BEAST table (hp, reach, wind, dmg). beastTick() is their whole brain, branched from foeTick after the death code. foeR for them is 236x216. All `f.kind !== 3` became `f.kind < 3`.
  Stag: 150 hp, walks a loop of points, notices at 165 (230 running, 95 crouched, 26 hidden), follows at 76, antler sweep reach 62 for 30. Stalker: 60 hp, lies flat (f.look = how flat) at 4 grass patches, springs at 90 (150 running, 54 crouched, 30 crawling), 178 fast, bites 20 then springs back and circles. Wader: 70 hp, 4 in the shallows, never more than 46 from its spot, stab reach 60 for 26.
  All give up at a lit camp, when he is far or hidden. Hints beast4/5/6, beastkill.
- Cart arms (user: "really important"): while holding the handles the torso no longer bobs, sways or twists (steady 0.15 in drawHero). hero.tuck draws him 14 px back between the handles at rest (arms at his sides), 8.5 when pulling (hands a little behind). Hands still fixed to the grips.
- Carried chest is now a real box in the rig: three lid boards, dark sides, two iron straps, lock: matches the ground sprite.

## LIVE 30 Dec (25): section chooser, small life
- Start screen: "Choose a section" link opens buttons (SECTIONS / toSection): house, small camp, big camp and the cart, Black Forest, wolf den, farms, outback, river and lake. All but the house start with a test kit (axe, bow + 12 arrows, rod, shovel, lantern, 2 food, 2 bandages, 3 stones, bench and chest on the cart, some wood/cloth/vine/oil). Sand test link kept below it. tlv.js tests every button.
- LIFE (atmosphere only, user: "not for hunting but for atmosphere"): crows on the road, farms and outback that fly off when he comes near (or a creature does); frogs on the river bank that jump in with a ring; moths over the outback grass; drifting green lights in the Black Forest. Drawn as a few pixels, no collision, not saved.

## LIVE 30 Dec (26): bow and crossbow in his hands, quit to main menu
- drawHero p.shoot = { kind, aim, pull, loaded } (SH block before the arms). Bow: carried low in the left hand; aiming raises it, canted, chest turned side-on (twist +0.95), right hand draws to the cheek, arrow on the string. Crossbow: carried in the right hand at his side; aiming brings it to the shoulder with the left hand under the fore-end; bolt shown when loaded. hero.raise / hero.pull eased in the hero tick. User: he is tactical, must look practised.
- Menu header: "Main menu" (tap twice) clears the reload-resume and reloads to the start screen; the fire save stays.
- Craft cards: Make and x5 stacked in one column (.two), text no longer squeezed. Slot bar hidden while the menu is open.
- Cart arms again (user: still moving, 'make it like it was earlier'): hero.tuck no longer follows cart speed (two fixed values: 14 standing, 8.5 moving), and while holding he is drawn facing the cart's own direction (only 20% of his steering turn), so the hands stay put against his body: side drift 7 px -> 1.5 px.
- User: REMOVE the grass stalker and the deer. Stalker no longer cast (drawStalker stays in rig.js, kind 5 code in beastTick is dead); PREY is 15 rabbits only. Outback now: 2 hollow stags, 4 waders, rabbits, crows/frogs/moths.
- Cloak when running: per-step swing cut (flap 3.2 -> 0.9, ripple 2.5 -> 0.7, late bounce 1.2 -> 0.3); it still streams out behind him.
- Carried bow: held out at his left side clear of the cloak, tip forward and up, thicker limbs, lighter wood (BOWW). Never put a // comment inside a one-line statement (it cut the line off again here).
- Cart arms, third pass (user: 'forget about a little bit behind... back like the earlier build, he was just holding it'): hero.tuck is 0 again = the original pose reaching back to the handles. Kept: steady torso (0.15) and facing locked to the cart (20% of steering). Do not reintroduce a body offset on the handles.

## LIVE 30 Dec (27): THE REAL CART-ARMS BUG
- In rig.js drawHero, the long arm line had a `// one arm reaches ahead...` comment in the MIDDLE (from the dive-roll arm edit). Everything after it on that line was dead: the bow/crossbow hands, the chest hands, the bench hand, `if (p.hands) hand = p.hands[...]` and the log hands. So since that edit his arms did the plain walk swing while pulling the cart. Found by logging sh/el/hand per frame. Comment removed.
- RULE (again): never a `//` comment inside a one-line statement. When something "does not change at all" for the user, log the actual values before tuning.
- Also now in place while holding the cart: upper body fully still (steady 0), drawn at the hitch point facing cart.th exactly, twist 0, lean fixed 3.6, cloak not flapping, hand height fixed, hideBehind margin 7 so the handles never flicker over his hands. hero.tuck is 0 (user: forget the "little behind").
- Holding the cart, less stiff (user): head turns toward the way he steers (p.head yaw, hero.headYaw up to 0.75 rad), chest follows a little (twist = 38% of it), elbows bent out and down, light body bob back (steady 0.3, no side sway). Hands stay fixed on the handles. th.js hunting test now uses rabbits only.
- User: arms on the cart straight again (elbow bend removed); head turn, chest follow and light bob kept.
- Bow and crossbow drawn ~35% bigger and thicker in his hands (user).
- Wader: head and long neck follow the hero (f.neck up to 2.1 rad each side, drawn bent along the neck); body only turns when the neck cannot reach (rel > 1.9), slowly (turn 0.75). Beak hit arc uses dir + neck. Beasts and thrown stones: a stone near a calm beast set state 'lure', which beastTick did not know -> frozen for good. Now 'lure' = look at the spot ~3.5 s then calm (still notices the hero); unknown states fall back to calm.
- Waders: one on the upper river, two by the lake camp / fishing spot (user). 3 in all.
- Death animations (rig.js): stag = head thrown up, forelegs buckle, topples on its side (roll 0.55-1.05), neck slack, legs fold, one hind kick; wader = neck whips up, wings flare, legs fold, drops, neck falls along the ground, wings spill open (no roll; bset 4th arg = roll times or null).
- Houses (art.js cottage): boards of uneven width with grain/knots/nails, corner posts, stone footing, framed door with step, window centred in the wall height and kept clear of door/corners (no window if no room, e.g. the shed), shutters and sill; chimney is a 3D stone stack (top with flue, south face, shadow).
- Burnt house: heaps of burnt stuff (BURNT_PILES), charred posts, broken footing, cracked chimney; smoke rises from 5 heaps and the chimney (SMOKE). Outback short grass: faint fine blade texture.
- The two that come out when the horse bolts: the second one now stops beside the first, waits ~3.5 s, then drifts slowly on after the noise and stands about 2.5 m ahead of the other and to its right (to2 [564,470]).
- Wolf crossing (crossTick, gear.crossed, once per run): at hero.x 4130-4300 in the Black Forest, two scripted wolves (not FOES, cannot be fought) cross the track ~150 px ahead on Bezier paths; the second slows to a stand, turns its head to him (both eyes lit, w.stare), holds ~2 s, looks away, runs on. Skipped if a den wolf is already awake.
- drawWolf takes p.head (yaw, neck takes 55%); den wolves keep their eyes on him when roused; wolves and stags now move the way they face and come round in curves instead of sliding.
- Rabbits: drawRabbit rig (any direction, bound cycle, ears back when running, sits up and turns its head to listen, falls on its side when shot); flee = bearing away with jinks, speed pulsed per bound. Old 2-direction rabbit sprites unused.
- Wolf den ("the cave"): grey trodden earth instead of pale sand (DN palette), four dug burrows, rib cages, skulls, loose bones, stains, claw marks (paintPlaces).
- Head turn on the cart slower (ease 2.2). Camera no longer pushed up at the farms.
- Run button (id dodge) between Crouch and Attack; stick never runs; full stick = top walk.
- Roll: both hands in front, right foot lands first, direction locked while rolling.
- Cart gate GATE2 [6196,441] right of second farm house (gear.gate), WALK route behind burnt house into outback.
- cartHere(): cart within 5 m of the bench counts, so bench crafting uses cart load.
- Themed menu CSS (brass/wood, cut corners), landscape short-screen layout.
- Bag: gear.bagMax 15 slots (22 with bigger bag), STACK 25 per kind; slots()/bagRoom(k)/bagFull().
- Small bushy trees (small(t)) fall to one axe blow: fellBush, gear.cut keys, stump drawn.
- Wolf: heavier chest/legs, blunt shaggy locks down the back and haunches, faint ribs.
- Fire recipes: axe, fishing rod (new), stew, grill, roast, pitch, workbench. Rest at bench.
- Text: QUIET set mutes most hints; section-start lines kept. Paused tutorial cards teach('stones'|'throw'|'behind') at the house (#tut).
- Hero look: dark leather rucksack always worn (bigger with pack), dark bedroll with straps/buckles, dark shoulder straps (STRAP), smaller boots, wrist wraps, hood without the pointed tail, wide 1.0 / tall 1.13 / head 0.73.
- Farms: whole area open ground (WALK bands), fences are thin real walls (FWALL), south fence gates SGATES, all gates 74 px. Burnt house moved to x 6352, drawn as ground, cart crawls in it (inRubble). Gate at 6214, opened by hand over 1.3 s (gateT).
- Camp wheel/rags no longer solid; fire ring r 11. Stage-2 edge slack +28 so tree line is the real edge.
- Debug: window.__dbg=1 paints blocked cells; scratchpad tmap.js draws a whole-map walkability picture.
- Backpack and bedroll sit higher (pack z 30/25, roll z 37); straps plain dark brown, back only plus a stub at the front.
- CART ARMS REGRESSION (second time): a `//` note added mid-line in rig.js drawHero (the hands line) disabled `if (p.hands) hand = ...`. Removed. Check after ANY edit to that line: scratchpad tsw3.js prints the forearm/hand pixel centroid over a walk cycle with hands set; it must not move more than about 0.5 px.
- canopy(): dark under-layer is drawn as dark leaf rosettes out to the edge (no flat blob); more light rosettes; every third crown seed has small flowers.
- New item kind 'flower' (KINDS, flowers() art, ITEM.flower): pickable clumps in camp country, farms and outback. Recipe 'bandage' at the fire: 2 flowers + 1 cloth. Save version 14.
- vineBush(): muted palette Vn, tangle of thin woody creepers with small ragged leaves and dark berries (no bright arcs or pale flowers).
- Skull cloak: skullDrop(f) 35% from hollow stag (kind 4) and stag widow (kind 0) -> gear.skull; recipe 'mask' at bench (cloth 2, oil 1 + a skull) -> gear.mask; hero drawn with skull and antlers (p.skull). passes(f): kind 0 only glances (f.eye 3.2 s, head follows via f.look) and does not notice, unless he runs, attacks, or has hurt it (f.angry).
- Tutorial: fixed heap DOORSTONES (RES[0], 3 stones at 296,488) highlighted with ring+arrow; cards are one line (no body text); stag widow holds f.post facing toward the house and sweeps its head slowly until card 3. Save v15. Skull cloak: black SKULL_LOOK, pack hidden.
- Cart: first pull is wedged (gear.freed false): creeps and shudders ~1.7 s of pulling, then a jolt (v = top*1.9) and normal. cart.back (0..12 px) moves him back between the handles on easy ground; 'tough' (off-road, rubble, sand, heavy load, getting going) brings him forward and adds lean. hitch() uses HITCH - cart.back; physics HITCH unchanged. Arm check: tarm.js (poses x leans x directions), baseline wobble <=3.3 px from body bob/occlusion; a real swing is ~20 px.
- Start screen: two columns in landscape (#cl title/Set out, #cr "Test areas" grid always shown); the "Choose a section" toggle is gone.
- Opening cutscene: stepping out the back door (hero.x > HOME.x1+24) freezes the hero (wish() returns 0 while esc.phase 'bolt'); the rushers come out, horse bolts, they watch it go (want = away(f, team)), unhitch after t > 6.2; then the stag widow (f.rush && kind 0) turns toward the house with the slow head sweep and the 'stones' card shows. clearCart() ignores foes while the team is hitched.
- DOORSTONES is the existing heap at HOME.x1+30,492 (3 stones). Save v16.
- House: note on the table (target 'note' -> readNote(), parchment #tut.note, hero sits by the stool; gear.read). Friend Osric writes to "Garrett Thorne". Two cloaks on pegs on the north wall (PEGS; target 'wear' sets gear.look undefined|'rust'|'night'; the one taken off goes back on the peg). cloakHide(): rust x0.75 sight range in open country/farms, x1.12 in deep dark; night x0.72 in deep dark/Black Forest, x1.15 elsewhere.
- Hero lean while pulling now follows hero.lean (clamped 1.2..5.4), not a fixed 3.6.
- Axe is a hand slot ('axe' in slotList, axeOn()): only then does it add damage, fell bushes and show in the swing; chopping a tree/stump selects it. Carried pose in rig (p.axeHold, axeAt): at his side walking, trailed low behind when running or crouched. Preview axe-carry.png.
- Creatures idle: f.look is eased (never assigned raw) and clamped to +-1.1; idleOff(): every 8-13 s a calm one half-turns (1.15 rad) and looks back for 2 s; every 14-30 s it spreads its arms for ~3.4 s (p.stretch, stretchArm() in rig). Not for the tutorial pair until card 3.
- Outfits stand on wooden dummies (dummy(k): hero rig with p.dummy, wood legs/hands, no pack) at PEGS. Hero death: p.flop (bodyFrame): knees, then pitches forward flat, arms out to the sides; fallen() after 2.4 s.
- Before the Black Forest (hero.x 2540-2900, stage 1, once: gear.fled): fleeTick() sends 6 rabbits (FLEE, drawRabbit) and 7 birds (LIFE crows in 'fly') out past him; fleeDraw() shows three faint eye pairs ahead on the road for hero.x 2600-3110. 30 more 'glow' fireflies at x 2850-3900. Heavy blow from a crouch returns to the crouch (atk.low).
- Outfit dummies show tops only (rig skips legs when p.dummy), on a post.
- Tripwire charge: gear.trip, slot 'trip', button 'Set charge' then 'Tie off' (placeTrip; max 5 m between stakes); tripTick() detonates at the charge stake when a foe or animal crosses the line (150 damage within 100 px, hero 30 within 74 px; the hero does not trigger it); tripDraw(). Recipe at bench: gunpowder 1, cloth 1, wood 2. Test sections start with 3.
- Gunpowder: KINDS 'powder'; 15% chance on searching a searchable spot (r.rolled).
- Horse: dapple lumps removed, three clean pale patches; mane on both sides, fuller, waves with the walk; bigger forelock.
- Horse: very dark brown saddle (HSADDLE) with flaps, girth and stirrups; bridle (noseband, browband, cheek straps, bit rings) and reins back to the saddle.
- Horse: 10% smaller (K 1.15); tail is six strands that fan and wave; mane and tail also move when he stands (p.t = time).

## Design notes for later (not built)
- Finding the horse again: the place is full of the cloaked stag-skull creatures, so the player is pushed to wear the skull cloak to get through. But the horse is afraid of him in the cloak and runs away. He has to get close without it (or take it off in time).
- Horse patches use HPATCH (warmer beige); mane/tail stay HMANE.
- Fields (outback east, x 7390-8040): FIELDS = two potato fields + a berry patch, baked by art.js field(); CROWS = 2 scarecrows per potato field (art.js scarecrow(), solid); inField() keeps trees/grass/resources off them. Berry bushes are RES kind 'berry' (2 berries each, bare bush after); recipe 'Handful of berries' at fire (3 berries -> one meal).
- Sack man at SACKPOSE in the berry patch: f.pose = stands still with arms out (rig p.tpose), head follows a little; wakes and attacks when hero is within 58 px (30 crouched), picks berries within 120 px, or hits it.
- Lives removed: hearts gone from the HUD, hero.lives stays 3, death always wakes at the last camp. Save v17.
- Scarecrows redrawn larger (about 70 px tall, 72 px arm span, to match the sack man's span) with detail: stitched sack face, straw hair and collar, patched and buttoned coat, rope belt, hat with band.
- Sack man posing (p.tpose): stands straight and taller (zk x1.3, no bend/sink, head level) so he matches scarecrow height; drops to his hunch the moment he wakes.
- Scarecrows: the lower one in each field faces away (scarecrow(..., back) = pic.crow[2]).
- Axes: gear.steel = the good axe from the house kit (bearded blade: flat top, curved edge, deep arch back to a curved haft; AXSTEEL/AXEDGE in rig.js); the crafted "Stone axe" keeps the old crude head (rig p.crude = !gear.steel). Test-area starts get the steel axe.
- Sack man hat and coat while posing is coded but switched off (rig p.coat, never passed) until approved.
- House (steel) axe: +12 damage (42, or 50 sharpened; stone axe 30/38). Stone axe head made smaller.
- Sack man wears hat and coat while posing (coat: !!f.pose).
- Staff removed (no stick drawn when unarmed). Selecting stones remembers the previous slot (gear.prev); pressing Attack with stones selected switches back to it.
- Menu open hides the action button and the floating Craft/Pick up buttons.
- Cart gate (GATE2): posts sit on the fence line (GPOST from buildFences), fence joins both sides and now runs solid to the end of the farm (gap at 6120 and the broken spans removed). gateDraw() draws it live; hold the action button ("Hold" -> "Pull back") and step back ~34 px to swing it open (gear.gateA, then gear.gate).
- Bow/crossbow aim: straight sight line; boltAim target must be held 1 s (aim.cand/candT) to lock, red ring under it; unlocked shots fly straight.
- Burrow: BURROW polyline south off the forest road at x~3960 (crawl only, burrowTick pushes him out otherwise, "Hold Crouch to crawl."), branch arches (art branchArch), fireflies at the mouth; LAIR [3920,780] holds the old wolf (cast kind 3, big: 2.3, hp 420; drawWolf scales by p.big) asleep among BONES (art bones(k): rib cage, femur, skull, spine+hip, scattered, great bone). RES 'bigbone' gives item 'bone' (no recipe yet). Save v18.
- Wolf crossing: three wolves come from the left and cut across ahead to the right, bounding (speed surge, weave, hop); hero cannot move (crossHold) until the one that stops to look runs on.
- Burrow moved to the NORTH side of the forest road (entrance at 3900,428), about 8 m of winding tunnel, 24 wide; trees removed over it (arches are the roof); LAIR [3790,132]. If the old wolf is awake while the hero is in the tunnel it catches him (25 damage) and drags him back into the lair (drag in burrowTick).
- Burrow moved again: mouth at [5130,246] on the upper tree line just before the forest exit (where the trees recede most), pic.mouth (art burrowMouth) drawn there, trees cleared over it in placeTrees (after the sealing pass). ~6 m tunnel NE to LAIR [5340,96]. Awake wolf now runs the tunnel waypoints after the hero (wf.wi/bx/by in burrowTick) before the grab and drag. NOTE pic.hole is the pit sprite, do not reuse the name. __game exposes trees, leafR.
- Wolves: wolfHowl(f) when one is woken or first sees him (head thrown back, rig p.howl, stands ~1.7 s); every sleeping/calm pack wolf within 560 px rises in a staggered wave (callT/callAt) and comes to look. Chase: wolves within 240 px circle on a flank in surging bounds with short pauses, swap sides, then rush (f.flank/stalkT/rushing); the old wolf is excluded.
- Den: PACK is now generated (four ragged rows, 19 wolves, gaps never in line), no beds drawn under them. Running within 64 px of a sleeping wolf wakes it. Wolves roused by the howl are 'guard' (state look, f.guard): stand where they rose, body and head follow the hero, rouse 0.95; only two wolves chase/attack at once (others held at sus 0.96 unless he comes within 70 px); one (f.circler) walks a slow ring at 150 px. wolfEyes now follows f.hop (crossing wolves). Save v19.
- Burrow is its own level ('under' in burrowTick): once inside, trees/canopy are not drawn, a baked earth floor + black mask with dome wall (bakeUnder, UBOX) replace the forest, camera may go to y -260, darkness x0.45, moon pools (MOON, user asked for moonlight through holes in the dome: soft patches only, no shafts). LAIR [5345,0,172] reaches into negative y (pushOut 'deep' lifts the y clamp and edge margin there). 14 bone piles, grass, RES 'deadman' (art deadMan; powder x2, oil, cloth x3) and the great bone. Old wolf fight (big in burrowTick): touched or hit -> strike for 80, 1.5 s, then straight-line lunges that kill on contact unless dodging, 1.15 s spent after each (the opening to hit it), faster under 200 hp; hp 420, resets if hero dies. In the tunnel 9 s -> killed; reaching the surface -> dragOut back into the hole -> death. FIXED crash: drawWolf big wrapper lacked px/id (hit flash) and look/eyes.
- House: back wall cleared (pictures and weapon rack gone); hearth moved to the left half (chimney/smoke follow, cottage() has a chim param); start chest now at the front wall [HOME.x+12,496], barrel and stool moved. Right half holds three stands (PEGS x3). KITS[] = preset kits; stand -> 'Look' -> kit card (menu tab 'kit', drawKit, CSS #body.kit) -> wearKit(i). Only KITS[0] exists: The Angler (look 'angler' night blue, gear.club great stick, gear.bait 6, gear.rod, gear.lucky). Stands 2 and 3 are bare. The old rust/night cloaks on pegs are gone.
- Great stick: slot 'club' (clubOn), 22 damage, a heavy blow knocks any two-legged creature out for 14 s (state 'ko', gets up again). Perk gear.lucky: gunpowder roll 40% instead of 15% and 40% chance of one extra oil/cloth/vine on a search.
- NOTE FOR LATER, NOT BUILT (user): Angler hidden negative: 30% higher chance of finding a rare big fish, but he lets it go (sport fisher at heart), and he does not eat fish: he can stock up on fish but cannot eat it. Also: great stick can be crafted into a fishing rod if nylon thread is found.
- Angler stage 2. Rod is a slot ('rod'): aim with Throw (straight line, 190 max). Spot on water -> startFish there (aimed cast); DEADZ = three dead stretches of the lake (no rising rings, never a bite, "Dead water" after 7.5 s); casting from the pier end bites in under half the time. Spot on land -> hook flies (rocks hook:true), sticks in the first creature within ~185 (hook state, line drawn), Attack = pullHook: 24 damage as a heavy blow, creature lurches toward him then snaps back; hook lets go after 7 s / 250 px.
- Throwables via the same aim: 'bait' (bait can, 6; sack man kind 1 and hollow kind 2 within 300 go to it for 10 s, even mid-chase), 'meat' (wolves that are awake and not yet chasing go to it for 9 s), 'fish' (a wader within 92 of where it lands: state 'eat' = two exact pecks, takes it, head up swallowing, 6.5 s in all, ignores him meanwhile). BAITS drawn on the ground.
- Wader: stabs twice in quick succession (f.twice), 28 per hit, wind-up 0.22. PIER: short plank pier into the lake next to the first lake wader, walkable (pushOut onPier), crate beside its foot (vine x2, cloth, oil). Save v20. __game has pier(), castAt(a,d), hookNow(), baits().
- Great stick heavy blow never kills a two-legged creature: it knocks it out (ko).
- App. The repo is no longer a prototype folder: game/ (the game), android/ (Capacitor 7 shell, app id com.lastcart.game, sensorLandscape, immersive full screen, screen kept on, icon cut from a Black Forest screenshot), .github/workflows/android.yml (every push builds an APK; on main it publishes a release build-N with TheLastCart.apk). Test builds are signed with android/app/testing.keystore (public on purpose so updates install over each other; a store release needs a private key). Font Jersey 15 is bundled in game/fonts, no network needed. Working copy is still /home/user/last-cart/game; copy to the repo's game/.
- Road out of the camp country (the only in-between with a point of no return). Before the limit: hero may not go further than the cart (lim = cart.x + 70 when it stands past 2215), so letting go in the lane never throws him back. Once he pulls the cart past SHUT (road point near x 2610) + 85, stage = 2 at once and brambles and thorn vines grow across the road behind (shutA, pic.shut, 1.7 s); hero and cart are held east of SHUT, and he may let go and wander. The old push-forward at 2950 is gone.
- Hook pull: half the full health of the two-legged creatures (kind < 3), a flat 24 on everything else, no extra screen shake, stagger 1.15 s, kick 520 toward him then 430 back, jolt 30, hit-stop and more debris.
- House: two stands only (PEGS at HOME.x+24 and +62). KITS now carry on()/off(); wearKit takes the old kit off first. Second kit 'rust' = The Craftsman: steel axe, wire and rope (4 vine), rifle stock (gear.stock, opens the crossbow recipe). Habit gear.thrift: costOf(r) for THRIFT recipes (axe, sharp, trip, flask, xbow, bolts): every part needing 2+ takes one less; a recipe of single parts drops its last one (flask = oil only).
- Fire: a small floating "Craft" button over any lit fire within 58 px (floatK 'fire', fireBy) opens the craft menu; Use at the fire is unchanged. Menu: Close is now a red "‹ Back" at the far left of the header. While a menu is open #stage has class inmenu (plus a :has() rule) hiding every in-game button, the float, slots, hint, tutorial card, stick and HUD; before this the float buttons showed through the menu because the frame code that hid them does not run while a menu is open.
- Buttons restyled to the theme: each .btn is an eight-sided dark wood plate (inline SVG from plate(col,on), set as --plate/--plateOn), dull rim in its own muted colour (COL), hairline inside, four nail heads; glyphs are bone-coloured, tinted half toward the button colour; captions likewise. Float buttons and slots follow. While the cart is held, Let go sits right beside Reverse (#cartb.on at right 92, bottom 31).
- House start: opening line now tells him to read the note on the worktable, pick a kit from the stands, take three things, leave by the back door. The note is drawn on top of the table (it was sorted under it), bigger, with a soft pulse until read. The back door holds him (esc.out) until he presses the "Leave house" button there.
- Wolf crossing: triggers from x 3990; the three cross the road itself about 112 px (3 m) ahead (first ROAD2 point that far from him). Two run through fast (w.fast 1.45), the third stops on the road, stares, and makes small startled springs back and side to side (w.jb/w.js), then goes. He and the cart are held dead still until it is most of the way off (crossHold to u 0.74). Tree crowns thin over the crossing wolves and they get their own faint light so they can be seen.
- Forest emptying: four rabbits instead of six, plus eight mice (FLEE entries with mouse: true, drawn as a few pixels with a tail).
- Releases: every push to main or a claude/ branch publishes build-N. Working branch in the repo is claude/live (long-lived, keep pushing to it; merge to main only now and then). User says 'push' -> push to claude/live, wait for the build, send the release page link.
- Slots 15% bigger (31 px, icon 23). Tutorial step between 'Pick up stones' and 'Distract the enemy': card 'Select the stones' (teach 'slot'), then the stones slot pulses with an arrow (class show) until he taps it (said.slotOk); the throw card waits for that.
- Opening: a fresh game starts with `intro`: he walks by himself from the middle of the room to the worktable, crouches, takes the note, and it opens (readNote, tut.first). The note has a red Close button and only that (or Enter/Esc/Space) closes it; the kit/chest/door line comes after. In-game buttons are hidden while the note is up.
- House wreckers: three more creatures (keep: true) come round the far side about 2 s after the horse bolts and pound at the west wall, the door and the north wall (state 'pound', f.face). They stay there for good; within 105 px (55 crouched) they turn on him, and go back to pounding once they have lost him. Save v21.
- Gait: drawHero takes heavy (default 1: lower foot lift, less bob, body sunk a little), brace (reversing the cart: feet planted ahead, body low and leaning back) and haul (straining forward at the handles). On foot he leans forward more walking and running; duty 0.42, longer steps. With the cart he never stands upright: lean 2.7 and up, more while the cart is still slow.
- Cart: top speed down 10% (79 / 97 fed). It starts slowly and picks up (rate grows with speed). NEVER put a // comment in the middle of the cart.v / cart.om line: it once swallowed the steering.
- Rod hook aim: holding on a creature puts the red ring and the dotted line on its head (headZ).
- Lures: LURES = plain hook 40%, wobbler 55% (crafted at the fire: wood, great bone, cloth), pike spoon 70% (fished up: the line snags, tap Pull! about 8 times fast). gear.lure / gear.wob / gear.spoon. Chosen under Items, section "On the rod". A snag comes on the third cast at the latest.
- Water: the lake is now one big water off the south edge of the map (LAKE centre below the map, far bank never seen); the river still comes down from the north under the bridge into it. Pier is placed on purpose near x 8418, long, with a wide head, posts, coil, bucket and a swamped boat (pierPic, drawn once). Two waders stand either side of it. Save v22.
- Fast travel is refused while onHisTrail() (chase, attack, stagger from a known blow, guarding wolf, within 700 px).
- Fast travel: at a lit fire the float shows Craft / Travel, and the menu has a Travel tab (only by a fire). Cards for the four camps with a painted picture each (paintCamp, 128x72, drawn once). Only lit fires can be chosen, and only with the cart within TRAVEL_R (8 m = 280 px) of the fire. travelTo(i) sets stage from CAMP_STAGE, puts cart at cartAt and him by the fire, calms hunters, saves. A fourth camp, Farm end (CAMPS[3]), is a proper clearing with a tent spot beside the track just east of the farms; grass, finds and game keep clear of it. Future levels: add the camp to CAMPS, CAMP_INFO, CAMP_STAGE and a picture.
- Stealth: hit from hiding (crouched in cover, more than 55 px away, by hook, bolt or anything through hurtFoe) it does not hunt: after the stagger comeLook sends it to search a spot short of the bush with a plain "?". The red "?" is gone: an alerted one shows "!" instead. Save v23.
- "You fell" (and every show() screen but the title) uses #card.solo: one centred column. It has Get up and Main menu; Main menu reloads to the title screen, where Continue goes on from the last save.
- Cart start: cart.mom (0 to 1; NOT cart.roll, that is the wheels) runs from the first shove to rolling free. Under 0.25 it only creeps, in jerks (about 0.85 s, longer when loaded), then builds to top speed over about 2.5 s more; it falls away when he stops, so every start is a heave. strain = 1 - eased mom drives the lean (11 down to 2.5), the low body (haul) and longer digging steps.
- The opening walk (intro) must never outlive the pick phase: wish() drops it, or test areas started with the stick dead.
- Wheel holes: HOLES (holeAt: road, x, offset) one just east of the hollow camp, none in the dark forest (the user took them out), one at the farms, two in the outback, all clear of crowns. First hole cracks a wheel (cart.crack = side: bite out of the rim, wobble, a knock per turn), the next hole breaks that wheel (cart.broke). Both are saved and go along on travelTo, toForest, toSand. A cracked wheel is mended at a fire for 1 wood (recipe wheelfix); strong wheels ignore holes. 1.2 s grace so rocking on an edge is not two holes.
- The first-pull shudder (cart wedged in the roots) only plays for the found cart, within 45 of WRECK in stage 1; anywhere else gear.freed is set at once. Test jumps and the sandbox start freed.
- Wolf den: the first wolf (PACK[1], beside the road at the way in) is left out; saves with the old count drop it on load.
- Den: no tall grass under wolves; NOWOLF (1 and 4) are left out, SHIFT moves three clear of rocks and leaves. Older saves are lined up on load. Living den wolves are back at their own spot when a save is loaded.
- Full bug audit (4 code reviews + play tests). Old wolf: lair is its own level (WALK sixth number, room/pushOut lvl up/down; only reached through the tunnel; whole lair disc counts, no wall band); bigSleep() puts it back to bed on every death; it is never woken through the earth (sameLevel); no drag-out unless he is near the mouth; redraw every 2nd frame; kick zeroed; tunnel timer reset. frame() has try/catch and an error readout under Menu > Buttons (localStorage last-cart-oops).
- loose(): one reset of everything half-done (hook, fish, cross, charges, aim, dodge, busy, under...) used by travel, death, level change and restore. Trip charges in the ground are refunded on save/travel/death.
- restore repaired (a mid-line // had cut off enemy restore + furnish), resume version checks 23, cartR.lamp default, no snapshot while down. wakeFoe resets rushers, old wolf, pose, guard flags.
- Far foes (>1000 px) give up instead of freezing mid-swing. Hero wedged outside the walk area is set on the nearest open ground (freeSpot). Farm lane through the fence removed. Fast travel leaves a wrecked cart where it is and stands him up.
- Smaller: hole grace no longer breaks a cracked wheel in the same hole; search takes whatever fits; oil find respects bag; kit swap keeps chest picks, cord given once; tent pitch checks room; texts (Hold Shoot, new cart at workbench, wire, wheel 0 wood, guard hint at the right creature, walker hint only for walkers); keyboard E holds the gate; blur clears held input; fishing dead water, snag not forever, cancelled by roll/attack; blast/flask skip scripted foes; hook pull on a dead foe.
- NEVER a // comment in the middle of a one-line statement: it has bitten twice now.
- Old wolf and its den removed completely (lair, tunnel, levels in room/pushOut, boss foe, bigbone).
- Jump (doJump, hero.jump/air/land, button #jump next to Attack, key G): hops tripwires and twigs; tripwires now go off for the hero too once he has stepped clear (k.clear). Button row: Attack, Jump, Run, Crouch.
- Weapons: primary = right hand (PRI axe/club, gear.pri), secondary = left hand (SEC xbow/bow/rod, gear.sec), the rest are bag items (itemList). Attack always uses the primary; the R button (#toss, glyph rkey) uses gear.slot: the secondary or a bag item. Slot bar: pri (red border), sec (blue-grey), then max 6 items. Tap pri/sec again to change which one is held. Bag icon doubled.
- Rig: crossbow in the left hand, one-handed, shorter and darker (XBW); axe carried head-down; rod carried in the left hand (p.rod). Still to do if wanted: ghillie suit as a slot; using overflow items from the bag.
- Fishing mode: only Wait/Pull up!/Pull! (#act, large) and Cancel (#cancelb) are shown (#stage.fishing). Nibble = one dip, one ring and a faint one; bite = float dragged under, line circles, 1.5 s to pull. Stick no longer reels in.
- Wolves drop a bone (first kill always, then 30%) now that the den bone is gone: the Wobbler needs one.
- Jump made longer and floatier (JUMP 0.6 s), landing is a smooth knee bend (hero.landT), no snap. Left-hand weapons (bow, crossbow, rod) now counter-swing against the right arm.
- Creature ideas page (not in the game): /home/user/last-cart/concepts (concepts.js: drawMurder, drawOwl, drawBear, drawLamplighter, drawStilt, drawRinger), private page slug 56af7c30-0c51-4797-bf45-78dec705b073.
- Creature ideas: user keeps The Murder (crows), The Lamplighter and The Stilt Walker; owl, bear, bell ringer dropped. Not built into the game yet; placement not decided.
- Stilt Walker (kind 7, rig drawStilt, game stiltTick) patrols the farm: black hangman's shroud, one-shot stab that pins Garrett (states calm/chase/attack/stab/spent/pin). Missed stab leaves the leg stuck ~1.25 s. Lamplighter saved for later (concepts page).
- The Murder: FLOCKS (two crow flocks at the farm, flockTick, crowPic sprites from drawCrow/drawCarcass). Seeing him they go up and call the Stilt Walker (f.called -> faster). A stone scatters them silently; bait nearby dulls them.
- Bow redrawn: medium recurve, darker wood (BOWW), rod keeps RODW. Reading the note: hero.reading leans him, letter stays on the table under him.
- House interior redrawn (bakeGround "GARRETT'S HOUSE" block): plank floor, back wall with shelf/map/herbs, stone hearth with glow, real bed (art houseBed, SOLID 'hbed'), woven rug, door mat, sacks. HATCH in the floor -> cellar (flag `cellar`, CEL bounds, LADDER, drawCellar, target kinds 'hatch'/'climb'); empty store room, enemies cannot see him there, not saved.
- Stilt Walker steps over fences (pushOut 4th arg over skips FWALL/GWALL; f.over drives a slow high-knee step in drawStilt).
- Rod is now a PRIMARY weapon (PRI axe/club/rod, SEC xbow/bow): right hand, rodModel in rig (cork grip, brass reel, rings, line, red float), Attack lashes with it (15 dmg, +18 reach, tip whips via arm.lag). Tapping the primary slot with the rod out selects it for R (cast / hook); tapping again cycles. Fishing overlay itself unchanged.
- Rod: 3 lashes in a row on the same enemy (within 2.6 s, reset when he is hurt) stagger it (hero.lash). Fishing now uses the real rod model (arm pose from hero.fishU, rodOut hides the hanging float; line starts at the rig tip).
- Great stick is a SECONDARY (PRI axe/rod, SEC xbow/bow/club): carried in the left hand (rig clubL/stickModel, plain thickening stick), R = "Swing" -> clubStrike() heavy two-handed swing (hero.atk.club; KO as before).
- Vest PREVIEW only: rig p.vest (window.__vest in game, off by default) swaps scarf for a fisherman's vest and opens the cloak at the front. Waiting for the user's verdict; preview at /home/user/last-cart/vest-preview.png.
- Angler outfit is now Garrett's green + fisherman's vest + red piping/neckerchief (HERO_LOOKS.angler = { vest: true }); the blue angler look is gone. Default Garrett keeps the scarf.
- Stealth outfit PREVIEW only: HERO_LOOKS.stealth in rig (near-black blue, felt-bound pale boots). Planned kit: minimal gear, passive = silent boots (running is not heard). Not a kit in the game yet; waiting for the user's verdict. Preview: /home/user/last-cart/outfits-preview.png.
- Stealth kit built: KITS[2] 'The Shadow' (look 'stealth', gear.soft -> loudRun() false: running is heard/noticed like walking; 4 stones, no weapon; hides better, esp. in the dark via cloakHide). Scarf a shade lighter than the cloth.
- House refurnished for 3 stands: bed moved to the near wall (right, by the hatch) with a bedside table; third stand left of the hearth (PEGS[2]); trap bench + barrel removed from the house.
- Walker turning (kind<3): angular velocity f.om with a capped rate (2.5 rad/s calm .. 5.8 roused), moves along its facing and slows through a big turn, head leads (f.look), feet step during the pivot. Attack/stagger/posed/snap keep the old turn.
- Stand outfits drawn at 90%. Hatch moved left of the rug (HATCH = HOME.x - 51), by the door.
- STEALTH BATCH (all in game.js; debug via __game.dbg(); tests taw.js / taw2.js / tshot.js in scratchpad; backup game.pre-aware.js):
  - Noise rings: noise() calls nring(); faint ring as wide as the sound carries (nrings, throttled). Soft boots: run noise = walk noise.
  - Awareness (kind<3): f.aw 1 = heard (stops, head cocked via tic), 2 = half seen (stops, stares via f.lookA, arms up via wind); half-seen then lost -> walks to f.seen ('look').
  - Search: losing a chase -> startSearch(f): state 'search', f.spots = 2 nearest GRASS patches + cart, peers at each, then calm home with f.gave look-backs.
  - Bodies: a calm/searching walker that sees a ko/dead walker goes over (f.body), bends over it, becomes f.wary (sees further/wider, forgets slower) and searches.
  - Routines: FOES[0] job 'scrape' (claws at nearest tree), FOES[1] job 'haul' (walks between home and f.haulB).
  - Takedown: attack while crouched, from behind, on an unaware walker = kill with the axe, knock-out otherwise (w.low + w.unaware).
  - Cart squeal: below 70 hp rolling noise grows; recipe 'grease' at fire (1 oil) halves cart noise for a while (cart.grease, not saved).
  - Rattle: recipe at bench (1 wood, 1 vine), thrown (TOSS); 2.5 s later clatters 5.5 s, noise 200, lures walkers (RATTLES).
  - Black forest: SNAPS = 46 dry twigs (x 3300-5350); crossed upright they snap: noise 185, loud (wakes wolves close by). Old unused TWIGS const still exists.
  - River: wading upright splashes: noise 140 and Waders notice from 165 instead of 72 (hero.splash).
  - Footprints: prints[] for hero (21 s; crouched = soft, untrackable) and walkers (15 s). A calm walker crossing fresh upright prints follows them (f.trk, freshPrint/nextPrint).
  - Wind: leaves blown across on the existing grass gust (FX on). Trees do not sway (baked).
  - Garrett idle: looks over a shoulder when standing, toward the nearest creature (hero.idYaw -> rig head).
- SOUND (test ground only): new file sfx.js (loaded after fx.js; copy it on push). All synthesized WebAudio: SFX.play(name,x,y,opts), SFX.frame({ear,rain,wind,cart,squeal,water}) / frame(null). game.js snd() only plays when stage === 3. Sounds: step (sand/leaf/field/water), twig, whoosh, lash, hit, hurt, splash, caw, flap, rattle, chop, treefall, thud, shoot, growl, cry, snarl, howl, scrape, creak, land; loops rain, wind, cart rumble, wheel squeal, water. NOT verified by ear (headless only: plays without errors).
- TEST GROUND = the old sand test (stage 3, menu button "Test ground (with sound)"): 4 bands by x from SAND_X: sand 0-300, woods 300-560 (2 trees, 2 grass patches, 10 twigs, scraper walker), field 560-820 (grass, stones, crows, hauling sack man, sleeping wolf), pool 820-1100 (wet() has a POOL branch, wader, rain + rain sound). Starts with axe, 5 stones, 3 rattles, 3 bait, oil and vine in the cart, cart at 55 hp so it squeals. Test foes have f.test and are last in FOES; test RES last before BASE_RES. Plan: try things here first, then roll out to the whole game.
- Garrett rebuilt as a grown, lean man for ALL kits: drawHero defaults head 0.7, tall 1.2, wide 0.82, hdrop 5, arch -0.4 (rounded hood opening), hoodBack = HOOD_BACK (rounder hood only when seen from behind, blended by facing). New cart-hold baselines: tsw3 `8: n19 c41.1,68.3 box39/43/58/82` (constant over the walk), tarm 1.43, tarm2 2.12, tarm4 2.77.
- Angler: dark maroon-brown scarf (lk.NECK) over the vest; piping and scarf end the same maroon (look SCARF), leather collar and neckerchief gone for this look.
- Angler vest darkened to olive-brown (VEST, VEST_POCK) and its shoulder yoke cut back so it no longer shows as a beige ring round the hood.
