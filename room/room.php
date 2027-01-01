<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="theme-color" content="#07191f">
    <title>The writing room · Harry Stevens</title>
    <link rel="icon" href="data:,">
    <link rel="stylesheet" href="/room.css?v=vault1">
    <script defer src="/room.js"></script>
  </head>
  <?php if (!$loggedIn): ?>
  <body class="locked">
    <main>
      <form method="post" action="/" aria-labelledby="room-title">
        <div class="panel">
          <div class="emblem" aria-hidden="true">
            <svg viewBox="0 0 32 32">
              <path d="M9 14V9a7 7 0 0 1 14 0v5"/>
              <rect x="5" y="14" width="22" height="16" rx="3"/>
              <circle cx="16" cy="21" r="1.5"/><path d="M16 22v3"/>
            </svg>
          </div>
          <h1 id="room-title">The writing room</h1>
          <div class="display">
            <input id="password" name="password" type="password" autocomplete="current-password"
              aria-label="Password" placeholder="Enter password" aria-describedby="error" required>
            <button type="button" id="reveal" aria-label="Show password" aria-pressed="false" hidden>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.5"/>
                <path class="slash" d="M3 3L21 21"/>
              </svg>
            </button>
          </div>
          <p role="alert" id="error"><?= htmlspecialchars($error) ?></p>
        </div>
        <div class="keys" role="group" aria-label="Keypad" hidden>
          <?php foreach (range(1, 9) as $digit): ?>
          <button type="button"><?= $digit ?></button>
          <?php endforeach; ?>
          <button type="button" id="clear" aria-label="Clear password">C</button>
          <button type="button">0</button>
          <button type="button" id="erase" aria-label="Backspace">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5H22V19H9L2 12Z M12 9.5L17 14.5 M17 9.5L12 14.5"/>
            </svg>
          </button>
        </div>
        <button type="submit">Unlock <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12H20M13 5L20 12L13 19"/></svg></button>
      </form>
      <a href="<?= OFFICE ?>">← Back to the office</a>
    </main>
  <?php else: ?>
  <body class="inside<?= $entering ? ' entering' : '' ?>">
    <main aria-label="The writing room">
      <div class="scene">
        <svg class="routes" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
          <path d="M260 143Q365 86 474 102"/>
          <path d="M822 148Q675 48 474 102"/>
          <path d="M260 143Q345 122 444 184"/>
          <path d="M59 214Q98 170 163 147"/>
          <path d="M677 165Q693 236 777 267"/>
          <path d="M823 152Q899 154 950 214"/>
        </svg>
        <a id="laptop" href="/?editor" aria-label="Open blog editor on laptop">
          <svg class="edge" viewBox="0 0 440 320" preserveAspectRatio="none" aria-hidden="true">
            <path class="wide" d="M46 13Q46 1 59 1H381Q394 1 394 13L398 224L439 305Q440 319 425 319H15Q0 319 1 305L42 224Z"/>
            <path class="square" d="M52 13Q52 1 65 1H375Q388 1 388 13L393 227L439 305Q440 319 425 319H15Q0 319 1 305L47 227Z"/>
            <path class="phone" d="M65 13Q65 1 78 1H362Q375 1 375 13L380 217L439 305Q440 319 425 319H15Q0 319 1 305L60 217Z"/>
          </svg>
          <span>Blog editor</span>
        </a>
      </div>
      <button id="exit" data-office="<?= OFFICE ?>">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>
        </svg>
        Lock &amp; exit
      </button>
      <p role="alert" id="error"></p>
    </main>
  <?php endif; ?>
  </body>
</html>
