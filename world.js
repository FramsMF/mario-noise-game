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

  // Эмодзи в HTML-окне боя также не должны наследовать прозрачность.
  const battleEmojiStyle = document.createElement('style');
  battleEmojiStyle.textContent = `
    .battle-unit, #battleEnemyEmoji {
      opacity: 1 !important;
      filter: none !important;
      mix-blend-mode: normal !important;
    }
  `;
  document.head.appendChild(battleEmojiStyle);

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

  // Столица увеличена относительно предыдущей версии.
  const CITY_SOURCE_W = 1536;
  const CITY_SOURCE_H = 1024;
  const CITY_SCALE = 1.8;

  const WORLD_H = Math.round(CITY_SOURCE_H * CITY_SCALE);
  const CITY_W = Math.round(CITY_SOURCE_W * CITY_SCALE);

  // Природная область сохраняет исходные пропорции.
  const NATURAL_SOURCE_W = 1600;
  const NATURAL_SOURCE_H = 984;

  const NATURAL_SCALE = WORLD_H / NATURAL_SOURCE_H;
  const NATURAL_W = Math.round(
    NATURAL_SOURCE_W * NATURAL_SCALE
  );

  const WORLD_W = CITY_W + NATURAL_W;

  const WORLD_COLS = Math.ceil(WORLD_W / TILE);
  const WORLD_ROWS = Math.ceil(WORLD_H / TILE);

  const PLAYER_SPEED = 185;
  const CAMERA_ZOOM = 0.88;

  const player = {
    // Появление внутри столицы, у главных ворот.
    x: 768 * CITY_SCALE,
    y: 710 * CITY_SCALE,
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
  // ГЛОБАЛЬНЫЙ ОНЛАЙН — SUPABASE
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
  // КАРТА И ЗАГРУЗКА 32 ФРАГМЕНТОВ
  // =========================================================
  let camera = { x: 0, y: 0 };

  let viewW = 0;
  let viewH = 0;
  let dpr = 1;

  let lastTime = 0;
  let lastMiniMapTime = 0;

  let miniZoom = 1;
  let worldReady = false;

  let trees = [];
  let rocks = [];
  let flowers = [];
  let lakes = [];

  let blockedGrid = new Uint8Array(
    WORLD_COLS * WORLD_ROWS
  );

  // =========================================================
  // КАРТА СТОЛИЦЫ: 6 СТОЛБЦОВ x 4 РЯДА = 24 PNG
  // =========================================================
  const CITY_TILE_WIDTH = CITY_W / 6;
  const CITY_TILE_HEIGHT = WORLD_H / 4;

  const cityMapTiles = [];

  for (let row = 1; row <= 4; row++) {
    for (let col = 1; col <= 6; col++) {
      const file = `capital_r${row}_c${col}.png`;
      const image = new Image();

      const item = {
        file,
        x: (col - 1) * CITY_TILE_WIDTH,
        y: (row - 1) * CITY_TILE_HEIGHT,
        image,
        loaded: false
      };

      image.onload = () => {
        item.loaded = true;

        if (worldReady) {
          draw();
          drawMiniMap();
        }
      };

      image.onerror = () => {
        console.error(`Не удалось загрузить часть столицы: ${file}`);

        if (message) {
          message.textContent =
            `Не найден файл ${file}. Загрузи все 24 PNG столицы в корень проекта рядом с world.html.`;
        }
      };

      image.src = file;
      cityMapTiles.push(item);
    }
  }

  // =========================================================
  // ПРИРОДНАЯ КАРТА СПРАВА: 8 PNG
  // =========================================================
  const MAP_TILE_WIDTH = NATURAL_W / 4;
  const MAP_TILE_HEIGHT = WORLD_H / 2;

  const mapTileFiles = [
    ['world_top_1.png', 0, 0],
    ['world_top_2.png', 1, 0],
    ['world_top_3.png', 2, 0],
    ['world_top_4.png', 3, 0],
    ['world_bottom_1.png', 0, 1],
    ['world_bottom_2.png', 1, 1],
    ['world_bottom_3.png', 2, 1],
    ['world_bottom_4.png', 3, 1]
  ];

  // Ширина плавного перехода между городом и лесом.
  const SEAM_BLEND_WIDTH = 220;
  const seamCanvases = [null, null];

  function buildSeamCaches() {
    for (let row = 0; row < 2; row++) {
      if (seamCanvases[row]) continue;

      const sourceTile = mapTiles[row * 4];
      if (!sourceTile?.loaded) continue;

      const sourceScale =
        MAP_TILE_WIDTH / sourceTile.image.naturalWidth;

      const sourceWidth = Math.max(
        1,
        Math.min(
          sourceTile.image.naturalWidth,
          Math.ceil(SEAM_BLEND_WIDTH / sourceScale)
        )
      );

      const strip = document.createElement('canvas');
      strip.width = SEAM_BLEND_WIDTH;
      strip.height = Math.round(MAP_TILE_HEIGHT);

      const stripCtx = strip.getContext('2d');
      if (!stripCtx) continue;

      // Мягко продолжаем лесную текстуру в сторону столицы.
      stripCtx.save();
      stripCtx.translate(strip.width, 0);
      stripCtx.scale(-1, 1);

      stripCtx.drawImage(
        sourceTile.image,
        0,
        0,
        sourceWidth,
        sourceTile.image.naturalHeight,
        0,
        0,
        strip.width,
        strip.height
      );

      stripCtx.restore();

      // Прозрачность плавно меняется от города к лесу.
      stripCtx.globalCompositeOperation = 'destination-in';

      const gradient = stripCtx.createLinearGradient(
        0,
        0,
        strip.width,
        0
      );

      gradient.addColorStop(
        0,
        'rgba(255,255,255,0)'
      );

      gradient.addColorStop(
        1,
        'rgba(255,255,255,1)'
      );

      stripCtx.fillStyle = gradient;
      stripCtx.fillRect(
        0,
        0,
        strip.width,
        strip.height
      );

      stripCtx.globalCompositeOperation = 'source-over';

      seamCanvases[row] = strip;
    }
  }

  const mapTiles = mapTileFiles.map(([file, col, row]) => {
    const image = new Image();

    const item = {
      file,
      x: CITY_W + col * MAP_TILE_WIDTH,
      y: row * MAP_TILE_HEIGHT,
      image,
      loaded: false
    };

    image.onload = () => {
      item.loaded = true;

      buildSeamCaches();

      if (worldReady) {
        draw();
        drawMiniMap();
      }
    };

    image.onerror = () => {
      console.error(`Не удалось загрузить карту: ${file}`);

      if (message) {
        message.textContent =
          `Не найден файл ${file}. Проверь, что все восемь PNG природной карты лежат рядом с world.html.`;
      }
    };

    image.src = file;
    return item;
  });

  // =========================================================
  // ДЕРЕВО
  // =========================================================
  const treeSprite = new Image();
  let treeSpriteLoaded = false;

  treeSprite.onload = () => {
    treeSpriteLoaded = true;

    if (worldReady) {
      draw();
    }
  };

  treeSprite.onerror = () => {
    console.warn(
      'tree1.png не найден. Будут показаны упрощённые деревья.'
    );
  };

  treeSprite.src = 'tree1.png';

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

  function inLake(x, y) {
    return lakes.some(l =>
      ((x - l.x) / l.rx) ** 2 +
      ((y - l.y) / l.ry) ** 2 < 1
    );
  }

  // =========================================================
  // ПРЕПЯТСТВИЯ
  // =========================================================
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

  // =========================================================
  // ДОРОГА ПРИРОДНОЙ ОБЛАСТИ
  // Нужна только для размещения деревьев.
  // =========================================================
  const ROAD_POINTS = [
    [0, 535],
    [180, 600],
    [390, 650],
    [500, 620],
    [590, 520],
    [680, 430],
    [800, 360],
    [930, 320],
    [1080, 275],
    [1250, 245],
    [1430, 250],
    [1600, 265]
  ].map(([x, y]) => ({
    x: CITY_W + (x / 1.5) * NATURAL_SCALE,
    y: (y / 1.5) * NATURAL_SCALE
  }));

  function distanceToSegment(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;

    if (!lengthSq) {
      return Math.hypot(
        px - a.x,
        py - a.y
      );
    }

    const t = Math.max(
      0,
      Math.min(
        1,
        ((px - a.x) * dx + (py - a.y) * dy) / lengthSq
      )
    );

    const x = a.x + t * dx;
    const y = a.y + t * dy;

    return Math.hypot(px - x, py - y);
  }

  function distanceToRoad(x, y) {
    let best = Infinity;

    for (let i = 0; i < ROAD_POINTS.length - 1; i++) {
      best = Math.min(
        best,
        distanceToSegment(
          x,
          y,
          ROAD_POINTS[i],
          ROAD_POINTS[i + 1]
        )
      );
    }

    return best;
  }

  // =========================================================
  // КОЛЛИЗИИ СТОЛИЦЫ
  // Игрок может ходить только по центральной части города.
  // =========================================================

  const CITY_WALK_POLYGONS = [
    // Главные ворота и дорожка к нижней площади.
    [[704, 1024], [832, 1024], [832, 700], [704, 700]],

    // Нижняя центральная площадь.
    [[660, 760], [880, 760], [880, 500], [660, 500]],

    // Центральная лестница.
    [[680, 555], [860, 555], [860, 345], [680, 345]],

    // Проход к верхней части площади.
    [[700, 225], [836, 225], [836, 185], [700, 185]]
  ];

  const CITY_WALK_ELLIPSES = [
    {
      cx: 768,
      cy: 292,
      rx: 210,
      ry: 122
    }
  ];

  function pointInPolygon(x, y, polygon) {
    let inside = false;

    for (
      let i = 0, j = polygon.length - 1;
      i < polygon.length;
      j = i++
    ) {
      const xi = polygon[i][0];
      const yi = polygon[i][1];
      const xj = polygon[j][0];
      const yj = polygon[j][1];

      const intersects =
        ((yi > y) !== (yj > y)) &&
        (
          x <
          (xj - xi) * (y - yi) /
          ((yj - yi) || 0.000001) + xi
        );

      if (intersects) {
        inside = !inside;
      }
    }

    return inside;
  }

  function isCityWalkableWorld(x, y) {
    if (
      x < 0 ||
      x >= CITY_W ||
      y < 0 ||
      y >= WORLD_H
    ) {
      return false;
    }

    const sourceX = x / CITY_SCALE;
    const sourceY = y / CITY_SCALE;

    if (
      CITY_WALK_POLYGONS.some(poly =>
        pointInPolygon(sourceX, sourceY, poly)
      )
    ) {
      return true;
    }

    return CITY_WALK_ELLIPSES.some(area => {
      const dx = (sourceX - area.cx) / area.rx;
      const dy = (sourceY - area.cy) / area.ry;

      return dx * dx + dy * dy <= 1;
    });
  }

  // =========================================================
  // СОЗДАНИЕ МИРА
  // =========================================================
  function makeWorld() {
    lakes = [
      {
        x: CITY_W + 1230 * NATURAL_SCALE,
        y: 113 * NATURAL_SCALE,
        rx: 303 * NATURAL_SCALE,
        ry: 100 * NATURAL_SCALE
      }
    ];

    trees = [];
    rocks = [];
    flowers = [];

    blockedGrid = new Uint8Array(
      WORLD_COLS * WORLD_ROWS
    );

    // Вся столица закрыта по умолчанию.
    // Открываем только центральные площади и проходы.
    for (let row = 0; row < WORLD_ROWS; row++) {
      for (let col = 0; col < WORLD_COLS; col++) {
        const x = (col + 0.5) * TILE;
        const y = (row + 0.5) * TILE;
        const index = row * WORLD_COLS + col;

        if (x < CITY_W) {
          if (!isCityWalkableWorld(x, y)) {
            blockedGrid[index] = 1;
          }
        } else if (inLake(x, y)) {
          blockedGrid[index] = 1;
        }
      }
    }

    // Деревья появляются только в природной области.
    let attempts = 0;
    const targetTreeCount = 30;

    const marginX = (95 / 1.5) * NATURAL_SCALE;
    const marginY = (100 / 1.5) * NATURAL_SCALE;

    while (
      trees.length < targetTreeCount &&
      attempts < 4000
    ) {
      attempts++;

      const x =
        CITY_W + marginX +
        rand() * (NATURAL_W - 2 * marginX);

      const y =
        marginY +
        rand() * (WORLD_H - 2 * marginY);

      if (inLake(x, y)) continue;

      if (
        distanceToRoad(x, y) <
        145 * (NATURAL_SCALE / 1.5)
      ) {
        continue;
      }

      const tooClose = trees.some(tree =>
        Math.hypot(tree.x - x, tree.y - y) <
        205 * (NATURAL_SCALE / 1.5)
      );

      if (tooClose) continue;

      const tree = {
        x,
        y,
        size: 0.92 + rand() * 0.18,
        flip: rand() < 0.5
      };

      trees.push(tree);

      blockCircleGrid(
        x,
        y,
        21 * tree.size
      );
    }

    // Игрок появляется у главных ворот внутри столицы.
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
  // ПОИСК МАРШРУТА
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

    const start = startRow * WORLD_COLS + startCol;
    const goal = goalRow * WORLD_COLS + goalCol;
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
      const row = Math.floor(current / WORLD_COLS);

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
      y: (Math.floor(index / WORLD_COLS) + 0.5) * TILE
    }));
  }

  // =========================================================
  // МОБЫ
  // =========================================================
  const mobTypes = [
    { name: 'Лесной слизень', emoji: '🟢', hp: 100 },
    { name: 'Лесной волк', emoji: '🐺', hp: 100 },
    { name: 'Дикий кабан', emoji: '🐗', hp: 100 }
  ];

  let mobs = [];
  let nextMobId = 1;

  function randomFreePosition(minDistanceFromPlayer = 220) {
    // Мобы появляются на доступных центральных улицах столицы.
    for (let attempt = 0; attempt < 5000; attempt++) {
      const sourceX = 600 + rand() * 340;
      const sourceY = 180 + rand() * 800;

      const x = sourceX * CITY_SCALE;
      const y = sourceY * CITY_SCALE;

      const col = Math.floor(x / TILE);
      const row = Math.floor(y / TILE);

      if (!isWalkable(col, row)) continue;

      const px = (col + 0.5) * TILE;
      const py = (row + 0.5) * TILE;

      if (
        Math.hypot(px - player.x, py - player.y) <
        minDistanceFromPlayer
      ) {
        continue;
      }

      if (
        mobs.some(m =>
          m.alive &&
          Math.hypot(px - m.x, py - m.y) < 100
        )
      ) {
        continue;
      }

      return { x: px, y: py };
    }

    const fallback = nearestWalkableCell(
      Math.floor(player.x / TILE),
      Math.floor(player.y / TILE)
    );

    return fallback
      ? {
          x: (fallback.c + 0.5) * TILE,
          y: (fallback.r + 0.5) * TILE
        }
      : { x: player.x, y: player.y };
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
      x: Math.max(30, Math.min(WORLD_W - 30, pos.x)),
      y: Math.max(30, Math.min(WORLD_H - 30, pos.y)),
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
  // ЭМОДЗИ БЕЗ ПОЛУПРОЗРАЧНОСТИ
  // =========================================================
  function drawGameEmoji(emoji, x, y, size = 34) {
    ctx.save();

    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';

    ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
    ctx.shadowBlur = 2.5;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;

    ctx.font =
      `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      String(emoji || '🧙'),
      x,
      y
    );

    ctx.restore();
  }

  // =========================================================
  // ОТРИСОВКА МОБОВ
  // =========================================================
  function drawMobs() {
    for (const mob of mobs) {
      if (!mob.alive || !visible(mob.x, mob.y, 55)) {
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

      drawGameEmoji(mob.emoji, x, y, 34);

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
      Number(localStorage.getItem('bal-world-oge-coins')) || 0
    );
  } catch (_) {}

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
        battleFeedback.textContent = 'Сначала введи ответ.';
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
  // КАМЕРА
  // =========================================================
  function updateCamera() {
    const visibleWorldW = viewW / CAMERA_ZOOM;
    const visibleWorldH = viewH / CAMERA_ZOOM;

    camera.x = Math.max(
      0,
      Math.min(
        WORLD_W - visibleWorldW,
        player.x - visibleWorldW / 2
      )
    );

    camera.y = Math.max(
      0,
      Math.min(
        WORLD_H - visibleWorldH,
        player.y - visibleWorldH / 2
      )
    );
  }

  // =========================================================
  // ОТРИСОВКА КАРТЫ
  // =========================================================
  function drawGround() {
    ctx.fillStyle = '#426b38';
    ctx.fillRect(
      0,
      0,
      viewW / CAMERA_ZOOM,
      viewH / CAMERA_ZOOM
    );

    // Сначала столица слева.
    for (const tile of cityMapTiles) {
      if (!tile.loaded) continue;

      const screenX = tile.x - camera.x;
      const screenY = tile.y - camera.y;
      const screenRight = screenX + CITY_TILE_WIDTH;
      const screenBottom = screenY + CITY_TILE_HEIGHT;

      const visibleWorldW = viewW / CAMERA_ZOOM;
      const visibleWorldH = viewH / CAMERA_ZOOM;

      if (
        screenRight < 0 ||
        screenBottom < 0 ||
        screenX > visibleWorldW ||
        screenY > visibleWorldH
      ) {
        continue;
      }

      ctx.drawImage(
        tile.image,
        screenX,
        screenY,
        CITY_TILE_WIDTH,
        CITY_TILE_HEIGHT
      );
    }

    // Затем природная область справа.
    for (const tile of mapTiles) {
      if (!tile.loaded) continue;

      const screenX = tile.x - camera.x;
      const screenY = tile.y - camera.y;
      const screenRight = screenX + MAP_TILE_WIDTH;
      const screenBottom = screenY + MAP_TILE_HEIGHT;

      const visibleWorldW = viewW / CAMERA_ZOOM;
      const visibleWorldH = viewH / CAMERA_ZOOM;

      if (
        screenRight < 0 ||
        screenBottom < 0 ||
        screenX > visibleWorldW ||
        screenY > visibleWorldH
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

    // Сглаживаем вертикальный стык столицы и лесной карты.
    for (let row = 0; row < 2; row++) {
      const strip = seamCanvases[row];
      if (!strip) continue;

      const screenX =
        CITY_W - SEAM_BLEND_WIDTH - camera.x;

      const screenY =
        row * MAP_TILE_HEIGHT - camera.y;

      ctx.drawImage(
        strip,
        screenX,
        screenY,
        SEAM_BLEND_WIDTH,
        MAP_TILE_HEIGHT
      );
    }
  }

  function drawPath() {}
  function drawLakes() {}

  // =========================================================
  // ДЕРЕВЬЯ
  // =========================================================
  function drawTree(tree) {
    if (!visible(tree.x, tree.y, 190)) return;

    const x = tree.x - camera.x;
    const y = tree.y - camera.y;

    const height = 195 * tree.size;

    const imageAspect =
      treeSpriteLoaded && treeSprite.naturalHeight
        ? treeSprite.naturalWidth / treeSprite.naturalHeight
        : 1.5;

    const width = height * imageAspect;

    ctx.save();

    // Мягкая тень под деревом.
    ctx.save();

    ctx.fillStyle = 'rgba(10, 18, 9, 0.34)';
    ctx.shadowColor = 'rgba(5, 10, 4, 0.58)';
    ctx.shadowBlur = 13 * tree.size;
    ctx.shadowOffsetX = 9 * tree.size;
    ctx.shadowOffsetY = 8 * tree.size;

    ctx.beginPath();
    ctx.ellipse(
      x + 7 * tree.size,
      y - 1 * tree.size,
      width * 0.25,
      11 * tree.size,
      -0.08,
      0,
      Math.PI * 2
    );

    ctx.fill();
    ctx.restore();

    if (treeSpriteLoaded) {
      // Затемняем исходный tree1.png, не меняя форму.
      ctx.filter =
        'brightness(0.72) saturate(0.82) contrast(1.10)';

      if (tree.flip) {
        ctx.translate(x, 0);
        ctx.scale(-1, 1);

        ctx.drawImage(
          treeSprite,
          -width / 2,
          y - height,
          width,
          height
        );

      } else {
        ctx.drawImage(
          treeSprite,
          x - width / 2,
          y - height,
          width,
          height
        );
      }

      ctx.filter = 'none';

    } else {
      ctx.fillStyle = '#65452b';
      ctx.fillRect(
        x - 5,
        y - 35 * tree.size,
        10,
        38 * tree.size
      );

      ctx.fillStyle = '#294c28';

      ctx.beginPath();
      ctx.arc(x, y - 54 * tree.size, 30 * tree.size, 0, Math.PI * 2);
      ctx.arc(x - 17 * tree.size, y - 42 * tree.size, 20 * tree.size, 0, Math.PI * 2);
      ctx.arc(x + 17 * tree.size, y - 43 * tree.size, 20 * tree.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#456c36';

      ctx.beginPath();
      ctx.arc(x - 7 * tree.size, y - 61 * tree.size, 17 * tree.size, 0, Math.PI * 2);
      ctx.arc(x + 13 * tree.size, y - 57 * tree.size, 15 * tree.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawDecorations() {
    for (const tree of trees) {
      drawTree(tree);
    }
  }

  function visible(x, y, margin = 40) {
    const visibleWorldW = viewW / CAMERA_ZOOM;
    const visibleWorldH = viewH / CAMERA_ZOOM;

    return (
      x >= camera.x - margin &&
      x <= camera.x + visibleWorldW + margin &&
      y >= camera.y - margin &&
      y <= camera.y + visibleWorldH + margin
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
  // ИГРОК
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

    drawGameEmoji(player.emoji, x, y, 34);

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
  // ДРУГИЕ ИГРОКИ
  // =========================================================
  function drawOtherPlayers() {
    for (const remote of otherPlayers.values()) {
      if (!visible(remote.x, remote.y, 55)) continue;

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

      drawGameEmoji(
        remote.emoji || '🧙',
        x,
        y,
        34
      );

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

    ctx.save();

    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';

    ctx.scale(
      CAMERA_ZOOM,
      CAMERA_ZOOM
    );

    drawGround();
    drawDecorations();
    drawMobs();
    drawOtherPlayers();
    drawPlayer();

    ctx.restore();

    if (coordsLabel) {
      coordsLabel.textContent =
        `X: ${Math.round(player.x)} · Y: ${Math.round(player.y)}`;
    }
  }

  // =========================================================
  // КЛИКИ ПО ПОЛЮ И МОБАМ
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
    let bestDistance = 42;

    for (const mob of mobs) {
      if (!mob.alive) continue;

      const mx =
        (mob.x - camera.x) * CAMERA_ZOOM;

      const my =
        (mob.y - camera.y) * CAMERA_ZOOM;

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

    const mob = findClickedMob(
      point.x,
      point.y
    );

    if (mob) {
      player.path = [];
      player.target = null;

      startBattle(mob);
      return;
    }

    const worldX = Math.max(
      0,
      Math.min(
        WORLD_W - 1,
        point.x / CAMERA_ZOOM + camera.x
      )
    );

    const worldY = Math.max(
      0,
      Math.min(
        WORLD_H - 1,
        point.y / CAMERA_ZOOM + camera.y
      )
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
  function drawMiniMap() {
    if (!miniCtx || !miniCanvas) return;

    const w = miniCanvas.width;
    const h = miniCanvas.height;

    miniCtx.clearRect(
      0,
      0,
      w,
      h
    );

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

    // Столица.
    for (const tile of cityMapTiles) {
      if (!tile.loaded) continue;

      miniCtx.drawImage(
        tile.image,
        tile.x,
        tile.y,
        CITY_TILE_WIDTH,
        CITY_TILE_HEIGHT
      );
    }

    // Природная область.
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

    // Плавный переход между областями.
    for (let row = 0; row < 2; row++) {
      if (!seamCanvases[row]) continue;

      miniCtx.drawImage(
        seamCanvases[row],
        CITY_W - SEAM_BLEND_WIDTH,
        row * MAP_TILE_HEIGHT,
        SEAM_BLEND_WIDTH,
        MAP_TILE_HEIGHT
      );
    }

    // Деревья.
    miniCtx.fillStyle = '#244d29';

    for (const tree of trees) {
      miniCtx.fillRect(
        tree.x - 26,
        tree.y - 26,
        52,
        52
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

    // Наш персонаж.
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

    // Видимая область игрового экрана.
    miniCtx.strokeStyle = '#fff4bd';
    miniCtx.lineWidth = 8;

    miniCtx.strokeRect(
      camera.x,
      camera.y,
      viewW / CAMERA_ZOOM,
      viewH / CAMERA_ZOOM
    );

    miniCtx.restore();

    if (miniZoomLabel) {
      miniZoomLabel.textContent =
        `×${miniZoom.toFixed(1)}`;
    }
  }

  // =========================================================
  // МАСШТАБ МИНИ-КАРТЫ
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
  // ЗАПУСК
  // =========================================================
  makeWorld();
  spawnMobs();
  updateCoins();
  updateBattleBars();
  initGlobalWorld();

  worldReady = true;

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
