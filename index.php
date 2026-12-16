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
  <meta name="viewport" content="width=device-width,initial-scale=1" />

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
  <svg preserveAspectRatio="xMidYMid slice" viewBox="10 10 80 80">
    <defs>
        <style>
            .out-top { transform-origin: 13px 25px; transform: rotate(15deg); }
            .in-top { transform-origin: 13px 25px; transform: rotate(-45deg); }
            .out-bottom { transform-origin: 84px 93px; transform: rotate(80deg); }
            .in-bottom { transform-origin: 84px 93px; transform: rotate(-10deg); }
        </style>
    </defs>
    <path fill="#9b5de5" class="out-top" d="M37-5C25.1-14.7,5.7-19.1-9.2-10-28.5,1.8-32.7,31.1-19.8,49c15.5,21.5,52.6,22,67.2,2.3C59.4,35,53.7,8.5,37-5Z"/>
    <path fill="#f15bb5" class="in-top" d="M20.6,4.1C11.6,1.5-1.9,2.5-8,11.2-16.3,23.1-8.2,45.6,7.4,50S42.1,38.9,41,24.5C40.2,14.1,29.4,6.6,20.6,4.1Z"/>
    <path fill="#00bbf9" class="out-bottom" d="M105.9,48.6c-12.4-8.2-29.3-4.8-39.4.8-23.4,12.8-37.7,51.9-19.1,74.1s63.9,15.3,76-5.6c7.6-13.3,1.8-31.1-2.3-43.8C117.6,63.3,114.7,54.3,105.9,48.6Z"/>
    <path fill="#00f5d4" class="in-bottom" d="M102,67.1c-9.6-6.1-22-3.1-29.5,2-15.4,10.7-19.6,37.5-7.6,47.8s35.9,3.9,44.5-12.5C115.5,92.6,113.9,74.6,102,67.1Z"/>
</svg>
  <div id="game-wrap" style="background-color:transparent">
    <div id="hudOverlay" class="hud-overlay">
      <button id="settingsToggle" class="settings-toggle" type="button" aria-label="Open shortcuts" aria-expanded="false">
        <img src="assets/settings.png" alt="Settings" />
      </button>
      <div id="quickMenu" class="quick-menu">
          <button class="quick-action" data-panel="daily" style="background-color: #FBC02D; color: #111;">Daily Rewards</button>
          <button class="quick-action" id="rpsGameBtn" data-panel="rps" style="background-color: #388E3C;">Rock Paper Scissors</button>
          <button class="quick-action" data-panel="stats" style="background-color: #1976D2;">Stats</button>
          <button class="quick-action" data-panel="shop" style="background-color: #7B1FA2;">Shop</button>
          <button class="quick-action" data-panel="settings" style="background-color: #455A64;">Controls Setup</button>
          <button class="quick-action" data-panel="controls" style="background-color: #F57C00;">Help</button>
          <button class="quick-action" data-panel="leaders" style="background-color: #0097A7;">Leaders</button>
          <button class="quick-action" data-panel="share" style="background-color: #C2185B;">Share</button>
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
      </button>
    </div>
  </div>
  <!-- RPS Mini Game Overlay -->
  <div id="rpsOverlay" class="rps-overlay hidden">
    <button id="rpsCloseBtn" class="rps-close">X</button>
    <div class="rps-header">
      <h2>Rock Paper Scissors</h2>
      <p id="rpsPlaysText">Plays left today: 5/5</p>
      <p id="rpsTotalCoins" style="font-weight: bold; font-size: 18px; color: #333; margin-top: 5px;">Coins: 0</p>
    </div>

    <!-- RPS Toast Notification -->
    <div id="rpsToast" class="rps-toast hidden"></div>

    <!-- Bet Selection Screen -->
    <div id="rpsBetSelection" class="rps-bet-selection">
      <h3>Select Your Bet</h3>
      <p>Win to double your coins. Draw refunds your bet.</p>
      <div class="rps-bet-buttons">
        <button class="rps-bet-btn" data-bet="100">100</button>
        <button class="rps-bet-btn" data-bet="250">250</button>
        <button class="rps-bet-btn" data-bet="500">500</button>
        <button class="rps-bet-btn" data-bet="1000">1000</button>
      </div>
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
        <button class="rps-action-btn" data-choice="0">🪨</button>
        <button class="rps-action-btn" data-choice="1">📄</button>
        <button class="rps-action-btn" data-choice="2">✂️</button>
      </div>
      <button id="rpsPlayAgainBtn" class="rps-play-again hidden">Play Again</button>
    </div>
  </div>

  <!-- In-canvas UI will replace the DOM panels and buttons. vibhore-->

<script type="module" src="src/main.js?v=<?= $assetVersion ?>"></script>
</body>
</html>
