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
  <!-- Font Awesome only supplies the gun icon: load it without blocking first paint -->
  <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossorigin>
  <link rel="preload" as="style" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" integrity="sha512-SnH5WK+bZxgPHs44uWIX+LLJAJ9/2PkPKZ5QiAj6Ta86w+fsb2TkcmfRyVX3pBnMFcV7oQPJkl9QevSCWr3W6A==" crossorigin="anonymous" referrerpolicy="no-referrer" onload="this.onload=null;this.rel='stylesheet'">
  <noscript><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" crossorigin="anonymous" referrerpolicy="no-referrer"></noscript>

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
        <i class="fa-solid fa-gun"></i>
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
        <span id="rpsPlaysText" class="rps-pill">Plays left today: 5/5</span>
        <span id="rpsTotalCoins" class="rps-pill rps-pill-coins">Coins: 0</span>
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
</body>
</html>
