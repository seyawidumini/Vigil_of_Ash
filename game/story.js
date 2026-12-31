// Vigil of Ash — 3-Act Dark-Fantasy Storyline & Reactive Dialogue

const CHARACTERS = {
    rowan: { name: "Elder Rowan", title: "Watchtower Keeper", color: "#ffcf7d", sigil: "🕯️" },
    lyra: { name: "Lyra", title: "Apprentice of Ash", color: "#c99eff", sigil: "✨" },
    boss: { name: "Malakor", title: "The Shadow King", color: "#ff4d7e", sigil: "👑" },
};

const CHAPTERS = {
    1: {
        id: 1,
        code: "ACT I",
        name: "The Village Gate",
        subtitle: "The Lanterns Go Cold",
        total: 6,
        spawnDelay: 2.35,
        speedMult: 1.0,
        intro: [
            { speaker: "rowan", text: "Lyra! The river-wards just shattered. The High Order hasn't answered our signal fires..." },
            { speaker: "lyra", text: "Then the gate falls to me. My hands still remember the four sigils—Fire, Storm, Aegis, and Mend." },
            { speaker: "rowan", text: "Watch their sigils closely! Burn the Frost Wraiths with Open Palm, shatter the Iron Sentinels with Peace, and raise a Fist when they close in!" },
        ],
        outro: [
            { speaker: "rowan", text: "By the embers... you held the wall alone! Look north—the blue aurora is bleeding through the pines." },
            { speaker: "lyra", text: "That's where the Order's banners vanished. If I wait here, the village won't survive until dawn. I'm going in." },
        ],
    },
    2: {
        id: 2,
        code: "ACT II",
        name: "The Frozen Forest",
        subtitle: "Where the Order Fell",
        total: 8,
        spawnDelay: 1.75,
        speedMult: 1.3,
        intro: [
            { speaker: "lyra", text: "Frozen cloaks... shattered staves. The Shadow King ambushed the entire Order right here in the snow." },
            { speaker: "boss", text: "A lone apprentice carrying a dying spark? How charming. Come, little lantern—let my hounds test your reflexes." },
            { speaker: "lyra", text: "Faster waves from the treeline. Keep moving, weave fast, and don't break the chain!" },
        ],
        outro: [
            { speaker: "lyra", text: "The snow is melting into black ash... the Obsidian Spire lies just ahead." },
            { speaker: "boss", text: "Enough games. Step beneath the Blood Eclipse, apprentice, and witness the end of Ashenvale." },
        ],
    },
    3: {
        id: 3,
        code: "ACT III",
        name: "The Obsidian Spire",
        subtitle: "Crown of Cinders",
        total: 1,
        spawnDelay: 99,
        speedMult: 1.0,
        intro: [
            { speaker: "boss", text: "Your Order's grandmasters could not pierce my Dark Aegis. What hope has an apprentice?" },
            { speaker: "rowan", text: "Lyra—through the lantern! His own Shadow Bolt is the key! Raise your Fist Shield right before it hits to hurl it back and shatter his armor!" },
            { speaker: "lyra", text: "Deflect his curse, then strike his exposed weakness. For Ashenvale!" },
        ],
        bossMidLines: {
            deflect: "Impossible! My own curse turned against me?!",
            enrage: "Enough!! Let the eclipse consume you—rise, Wraiths of Frost!",
            lowHp: "No... a mere spark cannot snuff out the Eternal Night!",
        },
        outro: [
            { speaker: "rowan", text: "The eclipse is breaking! Look east, Lyra—the first gold of dawn is touching the rooftops!" },
            { speaker: "lyra", text: "Ashenvale still stands. And the vigil is finally over." },
        ],
    },
};