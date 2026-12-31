// Vigil of Ash — Graphics, Audio, Story Dialogue & Boss Engine

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height, GROUND_Y = 388;

const hpFill = document.getElementById("hpFill");
const hpText = document.getElementById("hpText");
const waveText = document.getElementById("waveText");
const comboText = document.getElementById("comboText");
const gestureText = document.getElementById("gestureText");
const wsStatus = document.getElementById("wsStatus");
const muteBtn = document.getElementById("muteBtn");
const overlay = document.getElementById("overlay");
const ovEyebrow = document.getElementById("ovEyebrow");
const ovTitle = document.getElementById("ovTitle");
const ovBody = document.getElementById("ovBody");
const startBtn = document.getElementById("startBtn");
const chapterJump = document.getElementById("chapterJump");
const epilogueStats = document.getElementById("epilogueStats");

const dialogueBox = document.getElementById("dialogueBox");
const dlgPortrait = document.getElementById("dlgPortrait");
const dlgName = document.getElementById("dlgName");
const dlgTitle = document.getElementById("dlgTitle");
const dlgText = document.getElementById("dlgText");
const dlgNextBtn = document.getElementById("dlgNextBtn");
const bossToast = document.getElementById("bossToast");

// --- Web Audio SFX + Subtle Ambient Dark-Fantasy Pad ---
let audioCtx = null, muted = false, droneGain = null;
function ensureAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        // Soft haunted drone pad
        droneGain = audioCtx.createGain();
        droneGain.gain.value = muted ? 0 : 0.028;
        droneGain.connect(audioCtx.destination);
        [55, 82.41].forEach(freq => {
            const osc = audioCtx.createOscillator();
            osc.type = "triangle";
            osc.frequency.value = freq;
            osc.connect(droneGain);
            osc.start();
        });
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
}
function playTone(f1, f2, dur, type = "sine", vol = 0.13) {
    if (muted) return;
    ensureAudio();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + dur);
}
const SFX = {
    fireball: () => { playTone(260, 72, 0.24, "sawtooth", 0.11); playTone(135, 50, 0.28, "triangle", 0.11); },
    lightning: () => { playTone(1040, 140, 0.18, "sawtooth", 0.12); playTone(420, 85, 0.22, "square", 0.08); },
    shield: () => { playTone(320, 540, 0.18, "triangle", 0.13); },
    deflect: () => { playTone(520, 1080, 0.24, "triangle", 0.16); playTone(260, 680, 0.22, "sine", 0.12); },
    bossCharge: () => { playTone(88, 220, 0.48, "sawtooth", 0.09); },
    heal: () => { playTone(440, 660, 0.24, "sine", 0.12); setTimeout(() => playTone(660, 880, 0.26, "sine", 0.1), 90); },
    hit: () => { playTone(118, 42, 0.24, "sawtooth", 0.16); },
    crit: () => { playTone(540, 820, 0.14, "triangle", 0.11); },
    talk: () => { playTone(340, 390, 0.04, "triangle", 0.04); },
    win: () => { [392, 494, 587, 784].forEach((f, i) => setTimeout(() => playTone(f, f * 1.02, 0.34, "triangle", 0.12), i * 115)); },
};
muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇 Muted" : "🔊 Sound";
    if (droneGain) droneGain.gain.value = muted ? 0 : 0.028;
});

// --- Dialogue System (Typewriter RPG Box) ---
let dlgQueue = [], dlgIndex = 0, dlgOnDone = null, dlgFullText = "", dlgShownChars = 0, dlgTimer = 0;
let inDialogue = false;

function startDialogue(lines, onDone) {
    dlgQueue = lines || [];
    dlgIndex = 0;
    dlgOnDone = onDone;
    if (dlgQueue.length === 0) { if (onDone) onDone(); return; }
    inDialogue = true;
    dialogueBox.classList.remove("hidden");
    showCurrentLine();
}

function showCurrentLine() {
    const line = dlgQueue[dlgIndex];
    const ch = CHARACTERS[line.speaker] || CHARACTERS.lyra;
    dlgPortrait.textContent = ch.sigil;
    dlgPortrait.style.borderColor = ch.color;
    dlgName.textContent = ch.name;
    dlgName.style.color = ch.color;
    dlgTitle.textContent = ch.title;
    dlgFullText = line.text;
    dlgShownChars = 0;
    dlgText.textContent = "";
    SFX.talk();
}

function advanceDialogue() {
    if (!inDialogue) return;
    if (dlgShownChars < dlgFullText.length) {
        dlgShownChars = dlgFullText.length;
        dlgText.textContent = dlgFullText;
        return;
    }
    dlgIndex++;
    if (dlgIndex >= dlgQueue.length) {
        inDialogue = false;
        dialogueBox.classList.add("hidden");
        if (dlgOnDone) dlgOnDone();
    } else {
        showCurrentLine();
    }
}
dlgNextBtn.addEventListener("click", advanceDialogue);

let toastTimeout = null;
function showBossSpeech(text) {
    bossToast.textContent = `Malakor: "${text}"`;
    bossToast.classList.remove("hidden");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => bossToast.classList.add("hidden"), 3200);
}

// --- Scenery & Atmospheric Layers ---
const stars = Array.from({ length: 85 }, () => ({ x: Math.random() * W, y: Math.random() * 255, r: Math.random() * 1.7 + 0.4, phase: Math.random() * 6.28 }));
const weather = Array.from({ length: 48 }, () => ({ x: Math.random() * W, y: Math.random() * GROUND_Y, vy: 16 + Math.random() * 28, vx: -14 + Math.random() * 28, r: Math.random() * 2.4 + 0.8 }));
const mist = Array.from({ length: 6 }, (_, i) => ({ x: i * 210, y: GROUND_Y - 20, w: 340, speed: 12 + i * 3 }));
const houses = [
    { x: 115, w: 74, h: 78 }, { x: 198, w: 62, h: 64 }, { x: 270, w: 84, h: 92 },
    { x: 430, w: 70, h: 70 }, { x: 520, w: 88, h: 86 }, { x: 640, w: 66, h: 68 },
];

const mage = { x: 170, y: GROUND_Y, vx: 0, vy: 0, speed: 255, facing: 1, castAnim: 0, walkPhase: 0, stepTimer: 0 };
const keys = {};

let chapter = 1, nextAction = () => launchChapter(1, true);
let gameRunning = false, hitStop = 0;
let hp = 100, defeated = 0, totalDefeated = 0, spawned = 0, spawnTimer = 0, combo = 0, bestCombo = 0;
let epilogueActive = false, dawnProgress = 0;
let shieldActive = false, castCooldown = 0, healCooldown = 0, activeSpell = "idle";
let screenShake = 0, flashAlpha = 0, flashColor = "#ffffff";
let enemies = [], projectiles = [], bossBolts = [], bolts = [], particles = [], floatTexts = [];
let boss = null;

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpHex(c1, c2, t) {
    const n1 = parseInt(c1.slice(1), 16), n2 = parseInt(c2.slice(1), 16);
    const r = Math.round(lerp((n1 >> 16) & 255, (n2 >> 16) & 255, t));
    const g = Math.round(lerp((n1 >> 8) & 255, (n2 >> 8) & 255, t));
    const b = Math.round(lerp(n1 & 255, n2 & 255, t));
    return `rgb(${r}, ${g}, ${b})`;
}

const SPELL_COLORS = { fireball: "#ff8c3b", lightning: "#7ce8ff", shield: "#c49bff", heal: "#7dffb3", idle: "#8f6bd9" };

function spawnParticles(x, y, color, count = 18, speed = 150) {
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * speed;
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 28, life: 0.35 + Math.random() * 0.48, maxLife: 0.83, color, r: 2 + Math.random() * 3.6 });
    }
}
function addFloatText(x, y, text, color) { floatTexts.push({ x, y, text, color, life: 1.05 }); }
function highlightCard(spell) {
    ["fireball", "lightning", "shield", "heal"].forEach(s => document.getElementById("card-" + s).classList.toggle("active", s === spell));
}

function createBoss() {
    return {
        x: 775, y: GROUND_Y - 88, hp: 420, maxHp: 420,
        phase: "shielded", timer: 2.3, weakness: "fireball",
        enraged: false, lowSpoken: false, deflectSpoken: false,
        bob: 0, hitFlash: 0,
    };
}

function spawnEnemy(forceType = null) {
    const cfg = CHAPTERS[chapter];
    const isIce = forceType ? forceType === "ice" : Math.random() < 0.5;
    enemies.push({
        type: isIce ? "ice" : "armored",
        weakness: isIce ? "fireball" : "lightning",
        x: W + 45,
        y: GROUND_Y - (isIce ? 58 : 46),
        hp: 100, maxHp: 100,
        speed: (isIce ? 64 + Math.random() * 16 : 48 + Math.random() * 14) * cfg.speedMult,
        bob: Math.random() * 6.28, hitFlash: 0,
    });
    spawned++;
}

function hitBoss(dmg, color, isSuper) {
    if (!boss || boss.hp <= 0) return;
    if (boss.phase !== "vulnerable") {
        SFX.shield();
        spawnParticles(boss.x - 45, boss.y, "#a46bff", 16, 115);
        addFloatText(boss.x, boss.y - 82, "DARK AEGIS!", "#c49bff");
        return;
    }
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.hitFlash = 0.22;
    if (isSuper) { combo++; bestCombo = Math.max(bestCombo, combo); SFX.crit(); hitStop = 0.045; }
    else combo = 0;
    comboText.textContent = `Chain: ${combo}×`;
    spawnParticles(boss.x, boss.y, color, isSuper ? 38 : 18, 230);
    addFloatText(boss.x, boss.y - 88, isSuper ? `CRIT -${dmg}!` : `-${dmg}`, isSuper ? "#ffe680" : color);

    // Enraged Phase 2 at <= 50% HP!
    if (!boss.enraged && boss.hp > 0 && boss.hp <= boss.maxHp * 0.5) {
        boss.enraged = true;
        showBossSpeech(CHAPTERS[3].bossMidLines.enrage);
        spawnEnemy("ice");
        screenShake = 12; flashAlpha = 0.22; flashColor = "#ff2e63";
    } else if (!boss.lowSpoken && boss.hp > 0 && boss.hp <= 120) {
        boss.lowSpoken = true;
        showBossSpeech(CHAPTERS[3].bossMidLines.lowHp);
    }

    if (boss.hp <= 0) {
        totalDefeated++;
        spawnParticles(boss.x, boss.y, "#ffbe73", 75, 280);
        enemies = []; projectiles = []; bossBolts = []; boss = null;
        shieldActive = false;
        bossToast.classList.add("hidden");
        clearTimeout(toastTimeout);
        gameRunning = false;
        epilogueActive = true;
        dawnProgress = 0;
        waveText.textContent = "EPILOGUE — Dawn Over Ashenvale";
        SFX.win();
        startDialogue(CHAPTERS[3].outro, showVictory);
    }
}

function castSpell(spell) {
    if (!gameRunning || inDialogue) return;
    highlightCard(spell);

    if (spell === "shield") {
        if (!shieldActive) SFX.shield();
        shieldActive = true;
        return;
    }
    shieldActive = false;

    if (spell === "heal") {
        if (healCooldown <= 0 && hp < 100) {
            hp = Math.min(100, hp + 25);
            healCooldown = 4.0;
            mage.castAnim = 0.28;
            SFX.heal();
            spawnParticles(mage.x, mage.y - 42, "#7dffb3", 30, 130);
            addFloatText(mage.x, mage.y - 100, "+25 HP", "#7dffb3");
        }
        return;
    }

    if (castCooldown > 0) return;

    let target = null, isBossTarget = false;
    if (enemies.length > 0) {
        enemies.sort((a, b) => Math.abs(a.x - mage.x) - Math.abs(b.x - mage.x));
        target = enemies[0];
    } else if (boss) {
        target = boss; isBossTarget = true;
    } else return;

    mage.facing = target.x >= mage.x ? 1 : -1;
    mage.castAnim = 0.26;

    if (spell === "fireball") {
        castCooldown = 0.5;
        SFX.fireball();
        projectiles.push({ x: mage.x + 30 * mage.facing, y: mage.y - 54, target, isBossTarget, speed: 690 });
        spawnParticles(mage.x + 30 * mage.facing, mage.y - 54, "#ff8c3b", 16, 100);
    } else if (spell === "lightning") {
        castCooldown = 0.6;
        SFX.lightning();
        const isSuper = target.weakness === "lightning";
        if (isBossTarget) hitBoss(isSuper ? 90 : 30, "#7ce8ff", isSuper);
        else applyDamage(target, isSuper ? 100 : 35, "#7ce8ff", isSuper);
        bolts.push({ x: target.x, y: target.y, life: 0.3 });
        screenShake = 8; flashAlpha = 0.22; flashColor = "#9ef4ff";
    }
}

function applyDamage(enemy, dmg, color, isSuper) {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.2;
    if (isSuper) { combo++; bestCombo = Math.max(bestCombo, combo); SFX.crit(); hitStop = 0.035; }
    else combo = 0;
    comboText.textContent = `Chain: ${combo}×`;
    spawnParticles(enemy.x, enemy.y, color, isSuper ? 32 : 14, isSuper ? 220 : 120);
    addFloatText(enemy.x, enemy.y - 50, isSuper ? `CRIT -${dmg}!` : `-${dmg}`, isSuper ? "#ffe680" : color);

    if (enemy.hp <= 0) {
        totalDefeated++;
        enemies = enemies.filter(e => e !== enemy);
        if (chapter < 3) {
            defeated++;
            waveText.textContent = `${CHAPTERS[chapter].code} — ${defeated} / ${CHAPTERS[chapter].total}`;
            if (defeated >= CHAPTERS[chapter].total) finishChapterWave();
        }
    }
}

function launchChapter(ch, fullReset = false) {
    ensureAudio();
    chapter = ch;
    if (fullReset) { hp = 100; combo = 0; bestCombo = 0; totalDefeated = 0; }
    else { hp = Math.min(100, hp + 30); }
    defeated = 0; spawned = 0; spawnTimer = 0.7;
    epilogueActive = false; dawnProgress = 0;
    inDialogue = false;
    dialogueBox.classList.add("hidden");
    bossToast.classList.add("hidden");
    clearTimeout(toastTimeout);
    mage.x = 170; mage.y = GROUND_Y; mage.vx = 0; mage.vy = 0; mage.facing = 1;
    castCooldown = 0; healCooldown = 0; shieldActive = false;
    enemies = []; projectiles = []; bossBolts = []; bolts = []; particles = []; floatTexts = [];
    boss = ch === 3 ? createBoss() : null;
    waveText.textContent = ch === 3 ? "ACT III — Shadow King" : `${CHAPTERS[ch].code} — 0 / ${CHAPTERS[ch].total}`;
    comboText.textContent = `Chain: ${combo}×`;
    overlay.classList.remove("victory");
    epilogueStats.classList.add("hidden");
    epilogueStats.innerHTML = "";
    overlay.classList.add("hidden");
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    gameRunning = false;

    // Play Act intro dialogue before combat begins!
    startDialogue(CHAPTERS[ch].intro, () => { gameRunning = true; });
}

function finishChapterWave() {
    if (!gameRunning) return;
    gameRunning = false;
    projectiles = [];
    shieldActive = false;
    SFX.win();
    const nextCh = chapter + 1;
    startDialogue(CHAPTERS[chapter].outro, () => {
        overlay.classList.remove("victory");
        epilogueStats.classList.add("hidden");
        ovEyebrow.textContent = `${CHAPTERS[nextCh].code} · ${CHAPTERS[nextCh].subtitle}`;
        ovTitle.textContent = CHAPTERS[nextCh].name.toUpperCase();
        ovBody.innerHTML = `You cleared <strong>${CHAPTERS[chapter].name}</strong> (+30 HP restored). Step onward into the dark.`;
        startBtn.textContent = `Enter ${CHAPTERS[nextCh].code}`;
        nextAction = () => launchChapter(nextCh, false);
        chapterJump.style.display = "none";
        overlay.classList.remove("hidden");
    });
}

function showVictory() {
    overlay.classList.add("victory");
    ovEyebrow.textContent = "Epilogue · All Three Acts Complete";
    ovTitle.textContent = "DAWN OVER ASHENVALE";
    ovBody.innerHTML = `Malakor shatters into drifting embers as golden morning light breaks over the valley. Lyra's vigil has saved Ashenvale.`;
    epilogueStats.innerHTML = `
        <div class="stat-card"><div class="stat-value">${hp} / 100</div><div class="stat-label">HP Remaining</div></div>
        <div class="stat-card"><div class="stat-value">${bestCombo}×</div><div class="stat-label">Best Arcane Chain</div></div>
        <div class="stat-card"><div class="stat-value">${totalDefeated}</div><div class="stat-label">Enemies Defeated</div></div>
    `;
    epilogueStats.classList.remove("hidden");
    startBtn.textContent = "Play Again (Act I)";
    nextAction = () => launchChapter(1, true);
    chapterJump.style.display = "flex";
    overlay.classList.remove("hidden");
}

function showDefeat() {
    gameRunning = false;
    inDialogue = false;
    dialogueBox.classList.add("hidden");
    bossToast.classList.add("hidden");
    clearTimeout(toastTimeout);
    overlay.classList.remove("victory");
    epilogueStats.classList.add("hidden");
    ovEyebrow.textContent = `${CHAPTERS[chapter].code} · ${CHAPTERS[chapter].name}`;
    ovTitle.textContent = "THE VIGIL FALLS";
    ovBody.innerHTML = `The Ash-Tide overwhelmed Lyra. Raise your hands and weave the runes once more.`;
    startBtn.textContent = `Retry ${CHAPTERS[chapter].code}`;
    nextAction = () => launchChapter(chapter, true);
    chapterJump.style.display = "flex";
    overlay.classList.remove("hidden");
}

// Wire all buttons cleanly via addEventListener
startBtn.addEventListener("click", () => nextAction());
document.getElementById("ch1Btn").addEventListener("click", () => launchChapter(1, true));
document.getElementById("ch2Btn").addEventListener("click", () => launchChapter(2, true));
document.getElementById("ch3Btn").addEventListener("click", () => launchChapter(3, true));

window.addEventListener("keydown", e => {
    if (inDialogue && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        advanceDialogue();
        return;
    }
    keys[e.key.toLowerCase()] = true;
    if (e.key === "1") castSpell("fireball");
    if (e.key === "2") castSpell("lightning");
    if (e.key === "3") castSpell("shield");
    if (e.key === "4") castSpell("heal");
    if ((e.key.toLowerCase() === "w" || e.key === "ArrowUp") && mage.y >= GROUND_Y - 1 && gameRunning && !inDialogue) {
        mage.vy = -375;
        spawnParticles(mage.x, GROUND_Y, "#c49bff", 10, 75);
    }
});
window.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
    if (e.key === "3") shieldActive = false;
});

const GESTURE_TO_SPELL = {
    palm: "fireball",
    fist: "shield",
    peace: "lightning",
    thumbs_up: "heal",
    none: "idle",
};

function applySpellInput(spell, detailText) {
    activeSpell = spell || "idle";
    gestureText.textContent = detailText || `Gesture: ${activeSpell.toUpperCase()}`;
    if (activeSpell !== "idle") castSpell(activeSpell);
    else { shieldActive = false; highlightCard("idle"); }
}

window.onExternalGesture = function (gesture, confidence = 0, inferMs = null) {
    const spell = GESTURE_TO_SPELL[gesture] || (GESTURE_TO_SPELL[gesture] === undefined && SPELL_COLORS[gesture] ? gesture : "idle");
    const pct = Math.round((confidence || 0) * 100);
    const timing = inferMs !== null ? ` · ${Math.round(inferMs)} ms` : "";
    const label = spell === "idle"
        ? `Gesture: IDLE${timing}`
        : `Gesture: ${spell.toUpperCase()} (${pct}%${timing})`;
    applySpellInput(spell, label);
};

function connectWS() {
    const ws = new WebSocket("ws://127.0.0.1:8765");
    ws.onopen = () => { wsStatus.textContent = "Cam: Live ONNX"; wsStatus.className = "pill online"; };
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        const spell = data.spell || "idle";
        applySpellInput(spell, `Gesture: ${spell.toUpperCase()} (${data.infer_ms} ms)`);
    };
    ws.onclose = () => {
        wsStatus.textContent = "Cam: Offline (Keys 1-4)";
        wsStatus.className = "pill offline";
        setTimeout(connectWS, 2000);
    };
}

const useLocalWS = new URLSearchParams(location.search).get("ws") === "1";
if (useLocalWS) {
    connectWS();
} else {
    wsStatus.textContent = "Cam: Ready (Keys 1-4)";
    wsStatus.className = "pill offline";
}

let lastTime = performance.now();
function loop(now) {
    const rawDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    // Typewriter dialogue animation
    if (inDialogue && dlgShownChars < dlgFullText.length) {
        dlgTimer += rawDt;
        if (dlgTimer >= 0.018) {
            dlgTimer = 0;
            dlgShownChars = Math.min(dlgFullText.length, dlgShownChars + 2);
            dlgText.textContent = dlgFullText.slice(0, dlgShownChars);
        }
    }

    // Hit-stop freeze for punchy crits/deflections
    if (hitStop > 0) {
        hitStop -= rawDt;
        draw(now / 1000);
        requestAnimationFrame(loop);
        return;
    }
    const dt = rawDt;

    if (epilogueActive) {
        dawnProgress = Math.min(1, dawnProgress + rawDt * 0.16);
        screenShake = Math.max(0, screenShake - rawDt * 26);
        flashAlpha = Math.max(0, flashAlpha - rawDt * 1.3);
        mage.castAnim = Math.max(0, mage.castAnim - rawDt);
        mage.vx = 0;
        mage.facing = 1;
        if (mage.y < GROUND_Y) {
            mage.vy += 980 * rawDt;
            mage.y = Math.min(GROUND_Y, mage.y + mage.vy * rawDt);
            if (mage.y >= GROUND_Y) mage.vy = 0;
        }
        if (Math.random() < 0.28) {
            particles.push({
                x: Math.random() * W,
                y: GROUND_Y - Math.random() * 20,
                vx: -12 + Math.random() * 24,
                vy: -22 - Math.random() * 35,
                life: 0.9 + Math.random() * 0.8,
                maxLife: 1.7,
                color: Math.random() < 0.5 ? "#ffe28a" : "#ffbe73",
                r: 1.5 + Math.random() * 2.5,
            });
        }
    }

    if (gameRunning && !inDialogue) {
        castCooldown = Math.max(0, castCooldown - dt);
        healCooldown = Math.max(0, healCooldown - dt);
        screenShake = Math.max(0, screenShake - dt * 26);
        flashAlpha = Math.max(0, flashAlpha - dt * 1.3);
        mage.castAnim = Math.max(0, mage.castAnim - dt);

        // Update Grimoire cooldown bars
        document.getElementById("cd-fireball").style.width = `${Math.min(100, (castCooldown / 0.5) * 100)}%`;
        document.getElementById("cd-lightning").style.width = `${Math.min(100, (castCooldown / 0.6) * 100)}%`;
        document.getElementById("cd-heal").style.width = `${Math.min(100, (healCooldown / 4.0) * 100)}%`;

        // Mage movement
        let move = 0;
        if (keys["a"] || keys["arrowleft"]) move -= 1;
        if (keys["d"] || keys["arrowright"]) move += 1;
        mage.vx = move * mage.speed;
        if (move !== 0) {
            mage.facing = move;
            mage.walkPhase += dt * 11;
            mage.stepTimer -= dt;
            if (mage.stepTimer <= 0 && mage.y >= GROUND_Y - 1) {
                spawnParticles(mage.x, GROUND_Y, chapter === 2 ? "#8ce6ff" : "#a378ff", 2, 25);
                mage.stepTimer = 0.14;
            }
        }
        const maxX = boss ? boss.x - 145 : W - 120;
        mage.x = Math.max(105, Math.min(maxX, mage.x + mage.vx * dt));
        mage.vy += 980 * dt;
        mage.y = Math.min(GROUND_Y, mage.y + mage.vy * dt);
        if (mage.y >= GROUND_Y) mage.vy = 0;

        if (chapter < 3) {
            spawnTimer -= dt;
            if (spawnTimer <= 0 && spawned < CHAPTERS[chapter].total && enemies.length < 3) {
                spawnEnemy();
                spawnTimer = CHAPTERS[chapter].spawnDelay;
            }
        }

        // Shadow King Boss AI
        if (boss) {
            boss.bob += dt * (boss.enraged ? 3.8 : 2.5);
            boss.hitFlash = Math.max(0, boss.hitFlash - dt);
            boss.timer -= dt;
            if (boss.timer <= 0) {
                if (boss.phase === "shielded") {
                    boss.phase = "charging";
                    boss.timer = boss.enraged ? 1.25 : 1.45;
                    SFX.bossCharge();
                    addFloatText(boss.x, boss.y - 102, "⚠️ RAISE FIST SHIELD!", "#ff6b9e");
                } else if (boss.phase === "charging") {
                    boss.phase = "attacking";
                    boss.timer = 2.5;
                    bossBolts.push({ x: boss.x - 50, y: boss.y - 10, vx: boss.enraged ? -470 : -410, reflected: false });
                    spawnParticles(boss.x - 50, boss.y - 10, "#ff3b7f", 26, 160);
                } else if (boss.phase === "attacking") {
                    boss.phase = "vulnerable";
                    boss.timer = 3.8;
                    boss.weakness = boss.weakness === "fireball" ? "lightning" : "fireball";
                } else if (boss.phase === "vulnerable") {
                    boss.phase = "shielded";
                    boss.timer = boss.enraged ? 2.0 : 2.4;
                }
            }
        }

        // Boss Shadow Bolts
        for (let i = bossBolts.length - 1; i >= 0; i--) {
            const b = bossBolts[i];
            b.x += b.vx * dt;
            if (Math.random() < 0.85) spawnParticles(b.x, b.y, b.reflected ? "#ffe680" : "#ff3b7f", 1, 55);

            if (!b.reflected && Math.abs(b.x - mage.x) < 50) {
                if (shieldActive) {
                    b.reflected = true;
                    b.vx = 590;
                    hitStop = 0.05;
                    SFX.deflect();
                    spawnParticles(mage.x + 30, mage.y - 48, "#c49bff", 32, 200);
                    addFloatText(mage.x, mage.y - 108, "DEFLECTED!!", "#ffe680");
                    screenShake = 7;
                    if (boss && !boss.deflectSpoken) {
                        boss.deflectSpoken = true;
                        showBossSpeech(CHAPTERS[3].bossMidLines.deflect);
                    }
                } else {
                    hp = Math.max(0, hp - 20);
                    combo = 0; comboText.textContent = "Chain: 0×";
                    SFX.hit();
                    spawnParticles(mage.x, mage.y - 45, "#ff4b6e", 26, 160);
                    addFloatText(mage.x, mage.y - 102, "-20 HP", "#ff4b6e");
                    screenShake = 11;
                    bossBolts.splice(i, 1);
                    if (hp <= 0) showDefeat();
                    continue;
                }
            } else if (b.reflected && boss && Math.abs(b.x - boss.x) < 58) {
                boss.phase = "vulnerable";
                boss.timer = 4.2;
                boss.weakness = boss.weakness === "fireball" ? "lightning" : "fireball";
                hitBoss(65, "#ffe680", true);
                addFloatText(boss.x, boss.y - 118, "AEGIS SHATTERED!", "#ffe680");
                screenShake = 11;
                bossBolts.splice(i, 1);
                continue;
            }
            if (b.x < -40 || b.x > W + 40) bossBolts.splice(i, 1);
        }

        // Player Fireballs
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            const tx = p.target ? p.target.x : W;
            const ty = p.target ? p.target.y : GROUND_Y - 50;
            const dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy) || 1;
            p.x += (dx / dist) * p.speed * dt;
            p.y += (dy / dist) * p.speed * dt;
            if (Math.random() < 0.8) spawnParticles(p.x, p.y, "#ff7b29", 1, 45);

            if (dist < 32 || p.x > W || p.x < 0) {
                if (p.isBossTarget && boss) {
                    const isSuper = boss.weakness === "fireball";
                    hitBoss(isSuper ? 90 : 30, "#ff7b29", isSuper);
                    screenShake = 6;
                } else if (p.target && enemies.includes(p.target)) {
                    const isSuper = p.target.weakness === "fireball";
                    applyDamage(p.target, isSuper ? 100 : 35, "#ff7b29", isSuper);
                    screenShake = 5;
                }
                projectiles.splice(i, 1);
            }
        }

        // Regular Enemies
        for (const e of enemies) {
            const dir = e.x > mage.x ? -1 : 1;
            e.x += dir * e.speed * dt;
            e.bob += dt * 4.2;
            e.hitFlash = Math.max(0, e.hitFlash - dt);

            if (Math.hypot(e.x - mage.x, e.y - (mage.y - 42)) <= 54) {
                const push = e.x >= mage.x ? 1 : -1;
                if (shieldActive) {
                    e.x += push * 135;
                    SFX.shield();
                    spawnParticles(mage.x + push * 40, mage.y - 45, "#c49bff", 24, 175);
                    addFloatText(mage.x, mage.y - 100, "BLOCKED!", "#c49bff");
                    screenShake = 5;
                } else {
                    hp = Math.max(0, hp - 15);
                    combo = 0; comboText.textContent = "Chain: 0×";
                    e.x += push * 85;
                    SFX.hit();
                    spawnParticles(mage.x, mage.y - 45, "#ff4b6e", 20, 140);
                    addFloatText(mage.x, mage.y - 100, "-15 HP", "#ff4b6e");
                    screenShake = 9;
                    if (hp <= 0) showDefeat();
                }
            }
        }
    }

    weather.forEach(w => {
        if (chapter === 2) {
            w.x += w.vx * 0.6 * dt; w.y += w.vy * dt;
            if (w.y > GROUND_Y) { w.y = 0; w.x = Math.random() * W; }
        } else {
            w.x += w.vx * dt; w.y -= w.vy * 0.7 * dt;
            if (w.y < 0) { w.y = GROUND_Y; w.x = Math.random() * W; }
        }
    });
    mist.forEach(m => { m.x -= m.speed * dt; if (m.x + m.w < 0) m.x = W + 60; });
    particles = particles.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; return p.life > 0; });
    bolts = bolts.filter(b => { b.life -= dt; return b.life > 0; });
    floatTexts = floatTexts.filter(t => { t.y -= 38 * dt; t.life -= dt; return t.life > 0; });

    hpFill.style.width = hp + "%";
    hpText.textContent = hp;

    draw(now / 1000);
    requestAnimationFrame(loop);
}

function draw(t) {
    ctx.save();
    if (screenShake > 0) ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);

    // 1. Rich Chapter Sky (with smooth Dawn Epilogue transition in Act III)
    const d = chapter === 3 ? dawnProgress : 0;
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    if (chapter === 1) { sky.addColorStop(0, "#080515"); sky.addColorStop(0.55, "#190f35"); sky.addColorStop(1, "#331b4a"); }
    else if (chapter === 2) { sky.addColorStop(0, "#040d1f"); sky.addColorStop(0.55, "#0c2547"); sky.addColorStop(1, "#1c476e"); }
    else {
        sky.addColorStop(0, lerpHex("#100312", "#263b6e", d));
        sky.addColorStop(0.55, lerpHex("#2d0928", "#d4735e", d));
        sky.addColorStop(1, lerpHex("#541232", "#ffe099", d));
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Aurora Borealis in Act II
    if (chapter === 2) {
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(0, 120 + i * 28);
            for (let x = 0; x <= W; x += 60) {
                ctx.lineTo(x, 110 + i * 26 + Math.sin(x * 0.008 + t * 0.9 + i) * 28);
            }
            ctx.lineTo(W, 0); ctx.lineTo(0, 0); ctx.closePath();
            ctx.fillStyle = i === 1 ? "rgba(75, 255, 210, 0.06)" : "rgba(110, 175, 255, 0.05)";
            ctx.fill();
        }
    }

    // Stars (fade out as dawn breaks)
    const starFade = 1 - d;
    if (starFade > 0.02) {
        stars.forEach(s => {
            ctx.fillStyle = `rgba(240, 230, 255, ${(0.28 + 0.55 * Math.sin(t * 2.2 + s.phase)) * starFade})`;
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        });
    }

    // Moon / Blood Eclipse -> Rising Dawn Sun
    if (chapter === 3) {
        if (d < 0.95) {
            ctx.save();
            ctx.globalAlpha = 1 - d;
            const corona = ctx.createRadialGradient(795, 90, 28, 795, 90, 90 + Math.sin(t * 3) * 8);
            corona.addColorStop(0, "rgba(255, 50, 110, 0.85)"); corona.addColorStop(1, "rgba(255, 30, 90, 0)");
            ctx.fillStyle = corona; ctx.beginPath(); ctx.arc(795, 90, 95, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ff4275"; ctx.beginPath(); ctx.arc(795, 90, 36, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#120412"; ctx.beginPath(); ctx.arc(795, 90, 29, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
        if (d > 0.05) {
            const sunY = lerp(GROUND_Y + 35, 228, d);
            const sunGlow = ctx.createRadialGradient(795, sunY, 18, 795, sunY, 190 * d + 30);
            sunGlow.addColorStop(0, `rgba(255, 238, 175, ${0.9 * d})`);
            sunGlow.addColorStop(0.45, `rgba(255, 185, 95, ${0.42 * d})`);
            sunGlow.addColorStop(1, "rgba(255, 160, 80, 0)");
            ctx.fillStyle = sunGlow; ctx.beginPath(); ctx.arc(795, sunY, 220, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(255, 245, 200, ${Math.min(1, d * 1.2)})`;
            ctx.beginPath(); ctx.arc(795, sunY, 34, 0, Math.PI * 2); ctx.fill();
        }
    } else {
        ctx.fillStyle = chapter === 2 ? "#e3f6ff" : "#fff2cc";
        ctx.shadowColor = chapter === 2 ? "#9ce2ff" : "#ffe1a0"; ctx.shadowBlur = 32;
        ctx.beginPath(); ctx.arc(805, 82, 30, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = chapter === 2 ? "#081933" : "#0e0a22";
        ctx.beginPath(); ctx.arc(818, 75, 27, 0, Math.PI * 2); ctx.fill();
    }

    // 2. Parallax Mountains
    ctx.fillStyle = chapter === 2 ? "#0a1c36" : chapter === 3 ? lerpHex("#20071b", "#45293b", d) : "#120b24";
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(130, 255); ctx.lineTo(290, 320); ctx.lineTo(490, 235);
    ctx.lineTo(710, 315); ctx.lineTo(880, 245); ctx.lineTo(W, 295);
    ctx.lineTo(W, GROUND_Y); ctx.closePath(); ctx.fill();

    // 3. Detailed Chapter Architecture
    if (chapter === 1) {
        // Distant village rooftops with warm lit windows
        houses.forEach((hs, idx) => {
            ctx.fillStyle = "#18102b";
            ctx.fillRect(hs.x, GROUND_Y - hs.h, hs.w, hs.h);
            ctx.beginPath();
            ctx.moveTo(hs.x - 8, GROUND_Y - hs.h);
            ctx.lineTo(hs.x + hs.w / 2, GROUND_Y - hs.h - 26);
            ctx.lineTo(hs.x + hs.w + 8, GROUND_Y - hs.h);
            ctx.closePath(); ctx.fill();
            // Warm glowing cottage windows
            ctx.fillStyle = idx % 2 === 0 ? "rgba(255, 198, 102, 0.78)" : "rgba(255, 165, 82, 0.55)";
            ctx.fillRect(hs.x + 14, GROUND_Y - hs.h + 18, 12, 16);
            ctx.fillRect(hs.x + hs.w - 26, GROUND_Y - hs.h + 18, 12, 16);
        });
        // Stone Watchtower Gate on left + flickering lantern
        ctx.fillStyle = "#22183a";
        ctx.fillRect(10, 195, 76, GROUND_Y - 195);
        ctx.fillRect(4, 180, 22, 18); ctx.fillRect(36, 180, 22, 18); ctx.fillRect(68, 180, 22, 18);
        const fl = 56 + Math.sin(t * 13) * 6;
        const lg = ctx.createRadialGradient(88, 282, 4, 88, 282, fl);
        lg.addColorStop(0, "rgba(255, 205, 110, 0.95)"); lg.addColorStop(1, "rgba(255, 130, 40, 0)");
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(88, 282, fl, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffecad"; ctx.fillRect(84, 276, 8, 13);
    } else if (chapter === 2) {
        // Layered snow-dusted pine forest
        [40, 130, 240, 390, 540, 680, 810, 910].forEach((px, i) => {
            const th = 120 + (i % 3) * 32;
            ctx.fillStyle = i % 2 === 0 ? "#0e2642" : "#133357";
            ctx.beginPath(); ctx.moveTo(px, GROUND_Y - th); ctx.lineTo(px - 36, GROUND_Y); ctx.lineTo(px + 36, GROUND_Y); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(215, 245, 255, 0.25)";
            ctx.beginPath(); ctx.moveTo(px, GROUND_Y - th); ctx.lineTo(px - 14, GROUND_Y - th + 35); ctx.lineTo(px + 14, GROUND_Y - th + 35); ctx.closePath(); ctx.fill();
        });
    } else {
        // Crumbling Gothic Obsidian Cathedral Arches
        ctx.fillStyle = lerpHex("#1c071b", "#331e2c", d);
        [90, 310, 560, 860].forEach(ax => {
            ctx.fillRect(ax - 14, 150, 28, GROUND_Y - 150);
            ctx.beginPath(); ctx.moveTo(ax - 18, 150); ctx.lineTo(ax, 108); ctx.lineTo(ax + 18, 150); ctx.closePath(); ctx.fill();
        });
    }

    // 4. Cobblestone Ground + Dynamic Spell Lighting
    ctx.fillStyle = chapter === 2 ? "#0c1f36" : chapter === 3 ? lerpHex("#180615", "#291a24", d) : "#110c20";
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    // Subtle cobblestones
    ctx.fillStyle = "rgba(255,255,255,0.035)";
    for (let cx = 12; cx < W; cx += 46) ctx.fillRect(cx, GROUND_Y + 8, 34, 8);
    for (let cx = 32; cx < W; cx += 46) ctx.fillRect(cx, GROUND_Y + 24, 34, 8);

    // Dynamic ground light pools under flying fireballs & boss bolts
    projectiles.forEach(p => {
        const gl = ctx.createRadialGradient(p.x, GROUND_Y + 6, 4, p.x, GROUND_Y + 6, 75);
        gl.addColorStop(0, "rgba(255, 130, 45, 0.35)"); gl.addColorStop(1, "rgba(255, 130, 45, 0)");
        ctx.fillStyle = gl; ctx.fillRect(p.x - 75, GROUND_Y - 10, 150, 36);
    });
    bossBolts.forEach(b => {
        const gl = ctx.createRadialGradient(b.x, GROUND_Y + 6, 4, b.x, GROUND_Y + 6, 85);
        gl.addColorStop(0, b.reflected ? "rgba(255, 225, 110, 0.38)" : "rgba(255, 45, 105, 0.38)");
        gl.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gl; ctx.fillRect(b.x - 85, GROUND_Y - 10, 170, 36);
    });

    mist.forEach(m => {
        const mg = ctx.createRadialGradient(m.x + m.w / 2, m.y, 10, m.x + m.w / 2, m.y, m.w / 2);
        const ch3Mist = d > 0.35 ? "rgba(255, 200, 120, 0.14)" : "rgba(255, 65, 130, 0.12)";
        mg.addColorStop(0, chapter === 2 ? "rgba(130, 215, 255, 0.14)" : chapter === 3 ? ch3Mist : "rgba(155, 115, 225, 0.14)");
        mg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = mg; ctx.fillRect(m.x, m.y - 38, m.w, 64);
    });
    ctx.strokeStyle = chapter === 2 ? "rgba(140, 225, 255, 0.32)" : chapter === 3 ? (d > 0.35 ? "rgba(255, 210, 135, 0.42)" : "rgba(255, 100, 150, 0.32)") : "rgba(190, 150, 255, 0.28)";
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(W, GROUND_Y); ctx.stroke();

    weather.forEach(w => {
        ctx.fillStyle = chapter === 2 ? "rgba(225, 248, 255, 0.72)" : chapter === 3 ? (d > 0.35 ? "rgba(255, 226, 140, 0.65)" : "rgba(255, 95, 155, 0.52)") : "rgba(255, 170, 95, 0.48)";
        ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
    });

    // 5. Lyra's Arcane Rune Circle
    const runeColor = SPELL_COLORS[activeSpell] || SPELL_COLORS.idle;
    ctx.save();
    ctx.translate(mage.x, GROUND_Y + 2); ctx.scale(1, 0.28);
    ctx.strokeStyle = runeColor; ctx.lineWidth = 3; ctx.shadowColor = runeColor; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 25, t * 2.2, t * 2.2 + Math.PI * 1.45); ctx.stroke();
    ctx.restore(); ctx.shadowBlur = 0;

    // 6. Lyra (Detailed Apprentice Mage + Floating Grimoire)
    const sway = Math.abs(mage.vx) > 5 ? Math.sin(mage.walkPhase) * 3 : Math.sin(t * 2.5) * 1.2;
    const lean = mage.castAnim > 0 ? mage.facing * 9 : 0;
    const mx = mage.x + lean, my = mage.y;

    // Floating Spellbook behind shoulder
    const bx = mx - mage.facing * 26, byBook = my - 60 + Math.sin(t * 3.8) * 5;
    ctx.fillStyle = "#5c2e91"; ctx.shadowColor = runeColor; ctx.shadowBlur = 10;
    ctx.fillRect(bx - 7, byBook - 9, 14, 18);
    ctx.fillStyle = "#ffe599"; ctx.fillRect(bx - 4, byBook - 6, 8, 12);
    ctx.shadowBlur = 0;

    // Layered cloak + gold mantle
    ctx.fillStyle = "#342061";
    ctx.beginPath(); ctx.moveTo(mx, my - 74 + sway); ctx.lineTo(mx - 26 - mage.facing * 6, my); ctx.lineTo(mx + 22, my); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#4b2e87";
    ctx.beginPath(); ctx.moveTo(mx, my - 70 + sway); ctx.lineTo(mx - 16, my - 38 + sway); ctx.lineTo(mx + 16, my - 38 + sway); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#f2c472"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx, my - 56 + sway); ctx.lineTo(mx + mage.facing * 7, my - 4); ctx.stroke();
    // Pointed mage hood & glowing eyes
    ctx.fillStyle = "#573799";
    ctx.beginPath(); ctx.arc(mx, my - 73 + sway, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(mx - 12, my - 82 + sway); ctx.lineTo(mx - mage.facing * 18, my - 98 + sway); ctx.lineTo(mx + 10, my - 84 + sway); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe48a"; ctx.fillRect(mx + mage.facing * 5, my - 76 + sway, 4, 3);
    // Ornate crystal staff
    const sx = mx + mage.facing * 28;
    ctx.strokeStyle = "#916b45"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(mx + mage.facing * 18, my - 2); ctx.lineTo(sx, my - 80 + sway); ctx.stroke();
    ctx.fillStyle = runeColor; ctx.shadowColor = runeColor; ctx.shadowBlur = mage.castAnim > 0 ? 30 : 18;
    ctx.beginPath(); ctx.moveTo(sx, my - 94 + sway); ctx.lineTo(sx + 8, my - 83 + sway); ctx.lineTo(sx, my - 73 + sway); ctx.lineTo(sx - 8, my - 83 + sway); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;

    if (shieldActive) {
        ctx.strokeStyle = "#c9a3ff"; ctx.lineWidth = 3.5; ctx.shadowColor = "#a86eff"; ctx.shadowBlur = 22;
        ctx.beginPath(); ctx.arc(mx, my - 46, 56, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(180, 120, 255, 0.14)"; ctx.beginPath(); ctx.arc(mx, my - 46, 56, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
    }

    // 7. Malakor — Winged Shadow King Boss
    if (boss) {
        const by = boss.y + Math.sin(boss.bob) * 7;
        // Shadow wings
        ctx.fillStyle = boss.enraged ? "rgba(130, 12, 58, 0.85)" : "rgba(38, 12, 56, 0.85)";
        ctx.beginPath();
        ctx.moveTo(boss.x, by - 36); ctx.lineTo(boss.x - 95, by - 90 + Math.sin(t * 4) * 12);
        ctx.lineTo(boss.x - 70, by + 18); ctx.lineTo(boss.x, by - 8);
        ctx.lineTo(boss.x + 70, by + 18); ctx.lineTo(boss.x + 95, by - 90 + Math.sin(t * 4) * 12);
        ctx.closePath(); ctx.fill();

        // Towering cloak
        ctx.fillStyle = boss.hitFlash > 0 ? "#ffffff" : "#220a2e";
        ctx.shadowColor = boss.enraged ? "#ff2e63" : "#a83bff"; ctx.shadowBlur = 26;
        ctx.beginPath(); ctx.moveTo(boss.x, by - 66); ctx.lineTo(boss.x - 48, GROUND_Y); ctx.lineTo(boss.x + 48, GROUND_Y); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;

        // Crowned helm & glowing eyes
        ctx.fillStyle = "#3c1654"; ctx.beginPath(); ctx.arc(boss.x, by - 60, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffbe73";
        ctx.beginPath();
        ctx.moveTo(boss.x - 22, by - 78); ctx.lineTo(boss.x - 16, by - 98); ctx.lineTo(boss.x - 6, by - 82);
        ctx.lineTo(boss.x, by - 106); ctx.lineTo(boss.x + 6, by - 82); ctx.lineTo(boss.x + 16, by - 98);
        ctx.lineTo(boss.x + 22, by - 78); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ff3b7f"; ctx.shadowColor = "#ff1f5a"; ctx.shadowBlur = 16;
        ctx.fillRect(boss.x - 12, by - 64, 7, 5); ctx.fillRect(boss.x + 4, by - 64, 7, 5);
        ctx.shadowBlur = 0;

        if (boss.phase === "shielded") {
            ctx.strokeStyle = "#b56eff"; ctx.lineWidth = 4; ctx.shadowColor = "#9933ff"; ctx.shadowBlur = 24;
            ctx.beginPath(); ctx.arc(boss.x, by - 14, 74, 0, Math.PI * 2); ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.font = "bold 15px Segoe UI"; ctx.textAlign = "center"; ctx.fillStyle = "#d9b3ff";
            ctx.fillText("🛡️ DARK AEGIS UP", boss.x, by - 120);
        } else if (boss.phase === "charging") {
            const pulse = 18 + Math.sin(t * 26) * 6;
            ctx.fillStyle = "#ff3b7f"; ctx.shadowColor = "#ff1f5a"; ctx.shadowBlur = 28;
            ctx.beginPath(); ctx.arc(boss.x - 50, by - 10, pulse, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center"; ctx.fillStyle = "#ff8fb5";
            ctx.fillText("⚠️ SHADOW BOLT — USE FIST SHIELD!", boss.x - 30, by - 120);
        } else if (boss.phase === "vulnerable") {
            ctx.font = "bold 22px Segoe UI"; ctx.textAlign = "center"; ctx.fillStyle = "#ffe680";
            ctx.fillText(boss.weakness === "fireball" ? "🔥 STRIKE WITH FIREBALL!" : "⚡ STRIKE WITH LIGHTNING!", boss.x - 20, by - 120);
        }

        // Boss HP Bar
        ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(260, 16, 440, 14);
        const grad = ctx.createLinearGradient(260, 0, 700, 0);
        grad.addColorStop(0, "#ff2e63"); grad.addColorStop(1, boss.enraged ? "#ff9f43" : "#b53dff");
        ctx.fillStyle = grad; ctx.fillRect(260, 16, 440 * (boss.hp / boss.maxHp), 14);
        ctx.strokeStyle = "rgba(255,200,255,0.45)"; ctx.strokeRect(260, 16, 440, 14);
        ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
        ctx.fillText(`MALAKOR, THE SHADOW KING${boss.enraged ? " (ENRAGED)" : ""} — ${boss.hp} / ${boss.maxHp}`, 480, 44);
    }

    // Boss Bolts
    bossBolts.forEach(b => {
        ctx.fillStyle = b.reflected ? "#ffe680" : "#ff2e63";
        ctx.shadowColor = b.reflected ? "#ffb84d" : "#ff1f5a"; ctx.shadowBlur = 28;
        ctx.beginPath(); ctx.arc(b.x, b.y, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
    });

    // 8. Detailed Enemies
    enemies.forEach(e => {
        const y = e.y + Math.sin(e.bob) * (e.type === "ice" ? 8 : 2.5);
        if (e.type === "ice") {
            // Spectral Frost Wraith
            ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#56d4ff";
            ctx.shadowColor = "#38c5ff"; ctx.shadowBlur = 22;
            ctx.beginPath(); ctx.arc(e.x, y - 16, 20, Math.PI, 0);
            ctx.lineTo(e.x + 24, y + 28); ctx.lineTo(e.x + 10, y + 14); ctx.lineTo(e.x, y + 30);
            ctx.lineTo(e.x - 10, y + 14); ctx.lineTo(e.x - 24, y + 26); ctx.closePath(); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#08172b"; ctx.fillRect(e.x - 9, y - 18, 5, 5); ctx.fillRect(e.x + 3, y - 18, 5, 5);
            // Orbiting ice crystal
            const ox = e.x + Math.cos(t * 4.5 + e.bob) * 30, oy = y - 4 + Math.sin(t * 4.5 + e.bob) * 10;
            ctx.fillStyle = "#d4f7ff";
            ctx.beginPath(); ctx.moveTo(ox, oy - 7); ctx.lineTo(ox + 4, oy); ctx.lineTo(ox, oy + 7); ctx.lineTo(ox - 4, oy); ctx.closePath(); ctx.fill();
        } else {
            // Hollowed Iron Sentinel with Shield & Halberd
            ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#67728a";
            ctx.fillRect(e.x - 24, y - 22, 48, 48);
            ctx.fillStyle = "#414a5e"; ctx.fillRect(e.x - 16, y - 42, 32, 22);
            ctx.beginPath(); ctx.moveTo(e.x - 16, y - 35); ctx.lineTo(e.x - 28, y - 48); ctx.lineTo(e.x - 10, y - 42); ctx.fill();
            ctx.beginPath(); ctx.moveTo(e.x + 16, y - 35); ctx.lineTo(e.x + 28, y - 48); ctx.lineTo(e.x + 10, y - 42); ctx.fill();
            // Rune shield on front
            ctx.fillStyle = "#2d3547"; ctx.fillRect(e.x - 32, y - 16, 12, 36);
            ctx.strokeStyle = "#7ce8ff"; ctx.lineWidth = 1.5; ctx.strokeRect(e.x - 32, y - 16, 12, 36);
            // Glowing crimson visor
            ctx.fillStyle = "#ff5454"; ctx.shadowColor = "#ff3333"; ctx.shadowBlur = 12;
            ctx.fillRect(e.x - 10, y - 33, 18, 4); ctx.shadowBlur = 0;
        }
        ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText(e.weakness === "fireball" ? "🔥" : "⚡", e.x, y - 56);
        ctx.fillStyle = "rgba(0,0,0,0.68)"; ctx.fillRect(e.x - 22, y - 49, 44, 5);
        ctx.fillStyle = e.type === "ice" ? "#5ed4ff" : "#ff9f6b";
        ctx.fillRect(e.x - 22, y - 49, 44 * (e.hp / e.maxHp), 5);
    });

    // Fireballs & Lightning
    projectiles.forEach(p => {
        ctx.fillStyle = "#ffb84d"; ctx.shadowColor = "#ff5e1a"; ctx.shadowBlur = 26;
        ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff8d6"; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
    });
    bolts.forEach(b => {
        ctx.strokeStyle = "#a6f6ff"; ctx.lineWidth = 4.5; ctx.shadowColor = "#42dcff"; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.moveTo(b.x, 0); ctx.lineTo(b.x - 18, b.y * 0.35); ctx.lineTo(b.x + 16, b.y * 0.65); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.shadowBlur = 0;
    });

    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    floatTexts.forEach(ft => {
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center"; ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    if (flashAlpha > 0) {
        ctx.fillStyle = flashColor; ctx.globalAlpha = flashAlpha;
        ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    }
    ctx.restore();
}

requestAnimationFrame(loop);