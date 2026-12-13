"use strict";
/* Tidebound Angler — world data: waters, species, gear, quests.
   Everything here is original content written for this game. */

const RARITY = {
  common:    { label: "Common",    stars: 1, weight: 100, xp: 6,   seal: "C" },
  uncommon:  { label: "Uncommon",  stars: 2, weight: 46,  xp: 14,  seal: "U" },
  rare:      { label: "Rare",      stars: 3, weight: 17,  xp: 34,  seal: "R" },
  epic:      { label: "Epic",      stars: 4, weight: 5.5, xp: 85,  seal: "E" },
  legendary: { label: "Legendary", stars: 5, weight: 1.4, xp: 240, seal: "L" },
};

const TIMES = ["Dawn", "Morning", "Noon", "Afternoon", "Dusk", "Night"];
const WEATHERS = ["Clear", "Overcast", "Rain", "Fog", "Wind"];

/* Each water: palette for the scene painter, spots, unlock gate, legendary hint. */
const WATERS = [
  {
    id: "willow", name: "Willow Pond", level: 1, cost: 0,
    tagline: "Dawn mist, lily pads, forgiving panfish. Every atlas begins here.",
    sky: ["#f7c873", "#f2e3b8", "#bcd9d2"], hill: "#5d7d5a", hillFar: "#8fae8b",
    water: ["#7fb5a4", "#3f7d74", "#26554f"], accent: "#e8a13c", tree: "#47663f",
    spots: [
      { name: "Lily Dock", depth: "Shallow", hint: "Panfish gather under the pads", cover: 0.5 },
      { name: "Old Willow Root", depth: "Medium", hint: "Bass patrol the shade line", cover: 0.8 },
      { name: "Reed Corner", depth: "Shallow", hint: "Small fish, fast bites", cover: 0.65 },
      { name: "Deep Middle", depth: "Deep", hint: "Carp cruise the drop-off", cover: 0.2 },
    ],
    legendaryHint: "The pond's grandfather wears a coat of river gold and rises only at dawn.",
  },
  {
    id: "heron", name: "Heron River", level: 2, cost: 120,
    tagline: "Cold current, silver trout, and a heron who judges your cast.",
    sky: ["#a8d4e8", "#dcefe8", "#f2e8c8"], hill: "#4a7263", hillFar: "#7fa393",
    water: ["#6fb3b8", "#35707e", "#1f4a58"], accent: "#d96f4e", tree: "#37594a",
    spots: [
      { name: "Gravel Riffle", depth: "Shallow", hint: "Grayling hold in the fast lane", cover: 0.35 },
      { name: "Undercut Bank", depth: "Medium", hint: "Big trout live under the turf", cover: 0.85 },
      { name: "Mill Pool", depth: "Deep", hint: "Slow water, heavy fish", cover: 0.55 },
      { name: "Fallen Pine", depth: "Medium", hint: "Cover for ambush hunters", cover: 0.9 },
    ],
    legendaryHint: "A red-sided salmon older than the mill still runs the riffle at dusk.",
  },
  {
    id: "mirror", name: "Mirror Lake", level: 4, cost: 420,
    tagline: "Glass water and golden hour. Pike watch from the weed beds.",
    sky: ["#f2a65e", "#f7d9a0", "#cfe4dd"], hill: "#546e7e", hillFar: "#93aebd",
    water: ["#8fc3c9", "#4a8296", "#2a5568"], accent: "#e8c15a", tree: "#3d5a52",
    spots: [
      { name: "Weed Edge", depth: "Medium", hint: "Pike lie along the green wall", cover: 0.85 },
      { name: "Sunken Jetty", depth: "Medium", hint: "Perch school around the posts", cover: 0.7 },
      { name: "Open Mirror", depth: "Deep", hint: "Whitefish rise at golden hour", cover: 0.15 },
      { name: "Rocky Point", depth: "Deep", hint: "Zander hunt the stones at dusk", cover: 0.6 },
    ],
    legendaryHint: "When the lake is a perfect mirror, something vast turns beneath it.",
  },
  {
    id: "marsh", name: "Reed Marsh", level: 6, cost: 950,
    tagline: "Snags, fog and whiskered giants. Night is when the marsh wakes.",
    sky: ["#c9b8d9", "#e8d9c8", "#b8cbb0"], hill: "#4f6248", hillFar: "#7d9370",
    water: ["#7d9e7a", "#46684e", "#2a4632"], accent: "#b84a6e", tree: "#3a5238",
    spots: [
      { name: "Catfish Hole", depth: "Deep", hint: "Whiskers brush your bait here", cover: 0.6 },
      { name: "Reed Maze", depth: "Shallow", hint: "Snakeheads strike on the surface", cover: 0.95 },
      { name: "Black Channel", depth: "Medium", hint: "Eels travel the dark water", cover: 0.5 },
      { name: "Heron's Perch", depth: "Shallow", hint: "Frogs sing, bream feed", cover: 0.7 },
    ],
    legendaryHint: "The marsh bell tolls under water when the white catfish feeds.",
  },
  {
    id: "salt", name: "Saltmarsh Coast", level: 8, cost: 1800,
    tagline: "Tide pools, gulls, and sea bass riding the flood.",
    sky: ["#8fc7e8", "#e3f0e2", "#f7e3b0"], hill: "#6e8a6a", hillFar: "#a3bda0",
    water: ["#6fb8c9", "#33809c", "#1d5a74"], accent: "#e86a4e", tree: "#4a6e52",
    spots: [
      { name: "Tide Pool", depth: "Shallow", hint: "Mullet sip the surface film", cover: 0.3 },
      { name: "Breakwater", depth: "Medium", hint: "Sea bass hunt the foam line", cover: 0.75 },
      { name: "Estuary Mouth", depth: "Deep", hint: "Everything passes through here", cover: 0.45 },
      { name: "Oyster Beds", depth: "Medium", hint: "Bream pick between the shells", cover: 0.8 },
    ],
    legendaryHint: "A bass with a scar like a lightning bolt owns the breakwater.",
  },
  {
    id: "coral", name: "Coral Shallows", level: 10, cost: 3200,
    tagline: "Bright reef, fast biters, and colours that should not exist.",
    sky: ["#7fd4e8", "#d8f4e8", "#fdf0c0"], hill: "#5a9e8a", hillFar: "#93c9b0",
    water: ["#5fd0c9", "#249e9e", "#146e7d"], accent: "#ff7d5e", tree: "#2e7d63",
    spots: [
      { name: "Coral Head", depth: "Medium", hint: "Grouper guard their doorways", cover: 0.9 },
      { name: "Sand Flat", depth: "Shallow", hint: "Bonefish ghosts drift past", cover: 0.2 },
      { name: "Reef Drop", depth: "Deep", hint: "Trevally patrol the blue edge", cover: 0.5 },
      { name: "Turtle Grass", depth: "Shallow", hint: "Snappers weave the green", cover: 0.65 },
    ],
    legendaryHint: "The reef king is turquoise, ancient, and utterly unimpressed by you.",
  },
];

/* Species rows: [name, rarity, minKg, maxKg, baseCoins, strength, stamina,
   bodyColour, finColour, flavour]. Eight per water, in WATERS order. */
const SPECIES = [
  // Willow Pond
  ["Bluegill Sunfish","common",0.08,0.5,6,1.5,20,"#5e8fc9","#e8a13c","A coin-bright panfish with a temper far bigger than itself."],
  ["Golden Rudd","common",0.1,0.7,8,1.8,22,"#d9b84a","#b84a2e","Scales like poured sunlight when it turns in the shallows."],
  ["Pond Perch","common",0.12,0.9,10,2.2,26,"#7da34a","#e86a2e","Striped, spiny, and first to every bait."],
  ["Mirror Carp","uncommon",0.8,4.5,34,4.2,55,"#c9a86a","#8a6d3f","Big scattered scales, like a knight's dropped shield."],
  ["Largemouth Bass","uncommon",0.5,3.2,40,4.8,48,"#5a7d4a","#33512e","It ate the lure, the shadow, and nearly the dock."],
  ["Tench","rare",0.6,2.8,85,4.5,70,"#4a6e3f","#7da34a","Velvet-green and patient; the doctor fish of old ponds."],
  ["Koi Ghost","epic",1.2,5.5,260,5.5,85,"#f2ead8","#e86a2e","A white shadow someone released long ago. It remembers."],
  ["Old Kingfisher","legendary",2.5,7.0,900,7.5,130,"#e8b83c","#2e6f9e","The pond's grandfather. Gold coat, blue crown, no fear."],
  // Heron River
  ["River Dace","common",0.05,0.35,7,1.6,18,"#b8c9c2","#7d9e8a","Quick silver in the riffle lane."],
  ["Grayling","common",0.2,1.0,14,2.6,30,"#8a9ec9","#c95e8a","A sail for a dorsal fin, iridescent in cold water."],
  ["Brown Trout","uncommon",0.3,2.4,38,4.0,45,"#a87d4a","#5e3f1f","Buttered flanks, red spots, river royalty."],
  ["Rainbow Trout","uncommon",0.3,2.8,44,4.4,48,"#9ec9b8","#e86a8a","A stripe of sunset along each side."],
  ["Barbel","rare",0.8,4.0,95,5.2,75,"#b89a6a","#7d5e2e","Whiskered muscle built for holding in fast water."],
  ["Chub","rare",0.5,2.6,80,4.6,60,"#8a9e7d","#d96f4e","Wary, wide-mouthed, and smarter than it looks."],
  ["Atlantic Salmon","epic",1.5,6.5,340,6.8,100,"#c9d4d9","#5e7d8a","It crossed an ocean to argue with your drag."],
  ["Millrace Red","legendary",3.0,8.5,1150,8.2,145,"#c94a3c","#7d2418","Red-sided and older than the mill wheel it haunts."],
  // Mirror Lake
  ["Roach","common",0.08,0.6,7,1.7,20,"#c2cdd4","#c94a3c","Red fins, silver sides, endless optimism."],
  ["Lake Perch","common",0.15,1.1,13,2.5,30,"#6e9e4a","#e86a2e","The school bully of the sunken jetty."],
  ["Whitefish","uncommon",0.4,1.8,42,3.6,42,"#d9e4e8","#8aa8b8","Rises at golden hour like a slow silver moon."],
  ["Bream","uncommon",0.6,3.0,40,3.4,58,"#b8a87d","#7d6e45","A bronze dinner plate with opinions."],
  ["Zander","rare",0.8,4.2,110,5.4,72,"#9eb8a8","#4a6e5e","Glass eyes for hunting the dusk stones."],
  ["Northern Pike","rare",1.0,6.0,130,6.2,80,"#5e7d4a","#d9e8b8","A green torpedo full of teeth and patience."],
  ["Lake Char","epic",1.2,5.0,320,6.0,95,"#7d8a9e","#e8a13c","From the cold deep, speckled like snowfall."],
  ["The Mirrorback","legendary",4.0,11.0,1400,8.8,160,"#a8c9d4","#e8c15a","When the lake is glass, it turns beneath the reflection."],
  // Reed Marsh
  ["Marsh Bream","common",0.2,1.2,11,2.0,30,"#a89e6e","#6e6245","Mud-sweet and unbothered by fog."],
  ["Crucian Carp","common",0.15,0.9,10,2.3,34,"#c9a84a","#8a6d2e","The marsh's round, golden survivor."],
  ["European Eel","uncommon",0.3,1.6,48,4.2,66,"#4a5548","#2e382e","A ribbon of muscle that travels to an unknown sea."],
  ["Snakehead","uncommon",0.5,2.8,55,5.0,52,"#6e5e45","#3f3423","It breathes air and strikes like a dropped hammer."],
  ["Wels Catfish","rare",1.5,9.0,160,6.6,105,"#5e6e6a","#39463f","Whiskers first, then the rest of the evening."],
  ["Bowfin","rare",0.6,3.4,105,5.6,68,"#7d8a5e","#2e4a3f","A living fossil with a spot like a false eye."],
  ["Albino Sturgeon","epic",2.0,8.0,430,7.0,120,"#e8e0cc","#b8a888","Armoured, ancient, and pale as marsh fog."],
  ["Bellringer","legendary",5.0,14.0,1750,9.2,180,"#f0ead8","#8a7d5e","The white catfish. The marsh bell tolls when it feeds."],
  // Saltmarsh Coast
  ["Grey Mullet","common",0.2,1.4,13,2.8,36,"#a8b8bc","#6e8288","Sips the surface film like a polite ghost."],
  ["Sand Smelt","common",0.05,0.3,6,1.4,16,"#d9e4d9","#9eb8a8","A flicker of glass over the tide pool."],
  ["Sea Bass","uncommon",0.5,3.6,62,5.2,58,"#9eb4bc","#5e7d88","Silver hunter of the foam line."],
  ["Gilthead Bream","uncommon",0.4,2.6,58,4.4,55,"#c9b88a","#8a7d4a","A gold band between the eyes, like a crown."],
  ["Red Mullet","rare",0.2,1.0,95,3.8,44,"#d97d5e","#a84a2e","Barbels tasting the sand for buried treasure."],
  ["Conger Eel","rare",1.0,6.0,150,6.4,92,"#6e6a5e","#45423a","It lives in the breakwater and pays no rent."],
  ["Bluefin Tuna","epic",3.0,12.0,520,8.6,130,"#3c5e8a","#d9e4ec","A torpedo with a heartbeat you can hear."],
  ["Lightning Scar","legendary",4.5,13.0,2100,9.5,190,"#b8ccd4","#e8c15a","The breakwater bass with lightning down its flank."],
  // Coral Shallows
  ["Clownfish","common",0.03,0.12,16,1.2,14,"#e87d2e","#ffffff","Tiny, brave, and dressed for a parade."],
  ["Blue Tang","common",0.1,0.5,20,2.0,24,"#2e6fd9","#e8c15a","A drop of deep water with a yellow tail."],
  ["Parrotfish","uncommon",0.3,1.8,66,3.6,46,"#3fb8a8","#e86a8a","It crunches coral and dreams in rainbows."],
  ["Snapper","uncommon",0.4,2.6,70,4.6,54,"#d95e5e","#a83c3c","Red as a warning flag over the turtle grass."],
  ["Bonefish","rare",0.5,3.0,140,6.0,62,"#d9e8e4","#9eb8b0","The grey ghost of the sand flat. Blink and it's gone."],
  ["Grouper","rare",0.8,5.0,175,5.8,88,"#8a6e4a","#5e4630","A boulder with a mouth, guarding its doorway."],
  ["Giant Trevally","epic",2.0,9.0,560,8.8,125,"#7d94a8","#4a6274","It hunts like weather arriving."],
  ["Reef King","legendary",5.0,15.0,2600,9.8,210,"#2ec9b8","#e8c15a","Turquoise, ancient, utterly unimpressed by you."],
];

/* Gear: each tier strictly better. price 0 = starter owned. */
const GEAR = {
  rods: [
    { name: "Bamboo Pole", price: 0, power: 1.0, sweet: 30, desc: "Grandfather's pole. Honest, bendy." },
    { name: "Willow Rod", price: 90, power: 1.12, sweet: 34, desc: "Wider sweet band, kinder tip." },
    { name: "Graphite Rod", price: 260, power: 1.25, sweet: 38, desc: "Casts farther, forgives more." },
    { name: "Tournament Rod", price: 640, power: 1.4, sweet: 43, desc: "Built for the 02:00 blind round." },
    { name: "Carbon Master", price: 1500, power: 1.58, sweet: 48, desc: "Feather-light, steel-hearted." },
    { name: "Atlas Rod", price: 3400, power: 1.8, sweet: 54, desc: "Inked with every water you've mastered." },
  ],
  reels: [
    { name: "Wooden Spool", price: 0, speed: 1.0, drag: 1.0, desc: "It clicks. That is its whole feature list." },
    { name: "Brass Reel", price: 80, speed: 1.18, drag: 0.92, desc: "Smoother drag, faster retrieve." },
    { name: "Sealed Reel", price: 240, speed: 1.38, drag: 0.85, desc: "Salt, sand and marsh-proof." },
    { name: "Precision Reel", price: 590, speed: 1.6, drag: 0.78, desc: "Drag like poured honey." },
    { name: "Grand Reel", price: 1400, speed: 1.85, drag: 0.7, desc: "Winches legends. Politely." },
    { name: "Tide Reel", price: 3200, speed: 2.15, drag: 0.62, desc: "The tide itself seems to help." },
  ],
  lines: [
    { name: "Cotton Line", price: 0, strength: 1.0, shy: 1.0, desc: "Breaks if you look at it sternly." },
    { name: "Nylon Line", price: 60, strength: 1.25, shy: 0.95, desc: "Stretchy and forgiving." },
    { name: "Fluorocarbon", price: 200, strength: 1.5, shy: 0.8, desc: "Nearly invisible to shy fish." },
    { name: "Braided Line", price: 520, strength: 1.85, shy: 0.9, desc: "Thin, strong, sings in the wind." },
    { name: "Atlas Silk", price: 1300, strength: 2.3, shy: 0.7, desc: "Spun from atlas thread. Probably." },
  ],
  creels: [
    { name: "Wicker Creel", price: 0, slots: 6, bonus: 0, desc: "Holds six fish and one sandwich." },
    { name: "Canvas Creel", price: 150, slots: 10, bonus: 0.05, desc: "Ten slots, fresher fish, +5% sale." },
    { name: "Cold Box", price: 480, slots: 16, bonus: 0.12, desc: "Sixteen slots, +12% sale price." },
    { name: "Atlas Vault", price: 1200, slots: 24, bonus: 0.2, desc: "Twenty-four slots, +20% sale price." },
  ],
};

/* Lures are consumable-ish: bought in packs, one equipped, small chance to lose on a break. */
const LURES = [
  { name: "Earthworm", price: 0, pack: 999, bite: 1.0, rare: 1.0, desc: "The eternal classic. Free forever." },
  { name: "Sweetcorn", price: 25, pack: 10, bite: 1.15, rare: 1.0, desc: "Carp cannot resist a golden kernel." },
  { name: "Live Minnow", price: 60, pack: 8, bite: 1.1, rare: 1.25, desc: "Predators notice. So do pike." },
  { name: "Soft Plastic", price: 90, pack: 8, bite: 1.2, rare: 1.15, desc: "Wiggles like it means it." },
  { name: "Silver Spoon", price: 140, pack: 6, bite: 1.15, rare: 1.4, desc: "Flashes like a fleeing baitfish." },
  { name: "Dry Fly", price: 160, pack: 6, bite: 1.25, rare: 1.3, desc: "For rising trout and grayling." },
  { name: "Glow Lure", price: 220, pack: 5, bite: 1.1, rare: 1.7, desc: "Charges in daylight, hunts at night." },
  { name: "Golden Spoon", price: 420, pack: 4, bite: 1.2, rare: 2.1, desc: "Legends have opinions about gold." },
];

/* Quest templates: kind drives progress tracking in game.js. */
const QUEST_TEMPLATES = [
  { id: "catch5", name: "Morning Basket", desc: "Land 5 fish, any kind.", kind: "catch", need: 5, coins: 60, xp: 40 },
  { id: "catch12", name: "Full Creel Day", desc: "Land 12 fish, any kind.", kind: "catch", need: 12, coins: 150, xp: 90 },
  { id: "rare2", name: "Rare Company", desc: "Land 2 rare-or-better fish.", kind: "rare", need: 2, coins: 180, xp: 110 },
  { id: "epic1", name: "Epic Tale", desc: "Land 1 epic-or-better fish.", kind: "epic", need: 1, coins: 320, xp: 200 },
  { id: "trophy2", name: "Trophy Shelf", desc: "Land 2 trophy-size fish.", kind: "trophy", need: 2, coins: 200, xp: 120 },
  { id: "release4", name: "Catch & Release", desc: "Release 4 fish unharmed.", kind: "release", need: 4, coins: 90, xp: 130 },
  { id: "perfect3", name: "Perfect Casts", desc: "Make 3 perfect casts.", kind: "perfectCast", need: 3, coins: 110, xp: 80 },
  { id: "new3", name: "Atlas Pages", desc: "Ink 3 new species into the album.", kind: "newSpecies", need: 3, coins: 220, xp: 150 },
  { id: "coins400", name: "Market Day", desc: "Earn 400 coins from selling fish.", kind: "sellCoins", need: 400, coins: 160, xp: 90 },
  { id: "heavy3", name: "Heavy Lifting", desc: "Land a fish of 3 kg or more.", kind: "heavy", need: 1, coins: 170, xp: 110 },
  { id: "night3", name: "Night Watch", desc: "Land 3 fish at night.", kind: "night", need: 3, coins: 190, xp: 130 },
  { id: "rain3", name: "Rainy Day Fund", desc: "Land 3 fish in the rain.", kind: "rain", need: 3, coins: 190, xp: 130 },
];

const ACHIEVEMENTS = [
  ["First Cast", "Make your first cast."],
  ["First Catch", "Land your first fish."],
  ["Album Keeper", "Ink 12 species into the album."],
  ["Half the Atlas", "Ink 24 species into the album."],
  ["Atlas Restored", "Ink all 48 species."],
  ["Legend Hunter", "Land any legendary fish."],
  ["Golden Touch", "Land a golden morph."],
  ["Record Breaker", "Beat a personal best by 50%."],
  ["No-Break Streak", "Land 10 fish without a line break."],
  ["Tournament Champ", "Win a timed tournament."],
  ["Daily Devotee", "Complete a daily challenge."],
  ["Rich Angler", "Hold 5,000 coins at once."],
];

const RIVAL_NAMES = ["Old Marta", "Finn the Quiet", "Captain Rue", "Little Bao", "The Heron (probably)"];
