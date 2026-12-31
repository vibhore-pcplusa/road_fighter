<?php
// Version = newest modification time of the CSS/JS, so the browser can cache between deploys
// (previously time() changed on every request and forced a full re-download each visit).
$assetVersion = filemtime(__DIR__ . '/style.css');
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__ . '/src', FilesystemIterator::SKIP_DOTS)) as $f) {
    if ($f->getExtension() === 'js') { $assetVersion = max($assetVersion, $f->getMTime()); }
}
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Road Fighter</title>
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />

  <!-- link external stylesheet -->
  <link rel="stylesheet" href="style.css?v=<?= $assetVersion ?>">
  <!-- Fetch the ES-module graph in parallel instead of discovering it one import at a time -->
  <link rel="modulepreload" href="src/assets/imageLoader.js">
  <link rel="modulepreload" href="src/audio/soundManager.js">
  <link rel="modulepreload" href="src/core/constants.js">
  <link rel="modulepreload" href="src/core/state.js">
  <link rel="modulepreload" href="src/game/bullets.js">
  <link rel="modulepreload" href="src/game/coins.js">
  <link rel="modulepreload" href="src/game/floatingText.js">
  <link rel="modulepreload" href="src/game/gameLoop.js">
  <link rel="modulepreload" href="src/game/obstacles.js">
  <link rel="modulepreload" href="src/game/player.js">
  <link rel="modulepreload" href="src/game/trees.js">
  <link rel="modulepreload" href="src/ui/gameOverScreen.js">
  <link rel="modulepreload" href="src/ui/gameRenderer.js">
  <link rel="modulepreload" href="src/ui/panels.js">
  <link rel="modulepreload" href="src/ui/rendering.js">
  <link rel="modulepreload" href="src/utils/collision.js">
  <link rel="modulepreload" href="src/utils/dailyTracker.js">
  <link rel="modulepreload" href="src/utils/helpers.js">
  <link rel="modulepreload" href="src/utils/rpsGame.js">
  <link rel="modulepreload" href="src/utils/storage.js">
</head>
<body>
  <div id="game-wrap" style="background-color:transparent">
    <div id="hudOverlay" class="hud-overlay">
      <button id="settingsToggle" class="settings-toggle" type="button" aria-label="Open shortcuts" aria-expanded="false">
        <img src="assets/settings.png" alt="Settings" />
      </button>
      <div id="quickMenu" class="quick-menu">
          <!-- Order: rewards & progress first, play extras next, setup/help/share last -->
          <button class="quick-action" data-panel="daily" style="background-color: #FBC02D; color: #111;"><span class="qa-icon">🎁</span>Daily Rewards</button>
          <button class="quick-action" data-panel="shop" style="background-color: #7B1FA2;"><span class="qa-icon">🛒</span>Shop</button>
          <button class="quick-action" data-panel="leaders" style="background-color: #0097A7;"><span class="qa-icon">🏆</span>Leaders</button>
          <button class="quick-action" data-panel="stats" style="background-color: #1976D2;"><span class="qa-icon">📊</span>Stats</button>
          <button class="quick-action" id="rpsGameBtn" data-panel="rps" style="background-color: #388E3C;"><span class="qa-icon">✌️</span>Rock Paper Scissors</button>
          <button class="quick-action" data-panel="settings" style="background-color: #455A64;"><span class="qa-icon">🎮</span>Controls Setup</button>
          <button class="quick-action" data-panel="controls" style="background-color: #F57C00;"><span class="qa-icon">❓</span>Help</button>
          <button class="quick-action" data-panel="share" style="background-color: #C2185B;"><span class="qa-icon">📤</span>Share</button>
          <button class="quick-action" id="exitAppBtn" data-panel="exit" style="background-color: #546E7A; display: none;"><span class="qa-icon">🚪</span>Exit</button>
      </div>
    </div>
    <canvas id="game" width="720" height="1200"></canvas> <!-- increased logical canvas default -->
    <!-- All game UI (controls, panels, leaders) rendered inside canvas now -->
    <div id="missileOverlay" class="missile-overlay" style="display:none">
      <button id="missileToggle" class="missile-toggle" type="button" aria-label="Fire missile">
        <span class="missile-icon">🚀</span><span id="missileCount" class="missile-count">0</span>
      </button>
    </div>
    <div id="gunOverlay" class="gun-overlay">
      <button id="gunToggle" class="gun-toggle" type="button" aria-label="Shoot">
        <svg class="gun-icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <!-- grip (angled back), then slide on top -->
          <path fill="currentColor" d="M36 30h15l5.5 23.5a3 3 0 0 1-2.9 3.7h-8.2a3 3 0 0 1-2.9-2.3z"/>
          <path fill="rgba(0,0,0,.28)" d="M41 38h9l3 12h-9z"/>
          <rect x="5" y="15" width="52" height="16" rx="4" fill="currentColor"/>
          <rect x="3" y="18" width="6" height="9" rx="2" fill="currentColor"/>
          <path fill="currentColor" d="M10 12h5v4h-5zM49 12h6v4h-6z"/>
          <path fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.8" stroke-linecap="round" d="M44 19v8M48 19v8M52 19v8M20 20h12"/>
          <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M35 31v5.5a5 5 0 0 1-5 5h-3a4.500 4.500 0 0 1-4.500-4.500V31"/>
          <path fill="currentColor" d="M29 31.500h2.500v6.500a1.250 1.250 0 0 1-2.500 0z"/>
        </svg>
        <span id="gunAmmo" class="gun-ammo">10/10</span>
      </button>
    </div>
  </div>
  <!-- RPS Mini Game Overlay -->
  <div id="rpsOverlay" class="rps-overlay hidden">
    <button id="rpsCloseBtn" class="rps-close" aria-label="Close">&#10005;</button>
    <div class="rps-header">
      <h2>✊ ✋ ✌️<br>Rock Paper Scissors</h2>
      <div class="rps-pills">
        <span id="rpsPlaysText" class="rps-pill">Plays left today: 5</span>
        <span id="rpsTotalCoins" class="rps-pill rps-pill-coins">Coins: 0</span>
      </div>
    </div>

    <!-- Out of plays: watch an ad for one more play (Android app only) -->
    <div id="rpsAdPrompt" class="rps-ad-prompt hidden">
      <div class="rps-ad-card">
        <h3>Out of plays!</h3>
        <p id="rpsAdText">You have used all your plays. Watch a short ad to get 1 more play!</p>
        <button id="rpsWatchAdBtn" class="rps-ad-watch">&#9654; Watch Ad (+1 play)</button>
        <button id="rpsAdCancelBtn" class="rps-ad-cancel">Not now</button>
      </div>
    </div>

    <!-- RPS Toast Notification -->
    <div id="rpsToast" class="rps-toast hidden"></div>

    <!-- Bet Selection Screen -->
    <div id="rpsBetSelection" class="rps-bet-selection">
      <h3>Place your bet</h3>
      <div class="rps-bet-amount"><span class="rps-bet-coin">🪙</span><span id="rpsBetValue">100</span></div>
      <input id="rpsBetSlider" class="rps-slider" type="range" min="10" max="1000" step="10" value="100" aria-label="Bet amount">
      <div class="rps-slider-scale"><span id="rpsBetMin">10</span><span id="rpsBetMax">1000</span></div>
      <div class="rps-bet-buttons">
        <button class="rps-bet-btn" data-bet="100">100</button>
        <button class="rps-bet-btn" data-bet="250">250</button>
        <button class="rps-bet-btn" data-bet="500">500</button>
        <button class="rps-bet-btn" data-bet="1000">1000</button>
        <button class="rps-bet-btn rps-bet-max" data-bet="max">MAX</button>
      </div>
      <p class="rps-bet-hint">Win: <b id="rpsBetWin">+100</b> &nbsp;·&nbsp; Draw: bet refunded &nbsp;·&nbsp; Lose: <b id="rpsBetLose">-100</b></p>
      <button id="rpsPlaceBet" class="rps-place-bet">Place Bet</button>
    </div>

    <!-- Arena Screen -->
    <div id="rpsArena" class="rps-arena hidden">
      <div class="rps-cpu-area">
        <span class="rps-name">Vibhore (Developer)</span>
        <div id="rpsCpuChoice" class="rps-emoji">🐻‍❄️</div>
      </div>

      <div id="rpsResultText" class="rps-result-text">VS</div>

      <div class="rps-player-area">
        <div id="rpsPlayerChoice" class="rps-emoji">❓</div>
        <span class="rps-name">You (Bet: <span id="rpsCurrentBet"></span>)</span>
      </div>

      <div id="rpsActionButtons" class="rps-action-buttons">
        <button class="rps-action-btn" data-choice="0" aria-label="Rock">🪨</button>
        <button class="rps-action-btn" data-choice="1" aria-label="Paper">📄</button>
        <button class="rps-action-btn" data-choice="2" aria-label="Scissors">✂️</button>
      </div>
      <button id="rpsPlayAgainBtn" class="rps-play-again hidden">Play Again</button>
    </div>
  </div>

  <!-- In-canvas UI will replace the DOM panels and buttons. vibhore-->

<script type="module" src="src/main.js?v=<?= $assetVersion ?>"></script>
<script>
  // Offline support: the service worker (sw.php) saves the game on the phone after the first
  // online visit, so it can open without internet later. Needs https (or localhost).
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.php').then(function () { return navigator.serviceWorker.ready; })
        .then(function (reg) {
          // start saving images/sounds a few seconds after the game is up (not during start-up)
          setTimeout(function () { if (reg.active) reg.active.postMessage('warm'); }, 6000);
        }).catch(function () {});
    });
  }
</script>
</body>
</html>
