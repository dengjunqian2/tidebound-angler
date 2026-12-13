"use strict";
/* Tidebound Angler — game state, fishing simulation, economy, screens.
   Loop: pick water/spot -> charge cast -> wait for the bite -> strike ->
   reel fight (tension sweet band, jumps, stamina) -> catch card ->
   sell / keep / release -> coins, XP, gear, new waters. */

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "tidebound-angler-save-v1";
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
let rngState = (parseInt(params.get("seed") || "7", 10) || 7) >>> 0;
function rand() { // mulberry32, seeded for deterministic shot staging
  rngState = (rngState + 0x6D2B79F5) >>> 0;
  let z = rngState;
  z = Math.imul(z ^ (z >>> 15), z | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
}
const rr = (lo, hi) => lo + rand() * (hi - lo);
const ri = (lo, hi) => Math.floor(rr(lo, hi + 1));
const fmt = (n) => Math.round(n).toLocaleString("en-US");

function freshState() {
  return {
    coins: 60, xp: 0, level: 1,
    waterIdx: 0, spotIdx: 0, timeIdx: 0, weather: "Clear",
    unlocked: [true, false, false, false, false, false],
    gearOwned: { rods: [true], reels: [true], lines: [true], creels: [true] },
    gearEq: { rods: 0, reels: 0, lines: 0, creels: 0 },
    lureCounts: LURES.map((l) => l.pack), lureEq: 0,
    album: {}, creel: [],
    quests: [], achievements: [],
    stats: { casts: 0, landed: 0, lost: 0, breaks: 0, released: 0, coinsEarned: 0,
             bestKg: 0, bestName: "—", perfectCasts: 0, noBreakStreak: 0, golden: 0 },
    day: { catches: 0, coins: 0, released: 0, sold: 0, bestKg: 0, bestName: "—", casts: 0 },
    daily: null, sound: true, castsSinceTime: 0,
  };
}
let S = freshState();

function save() {
  if (SHOT) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* private mode */ }
}
function load() {
  if (SHOT) return;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) { const parsed = JSON.parse(raw); if (parsed && parsed.stats) S = Object.assign(freshState(), parsed); }
  } catch (e) { /* corrupted save: start fresh */ }
}

/* ---------- derived gear / progression ---------- */
const rod = () => GEAR.rods[S.gearEq.rods];
const reel = () => GEAR.reels[S.gearEq.reels];
const lineGear = () => GEAR.lines[S.gearEq.lines];
const creelGear = () => GEAR.creels[S.gearEq.creels];
const lure = () => LURES[S.lureEq];
const water = () => WATERS[S.waterIdx];
const spot = () => water().spots[S.spotIdx];
const albumCount = () => Object.keys(S.album).length;
const xpForLevel = (lv) => 90 + (lv - 1) * 70;

function gainXp(amount) {
  S.xp += Math.round(amount);
  let leveled = false;
  while (S.xp >= xpForLevel(S.level)) { S.xp -= xpForLevel(S.level); S.level++; leveled = true; }
  if (leveled) {
    banner("Level " + S.level + "!", 2200);
    AudioSys.levelUp();
    toast("New waters and gear may be within reach — check Waters & Shop.");
  }
  return leveled;
}
function gainCoins(amount) {
  S.coins += Math.round(amount);
  if (S.coins >= 5000) unlockAchievement("Rich Angler");
}
function unlockAchievement(name) {
  if (!S.achievements.includes(name)) {
    S.achievements.push(name);
    toast("Achievement: " + name);
  }
}

/* ---------- quests ---------- */
function ensureQuests() {
  const activeIds = S.quests.map((q) => q.id);
  while (S.quests.length < 3) {
    const pool = QUEST_TEMPLATES.filter((q) => !activeIds.includes(q.id));
    const pick = pool[Math.floor(rand() * pool.length)];
    S.quests.push({ id: pick.id, prog: 0, claimed: false });
    activeIds.push(pick.id);
  }
}
function questEvent(kind, amount) {
  ensureQuests();
  for (const q of S.quests) {
    const tpl = QUEST_TEMPLATES.find((t) => t.id === q.id);
    if (tpl && tpl.kind === kind && !q.claimed) {
      const before = q.prog;
      q.prog = Math.min(tpl.need, q.prog + (amount || 1));
      if (before < tpl.need && q.prog >= tpl.need) {
        toast("Quest complete: " + tpl.name + " — claim it on the board!");
        AudioSys.questDone();
      }
    }
  }
}

/* ---------- daily challenge & tournament ---------- */
function todayKey() {
  const d = new Date();
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}
function ensureDaily() {
  if (!S.daily || S.daily.date !== todayKey()) {
    let seed = 0; const key = todayKey();
    for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) >>> 0;
    const unlockedSpecies = [];
    WATERS.forEach((w, wi) => { if (S.unlocked[wi]) for (let i = 0; i < 8; i++) unlockedSpecies.push(wi * 8 + i); });
    const sp = unlockedSpecies[seed % unlockedSpecies.length];
    S.daily = { date: key, sp, prog: 0, need: 2, done: false };
  }
  return S.daily;
}

/* ---------- runtime (not saved) ---------- */
const R = {
  screen: "title",        // title | fishing
  panel: null,            // waters | album | shop | quests | log | help | pause | card | results
  shopTab: "rods",
  phase: "idle",          // idle | charge | castAnim | wait | bite | fight | card
  t: 0, frozen: false,
  aimX: 860, holding: false,
  power: 0, powerDir: 1,
  castT: 0, castFrom: null, castTo: null, castGrade: "good", landingX: 860,
  bobber: { x: 860, y: WATER_Y + 64, visible: false, dip: 0 },
  biteTimer: 0, nibbleTimer: 0, biteWindow: 0, shadows: [],
  fight: null, pendingCatch: null,
  particles: [], bannerUntil: 0, toastUntil: 0,
  tournament: null, paused: false,
  reelClickT: 0, creakT: 0,
};

function banner(text, ms, alarm) {
  const b = $("banner");
  b.textContent = text;
  b.className = alarm ? "alarm" : "";
  R.bannerUntil = performance.now() + (ms || 1600);
}
function toast(text, ms) {
  const el = $("toast");
  el.textContent = text;
  el.classList.remove("hidden");
  R.toastUntil = performance.now() + (ms || 3400);
}
function burst(x, y, n, colour, speed) {
  for (let i = 0; i < n; i++) {
    const a = rr(-Math.PI * 0.85, -Math.PI * 0.15);
    const v = rr(0.35, 1) * (speed || 190);
    R.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: rr(1.6, 4.2), life: rr(0.45, 0.95), maxLife: 0.95, colour,
    });
  }
}

/* ---------- species selection ---------- */
function pickSpecies() {
  const base = S.waterIdx * 8;
  let total = 0;
  const weights = [];
  for (let i = 0; i < 8; i++) {
    const sp = SPECIES[base + i];
    let w = RARITY[sp[1]].weight;
    if (sp[1] === "rare" || sp[1] === "epic" || sp[1] === "legendary") {
      w *= lure().rare;
      if (R.castGrade === "perfect") w *= 2.2;
      else if (R.castGrade === "good") w *= 1.35;
      if (S.weather === "Rain") w *= 1.45;
      if (S.timeIdx === 0 || S.timeIdx === 4) w *= 1.5;      // golden hour
      if (S.timeIdx === 5) w *= sp[1] === "legendary" ? 2.4 : 1.6;
      w *= 0.75 + spot().cover * 0.7;
    }
    if (sp[1] === "common") w *= 1.15 - spot().cover * 0.25;
    weights.push(w); total += w;
  }
  let roll = rand() * total;
  for (let i = 0; i < 8; i++) { roll -= weights[i]; if (roll <= 0) return base + i; }
  return base;
}

function rollCatch(spIdx) {
  const sp = SPECIES[spIdx];
  const frac = Math.pow(rand(), 1.55);
  const kg = sp[2] + (sp[3] - sp[2]) * frac;
  const grade = frac < 0.25 ? "Small" : frac < 0.55 ? "Normal" : frac < 0.8 ? "Large" : frac < 0.93 ? "Trophy" : "Record-size";
  const gradeMult = { Small: 0.7, Normal: 1, Large: 1.45, Trophy: 2.1, "Record-size": 3 }[grade];
  const golden = rand() < 0.008;
  let value = sp[4] * (0.55 + (kg / sp[3]) * 1.7) * gradeMult;
  if (golden) value *= 10;
  const xp = RARITY[sp[1]].xp * gradeMult * (golden ? 3 : 1);
  return { sp: spIdx, kg, grade, golden, value: Math.round(value), xp: Math.round(xp) };
}

/* ---------- fishing phases ---------- */
function startCharge() {
  if (R.phase !== "idle" || R.panel) return;
  R.phase = "charge";
  R.power = 0; R.powerDir = 1;
  AudioSys.unlock();
}
function releaseCast() {
  if (R.phase !== "charge") return;
  const targetPower = clamp(((R.aimX - 480) / 680) * 100 / rod().power, 4, 100);
  const err = Math.abs(R.power - targetPower);
  R.castGrade = err <= 5 ? "perfect" : err <= 14 ? "good" : "off";
  R.landingX = clamp(480 + (R.power / 100) * 680 * rod().power, 500, 1175);
  R.phase = "castAnim";
  R.castT = 0;
  R.castFrom = { x: 430, y: 300 };
  R.castTo = { x: R.landingX, y: WATER_Y + 64 };
  S.stats.casts++; S.day.casts++;
  if (S.stats.casts === 1) unlockAchievement("First Cast");
  if (R.castGrade === "perfect") {
    S.stats.perfectCasts++;
    questEvent("perfectCast");
    banner("Perfect cast!", 1500);
  }
  AudioSys.castWhoosh();
  save();
}
function landBobber() {
  R.phase = "wait";
  R.bobber = { x: R.landingX, y: WATER_Y + 64, visible: true, dip: 0 };
  const biteBase = rr(2.6, 6.5) / lure().bite;
  const weatherMult = S.weather === "Rain" ? 0.75 : S.weather === "Fog" ? 0.9 : S.weather === "Wind" ? 1.15 : 1;
  R.biteTimer = biteBase * weatherMult * (R.castGrade === "perfect" ? 0.65 : 1);
  R.nibbleTimer = rr(0.8, 1.6);
  R.shadows = [];
  const n = ri(2, 4);
  for (let i = 0; i < n; i++) {
    R.shadows.push({
      sp: S.waterIdx * 8 + ri(0, 7), len: rr(56, 118), phase: rr(0, 6.28),
      orbit: rr(46, 130), speed: rr(0.25, 0.55) * (rand() < 0.5 ? 1 : -1), x: 0, y: 0, dir: 1,
    });
  }
  burst(R.landingX, WATER_Y + 64, 16, "rgba(230,248,255,0.95)", 150);
  AudioSys.plop();
}
function triggerBite() {
  R.phase = "bite";
  R.biteWindow = 0.9;
  R.bobber.dip = 17;
  banner("STRIKE!", 850, true);
  burst(R.bobber.x, WATER_Y + 60, 22, "rgba(230,248,255,0.95)", 210);
  AudioSys.bite();
}
function strike() {
  if (R.phase === "wait") {
    // struck at a nibble: scare the fish, keep the bait
    banner("Too soon!", 1100);
    R.bobber.visible = false;
    R.phase = "idle";
    R.shadows = [];
    AudioSys.escape();
    return;
  }
  if (R.phase !== "bite") return;
  const hookGrade = R.biteWindow > 0.62 ? "perfect" : R.biteWindow > 0.3 ? "good" : "late";
  const spIdx = pickSpecies();
  const sp = SPECIES[spIdx];
  const caught = rollCatch(spIdx);
  const dist = clamp(6 + (R.landingX - 480) / 680 * 22, 7, 30);
  R.fight = {
    sp: spIdx, caught, dist, tension: 38,
    stamina: sp[6] * (0.75 + (caught.kg / sp[3]) * 0.6) * (hookGrade === "perfect" ? 0.82 : 1),
    staminaMax: sp[6] * (0.75 + (caught.kg / sp[3]) * 0.6),
    surgeT: rr(0.6, 1.6), surging: false, jumpT: rr(3.2, 6), jumping: 0, jumpWarn: 0,
    shakeT: rr(2.5, 5), breakT: 0, timer: 80, x: R.landingX, y: WATER_Y + 78,
    dir: -1, hookGrade,
  };
  R.phase = "fight";
  R.bobber.visible = false;
  if (hookGrade === "perfect") banner("Perfect hookset!", 1300);
  else banner(sp[0] + " on!", 1300);
  burst(R.landingX, WATER_Y + 62, 30, "rgba(230,248,255,0.95)", 260);
  AudioSys.strike(); AudioSys.splash(false);
}
function endFight(result) {
  const f = R.fight;
  R.fight = null;
  R.shadows = [];
  if (result === "landed") {
    landCatch(f.caught);
  } else {
    R.phase = "idle";
    S.stats.lost++;
    S.stats.noBreakStreak = 0;
    if (result === "break") {
      S.stats.breaks++;
      banner("Line snapped!", 1800, true);
      AudioSys.lineBreak();
      if (S.lureEq > 0 && S.lureCounts[S.lureEq] > 0 && rand() < 0.5) {
        S.lureCounts[S.lureEq]--;
        toast("You lost a " + lure().name + " (" + S.lureCounts[S.lureEq] + " left).");
        if (S.lureCounts[S.lureEq] <= 0) { S.lureEq = 0; toast("Out of lures — back to Earthworm."); }
      }
    } else {
      banner("It slipped the hook…", 1800, true);
      AudioSys.escape();
    }
    advanceClock();
    save();
  }
  updateHud();
}
function landCatch(caught) {
  const sp = SPECIES[caught.sp];
  const isNew = !S.album[caught.sp];
  const prevBest = isNew ? 0 : S.album[caught.sp].best;
  if (isNew) S.album[caught.sp] = { count: 0, best: 0 };
  S.album[caught.sp].count++;
  S.album[caught.sp].best = Math.max(S.album[caught.sp].best, caught.kg);
  caught.isNew = isNew;
  caught.isRecord = !isNew && caught.kg > prevBest;
  S.stats.landed++; S.day.catches++;
  S.stats.noBreakStreak++;
  if (S.stats.landed === 1) unlockAchievement("First Catch");
  if (albumCount() >= 12) unlockAchievement("Album Keeper");
  if (albumCount() >= 24) unlockAchievement("Half the Atlas");
  if (albumCount() >= 48) unlockAchievement("Atlas Restored");
  if (sp[1] === "legendary") unlockAchievement("Legend Hunter");
  if (caught.golden) { S.stats.golden++; unlockAchievement("Golden Touch"); }
  if (caught.isRecord && prevBest > 0 && caught.kg > prevBest * 1.5) unlockAchievement("Record Breaker");
  if (S.stats.noBreakStreak >= 10) unlockAchievement("No-Break Streak");
  if (caught.kg > S.stats.bestKg) { S.stats.bestKg = caught.kg; S.stats.bestName = sp[0]; }
  if (caught.kg > S.day.bestKg) { S.day.bestKg = caught.kg; S.day.bestName = sp[0]; }
  questEvent("catch");
  if (sp[1] === "rare" || sp[1] === "epic" || sp[1] === "legendary") questEvent("rare");
  if (sp[1] === "epic" || sp[1] === "legendary") questEvent("epic");
  if (caught.grade === "Trophy" || caught.grade === "Record-size") questEvent("trophy");
  if (isNew) questEvent("newSpecies");
  if (caught.kg >= 3) questEvent("heavy");
  if (S.timeIdx === 5) questEvent("night");
  if (S.weather === "Rain") questEvent("rain");
  const daily = ensureDaily();
  if (!daily.done && caught.sp === daily.sp) {
    daily.prog++;
    if (daily.prog >= daily.need) {
      daily.done = true;
      gainCoins(300); gainXp(120);
      unlockAchievement("Daily Devotee");
      toast("Daily challenge complete! +300 coins, +120 XP.");
    } else toast("Daily target: " + daily.prog + "/" + daily.need + " " + sp[0] + ".");
  }
  if (R.tournament) R.tournament.score += caught.value;
  R.pendingCatch = caught;
  R.phase = "card";
  burst(640, 300, sp[1] === "legendary" ? 90 : 42, sp[1] === "legendary" ? "rgba(255,217,104,0.98)" : "rgba(190,240,220,0.95)", 300);
  AudioSys.splash(true);
  AudioSys.fanfare(sp[1] === "legendary" || sp[1] === "epic");
  showCatchCard(caught);
  save();
}
function resolveCatch(choice) {
  const c = R.pendingCatch;
  if (!c) return;
  const sp = SPECIES[c.sp];
  if (choice === "sell") {
    const coins = Math.round(c.value * (1 + creelGear().bonus));
    gainCoins(coins);
    S.stats.coinsEarned += coins; S.day.coins += coins; S.day.sold++;
    questEvent("sellCoins", coins);
    gainXp(c.xp);
    toast("Sold " + sp[0] + " for " + fmt(coins) + " coins. (+" + c.xp + " XP)");
    AudioSys.coin();
  } else if (choice === "keep") {
    if (S.creel.length >= creelGear().slots) { toast("Creel is full — sell something first."); return; }
    S.creel.push({ sp: c.sp, kg: c.kg, value: c.value, golden: c.golden });
    gainXp(c.xp);
    toast("Kept in creel (" + S.creel.length + "/" + creelGear().slots + "). +" + c.xp + " XP");
  } else if (choice === "release") {
    const bonusXp = Math.round(c.xp * 1.6);
    S.stats.released++; S.day.released++;
    questEvent("release");
    gainXp(bonusXp);
    toast("Released with thanks. +" + bonusXp + " XP (catch-and-release bonus)");
  }
  R.pendingCatch = null;
  R.phase = "idle";
  closePanel();
  advanceClock();
  save();
  updateHud();
  checkTournamentEnd();
}
function advanceClock() {
  S.castsSinceTime++;
  if (S.castsSinceTime >= 3) {
    S.castsSinceTime = 0;
    S.timeIdx = (S.timeIdx + 1) % TIMES.length;
    if (S.timeIdx === 0) { // new day: reset day log, fresh daily
      S.day = { catches: 0, coins: 0, released: 0, sold: 0, bestKg: 0, bestName: "—", casts: 0 };
      ensureDaily();
      toast("A new dawn. The day log is fresh; yesterday is in the album.");
    }
    if (rand() < 0.45) {
      S.weather = WEATHERS[Math.floor(rand() * WEATHERS.length)];
      toast("Weather turning: " + S.weather + " over " + water().name + ".");
    }
  }
}

/* ---------- fight simulation ---------- */
function updateFight(dt) {
  const f = R.fight;
  const sp = SPECIES[f.sp];
  const strength = sp[5] * (0.7 + (f.caught.kg / sp[3]) * 0.55);
  f.timer -= dt;
  // surge cycle: fish runs, then rests
  f.surgeT -= dt;
  if (f.surgeT <= 0) {
    f.surging = !f.surging;
    f.surgeT = f.surging ? rr(0.9, 2.1) : rr(1.1, 2.6);
    if (f.surging && rand() < 0.4) burst(f.x, WATER_Y + 58, 10, "rgba(230,248,255,0.9)", 170);
  }
  // jumps: telegraphed, demand a release
  if (f.jumpWarn > 0) {
    f.jumpWarn -= dt;
    if (f.jumpWarn <= 0) { f.jumping = 0.85; AudioSys.splash(false); }
  } else if (f.jumping > 0) {
    f.jumping -= dt;
    if (R.holding) f.tension += (30 / lineGear().strength) * dt * 2.2;
    if (f.jumping <= 0) burst(f.x, WATER_Y + 60, 26, "rgba(230,248,255,0.95)", 240);
  } else {
    f.jumpT -= dt;
    if (f.jumpT <= 0 && strength > 3.4) {
      f.jumpWarn = 0.85;
      f.jumpT = rr(3.6, 7) * (7 / Math.max(3, strength));
      banner("GIVE LINE!", 800, true);
    }
  }
  // head-shakes spike tension
  f.shakeT -= dt;
  if (f.shakeT <= 0) {
    f.shakeT = rr(2.6, 5.2);
    if (R.holding) f.tension += 7 * (strength / 6) / lineGear().strength;
    burst(f.x, WATER_Y + 56, 8, "rgba(230,248,255,0.85)", 140);
  }
  const sweetLo = 42, sweetHi = 42 + rod().sweet;
  if (R.holding) {
    const tired = f.stamina <= 0 ? 1.65 : 1;
    f.dist -= (2.1 * reel().speed * tired) * dt;
    f.tension += (15 + strength * 3.1) * reel().drag / lineGear().strength * dt;
    R.reelClickT -= dt;
    if (R.reelClickT <= 0) { R.reelClickT = 0.09; AudioSys.reelClick(); }
  } else {
    f.tension -= 36 * dt;
    if (f.surging) f.dist += (1.5 + strength * 0.42) * (f.stamina <= 0 ? 0.35 : 1) * dt;
    else f.dist += 0.25 * dt;
  }
  if (f.surging && R.holding) f.tension += strength * 2.4 * dt;
  f.tension = clamp(f.tension, 0, 112);
  // stamina drains in the sweet band
  if (f.tension >= sweetLo && f.tension <= sweetHi) f.stamina -= 10.5 * dt;
  else if (f.tension > sweetHi) f.stamina -= 4.5 * dt;
  else if (f.stamina > 0) f.stamina = Math.min(f.staminaMax, f.stamina + 2.6 * dt);
  f.stamina = Math.max(0, f.stamina);
  // break / escape / land
  if (f.tension >= 100) {
    f.breakT += dt;
    R.creakT -= dt;
    if (R.creakT <= 0) { R.creakT = 0.16; AudioSys.creak(1); }
    if (f.breakT > 0.55) { endFight("break"); return; }
  } else f.breakT = Math.max(0, f.breakT - dt * 1.6);
  if (f.tension > sweetHi && R.holding) {
    R.creakT -= dt;
    if (R.creakT <= 0) { R.creakT = 0.3; AudioSys.creak(f.tension / 100); }
  }
  if (f.dist > 34 || f.timer <= 0) { endFight("escape"); return; }
  if (f.dist <= 1.5) { endFight("landed"); return; }
  // screen position: distance maps to x, jumps arc above the surface
  f.x = clamp(430 + f.dist * 23, 470, 1180);
  const jumpArc = f.jumping > 0 ? Math.sin((0.85 - f.jumping) / 0.85 * Math.PI) * 120 : 0;
  f.y = WATER_Y + 74 - jumpArc + Math.sin(R.t * 3.1) * 5;
  f.dir = f.surging ? 1 : -1;
}

/* ---------- HUD & meters ---------- */
function updateHud() {
  $("hud-coins").textContent = "◉ " + fmt(S.coins);
  $("hud-level").textContent = "Lv " + S.level;
  $("hud-xpfill").style.width = clamp(S.xp / xpForLevel(S.level) * 100, 0, 100) + "%";
  $("hud-album").textContent = "▦ " + albumCount() + "/48";
  $("hud-creel").textContent = "Creel " + S.creel.length + "/" + creelGear().slots;
  $("hud-spot").textContent = water().name + " · " + spot().name;
  $("hud-clock").textContent = TIMES[S.timeIdx] + " · " + S.weather;
  $("btn-sound").textContent = S.sound ? "Sound On" : "Sound Off";
  const mode = $("hud-mode");
  if (R.tournament) {
    const left = Math.max(0, R.tournament.timeLeft);
    mode.textContent = "Tournament " + Math.floor(left / 60) + ":" + String(Math.floor(left % 60)).padStart(2, "0") +
      " · Score " + fmt(R.tournament.score);
    mode.classList.remove("hidden");
  } else mode.classList.add("hidden");
  $("hud").classList.toggle("hidden", R.screen === "title");
}

function setMeter(label, value, sweetLo, sweetHi, hint) {
  const m = $("meter");
  m.classList.remove("hidden");
  $("meter-label").textContent = label;
  const sweet = $("meter-sweet");
  sweet.style.left = sweetLo + "%";
  sweet.style.width = (sweetHi - sweetLo) + "%";
  $("meter-red").style.width = label === "TENSION" ? "12%" : "0%";
  $("meter-fill").style.width = clamp(value, 0, 100) + "%";
  $("meter-needle").style.left = "calc(" + clamp(value, 0, 100) + "% - 2px)";
  $("meter-hint").textContent = hint;
}
function hideMeter() { $("meter").classList.add("hidden"); }
function setPrompt(html) {
  const p = $("prompt");
  if (!html) { p.classList.add("hidden"); return; }
  p.innerHTML = html;
  p.classList.remove("hidden");
}

/* ---------- panels ---------- */
function openPanel(html) {
  $("overlay").innerHTML = '<div class="scrim">' + html + "</div>";
  const scrim = $("overlay").firstChild;
  scrim.addEventListener("mousedown", (e) => { if (e.target === scrim && R.panel !== "card" && R.panel !== "title") closePanel(); });
}
function closePanel() {
  R.panel = null;
  $("overlay").innerHTML = "";
  updateHud();
}
function panelHead(title, sub) {
  return '<div class="panel-head"><div><h2>' + title + '</h2>' +
    (sub ? '<div class="sub">' + sub + "</div>" : "") +
    '</div><button class="btn" data-act="close">Close ✕</button></div>';
}

function showTitle() {
  R.screen = "title"; R.panel = "title";
  const daily = ensureDaily();
  const dailySp = SPECIES[daily.sp];
  $("overlay").innerHTML =
    '<div class="scrim" style="background:rgba(10,20,28,0.18)"><div class="panel title-box">' +
    "<h1>Tidebound Angler</h1>" +
    '<div class="tagline">Restore the faded atlas of waters, one cast at a time.</div>' +
    '<div class="menu">' +
    '<button class="btn primary big" data-act="play">▶ &nbsp;Fish ' + water().name + "</button>" +
    '<button class="btn big" data-act="waters">Waters &amp; Spots</button>' +
    '<button class="btn big" data-act="album">Collection Album</button>' +
    '<button class="btn big" data-act="shop">Tackle Shop</button>' +
    '<button class="btn big" data-act="quests">Quest Board</button>' +
    '<button class="btn big" data-act="tournament">Timed Tournament (3 min)</button>' +
    '<button class="btn big" data-act="help">How to Play</button>' +
    "</div>" +
    '<div class="title-ribbon">Lv ' + S.level + " &nbsp;·&nbsp; ◉ " + fmt(S.coins) +
    " &nbsp;·&nbsp; Album " + albumCount() + "/48 species" +
    " &nbsp;·&nbsp; Daily: catch 2 × " + dailySp[0] + (daily.done ? " ✓ done" : " (" + daily.prog + "/2)") +
    "</div></div></div>";
  updateHud();
}
function startFishing() {
  R.screen = "fishing";
  closePanel();
  AudioSys.unlock();
  AudioSys.setWater(S.waterIdx / (WATERS.length - 1));
  updateHud();
}

function showWaters() {
  R.panel = "waters";
  let cards = "";
  WATERS.forEach((w, wi) => {
    const unlocked = S.unlocked[wi];
    const here = wi === S.waterIdx;
    const count = Object.keys(S.album).filter((k) => Math.floor(k / 8) === wi).length;
    cards += '<button class="water-card' + (unlocked ? "" : " locked") + '" data-act="water" data-i="' + wi + '">' +
      '<canvas width="340" height="150" data-thumb="' + wi + '"></canvas>' +
      '<div class="wc-body"><div class="wc-name">' + w.name + (here ? " · fishing here" : "") + "</div>" +
      '<div class="wc-meta">' + (unlocked
        ? "Album " + count + "/8 · " + w.tagline
        : "Locked — needs Lv " + w.level + " and ◉ " + fmt(w.cost) + ". " + w.tagline) +
      "</div></div></button>";
  });
  let spots = "";
  water().spots.forEach((s, si) => {
    spots += '<button class="spot-chip' + (si === S.spotIdx ? " sel" : "") + '" data-act="spot" data-i="' + si + '">' +
      s.name + "<small>" + s.depth + " · " + s.hint + "</small></button>";
  });
  openPanel('<div class="panel">' + panelHead("Waters of the Atlas",
    "Legendary hint — " + water().name + ": “" + water().legendaryHint + "”") +
    '<div class="water-grid">' + cards + "</div>" +
    "<h3>Spots at " + water().name + " (" + TIMES[S.timeIdx] + ", " + S.weather + ")</h3>" +
    '<div class="spot-row">' + spots + "</div>" +
    '<p class="sub" style="margin-top:8px">Golden hour (dawn &amp; dusk), rain and night raise rare-fish odds. ' +
    "Forecast: " + WEATHERS[(S.waterIdx + S.timeIdx + 2) % WEATHERS.length] + " likely later at " +
    WATERS[(S.waterIdx + 1) % WATERS.length].name + ".</p></div>");
  document.querySelectorAll("[data-thumb]").forEach((c) => {
    drawWaterThumb(c, WATERS[Number(c.dataset.thumb)], S.timeIdx);
  });
}

function albumGridHtml() {
  let cells = "";
  SPECIES.forEach((sp, i) => {
    const rec = S.album[i];
    cells += '<div class="album-cell' + (rec ? "" : " unknown") + '">' +
      '<span class="seal r-' + sp[1] + '">' + RARITY[sp[1]].seal + "</span>" +
      '<canvas width="120" height="62" data-fish="' + i + '"></canvas>' +
      '<div class="ac-name">' + (rec ? sp[0] : "???") + "</div>" +
      '<div class="ac-best">' + (rec ? "best " + rec.best.toFixed(2) + " kg · ×" + rec.count : WATERS[Math.floor(i / 8)].name) + "</div></div>";
  });
  return '<div class="album-grid">' + cells + "</div>";
}
function paintAlbumFish() {
  document.querySelectorAll("[data-fish]").forEach((c) => {
    const i = Number(c.dataset.fish);
    const ctx = c.getContext("2d");
    const rec = S.album[i];
    drawFish(ctx, 60, 33, 96, 1, SPECIES[i], 1.2, rec ? {} : { silhouette: true, alpha: 0.8 });
  });
}
function showAlbum() {
  R.panel = "album";
  openPanel('<div class="panel">' + panelHead("Collection Album",
    albumCount() + " of 48 species inked · seals: C common, U uncommon, R rare, E epic, L legendary") +
    albumGridHtml() +
    '<p class="sub" style="margin-top:8px">Today: ' + S.day.catches + " catches · ◉ " + fmt(S.day.coins) +
    " earned · best " + (S.day.bestKg ? S.day.bestName + " " + S.day.bestKg.toFixed(2) + " kg" : "—") +
    " · " + S.day.released + " released. Golden morphs are worth 10×.</p></div>");
  paintAlbumFish();
}

function gearDesc(cat, item) {
  if (cat === "rods") return item.desc + " Sweet band +" + item.sweet + ", cast ×" + item.power.toFixed(2) + ".";
  if (cat === "reels") return item.desc + " Retrieve ×" + item.speed.toFixed(2) + ", drag ×" + item.drag.toFixed(2) + ".";
  if (cat === "lines") return item.desc + " Strength ×" + item.strength.toFixed(2) + ".";
  return item.desc;
}
function showShop() {
  R.panel = "shop";
  const tabs = [["rods", "Rods"], ["reels", "Reels"], ["lines", "Line"], ["creels", "Creel"], ["lures", "Lures & Bait"]];
  let tabHtml = '<div class="tabs">';
  for (const [id, label] of tabs) {
    tabHtml += '<button data-act="tab" data-i="' + id + '"' + (R.shopTab === id ? ' class="sel"' : "") + ">" + label + "</button>";
  }
  tabHtml += "</div>";
  let items = "";
  if (R.shopTab === "lures") {
    LURES.forEach((l, i) => {
      const count = i === 0 ? "∞" : S.lureCounts[i];
      const eq = S.lureEq === i;
      items += '<div class="shop-item"><div class="grow"><div class="si-name">' + l.name +
        ' <span class="si-desc">×' + count + "</span>" + (eq ? ' <span class="equipped-tag">equipped</span>' : "") + "</div>" +
        '<div class="si-desc">' + l.desc + " Bite ×" + l.bite.toFixed(2) + ", rare ×" + l.rare.toFixed(2) + ".</div></div>" +
        (i === 0 ? "" : '<span class="si-price">◉ ' + l.price + " / " + l.pack + "</span>" +
          '<button class="btn" data-act="buyLure" data-i="' + i + '"' + (S.coins < l.price ? " disabled" : "") + ">Buy</button>") +
        '<button class="btn' + (eq ? "" : " primary") + '" data-act="equipLure" data-i="' + i + '"' +
        (eq || (i > 0 && S.lureCounts[i] <= 0) ? " disabled" : "") + ">" + (eq ? "Equipped" : "Equip") + "</button></div>";
    });
  } else {
    const cat = R.shopTab;
    GEAR[cat].forEach((item, i) => {
      const owned = !!S.gearOwned[cat][i];
      const eq = S.gearEq[cat] === i;
      items += '<div class="shop-item"><div class="grow"><div class="si-name">' + item.name +
        (eq ? ' <span class="equipped-tag">equipped</span>' : "") + "</div>" +
        '<div class="si-desc">' + gearDesc(cat, item) + "</div></div>" +
        (owned
          ? '<button class="btn' + (eq ? "" : " primary") + '" data-act="equip" data-i="' + i + '"' + (eq ? " disabled" : "") + ">" + (eq ? "Equipped" : "Equip") + "</button>"
          : '<span class="si-price">◉ ' + fmt(item.price) + "</span>" +
            '<button class="btn gold" data-act="buy" data-i="' + i + '"' + (S.coins < item.price ? " disabled" : "") + ">Buy</button>") +
        "</div>";
    });
  }
  openPanel('<div class="panel">' + panelHead("Tackle Shop",
    "Coins ◉ " + fmt(S.coins) + " · sell fish from the catch card or the Day Log") +
    tabHtml + '<div class="shop-list">' + items + "</div></div>");
}

function showQuests() {
  R.panel = "quests";
  ensureQuests();
  const daily = ensureDaily();
  let rows = '<div class="quest"><div class="grow"><div class="q-name">Daily Challenge — ' + SPECIES[daily.sp][0] + "</div>" +
    '<div class="q-desc">Catch ' + daily.need + " today (" + WATERS[Math.floor(daily.sp / 8)].name + "). Reward ◉ 300 + 120 XP, paid on completion.</div></div>" +
    '<div class="q-prog">' + Math.min(daily.prog, daily.need) + "/" + daily.need + (daily.done ? " ✓" : "") + "</div></div>";
  S.quests.forEach((q, qi) => {
    const tpl = QUEST_TEMPLATES.find((t) => t.id === q.id);
    const done = q.prog >= tpl.need;
    rows += '<div class="quest"><div class="grow"><div class="q-name">' + tpl.name + "</div>" +
      '<div class="q-desc">' + tpl.desc + " Reward ◉ " + tpl.coins + " + " + tpl.xp + " XP.</div></div>" +
      '<div class="q-prog">' + q.prog + "/" + tpl.need + "</div>" +
      (q.claimed ? '<span class="equipped-tag">claimed ✓</span>'
        : '<button class="btn gold" data-act="claim" data-i="' + qi + '"' + (done ? "" : " disabled") + ">Claim</button>") +
      "</div>";
  });
  openPanel('<div class="panel">' + panelHead("Quest Board", "Three contracts at a time, plus the daily challenge") +
    '<div class="quest-list">' + rows + "</div>" +
    '<div class="row" style="margin-top:12px"><button class="btn" data-act="refreshQuests">Refresh board (◉ 20)</button>' +
    '<span class="sub">Claimed quests are replaced on refresh.</span></div></div>');
}

function showLog() {
  R.panel = "log";
  const creelValue = S.creel.reduce((a, f) => a + Math.round(f.value * (1 + creelGear().bonus)), 0);
  let creelRows = S.creel.length
    ? S.creel.map((f) => "<tr><td>" + (f.golden ? "Golden " : "") + SPECIES[f.sp][0] + "</td><td>" +
        f.kg.toFixed(2) + " kg</td><td>◉ " + fmt(f.value * (1 + creelGear().bonus)) + "</td></tr>").join("")
    : '<tr><td colspan="3" class="sub">Creel is empty — land a fish and choose Keep.</td></tr>';
  const ach = ACHIEVEMENTS.map(([name, desc]) =>
    "<tr><td>" + (S.achievements.includes(name) ? "★ " : "☆ ") + name + '</td><td class="sub">' + desc + "</td><td></td></tr>").join("");
  openPanel('<div class="panel">' + panelHead("Day Log — what today was worth",
    TIMES[S.timeIdx] + " at " + water().name + " · " + S.weather) +
    '<table class="log-table">' +
    "<tr><td>Catches today</td><td></td><td>" + S.day.catches + "</td></tr>" +
    "<tr><td>Coins earned today</td><td></td><td>◉ " + fmt(S.day.coins) + "</td></tr>" +
    "<tr><td>Fish sold / released</td><td></td><td>" + S.day.sold + " / " + S.day.released + "</td></tr>" +
    "<tr><td>Best fish today</td><td></td><td>" + (S.day.bestKg ? S.day.bestName + " " + S.day.bestKg.toFixed(2) + " kg" : "—") + "</td></tr>" +
    "<tr><td>Lifetime landed / lost / breaks</td><td></td><td>" + S.stats.landed + " / " + S.stats.lost + " / " + S.stats.breaks + "</td></tr>" +
    "<tr><td>Lifetime best</td><td></td><td>" + (S.stats.bestKg ? S.stats.bestName + " " + S.stats.bestKg.toFixed(2) + " kg" : "—") + "</td></tr>" +
    "<tr><td>Album</td><td></td><td>" + albumCount() + "/48 species</td></tr></table>" +
    "<h3>Creel (" + S.creel.length + "/" + creelGear().slots + ") — worth ◉ " + fmt(creelValue) + "</h3>" +
    '<table class="log-table">' + creelRows + "</table>" +
    '<div class="row" style="margin:10px 0"><button class="btn gold" data-act="sellAll"' +
    (S.creel.length ? "" : " disabled") + ">Sell whole creel for ◉ " + fmt(creelValue) + "</button></div>" +
    "<h3>Achievements (" + S.achievements.length + "/" + ACHIEVEMENTS.length + ")</h3>" +
    '<table class="log-table">' + ach + "</table></div>");
}

function showHelp() {
  R.panel = "help";
  openPanel('<div class="panel">' + panelHead("How to Play", "One more cast. That's the whole game, and the whole problem.") +
    '<div class="help-cols">' +
    "<p><b>1 · Aim.</b> <kbd>←</kbd><kbd>→</kbd> or mouse moves the golden rings. Cover, ripples and fish shadows mean better fish.</p>" +
    "<p><b>2 · Cast.</b> Hold <kbd>Space</kbd> (or mouse / touch) to charge, release when the needle is in the green target band. A perfect cast doubles rare odds.</p>" +
    "<p><b>3 · Strike.</b> Nibbles tease; when the bobber plunges and <b>STRIKE!</b> flashes, press fast. Early strikes scare the fish.</p>" +
    "<p><b>4 · Fight.</b> Hold to reel, release to give line. Keep tension in the green sweet band to drain stamina. Red tension snaps the line; when it jumps, <b>GIVE LINE!</b></p>" +
    "<p><b>5 · Decide.</b> Sell for coins, keep in the creel, or release for bonus XP. Trophy and golden fish pay far more.</p>" +
    "<p><b>6 · Grow.</b> Spend coins on rods, reels, line, lures and new waters. Fill the 48-species album, clear quests, hunt each water's legendary.</p>" +
    "<p><b>Keys:</b> <kbd>Space</kbd> cast/strike/reel · <kbd>←</kbd><kbd>→</kbd> aim · <kbd>1–4</kbd> spots · <kbd>Esc</kbd> pause/close.</p>" +
    "<p><b>Modes:</b> free fishing, a 3-minute tournament against rival anglers, and a seeded daily challenge. Progress saves automatically on this device.</p>" +
    "</div></div>");
}

function showPause() {
  R.panel = "pause";
  openPanel('<div class="panel" style="width:min(560px,90vw)">' + panelHead("Paused", water().name + " · " + TIMES[S.timeIdx] + " · " + S.weather) +
    '<div class="menu" style="align-items:stretch">' +
    '<button class="btn primary big" data-act="close">Resume fishing</button>' +
    '<button class="btn big" data-act="sound">' + (S.sound ? "Sound: On" : "Sound: Off") + "</button>" +
    '<button class="btn big" data-act="rest">Rest until next time of day</button>' +
    '<button class="btn big" data-act="exportSave">Export save string</button>' +
    '<button class="btn big" data-act="importSave">Import save string</button>' +
    '<button class="btn big" data-act="resetSave">Reset all progress</button>' +
    '<button class="btn big" data-act="title">Back to title</button>' +
    "</div>" +
    '<textarea id="save-box" rows="3" style="width:100%;margin-top:10px;font-family:monospace" placeholder="Save string appears / goes here"></textarea>' +
    "</div>");
}

function catchCardHtml(c, withActions) {
  const sp = SPECIES[c.sp];
  const stars = "★".repeat(RARITY[sp[1]].stars) + "☆".repeat(5 - RARITY[sp[1]].stars);
  const sellValue = Math.round(c.value * (1 + creelGear().bonus));
  return '<div class="panel catch-card">' +
    (c.isNew ? '<div class="new-species">New species! Album ' + albumCount() + "/48</div>" : "") +
    (c.isRecord ? '<div class="new-species">Personal record!</div>' : "") +
    '<canvas class="portrait" width="520" height="210" data-portrait="' + c.sp + '" data-golden="' + (c.golden ? 1 : 0) + '"></canvas>' +
    '<div class="catch-name">' + (c.golden ? "Golden " : "") + sp[0] + "</div>" +
    '<div class="catch-stars">' + stars + ' <span style="letter-spacing:0;font-size:.72em">' + RARITY[sp[1]].label + "</span></div>" +
    '<div class="catch-stats">' +
    '<div class="stat"><b>' + c.kg.toFixed(2) + " kg</b><span>weight · " + c.grade + "</span></div>" +
    '<div class="stat"><b>◉ ' + fmt(sellValue) + '</b><span>sell value</span></div>' +
    '<div class="stat"><b>+' + c.xp + " XP</b><span>experience</span></div>" +
    '<div class="stat"><b>' + albumCount() + '/48</b><span>album</span></div></div>' +
    '<p class="catch-flavor">“' + sp[9] + "”</p>" +
    (withActions
      ? '<div class="catch-actions">' +
        '<button class="btn gold big" data-act="catchSell">Sell ◉ ' + fmt(sellValue) + "</button>" +
        '<button class="btn primary big" data-act="catchKeep"' + (S.creel.length >= creelGear().slots ? " disabled" : "") +
        ">Keep (" + S.creel.length + "/" + creelGear().slots + ")</button>" +
        '<button class="btn big" data-act="catchRelease">Release +' + Math.round(c.xp * 1.6) + " XP</button></div>"
      : "") +
    "</div>";
}
function paintPortraits() {
  document.querySelectorAll("[data-portrait]").forEach((c) => {
    const ctx = c.getContext("2d");
    const sp = SPECIES[Number(c.dataset.portrait)];
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, "rgba(140,200,205,0.35)");
    g.addColorStop(1, "rgba(30,90,105,0.35)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 12; i++) {
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.ellipse(40 + i * 42, 26 + (i % 3) * 8, 16, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawFish(ctx, c.width / 2, c.height / 2 + 8, 400, 1, sp, 1.4, { golden: c.dataset.golden === "1" });
  });
}
function showCatchCard(c) {
  R.panel = "card";
  openPanel(catchCardHtml(c, true));
  paintPortraits();
}

/* ---------- tournament ---------- */
function startTournament() {
  R.tournament = {
    timeLeft: 180, score: 0,
    rivals: RIVAL_NAMES.map((name) => ({ name, score: 0, rate: rr(2.2, 4.6) })),
  };
  startFishing();
  banner("Tournament! Biggest haul in 3:00 wins.", 2400);
  toast("Every landed fish adds its value to your score. Rivals are fishing too…");
}
function checkTournamentEnd() {
  if (!R.tournament || R.tournament.timeLeft > 0 || R.phase === "fight" || R.phase === "card") return;
  const t = R.tournament;
  R.tournament = null;
  const board = [...t.rivals.map((r) => ({ name: r.name, score: Math.round(r.score) })),
                 { name: "You", score: Math.round(t.score) }]
    .sort((a, b) => b.score - a.score);
  const place = board.findIndex((r) => r.name === "You") + 1;
  const prize = place === 1 ? 500 : place === 2 ? 250 : place === 3 ? 120 : 40;
  gainCoins(prize); gainXp(60);
  if (place === 1) unlockAchievement("Tournament Champ");
  R.panel = "results";
  const rows = board.map((r, i) =>
    "<tr><td>" + (i + 1) + ". " + r.name + "</td><td></td><td>◉ " + fmt(r.score) + "</td></tr>").join("");
  openPanel('<div class="panel" style="width:min(620px,90vw)">' +
    panelHead("Tournament Results", place === 1 ? "Champion of " + water().name + "!" : "You placed #" + place + " of " + board.length) +
    '<table class="log-table">' + rows + "</table>" +
    '<p style="margin-top:10px">Prize: <b>◉ ' + prize + "</b> + 60 XP. The heron remains smug.</p>" +
    '<div class="row" style="margin-top:12px"><button class="btn primary big" data-act="close">Keep fishing</button>' +
    '<button class="btn big" data-act="tournament">Rematch</button></div></div>');
  AudioSys.fanfare(place === 1);
  save(); updateHud();
}

/* ---------- actions ---------- */
function handleAction(act, el) {
  const i = el && el.dataset.i !== undefined ? el.dataset.i : null;
  AudioSys.unlock();
  switch (act) {
    case "play": startFishing(); break;
    case "title": R.tournament = null; showTitle(); break;
    case "waters": showWaters(); break;
    case "album": showAlbum(); break;
    case "shop": showShop(); break;
    case "quests": showQuests(); break;
    case "log": showLog(); break;
    case "help": showHelp(); break;
    case "pause": if (R.screen === "fishing") showPause(); break;
    case "close": closePanel(); if (R.screen === "title") showTitle(); break;
    case "tournament": startTournament(); break;
    case "sound":
      S.sound = !S.sound;
      AudioSys.setMuted(!S.sound);
      save(); updateHud();
      if (R.panel === "pause") showPause();
      break;
    case "water": {
      const wi = Number(i), w = WATERS[wi];
      if (!S.unlocked[wi]) {
        if (S.level < w.level) { toast(w.name + " needs Lv " + w.level + " (you are Lv " + S.level + ")."); break; }
        if (S.coins < w.cost) { toast("Unlocking " + w.name + " costs ◉ " + fmt(w.cost) + "."); break; }
        S.coins -= w.cost;
        S.unlocked[wi] = true;
        banner(w.name + " unlocked!", 2000);
        AudioSys.fanfare(false);
      }
      S.waterIdx = wi; S.spotIdx = 0;
      S.weather = WEATHERS[Math.floor(rand() * WEATHERS.length)];
      AudioSys.setWater(wi / (WATERS.length - 1));
      save();
      if (R.screen === "title") startFishing(); else { showWaters(); }
      updateHud();
      break;
    }
    case "spot":
      S.spotIdx = Number(i);
      save(); showWaters(); updateHud();
      break;
    case "tab": R.shopTab = i; showShop(); break;
    case "buy": {
      const cat = R.shopTab, item = GEAR[cat][Number(i)];
      if (S.coins < item.price) break;
      S.coins -= item.price;
      S.gearOwned[cat][Number(i)] = true;
      S.gearEq[cat] = Number(i);
      toast("Bought & equipped: " + item.name);
      AudioSys.coin(); save(); showShop(); updateHud();
      break;
    }
    case "equip":
      S.gearEq[R.shopTab] = Number(i);
      save(); showShop(); updateHud();
      break;
    case "buyLure": {
      const l = LURES[Number(i)];
      if (S.coins < l.price) break;
      S.coins -= l.price;
      S.lureCounts[Number(i)] += l.pack;
      S.lureEq = Number(i);
      toast("Bought " + l.pack + " × " + l.name + " and equipped them.");
      AudioSys.coin(); save(); showShop();
      break;
    }
    case "equipLure":
      S.lureEq = Number(i);
      save(); showShop();
      break;
    case "claim": {
      const q = S.quests[Number(i)];
      const tpl = QUEST_TEMPLATES.find((t) => t.id === q.id);
      if (!q || q.claimed || q.prog < tpl.need) break;
      q.claimed = true;
      gainCoins(tpl.coins); gainXp(tpl.xp);
      toast("Claimed " + tpl.name + ": ◉ " + tpl.coins + " + " + tpl.xp + " XP.");
      AudioSys.coin(); save(); showQuests(); updateHud();
      break;
    }
    case "refreshQuests":
      if (S.coins < 20) { toast("Refreshing costs ◉ 20."); break; }
      S.coins -= 20;
      S.quests = S.quests.filter((q) => !q.claimed && q.prog < QUEST_TEMPLATES.find((t) => t.id === q.id).need);
      ensureQuests();
      save(); showQuests(); updateHud();
      break;
    case "sellAll": {
      const total = S.creel.reduce((a, f) => a + Math.round(f.value * (1 + creelGear().bonus)), 0);
      S.creel = [];
      gainCoins(total);
      S.stats.coinsEarned += total; S.day.coins += total;
      questEvent("sellCoins", total);
      toast("Creel sold for ◉ " + fmt(total) + ".");
      AudioSys.coin(); save(); showLog(); updateHud();
      break;
    }
    case "catchSell": resolveCatch("sell"); break;
    case "catchKeep": resolveCatch("keep"); break;
    case "catchRelease": resolveCatch("release"); break;
    case "rest":
      S.castsSinceTime = 2;
      advanceClock();
      closePanel(); save(); updateHud();
      toast("You rest. It is now " + TIMES[S.timeIdx] + ", " + S.weather + ".");
      break;
    case "exportSave": {
      const box = $("save-box");
      if (box) box.value = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
      toast("Save string written below — copy it somewhere safe.");
      break;
    }
    case "importSave": {
      const box = $("save-box");
      try {
        const parsed = JSON.parse(decodeURIComponent(escape(atob(box.value.trim()))));
        if (!parsed || !parsed.stats) throw new Error("bad save");
        S = Object.assign(freshState(), parsed);
        save(); closePanel(); updateHud();
        toast("Save imported. Welcome back, angler.");
      } catch (e) { toast("That save string did not parse."); }
      break;
    }
    case "resetSave":
      if (el.dataset.armed) {
        S = freshState();
        ensureQuests(); ensureDaily();
        save(); closePanel(); showTitle(); updateHud();
        toast("A fresh atlas, blank and waiting.");
      } else {
        el.dataset.armed = "1";
        el.textContent = "Tap again to erase everything";
      }
      break;
  }
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el && !el.disabled) { AudioSys.ui(); handleAction(el.dataset.act, el); }
});

/* ---------- input ---------- */
function pressDown() {
  AudioSys.unlock();
  if (R.screen !== "fishing" || R.panel || R.frozen) return;
  if (R.phase === "idle") startCharge();
  else if (R.phase === "wait" || R.phase === "bite") strike();
  R.holding = true;
}
function pressUp() {
  if (R.phase === "charge" && !R.frozen) releaseCast();
  R.holding = false;
}
const scene = $("scene");
scene.addEventListener("mousedown", (e) => { pressDown(); e.preventDefault(); });
window.addEventListener("mouseup", pressUp);
scene.addEventListener("touchstart", (e) => { pressDown(); e.preventDefault(); }, { passive: false });
window.addEventListener("touchend", pressUp);
scene.addEventListener("mousemove", (e) => {
  const rect = scene.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * W;
  if (R.phase === "idle" || R.phase === "charge") R.aimX = clamp(x, 540, 1160);
});
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Space") { pressDown(); e.preventDefault(); }
  else if (e.code === "ArrowLeft") R.aimX = clamp(R.aimX - 46, 540, 1160);
  else if (e.code === "ArrowRight") R.aimX = clamp(R.aimX + 46, 540, 1160);
  else if (e.code === "Escape") {
    if (R.panel && R.panel !== "card" && R.panel !== "title") closePanel();
    else if (R.screen === "fishing") showPause();
  } else if (/^Digit[1-4]$/.test(e.code) && R.screen === "fishing" && !R.panel) {
    const si = Number(e.code.slice(5)) - 1;
    if (water().spots[si]) { S.spotIdx = si; save(); updateHud(); toast("Spot: " + spot().name + " — " + spot().hint); }
  }
});
window.addEventListener("keyup", (e) => { if (e.code === "Space") pressUp(); });

/* ---------- update & render ---------- */
function update(dt) {
  R.t += dt;
  // particles
  for (const p of R.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  R.particles = R.particles.filter((p) => p.life > 0);
  if (R.tournament && R.screen === "fishing" && !R.panel) {
    R.tournament.timeLeft -= dt;
    for (const r of R.tournament.rivals) r.score += r.rate * dt * rr(0.4, 1.7);
    if (Math.floor(R.tournament.timeLeft) !== Math.floor(R.tournament.timeLeft + dt)) updateHud();
    checkTournamentEnd();
  }
  if (R.panel) return;
  switch (R.phase) {
    case "charge":
      R.power += R.powerDir * 78 * dt;
      if (R.power >= 100) { R.power = 100; R.powerDir = -1; }
      if (R.power <= 0) { R.power = 0; R.powerDir = 1; }
      break;
    case "castAnim":
      R.castT += dt / 0.72;
      if (R.castT >= 1) landBobber();
      break;
    case "wait": {
      R.biteTimer -= dt;
      R.nibbleTimer -= dt;
      R.bobber.dip = Math.max(0, R.bobber.dip - dt * 26);
      if (R.nibbleTimer <= 0 && R.biteTimer > 0.7) {
        R.nibbleTimer = rr(0.7, 1.7);
        R.bobber.dip = 6;
        AudioSys.nibble();
      }
      if (R.biteTimer <= 0) triggerBite();
      break;
    }
    case "bite":
      R.biteWindow -= dt;
      if (R.biteWindow <= 0) {
        banner("It got away…", 1400);
        R.bobber.visible = false;
        R.phase = "idle";
        R.shadows = [];
        AudioSys.escape();
        advanceClock();
      }
      break;
    case "fight":
      updateFight(dt);
      break;
  }
  // shadows orbit the bobber
  for (const s of R.shadows) {
    s.phase += dt * s.speed;
    s.x = R.bobber.x + Math.cos(s.phase) * s.orbit;
    s.y = WATER_Y + 96 + Math.sin(s.phase * 1.7) * 30;
    s.dir = Math.cos(s.phase + (s.speed > 0 ? 0.4 : -0.4)) > Math.cos(s.phase) ? 1 : -1;
  }
}

function buildView() {
  const v = {
    water: water(), timeIdx: S.timeIdx, weather: S.weather, t: R.t,
    bobber: R.bobber, particles: R.particles, shadows: R.shadows,
    rodBend: 0.12, lineEnd: null, lineTaut: false, aimX: null, castSwing: 0, fightFish: null,
  };
  if (R.screen === "title") {
    v.bobber = { x: 880, y: WATER_Y + 64, visible: true, dip: Math.max(0, Math.sin(R.t * 0.8)) * 5 };
    v.lineEnd = { x: 880, y: WATER_Y + 56 };
    v.shadows = [{ x: 800 + Math.sin(R.t * 0.4) * 70, y: WATER_Y + 118, len: 104, dir: Math.cos(R.t * 0.4) > 0 ? 1 : -1, sp: S.waterIdx * 8 + 4, phase: 1 }];
    return v;
  }
  if (R.phase === "idle" || R.phase === "charge") {
    v.aimX = R.aimX;
    v.castSwing = R.phase === "charge" ? -0.55 - R.power / 100 * 0.35 : 0;
    v.rodBend = R.phase === "charge" ? 0.25 + R.power / 100 * 0.4 : 0.12;
    v.shadows = [
      { x: R.aimX - 90 + Math.sin(R.t * 0.5) * 36, y: WATER_Y + 104, len: 88, dir: 1, sp: S.waterIdx * 8 + 3, phase: 2 },
      { x: R.aimX + 120 + Math.cos(R.t * 0.42) * 30, y: WATER_Y + 140, len: 70, dir: -1, sp: S.waterIdx * 8 + 1, phase: 4 },
    ];
  } else if (R.phase === "castAnim") {
    const t = clamp(R.castT, 0, 1);
    const x = lerp(R.castFrom.x, R.castTo.x, t);
    const y = lerp(R.castFrom.y, R.castTo.y, t) - Math.sin(t * Math.PI) * 190;
    v.bobber = { x, y, visible: true, dip: 0 };
    v.lineEnd = { x, y: y - 8 };
    v.castSwing = 0.9 - t * 0.7;
    v.rodBend = 0.5 - t * 0.32;
  } else if (R.phase === "wait" || R.phase === "bite") {
    v.lineEnd = { x: R.bobber.x, y: R.bobber.y - 10 + R.bobber.dip };
    v.rodBend = R.phase === "bite" ? 0.42 : 0.16;
  } else if (R.phase === "fight" && R.fight) {
    const f = R.fight;
    const sp = SPECIES[f.sp];
    v.lineEnd = { x: f.x - f.dir * 40, y: f.y - 6 };
    v.lineTaut = true;
    v.rodBend = clamp(0.3 + f.tension / 130, 0.3, 1);
    v.fightFish = {
      x: f.x, y: f.y, dir: f.dir, sp: f.sp, golden: f.caught.golden,
      len: 92 + (f.caught.kg / sp[3]) * 130,
      tilt: f.jumping > 0 ? -0.5 * f.dir : Math.sin(R.t * 4) * 0.08,
      alpha: f.y > WATER_Y + 66 ? 0.88 : 1,
    };
  }
  return v;
}

function refreshChrome() {
  const now = performance.now();
  if (now > R.bannerUntil) $("banner").className = "hidden";
  if (now > R.toastUntil) $("toast").classList.add("hidden");
  const fightbar = $("fightbar");
  if (R.screen !== "fishing" || R.panel) {
    hideMeter(); setPrompt(null); fightbar.classList.add("hidden");
    return;
  }
  if (R.phase === "charge") {
    const targetPower = clamp(((R.aimX - 480) / 680) * 100 / rod().power, 4, 100);
    setMeter("CAST POWER", R.power, targetPower - 5, targetPower + 5,
      "Release in the green to land on the rings!");
    setPrompt(null);
    fightbar.classList.add("hidden");
  } else if (R.phase === "fight" && R.fight) {
    const f = R.fight;
    setMeter("TENSION", f.tension, 42, 42 + rod().sweet,
      f.jumpWarn > 0 ? "It is about to jump — RELEASE!" : "Hold SPACE / mouse to reel · release to give line");
    fightbar.classList.remove("hidden");
    $("fight-name").textContent = (f.caught.golden ? "Golden " : "") + SPECIES[f.sp][0] +
      " · " + RARITY[SPECIES[f.sp][1]].label;
    $("fight-stamina").style.width = clamp(f.stamina / f.staminaMax * 100, 0, 100) + "%";
    $("fight-dist").textContent = f.dist.toFixed(1) + " m";
    setPrompt(null);
  } else {
    hideMeter();
    fightbar.classList.add("hidden");
    if (R.phase === "idle") {
      setPrompt("<b>Hold SPACE / mouse</b> to charge your cast · <b>← →</b> aim · spot: " + spot().name + " (" + spot().depth + ")");
    } else if (R.phase === "wait") {
      setPrompt("Watch the bobber… strike the instant it plunges!");
    } else if (R.phase === "bite") {
      setPrompt("<b>STRIKE NOW!</b>");
    } else setPrompt(null);
  }
}

let lastTs = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (!R.frozen) update(dt);
  const ctx = scene.getContext("2d");
  drawScene(ctx, buildView());
  refreshChrome();
  requestAnimationFrame(loop);
}

/* ---------- deterministic screenshot staging (?shot=...) ---------- */
function demoSave() {
  S = freshState();
  S.coins = 2840; S.level = 7; S.xp = 210;
  S.unlocked = [true, true, true, true, false, false];
  S.gearOwned = { rods: [true, true, true], reels: [true, true, true], lines: [true, true], creels: [true, true] };
  S.gearEq = { rods: 2, reels: 2, lines: 1, creels: 1 };
  S.lureCounts = LURES.map((l) => l.pack); S.lureEq = 4;
  const inked = [0,1,2,3,4,5,8,9,10,11,12,16,17,18,19,20,21,24,25,26];
  inked.forEach((i, k) => { S.album[i] = { count: 2 + (k % 5), best: SPECIES[i][3] * (0.45 + (k % 4) * 0.13) }; });
  S.creel = [{ sp: 21, kg: 3.84, value: 210, golden: false }, { sp: 18, kg: 0.92, value: 64, golden: false }];
  S.day = { catches: 9, coins: 1240, released: 2, sold: 5, bestKg: 6.24, bestName: "Northern Pike", casts: 14 };
  S.stats = { casts: 214, landed: 96, lost: 18, breaks: 4, released: 21, coinsEarned: 8930,
              bestKg: 6.24, bestName: "Northern Pike", perfectCasts: 17, noBreakStreak: 6, golden: 1 };
  ensureQuests();
  S.quests[0].prog = Math.min(3, QUEST_TEMPLATES.find((t) => t.id === S.quests[0].id).need);
}
function stageShot(name) {
  demoSave();
  R.frozen = true;
  R.t = 4.2;
  if (name === "title") {
    S.waterIdx = 0; S.timeIdx = 0; S.weather = "Clear";
    showTitle();
  } else if (name === "cast") {
    S.waterIdx = 2; S.spotIdx = 0; S.timeIdx = 4; S.weather = "Clear";
    R.screen = "fishing"; R.phase = "charge"; R.aimX = 920;
    R.power = clamp(((920 - 480) / 680) * 100 / rod().power, 4, 100);
    banner("Golden hour on Mirror Lake", 999999);
    updateHud();
  } else if (name === "fight") {
    S.waterIdx = 2; S.spotIdx = 0; S.timeIdx = 4; S.weather = "Clear";
    R.screen = "fishing"; R.phase = "fight";
    const spIdx = 21; // Northern Pike
    const caught = { sp: spIdx, kg: 4.86, grade: "Trophy", golden: false, value: 286, xp: 71 };
    R.fight = {
      sp: spIdx, caught, dist: 14.6, tension: 63, stamina: 34, staminaMax: 80,
      surgeT: 1, surging: true, jumpT: 9, jumping: 0.42, jumpWarn: 0, shakeT: 9,
      breakT: 0, timer: 60, x: 766, y: WATER_Y - 38, dir: 1, hookGrade: "perfect",
    };
    for (let i = 0; i < 34; i++) {
      R.particles.push({
        x: 766 + rr(-95, 95), y: WATER_Y + 58 - rr(0, 66),
        vx: 0, vy: 0, r: rr(1.8, 4.6), life: 0.9, maxLife: 0.95,
        colour: "rgba(235,250,255,0.96)",
      });
    }
    banner("GIVE LINE!", 999999, true);
    updateHud();
  } else if (name === "album") {
    S.waterIdx = 2; S.timeIdx = 4; S.weather = "Clear";
    R.screen = "fishing";
    const caught = { sp: 23, kg: 8.42, grade: "Trophy", golden: false, value: 1980, xp: 504, isNew: true, isRecord: false };
    S.album[23] = { count: 1, best: 8.42 };
    R.panel = "album";
    openPanel('<div class="panel" style="position:relative">' + panelHead("Collection Album",
      albumCount() + " of 48 species inked · today: 9 catches · ◉ 1,240 earned · best Northern Pike 6.24 kg") +
      albumGridHtml() + "</div>" +
      '<div style="position:absolute;right:2.2%;top:50%;transform:translateY(-50%) rotate(1.5deg);width:min(430px,42vw)">' +
      catchCardHtml(caught, false) + "</div>");
    paintAlbumFish();
    paintPortraits();
    updateHud();
  }
  R.bannerUntil = performance.now() + 999999;
}

/* ---------- boot ---------- */
load();
ensureQuests();
ensureDaily();
AudioSys.setMuted(!S.sound);
if (SHOT) stageShot(SHOT);
else showTitle();
updateHud();
requestAnimationFrame(loop);
