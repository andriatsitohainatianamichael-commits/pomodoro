// --- SÉLECTION DES ÉLÉMENTS DOM ---
const appContainer = document.querySelector('.app-container');
const affichageTravail = document.querySelector('.affichageT');
const affichagePause = document.querySelector('.affichageP');
const blocTravail = document.getElementById('bloc-travail');
const blocPause = document.getElementById('bloc-pause');
const statusBadge = document.getElementById('status-badge');
const statusText = document.getElementById('status-text');
const progressBar = document.getElementById('progress-bar');

const btnGo = document.querySelector('.b1');
const btnPause = document.querySelector('.b2');
const btnReset = document.querySelector('.b3');

const btnTheme = document.getElementById('btn-theme');
const themeNameEl = document.getElementById('theme-name');
const btnSound = document.getElementById('btn-sound');
const btnTestMode = document.getElementById('btn-test-mode');

const cyclesCountEl = document.getElementById('cycles-count');
const focusTimeEl = document.getElementById('focus-time');

// --- LISTE DES THÈMES ALÉATOIRES ---
const THEMES = [
    { id: '0', label: 'Midnight Neon' },
    { id: '1', label: 'Sunset Coral' },
    { id: '2', label: 'Nordic Mint' },
    { id: '3', label: 'Royal Violet' },
    { id: '4', label: 'Cyber Amber' },
    { id: '5', label: 'Sakura Light' }
];

// --- CONFIGURATION DES DURÉES (EN SECONDES) ---
let T_INIT = 1500; // 25 min
let T_REP = 300;   // 5 min

let tempsInitial = T_INIT;
let tempsDeRepos = T_REP;
let pause = false;
let chronoEnMarche = false;
let timer = null;

let nbDeCycles = 0;
let totalFocusSecondes = 0;
let sonActive = true;
let modeTest = false;

// --- GESTION DU THÈME ALÉATOIRE ---
function appliquerTheme(index, animer = true) {
    const theme = THEMES[index] || THEMES[0];
    document.documentElement.setAttribute('data-theme', theme.id);
    localStorage.setItem('pomodoro-theme-index', index);
    themeNameEl.innerText = theme.label;

    if (animer) {
        btnTheme.classList.remove('rolling');
        void btnTheme.offsetWidth; // relance l'animation du dé
        btnTheme.classList.add('rolling');

        appContainer.classList.remove('theme-flash');
        void appContainer.offsetWidth;
        appContainer.classList.add('theme-flash');
    }
}

const savedIndex = parseInt(localStorage.getItem('pomodoro-theme-index'), 10);
let currentThemeIndex = !isNaN(savedIndex) && THEMES[savedIndex] ? savedIndex : 0;
appliquerTheme(currentThemeIndex, false);

btnTheme.addEventListener('click', () => {
    // Choisit un index différent de l'actuel pour garantir un vrai changement
    let nextIndex;
    do {
        nextIndex = Math.floor(Math.random() * THEMES.length);
    } while (nextIndex === currentThemeIndex && THEMES.length > 1);

    currentThemeIndex = nextIndex;
    appliquerTheme(currentThemeIndex, true);
});

// --- SYNTHÉTISEUR AUDIO ---
function jouerNotification(type) {
    if (!sonActive) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(type === 'travail' ? 880 : 587.33, ctx.currentTime);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

    osc.start();
    osc.stop(ctx.currentTime + 0.6);
}

btnSound.addEventListener('click', () => {
    sonActive = !sonActive;
    btnSound.innerText = sonActive ? '🔊' : '🔇';
});

// --- FORMATAGE & AFFICHAGE ---
function formaterTemps(secondes) {
    const mins = Math.trunc(secondes / 60);
    const secs = secondes % 60;
    return `${mins < 10 ? '0' + mins : mins}:${secs < 10 ? '0' + secs : secs}`;
}

function animerTick(el) {
    el.classList.remove('tick');
    void el.offsetWidth;
    el.classList.add('tick');
}

function animerStat(el) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
}

function mettreAJourAffichage(avecTick = false) {
    affichageTravail.innerText = formaterTemps(tempsInitial);
    affichagePause.innerText = formaterTemps(tempsDeRepos);

    statusBadge.classList.toggle('running', chronoEnMarche && !pause);

    if (tempsInitial > 0) {
        blocTravail.classList.add('active-bloc');
        blocPause.classList.remove('active-bloc');
        statusBadge.classList.remove('rest-mode');
        statusText.innerText = chronoEnMarche
            ? (pause ? 'En pause' : 'Session de travail')
            : 'Prêt à travailler';

        const pourcentage = (tempsInitial / T_INIT) * 100;
        progressBar.style.width = `${pourcentage}%`;
        document.title = `${formaterTemps(tempsInitial)} • Travail`;

        if (avecTick && chronoEnMarche && !pause) animerTick(affichageTravail);
    } else {
        blocTravail.classList.remove('active-bloc');
        blocPause.classList.add('active-bloc');
        statusBadge.classList.add('rest-mode');
        statusText.innerText = pause ? 'En pause' : 'Temps de repos';

        const pourcentage = (tempsDeRepos / T_REP) * 100;
        progressBar.style.width = `${pourcentage}%`;
        document.title = `${formaterTemps(tempsDeRepos)} • Repos`;

        if (avecTick && chronoEnMarche && !pause) animerTick(affichagePause);
    }
}

mettreAJourAffichage(false);

// --- LOGIQUE DU CHRONOMÈTRE ---
btnGo.addEventListener('click', () => {
    if (!chronoEnMarche) {
        chronoEnMarche = true;
        btnGo.disabled = true;
        btnPause.disabled = false;

        timer = setInterval(() => {
            if (!pause) {
                if (tempsInitial > 0) {
                    tempsInitial--;
                    totalFocusSecondes++;
                    focusTimeEl.innerText = `${Math.floor(totalFocusSecondes / 60)} min`;

                    if (tempsInitial === 0) {
                        jouerNotification('travail');
                    }
                } else if (tempsDeRepos > 0) {
                    tempsDeRepos--;

                    if (tempsDeRepos === 0) {
                        jouerNotification('repos');
                    }
                } else {
                    nbDeCycles++;
                    cyclesCountEl.innerText = nbDeCycles;
                    animerStat(cyclesCountEl);
                    tempsInitial = T_INIT;
                    tempsDeRepos = T_REP;
                }
                mettreAJourAffichage(true);
            }
        }, 1000);

        mettreAJourAffichage(false);
    }
});

btnPause.addEventListener('click', () => {
    if (chronoEnMarche) {
        pause = !pause;
        btnPause.innerText = pause ? '▶ Reprendre' : '⏸ Pause';
        mettreAJourAffichage(false);
    }
});

function reinitialiserChrono() {
    clearInterval(timer);
    chronoEnMarche = false;
    pause = false;
    tempsInitial = T_INIT;
    tempsDeRepos = T_REP;

    btnGo.disabled = false;
    btnPause.disabled = true;
    btnPause.innerText = '⏸ Pause';
    document.title = 'Pomodoro Studio — Thèmes Aléatoires';
    mettreAJourAffichage(false);
}

btnReset.addEventListener('click', () => {
    nbDeCycles = 0;
    totalFocusSecondes = 0;
    cyclesCountEl.innerText = '0';
    focusTimeEl.innerText = '0 min';
    reinitialiserChrono();
});

// --- MODE TEST RAPIDE (5s / 3s) ---
btnTestMode.addEventListener('click', () => {
    modeTest = !modeTest;
    if (modeTest) {
        T_INIT = 5;
        T_REP = 3;
        btnTestMode.classList.add('active-test');
        btnTestMode.innerText = '⚡ Test (5s/3s)';
    } else {
        T_INIT = 1500;
        T_REP = 300;
        btnTestMode.classList.remove('active-test');
        btnTestMode.innerText = '⚡ Test';
    }
    reinitialiserChrono();
});