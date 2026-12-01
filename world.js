(() => {
  'use strict';

  // =========================================================
  // ЭЛЕМЕНТЫ СТРАНИЦЫ
  // =========================================================
  const canvas = document.getElementById('worldCanvas');
  if (!canvas) {
    console.error('Не найден canvas #worldCanvas.');
    return;
  }

  const ctx = canvas.getContext('2d');
  canvas.style.imageRendering = 'auto';

  const coordsLabel = document.getElementById('coords');
  const message = document.getElementById('worldMessage');
  const miniCanvas = document.getElementById('miniMapCanvas');
  const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
  const miniZoomLabel = document.getElementById('miniZoomLabel');
  const coinsLabel = document.getElementById('ogeCoins');

  const battleOverlay = document.getElementById('battleOverlay');
  const battleClose = document.getElementById('battleClose');
  const battleHeroName = document.getElementById('battleHeroName');
  const battleEnemyEmoji = document.getElementById('battleEnemyEmoji');
  const battleEnemyName = document.getElementById('battleEnemyName');
  const battlePlayerHp = document.getElementById('battlePlayerHp');
  const battlePlayerHpText = document.getElementById('battlePlayerHpText');
  const battleEnemyHp = document.getElementById('battleEnemyHp');
  const battleEnemyHpText = document.getElementById('battleEnemyHpText');
  const battleTaskImage = document.getElementById('battleTaskImage');
  const battleTaskImageFallback = document.getElementById('battleTaskImageFallback');
  const battleAnswer = document.getElementById('battleAnswer');
  const battleSubmit = document.getElementById('battleSubmit');
  const battleFeedback = document.getElementById('battleFeedback');

  // =========================================================
  // ОТВЕТЫ НА ЗАДАНИЯ
  // =========================================================
  const BALLOMANIA_CONTENT = {
    '50.1':  { answers: ['Долгопер'] },
    '100.1': { answers: ['тумбочка'] },
    '150.1': { answers: ['Шрек'] },
    '200.1': { answers: ['дядя'] },
    '250.1': { answers: ['84'] },

    '50.2':  { answers: ['7'] },
    '100.2': { answers: ['АБ', 'БА'] },
    '150.2': { answers: ['6'] },
    '200.2': { answers: ['ВЕЗИ', 'вези', 'Вези'] },
    '250.2': { answers: ['ICE', 'ice', 'Ice'] },

    '50.3':  { answers: ['7'] },
    '100.3': { answers: ['8'] },
    '150.3': { answers: ['53'] },
    '200.3': { answers: ['9'] },
    '250.3': { answers: ['3'] },

    '50.4':  { answers: ['6'] },
    '100.4': { answers: ['10'] },
    '150.4': { answers: ['24'] },
    '200.4': { answers: ['9'] },
    '250.4': { answers: ['1'] },

    '50.7':  { answers: ['ЕЖГАВДБ', 'ежгавдб'] },
    '100.7': { answers: ['ГВБА', 'гвба'] },
    '150.7': { answers: ['ДВБЕАГ', 'двбеаг'] },
    '200.7': { answers: ['ВДЕБГЖА', 'вдебгжа'] },
    '250.7': { answers: ['ГВЕЖДБА', 'гвеждба'] },

    '50.9':  { answers: ['11'] },
    '100.9': { answers: ['9'] },
    '150.9': { answers: ['34'] },
    '200.9': { answers: ['11'] },
    '250.9': { answers: ['16'] }
  };

  const TASK_IDS = Object.keys(BALLOMANIA_CONTENT);
  let previousTaskId = '';

  // =========================================================
  // ПЕРСОНАЖ
  // =========================================================
  const classIcons = {
    warrior: '🛡️',
    mage: '🧙',
    ranger: '🏹',
    cleric: '✨',
    rogue: '🗡️'
  };

  const raceNames = {
    human: 'Человек',
    elf: 'Эльф',
    dwarf: 'Дворф',
    orc: 'Орк',
    halfling: 'Полурослик'
  };

  const classNames = {
    warrior: 'Воин',
    mage: 'Волшебник',
    ranger: 'Лучник',
    cleric: 'Жрец',
    rogue: 'Разбойник'
  };

  let savedCharacter = null;

  try {
    savedCharacter = JSON.parse(
      localStorage.getItem('bal-rpg-character') || 'null'
    );
  } catch (_) {}

  let playerNickname = String(savedCharacter?.nickname || '')
    .trim()
    .slice(0, 30);

  let playerRace = String(savedCharacter?.race || 'human');
  let playerClass = String(savedCharacter?.class || 'mage');

  const nicknameOverlay = document.getElementById('nicknameOverlay');
  const nicknameInput = document.getElementById('characterNickname');
  const nicknameStart = document.getElementById('nicknameStart');
  const nicknameError = document.getElementById('nicknameError');
  const raceSelect = document.getElementById('characterRace');
  const classSelect = document.getElementById('characterClass');

  if (nicknameInput && playerNickname) {
    nicknameInput.value = playerNickname;
  }

  if (raceSelect && savedCharacter?.race) {
    raceSelect.value = playerRace;
  }

  if (classSelect && savedCharacter?.class) {
    classSelect.value = playerClass;
  }

  if (!playerNickname && nicknameOverlay) {
    nicknameOverlay.classList.add('open');
  }

  // =========================================================
  // РАЗМЕРЫ ИГРОВОГО МИРА
  // =========================================================
  const TILE = 24;
  const WORLD_COLS = 200;
  const WORLD_ROWS = 123;

  const WORLD_W = WORLD_COLS * TILE;
  const WORLD_H = WORLD_ROWS * TILE;

  const PLAYER_SPEED = 185;

  const player = {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    radius: 13,
    emoji: classIcons[playerClass] || '🧙',
    path: [],
    target: null
  };

  // =========================================================
  // СОЗДАНИЕ ПЕРСОНАЖА
  // =========================================================
  function acceptCharacterCreation() {
    const value = String(nicknameInput?.value || '')
      .trim()
      .slice(0, 30);

    if (!value) {
      if (nicknameError) {
        nicknameError.textContent = 'Придумай игровой никнейм.';
      }

      nicknameInput?.focus();
      return;
    }

    playerNickname = value;
    playerRace = raceSelect?.value || 'human';
    playerClass = classSelect?.value || 'mage';

    player.emoji = classIcons[playerClass] || '🧙';

    const data = {
      nickname: playerNickname,
      race: playerRace,
      class: playerClass
    };

    try {
      localStorage.setItem(
        'bal-rpg-character',
        JSON.stringify(data)
      );

      localStorage.setItem(
        'bal-character-nickname',
        playerNickname
      );
    } catch (_) {}

    nicknameOverlay?.classList.remove('open');

    sendPresence(true);
    sendMovement(true);
    draw();
  }

  nicknameStart?.addEventListener(
    'click',
    acceptCharacterCreation
  );

  nicknameInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      acceptCharacterCreation();
    }
  });

  // =========================================================
  // ГЛОБАЛЬНЫЙ ОНЛАЙН — SUPABASE PRESENCE
  // =========================================================
  const SUPABASE_URL =
    'https://juchryyubxkuapnaqelj.supabase.co';

  const SUPABASE_PUBLIC_KEY =
    'sb_publishable_l75mr1kAzXwX6aPUEvruEA_GfmLKIE-';

  const GLOBAL_CHANNEL_NAME = 'bal-open-world-global-v1';

  let myCharacterId = '';

  try {
    myCharacterId =
      localStorage.getItem('bal-rpg-character-id') || '';

    if (!myCharacterId) {
      myCharacterId =
        (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : `character-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      localStorage.setItem(
        'bal-rpg-character-id',
        myCharacterId
      );
    }
  } catch (_) {
    myCharacterId =
      `character-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  let globalSupabase = null;
  let globalChannel = null;
  let globalOnlineReady = false;

  const otherPlayers = new Map();

  const myPresenceKey =
    (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `p-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  let presenceLastSent = 0;
  let movementLastSent = 0;

  function multiplayerPayload() {
    return {
      characterId: myCharacterId,
      nickname: playerNickname || 'Игрок',
      race: playerRace || 'human',
      class: playerClass || 'mage',
      emoji: player.emoji || '🧙',
      x: Number(player.x) || 0,
      y: Number(player.y) || 0,
      updatedAt: Date.now()
    };
  }

  function sendPresence(force = false) {
    if (!globalChannel || !globalOnlineReady || !playerNickname) {
      return;
    }

    const now = Date.now();

    if (!force && now - presenceLastSent < 1500) {
      return;
    }

    presenceLastSent = now;

    globalChannel
      .track(multiplayerPayload())
      .catch(err => console.warn('Presence track failed:', err));
  }

  function sendMovement(force = false) {
    if (!globalChannel || !globalOnlineReady || !playerNickname) {
      return;
    }

    const now = Date.now();

    if (!force && now - movementLastSent < 100) {
      return;
    }

    movementLastSent = now;

    globalChannel.send({
      type: 'broadcast',
      event: 'player-move',
      payload: multiplayerPayload()
    }).catch(err => console.warn('Movement broadcast failed:', err));
  }

  function syncOtherPlayers() {
    if (!globalChannel) return;

    const state = globalChannel.presenceState();
    const seen = new Set();

    for (const entries of Object.values(state)) {
      if (!Array.isArray(entries)) continue;

      for (const info of entries) {
        if (
          !info ||
          !info.characterId ||
          info.characterId === myCharacterId ||
          !info.nickname
        ) {
          continue;
        }

        const id = info.characterId;
        seen.add(id);

        const px = Number(info.x) || 0;
        const py = Number(info.y) || 0;

        let remote = otherPlayers.get(id);

        if (!remote) {
          remote = {
            key: id,
            characterId: id,
            nickname: info.nickname,
            race: info.race || 'human',
            class: info.class || 'mage',
            emoji: info.emoji || '🧙',
            x: px,
            y: py,
            targetX: px,
            targetY: py,
            lastUpdate: Date.now()
          };

          otherPlayers.set(id, remote);
        }

        remote.nickname = info.nickname || remote.nickname || 'Игрок';
        remote.race = info.race || remote.race || 'human';
        remote.class = info.class || remote.class || 'mage';
        remote.emoji = info.emoji || remote.emoji || '🧙';

        if (Date.now() - (remote.lastUpdate || 0) > 2500) {
          remote.targetX = px;
          remote.targetY = py;
        }

        remote.lastUpdate = Date.now();
      }
    }

    for (const [id, remote] of otherPlayers) {
      if (
        !seen.has(id) &&
        Date.now() - (remote.lastUpdate || 0) > 12000
      ) {
        otherPlayers.delete(id);
      }
    }
  }

  function initGlobalWorld() {
    if (!window.supabase?.createClient) {
      if (message) {
        message.textContent =
          'Онлайн недоступен, но одиночный открытый мир работает.';
      }
      return;
    }

    try {
      globalSupabase = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLIC_KEY
      );

      globalChannel = globalSupabase.channel(
        GLOBAL_CHANNEL_NAME,
        {
          config: {
            presence: {
              key: myPresenceKey
            }
          }
        }
      );

      globalChannel
        .on('presence', { event: 'sync' }, syncOtherPlayers)
        .on('presence', { event: 'join' }, syncOtherPlayers)
        .on('presence', { event: 'leave' }, syncOtherPlayers)
        .on(
          'broadcast',
          { event: 'player-move' },
          ({ payload }) => {
            if (
              !payload?.characterId ||
              payload.characterId === myCharacterId
            ) {
              return;
            }

            const id = payload.characterId;
            const px = Number(payload.x) || 0;
            const py = Number(payload.y) || 0;

            let remote = otherPlayers.get(id);

            if (!remote) {
              remote = {
                key: id,
                characterId: id,
                nickname: payload.nickname || 'Игрок',
                race: payload.race || 'human',
                class: payload.class || 'mage',
                emoji: payload.emoji || '🧙',
                x: px,
                y: py,
                targetX: px,
                targetY: py,
                lastUpdate: Date.now()
              };

              otherPlayers.set(id, remote);
            }

            remote.nickname =
              payload.nickname || remote.nickname || 'Игрок';

            remote.race = payload.race || remote.race || 'human';
            remote.class = payload.class || remote.class || 'mage';
            remote.emoji = payload.emoji || remote.emoji || '🧙';

            remote.targetX = px;
            remote.targetY = py;
            remote.lastUpdate = Date.now();
          }
        )
        .subscribe(status => {
          if (status === 'SUBSCRIBED') {
            globalOnlineReady = true;

            sendPresence(true);
            sendMovement(true);

            if (message) {
              message.textContent =
                'Ты в открытом мире. Кликни по земле, чтобы идти, или по мобу, чтобы начать бой.';
            }

          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT'
          ) {
            if (message) {
              message.textContent =
                'Не удалось подключиться к онлайну. Одиночный мир продолжает работать.';
            }
          }
        });

    } catch (err) {
      console.error('Global world connection error:', err);

      if (message) {
        message.textContent =
          'Ошибка подключения к онлайну. Одиночный мир продолжает работать.';
      }
    }
  }

  function disconnectGlobalWorld() {
    globalOnlineReady = false;

    if (!globalChannel) return;

    try {
      globalChannel.untrack();
    } catch (_) {}

    try {
      globalSupabase?.removeChannel(globalChannel);
    } catch (_) {}

    globalChannel = null;
  }

  function updateOtherPlayers(dt) {
    const blend = 1 - Math.exp(-Math.max(0, dt) * 12);

    for (const remote of otherPlayers.values()) {
      remote.x += (remote.targetX - remote.x) * blend;
      remote.y += (remote.targetY - remote.y) * blend;
    }
  }

  // =========================================================
  // КАРТА И ИГРОВОЕ ПОЛЕ
  // =========================================================
  let camera = { x: 0, y: 0 };

  let viewW = 0;
  let viewH = 0;
  let dpr = 1;

  let lastTime = 0;
  let lastMiniMapTime = 0;

  let trees = [];
  let rocks = [];
  let flowers = [];
  let lakes = [];

  let blockedGrid = new Uint8Array(
    WORLD_COLS * WORLD_ROWS
  );

  // =========================================================
  // ФОНОВАЯ КАРТА ИЗ ЧЕТЫРЁХ PNG
  // Все изображения должны лежать рядом с world.html.
  // =========================================================
  const MAP_TILE_WIDTH = WORLD_W / 2;
  const MAP_TILE_HEIGHT = WORLD_H / 2;

  const mapTiles = [
    {
      file: 'world_top_left.png',
      x: 0,
      y: 0
    },
    {
      file: 'world_top_right.png',
      x: MAP_TILE_WIDTH,
      y: 0
    },
    {
      file: 'world_bottom_left.png',
      x: 0,
      y: MAP_TILE_HEIGHT
    },
    {
      file: 'world_bottom_right.png',
      x: MAP_TILE_WIDTH,
      y: MAP_TILE_HEIGHT
    }
  ].map(tile => {
    const image = new Image();

    const item = {
      ...tile,
      image,
      loaded: false
    };

    image.onload = () => {
      item.loaded = true;
      draw();
      drawMiniMap();
    };

    image.onerror = () => {
      console.error(
        `Не удалось загрузить карту: ${tile.file}`
      );

      if (message) {
        message.textContent =
          `Не найден файл ${tile.file}. Загрузи все четыре PNG в корень проекта рядом с world.html.`;
      }
    };

    image.src = tile.file;

    return item;
  });

  // =========================================================
  // ГЕНЕРАТОР СЛУЧАЙНЫХ ЧИСЕЛ
  // =========================================================
  function randomFactory(seed) {
    let state = seed >>> 0;

    return () => {
      state = (
        state * 1664525 + 1013904223
      ) >>> 0;

      return state / 4294967296;
    };
  }

  const rand = randomFactory(347829);

  // =========================================================
  // ОЗЕРО И ПРЕПЯТСТВИЯ
  // =========================================================
  function inLake(x, y) {
    return lakes.some(l =>
      ((x - l.x) / l.rx) ** 2 +
      ((y - l.y) / l.ry) ** 2 < 1
    );
  }

  function blockCircleGrid(x, y, radius) {
    const minCol = Math.max(
      0,
      Math.floor((x - radius) / TILE)
    );

    const maxCol = Math.min(
      WORLD_COLS - 1,
      Math.floor((x + radius) / TILE)
    );

    const minRow = Math.max(
      0,
      Math.floor((y - radius) / TILE)
    );

    const maxRow = Math.min(
      WORLD_ROWS - 1,
      Math.floor((y + radius) / TILE)
    );

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const cx = (c + 0.5) * TILE;
        const cy = (r + 0.5) * TILE;

        if (
          Math.hypot(cx - x, cy - y) < radius + 16
        ) {
          blockedGrid[r * WORLD_COLS + c] = 1;
        }
      }
    }
  }

  function makeWorld() {
    // Зона озера соответствует его положению на новой карте.
    // Само озеро уже нарисовано в PNG.
    lakes = [
      {
        x: 3740,
        y: 447,
        rx: 850,
        ry: 365
      }
    ];

    // Не рисуем поверх PNG дополнительную траву и декорации.
    trees = [];
    rocks = [];
    flowers = [];

    blockedGrid = new Uint8Array(
      WORLD_COLS * WORLD_ROWS
    );

    // Персонаж и мобы не могут заходить в область воды.
    for (let row = 0; row < WORLD_ROWS; row++) {
      for (let col = 0; col < WORLD_COLS; col++) {
        const x = (col + 0.5) * TILE;
        const y = (row + 0.5) * TILE;

        if (inLake(x, y)) {
          blockedGrid[row * WORLD_COLS + col] = 1;
        }
      }
    }

    // Находим свободную стартовую клетку.
    const start = nearestWalkableCell(
      Math.floor(player.x / TILE),
      Math.floor(player.y / TILE)
    );

    if (start) {
      player.x = (start.c + 0.5) * TILE;
      player.y = (start.r + 0.5) * TILE;
    }
  }

  // =========================================================
  // ПОИСК СВОБОДНОЙ КЛЕТКИ
  // =========================================================
  function nearestWalkableCell(col, row) {
    for (let radius = 0; radius < 20; radius++) {
      for (
        let r = Math.max(0, row - radius);
        r <= Math.min(WORLD_ROWS - 1, row + radius);
        r++
      ) {
        for (
          let c = Math.max(0, col - radius);
          c <= Math.min(WORLD_COLS - 1, col + radius);
          c++
        ) {
          if (
            Math.max(
              Math.abs(c - col),
              Math.abs(r - row)
            ) !== radius
          ) {
            continue;
          }

          if (!blockedGrid[r * WORLD_COLS + c]) {
            return { c, r };
          }
        }
      }
    }

    return null;
  }

  function isWalkable(col, row) {
    return (
      col >= 0 &&
      row >= 0 &&
      col < WORLD_COLS &&
      row < WORLD_ROWS &&
      !blockedGrid[row * WORLD_COLS + col]
    );
  }

  // =========================================================
  // ПОСТРОЕНИЕ МАРШРУТА
  // =========================================================
  function findPath(startX, startY, targetX, targetY) {
    const startCol = Math.max(
      0,
      Math.min(
        WORLD_COLS - 1,
        Math.floor(startX / TILE)
      )
    );

    const startRow = Math.max(
      0,
      Math.min(
        WORLD_ROWS - 1,
        Math.floor(startY / TILE)
      )
    );

    let goalCol = Math.max(
      0,
      Math.min(
        WORLD_COLS - 1,
        Math.floor(targetX / TILE)
      )
    );

    let goalRow = Math.max(
      0,
      Math.min(
        WORLD_ROWS - 1,
        Math.floor(targetY / TILE)
      )
    );

    if (!isWalkable(goalCol, goalRow)) {
      const nearest = nearestWalkableCell(
        goalCol,
        goalRow
      );

      if (!nearest) return [];

      goalCol = nearest.c;
      goalRow = nearest.r;
    }

    if (!isWalkable(startCol, startRow)) {
      const nearest = nearestWalkableCell(
        startCol,
        startRow
      );

      if (!nearest) return [];

      player.x = (nearest.c + 0.5) * TILE;
      player.y = (nearest.r + 0.5) * TILE;
    }

    const start =
      startRow * WORLD_COLS + startCol;

    const goal =
      goalRow * WORLD_COLS + goalCol;

    const count = WORLD_COLS * WORLD_ROWS;

    const parent = new Int32Array(count);
    parent.fill(-1);

    const visited = new Uint8Array(count);
    const queue = new Int32Array(count);

    let head = 0;
    let tail = 0;

    queue[tail++] = start;
    visited[start] = 1;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    while (head < tail && !visited[goal]) {
      const current = queue[head++];

      const col = current % WORLD_COLS;
      const row = Math.floor(
        current / WORLD_COLS
      );

      for (const [dc, dr] of dirs) {
        const nc = col + dc;
        const nr = row + dr;

        if (!isWalkable(nc, nr)) continue;

        const next = nr * WORLD_COLS + nc;

        if (visited[next]) continue;

        visited[next] = 1;
        parent[next] = current;
        queue[tail++] = next;
      }
    }

    if (!visited[goal]) return [];

    const cells = [];
    let cursor = goal;

    while (cursor !== start && cursor !== -1) {
      cells.push(cursor);
      cursor = parent[cursor];
    }

    cells.reverse();

    return cells.map(index => ({
      x: ((index % WORLD_COLS) + 0.5) * TILE,
      y: (
        Math.floor(index / WORLD_COLS) + 0.5
      ) * TILE
    }));
  }

  // =========================================================
  // МОБЫ
  // =========================================================
  const mobTypes = [
    {
      name: 'Лесной слизень',
      emoji: '🟢',
      hp: 100
    },
    {
      name: 'Лесной волк',
      emoji: '🐺',
      hp: 100
    },
    {
      name: 'Дикий кабан',
      emoji: '🐗',
      hp: 100
    },
    {
      name: 'Летучая мышь',
      emoji: '🦇',
      hp: 100
    },
    {
      name: 'Грибной монстр',
      emoji: '🍄',
      hp: 100
    },
    {
      name: 'Маленький дракон',
      emoji: '🐉',
      hp: 100
    }
  ];

  let mobs = [];
  let nextMobId = 1;

  function randomFreePosition(minDistanceFromPlayer = 260) {
    for (let attempt = 0; attempt < 1200; attempt++) {
      const col = Math.floor(rand() * WORLD_COLS);
      const row = Math.floor(rand() * WORLD_ROWS);

      if (!isWalkable(col, row)) continue;

      const x = (col + 0.5) * TILE;
      const y = (row + 0.5) * TILE;

      if (
        Math.hypot(
          x - player.x,
          y - player.y
        ) < minDistanceFromPlayer
      ) {
        continue;
      }

      if (
        mobs.some(m =>
          m.alive &&
          Math.hypot(x - m.x, y - m.y) < 100
        )
      ) {
        continue;
      }

      return { x, y };
    }

    return {
      x: player.x + 300,
      y: player.y + 200
    };
  }

  function createMob() {
    const type = mobTypes[
      Math.floor(rand() * mobTypes.length)
    ];

    const pos = randomFreePosition();

    return {
      id: nextMobId++,
      name: type.name,
      emoji: type.emoji,

      x: Math.max(
        30,
        Math.min(WORLD_W - 30, pos.x)
      ),

      y: Math.max(
        30,
        Math.min(WORLD_H - 30, pos.y)
      ),

      hp: type.hp,
      maxHp: type.hp,
      radius: 24,
      alive: true
    };
  }

  function spawnMobs() {
    mobs = [];

    for (let i = 0; i < 18; i++) {
      mobs.push(createMob());
    }
  }

  // =========================================================
  // ОТРИСОВКА МОБОВ
  // =========================================================
  function drawMobs() {
    for (const mob of mobs) {
      if (
        !mob.alive ||
        !visible(mob.x, mob.y, 55)
      ) {
        continue;
      }

      const x = mob.x - camera.x;
      const y = mob.y - camera.y;

      ctx.save();

      ctx.fillStyle = 'rgba(25,35,20,.30)';

      ctx.beginPath();
      ctx.ellipse(
        x,
        y + 13,
        18,
        7,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.font = '34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mob.emoji, x, y);

      ctx.font = 'bold 11px Arial';
      ctx.fillStyle = '#fff5d5';
      ctx.strokeStyle = '#25351f';
      ctx.lineWidth = 3;

      ctx.strokeText(mob.name, x, y - 28);
      ctx.fillText(mob.name, x, y - 28);

      if (mob.hp < mob.maxHp) {
        ctx.fillStyle = '#2c2925';
        ctx.fillRect(x - 18, y + 22, 36, 5);

        ctx.fillStyle = '#d34a3b';
        ctx.fillRect(
          x - 18,
          y + 22,
          36 * Math.max(0, mob.hp / mob.maxHp),
          5
        );
      }

      ctx.restore();
    }
  }

  // =========================================================
  // БОЕВАЯ СИСТЕМА С ЗАДАНИЯМИ
  // =========================================================
  const PLAYER_MAX_HP = 100;
  const PLAYER_DAMAGE = 20;
  const MOB_DAMAGE = 25;
  const MOB_MAX_HP = 100;

  let playerHp = PLAYER_MAX_HP;
  let currentBattleMob = null;
  let currentTaskId = '';
  let battleLocked = false;

  let coins = 0;

  try {
    coins = Math.max(
      0,
      Number(
        localStorage.getItem('bal-world-oge-coins')
      ) || 0
    );
  } catch (_) {}

  // =========================================================
  // ОГЭШКИ
  // =========================================================
  function updateCoins() {
    if (coinsLabel) {
      coinsLabel.textContent = String(coins);
    }

    try {
      localStorage.setItem(
        'bal-world-oge-coins',
        String(coins)
      );
    } catch (_) {}
  }

  // =========================================================
  // ПРОВЕРКА ОТВЕТОВ
  // =========================================================
  function normalizeAnswer(value) {
    return String(value ?? '')
      .normalize('NFKC')
      .trim()
      .replace(/\s+/g, '')
      .toLocaleUpperCase('ru-RU');
  }

  function chooseRandomTask() {
    if (!TASK_IDS.length) return '';

    let choices = TASK_IDS.filter(
      id => id !== previousTaskId
    );

    if (!choices.length) {
      choices = TASK_IDS;
    }

    const id = choices[
      Math.floor(Math.random() * choices.length)
    ];

    previousTaskId = id;

    return id;
  }

  // =========================================================
  // ПОКАЗ СЛУЧАЙНОГО ЗАДАНИЯ
  // =========================================================
  function setNextTask() {
    currentTaskId = chooseRandomTask();

    if (!currentTaskId) return;

    if (battleTaskImageFallback) {
      battleTaskImageFallback.style.display = 'none';
      battleTaskImageFallback.textContent = '';
    }

    if (battleTaskImage) {
      battleTaskImage.style.display = 'block';
      battleTaskImage.alt = `Задание ${currentTaskId}`;

      battleTaskImage.onload = () => {
        battleTaskImage.style.display = 'block';

        if (battleTaskImageFallback) {
          battleTaskImageFallback.style.display = 'none';
        }
      };

      battleTaskImage.onerror = () => {
        battleTaskImage.style.display = 'none';

        if (battleTaskImageFallback) {
          battleTaskImageFallback.style.display = 'block';

          battleTaskImageFallback.textContent =
            `Не удалось загрузить файл ${currentTaskId}.png. Проверь, что PNG лежит в корне репозитория рядом с world.html.`;
        }
      };

      battleTaskImage.src = `${currentTaskId}.png`;
    }

    if (battleAnswer) {
      battleAnswer.value = '';
      battleAnswer.disabled = false;
      battleAnswer.focus();
    }

    if (battleSubmit) {
      battleSubmit.disabled = false;
    }
  }

  // =========================================================
  // ЗДОРОВЬЕ И ПОЛОСКИ HP
  // =========================================================
  function updateBattleBars() {
    if (battlePlayerHp) {
      battlePlayerHp.style.width =
        `${Math.max(0, playerHp / PLAYER_MAX_HP) * 100}%`;
    }

    if (battlePlayerHpText) {
      battlePlayerHpText.textContent =
        `${playerHp}/${PLAYER_MAX_HP}`;
    }

    if (currentBattleMob) {
      if (battleEnemyHp) {
        battleEnemyHp.style.width =
          `${Math.max(0, currentBattleMob.hp / currentBattleMob.maxHp) * 100}%`;
      }

      if (battleEnemyHpText) {
        battleEnemyHpText.textContent =
          `${currentBattleMob.hp}/${currentBattleMob.maxHp}`;
      }
    }

    if (battleHeroName) {
      battleHeroName.textContent =
        playerNickname || 'Игрок';
    }

    if (battleEnemyName && currentBattleMob) {
      battleEnemyName.textContent =
        currentBattleMob.name;
    }

    if (battleEnemyEmoji && currentBattleMob) {
      battleEnemyEmoji.textContent =
        currentBattleMob.emoji;
    }
  }

  // =========================================================
  // НАЧАЛО БОЯ
  // =========================================================
  function startBattle(mob) {
    if (!mob?.alive || !battleOverlay) return;

    currentBattleMob = mob;

    if (playerHp <= 0) {
      playerHp = PLAYER_MAX_HP;
    }

    mob.maxHp = mob.maxHp || MOB_MAX_HP;
    mob.hp = Math.max(1, mob.hp || mob.maxHp);

    battleLocked = false;

    if (battleFeedback) {
      battleFeedback.textContent =
        `Ты встретил: ${mob.name}. Реши задание, чтобы атаковать!`;
    }

    battleOverlay.classList.add('open');

    if (battleAnswer) {
      battleAnswer.disabled = false;
    }

    if (battleSubmit) {
      battleSubmit.disabled = false;
    }

    updateBattleBars();
    setNextTask();

    if (message) {
      message.textContent =
        `Начался бой с противником: ${mob.name}.`;
    }
  }

  // =========================================================
  // ЗАКРЫТИЕ БОЯ
  // =========================================================
  function closeBattle() {
    battleOverlay?.classList.remove('open');

    battleLocked = false;
    currentBattleMob = null;
    currentTaskId = '';

    if (playerHp <= 0) {
      playerHp = PLAYER_MAX_HP;
    }

    if (battleAnswer) {
      battleAnswer.disabled = false;
    }

    if (battleSubmit) {
      battleSubmit.disabled = false;
    }

    draw();
  }

  // =========================================================
  // ПОБЕДА НАД МОБОМ
  // =========================================================
  function finishVictory() {
    if (!currentBattleMob) return;

    const defeatedMob = currentBattleMob;

    defeatedMob.hp = 0;
    defeatedMob.alive = false;

    coins += 10;

    updateCoins();
    updateBattleBars();

    battleLocked = true;

    if (battleAnswer) {
      battleAnswer.disabled = true;
    }

    if (battleSubmit) {
      battleSubmit.disabled = true;
    }

    if (battleFeedback) {
      battleFeedback.textContent =
        `Победа! ${defeatedMob.name} повержен. Ты получил 10 ОГЭшек.`;
    }

    if (message) {
      message.textContent =
        'Победа над противником! +10 ОГЭшек.';
    }

    window.setTimeout(() => {
      if (
        battleOverlay?.classList.contains('open') &&
        currentBattleMob === defeatedMob
      ) {
        closeBattle();
      }

      mobs.push(createMob());

    }, 1400);
  }

  // =========================================================
  // ОТВЕТ НА ЗАДАНИЕ
  // =========================================================
  function submitBattleAnswer() {
    if (
      !currentBattleMob ||
      !currentBattleMob.alive ||
      battleLocked ||
      !currentTaskId
    ) {
      return;
    }

    const typed = normalizeAnswer(
      battleAnswer?.value || ''
    );

    if (!typed) {
      if (battleFeedback) {
        battleFeedback.textContent =
          'Сначала введи ответ.';
      }

      battleAnswer?.focus();
      return;
    }

    battleLocked = true;

    const variants =
      BALLOMANIA_CONTENT[currentTaskId]?.answers || [];

    const correct = variants.some(
      answer => normalizeAnswer(answer) === typed
    );

    if (correct) {
      // Правильный ответ: наносим урон мобу.
      currentBattleMob.hp = Math.max(
        0,
        currentBattleMob.hp - MOB_DAMAGE
      );

      updateBattleBars();

      if (currentBattleMob.hp <= 0) {
        finishVictory();
        return;
      }

      if (battleFeedback) {
        battleFeedback.textContent =
          `Верно! Противник получил ${MOB_DAMAGE} урона. Следующее задание...`;
      }

      window.setTimeout(() => {
        if (
          !battleOverlay?.classList.contains('open') ||
          !currentBattleMob
        ) {
          return;
        }

        battleLocked = false;
        setNextTask();
        updateBattleBars();

      }, 750);

    } else {
      // Неправильный ответ: урон получает игрок.
      playerHp = Math.max(
        0,
        playerHp - PLAYER_DAMAGE
      );

      updateBattleBars();

      if (playerHp <= 0) {
        if (battleFeedback) {
          battleFeedback.textContent =
            `Неверно. Ты получил ${PLAYER_DAMAGE} урона. Здоровье закончилось — бой окончен. Закрой окно, чтобы восстановить силы.`;
        }

        if (battleAnswer) {
          battleAnswer.disabled = true;
        }

        if (battleSubmit) {
          battleSubmit.disabled = true;
        }

        battleLocked = true;

        if (message) {
          message.textContent =
            'Герой потерял все здоровье. Закрой окно боя, чтобы восстановиться.';
        }

        return;
      }

      if (battleFeedback) {
        battleFeedback.textContent =
          `Неверно. Ты получил ${PLAYER_DAMAGE} урона. Попробуй следующее задание.`;
      }

      window.setTimeout(() => {
        if (
          !battleOverlay?.classList.contains('open') ||
          !currentBattleMob
        ) {
          return;
        }

        battleLocked = false;
        setNextTask();
        updateBattleBars();

      }, 750);
    }
  }

  // =========================================================
  // СОБЫТИЯ ОКНА БОЯ
  // =========================================================
  battleSubmit?.addEventListener(
    'click',
    submitBattleAnswer
  );

  battleAnswer?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      submitBattleAnswer();
    }
  });

  battleClose?.addEventListener(
    'click',
    closeBattle
  );

  battleOverlay?.addEventListener('click', e => {
    if (e.target === battleOverlay) {
      closeBattle();
    }
  });

  // =========================================================
  // ОТРИСОВКА ИГРОВОГО МИРА
  // =========================================================
  function resize() {
    const rect = canvas.getBoundingClientRect();

    dpr = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    viewW = rect.width;
    viewH = rect.height;

    canvas.width = Math.max(
      1,
      Math.round(viewW * dpr)
    );

    canvas.height = Math.max(
      1,
      Math.round(viewH * dpr)
    );

    ctx.setTransform(
      dpr,
      0,
      0,
      dpr,
      0,
      0
    );

    updateCamera();
    draw();
  }

  // =========================================================
  // КАМЕРА СЛЕДИТ ЗА ИГРОКОМ
  // =========================================================
  function updateCamera() {
    camera.x = Math.max(
      0,
      Math.min(
        WORLD_W - viewW,
        player.x - viewW / 2
      )
    );

    camera.y = Math.max(
      0,
      Math.min(
        WORLD_H - viewH,
        player.y - viewH / 2
      )
    );
  }

  // =========================================================
  // ОТРИСОВКА ЧЕТЫРЁХ ФРАГМЕНТОВ КАРТЫ
  // =========================================================
  function drawGround() {
    ctx.fillStyle = '#426b38';
    ctx.fillRect(0, 0, viewW, viewH);

    for (const tile of mapTiles) {
      if (!tile.loaded) continue;

      const screenX = tile.x - camera.x;
      const screenY = tile.y - camera.y;

      const screenRight =
        screenX + MAP_TILE_WIDTH;

      const screenBottom =
        screenY + MAP_TILE_HEIGHT;

      // Не рисуем фрагменты, которые полностью вне экрана.
      if (
        screenRight < 0 ||
        screenBottom < 0 ||
        screenX > viewW ||
        screenY > viewH
      ) {
        continue;
      }

      ctx.drawImage(
        tile.image,
        screenX,
        screenY,
        MAP_TILE_WIDTH,
        MAP_TILE_HEIGHT
      );
    }
  }

  // Декорации уже нарисованы на PNG-карте.
  function drawPath() {}
  function drawLakes() {}
  function drawDecorations() {}

  // =========================================================
  // ПРОВЕРКА ВИДИМОСТИ ОБЪЕКТОВ
  // =========================================================
  function visible(x, y, margin = 40) {
    return (
      x >= camera.x - margin &&
      x <= camera.x + viewW + margin &&
      y >= camera.y - margin &&
      y <= camera.y + viewH + margin
    );
  }

  // =========================================================
  // ИМЕНА НАД ПЕРСОНАЖАМИ
  // =========================================================
  function drawNameLabel(name, x, y, subline = '') {
    ctx.save();

    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const width = Math.min(
      190,
      ctx.measureText(name).width + 18
    );

    ctx.fillStyle = 'rgba(24,39,28,.82)';
    ctx.strokeStyle = 'rgba(235,218,160,.9)';
    ctx.lineWidth = 1;

    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();

      ctx.roundRect(
        x - width / 2,
        y - 10,
        width,
        21,
        7
      );

      ctx.fill();
      ctx.stroke();

    } else {
      ctx.fillRect(
        x - width / 2,
        y - 10,
        width,
        21
      );

      ctx.strokeRect(
        x - width / 2,
        y - 10,
        width,
        21
      );
    }

    ctx.fillStyle = '#fff2cf';
    ctx.fillText(name, x, y);

    if (subline) {
      ctx.font = '11px Arial';
      ctx.fillStyle = '#f5e7c8';
      ctx.fillText(subline, x, y + 14);
    }

    ctx.restore();
  }

  // =========================================================
  // ОТРИСОВКА ИГРОКА
  // =========================================================
  function drawPlayer() {
    const x = player.x - camera.x;
    const y = player.y - camera.y;

    ctx.fillStyle = '#1c301e66';

    ctx.beginPath();
    ctx.ellipse(
      x,
      y + 12,
      15,
      7,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.save();

    ctx.font = '32px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(player.emoji, x, y);

    ctx.restore();

    const race = raceNames[playerRace] || 'Человек';
    const cls = classNames[playerClass] || 'Волшебник';

    drawNameLabel(
      playerNickname || 'Игрок',
      x,
      y - 31,
      `${race} · ${cls}`
    );
  }

  // =========================================================
  // ОТРИСОВКА ДРУГИХ ИГРОКОВ
  // =========================================================
  function drawOtherPlayers() {
    for (const remote of otherPlayers.values()) {
      if (!visible(remote.x, remote.y, 55)) {
        continue;
      }

      const x = remote.x - camera.x;
      const y = remote.y - camera.y;

      ctx.fillStyle = '#1c301e66';

      ctx.beginPath();
      ctx.ellipse(
        x,
        y + 12,
        15,
        7,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.font = '32px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(remote.emoji || '🧙', x, y);

      drawNameLabel(
        remote.nickname || 'Игрок',
        x,
        y - 31,
        `${raceNames[remote.race] || 'Человек'} · ${classNames[remote.class] || 'Волшебник'}`
      );
    }
  }

  // =========================================================
  // ОБЩАЯ ОТРИСОВКА
  // =========================================================
  function draw() {
    if (!ctx || !viewW || !viewH) return;

    ctx.clearRect(
      0,
      0,
      viewW,
      viewH
    );

    drawGround();
    drawDecorations();
    drawMobs();
    drawOtherPlayers();
    drawPlayer();

    if (coordsLabel) {
      coordsLabel.textContent =
        `X: ${Math.round(player.x)} · Y: ${Math.round(player.y)}`;
    }
  }

  // =========================================================
  // УПРАВЛЕНИЕ ПЕРСОНАЖЕМ И КЛИК ПО МОБУ
  // =========================================================
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();

    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  function findClickedMob(screenX, screenY) {
    let found = null;
    let bestDistance = 36;

    for (const mob of mobs) {
      if (!mob.alive) continue;

      const mx = mob.x - camera.x;
      const my = mob.y - camera.y;

      const distance = Math.hypot(
        screenX - mx,
        screenY - my
      );

      if (distance < bestDistance) {
        bestDistance = distance;
        found = mob;
      }
    }

    return found;
  }

  canvas.addEventListener('pointerdown', event => {
    if (
      event.button !== 0 ||
      battleOverlay?.classList.contains('open') ||
      nicknameOverlay?.classList.contains('open')
    ) {
      return;
    }

    const point = canvasPoint(event);

    // Сначала проверяем, не нажал ли игрок на моба.
    const mob = findClickedMob(point.x, point.y);

    if (mob) {
      player.path = [];
      player.target = null;

      startBattle(mob);
      return;
    }

    // Если нажали на землю, строим маршрут.
    const worldX = Math.max(
      0,
      Math.min(WORLD_W - 1, point.x + camera.x)
    );

    const worldY = Math.max(
      0,
      Math.min(WORLD_H - 1, point.y + camera.y)
    );

    const path = findPath(
      player.x,
      player.y,
      worldX,
      worldY
    );

    if (path.length) {
      player.path = path;
      player.target = path[path.length - 1];
    }
  });

  // =========================================================
  // ДВИЖЕНИЕ ИГРОКА
  // =========================================================
  function updatePlayer(dt) {
    if (
      battleOverlay?.classList.contains('open') ||
      nicknameOverlay?.classList.contains('open')
    ) {
      return;
    }

    let remaining = PLAYER_SPEED * dt;

    while (remaining > 0 && player.path.length) {
      const next = player.path[0];

      const dx = next.x - player.x;
      const dy = next.y - player.y;

      const distance = Math.hypot(dx, dy);

      if (distance <= remaining + 0.5) {
        player.x = next.x;
        player.y = next.y;

        player.path.shift();
        remaining -= distance;

      } else {
        player.x += dx / distance * remaining;
        player.y += dy / distance * remaining;

        remaining = 0;
      }
    }

    if (!player.path.length) {
      player.target = null;
    }

    sendMovement(false);
    sendPresence(false);
  }

  // =========================================================
  // МИНИ-КАРТА
  // =========================================================
  let miniZoom = 1;

  function drawMiniMap() {
    if (!miniCtx || !miniCanvas) return;

    const w = miniCanvas.width;
    const h = miniCanvas.height;

    miniCtx.clearRect(0, 0, w, h);

    miniCtx.fillStyle = '#426b38';
    miniCtx.fillRect(0, 0, w, h);

    const scale = Math.min(
      w / WORLD_W,
      h / WORLD_H
    ) * miniZoom;

    const ox = w / 2 - player.x * scale;
    const oy = h / 2 - player.y * scale;

    miniCtx.save();

    miniCtx.translate(ox, oy);
    miniCtx.scale(scale, scale);

    // На мини-карте показываем те же четыре фрагмента,
    // которые используются на основном игровом поле.
    for (const tile of mapTiles) {
      if (!tile.loaded) continue;

      miniCtx.drawImage(
        tile.image,
        tile.x,
        tile.y,
        MAP_TILE_WIDTH,
        MAP_TILE_HEIGHT
      );
    }

    // Мобы.
    miniCtx.fillStyle = '#d34b3c';

    for (const mob of mobs) {
      if (mob.alive) {
        miniCtx.fillRect(
          mob.x - 22,
          mob.y - 22,
          44,
          44
        );
      }
    }

    // Другие игроки.
    miniCtx.fillStyle = '#75d9ff';

    for (const remote of otherPlayers.values()) {
      miniCtx.fillRect(
        remote.x - 22,
        remote.y - 22,
        44,
        44
      );
    }

    // Наш игрок.
    miniCtx.fillStyle = '#ffe27b';

    miniCtx.beginPath();
    miniCtx.arc(
      player.x,
      player.y,
      45,
      0,
      Math.PI * 2
    );
    miniCtx.fill();

    // Область, которая сейчас видна на основном экране.
    miniCtx.strokeStyle = '#fff4bd';
    miniCtx.lineWidth = 8;

    miniCtx.strokeRect(
      camera.x,
      camera.y,
      viewW,
      viewH
    );

    miniCtx.restore();

    if (miniZoomLabel) {
      miniZoomLabel.textContent =
        `×${miniZoom.toFixed(1)}`;
    }
  }

  // =========================================================
  // УПРАВЛЕНИЕ МАСШТАБОМ МИНИ-КАРТЫ
  // =========================================================
  document.querySelectorAll('[data-mini-zoom]')
    .forEach(button => {
      button.addEventListener('click', () => {
        miniZoom =
          button.dataset.miniZoom === 'in'
            ? Math.min(4, miniZoom + 0.25)
            : Math.max(0.5, miniZoom - 0.25);

        drawMiniMap();
      });
    });

  // =========================================================
  // ИГРОВОЙ ЦИКЛ
  // =========================================================
  function loop(timestamp) {
    if (!lastTime) {
      lastTime = timestamp;
    }

    const dt = Math.min(
      0.05,
      Math.max(0, (timestamp - lastTime) / 1000)
    );

    lastTime = timestamp;

    updatePlayer(dt);
    updateOtherPlayers(dt);
    updateCamera();
    draw();

    if (timestamp - lastMiniMapTime > 180) {
      drawMiniMap();
      lastMiniMapTime = timestamp;
    }

    requestAnimationFrame(loop);
  }

  // =========================================================
  // ЗАПУСК ИГРЫ
  // =========================================================
  makeWorld();
  spawnMobs();
  updateCoins();
  updateBattleBars();
  initGlobalWorld();

  window.addEventListener(
    'pagehide',
    disconnectGlobalWorld
  );

  window.addEventListener(
    'resize',
    resize
  );

  resize();
  drawMiniMap();

  requestAnimationFrame(loop);

})();
