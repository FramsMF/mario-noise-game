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
  // ОТВЕТЫ НА ЗАДАНИЯ. ИМЕНА КЛЮЧЕЙ СОВПАДАЮТ С ИМЕНАМИ PNG.
  // Все изображения 50.1.png, 100.1.png и т. д. должны лежать
  // в той же папке, что world.html и world.js.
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

  // Персонаж теперь привязан к аккаунту Supabase, а не к localStorage.
  // Старые локальные данные используются только для предварительного заполнения формы.
  if (nicknameOverlay) nicknameOverlay.classList.add('open');

  const TILE = 48;

  // Размеры мира можно задать через редактор уровней.
  let WORLD_COLS = 100;
  let WORLD_ROWS = 80;
  let WORLD_W = WORLD_COLS * TILE;
  let WORLD_H = WORLD_ROWS * TILE;

  const PLAYER_SPEED = 185;

  // Данные, экспортируемые из world-editor.html.
  let editorLevel = null;
  let editorObjects = [];
  let editorMapObjects = [];
  let editorColliders = [];
  let natureStartX = 0;

  const editorImageCache = new Map();
  let portalMenuElement = null;

  const player = {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    radius: 13,
    emoji: classIcons[playerClass] || '🧙',
    path: [],
    target: null
  };


  async function acceptCharacterCreation(mode = 'signup') {
    const email = String(document.getElementById('accountEmail')?.value || '').trim();
    const password = String(document.getElementById('accountPassword')?.value || '');
    const value = String(nicknameInput?.value || '').trim().slice(0, 30);

    const reusingSignedInSession = mode === 'signup' && !!currentAccountId;
    if ((!email || !password) && !reusingSignedInSession) {
      if (nicknameError) nicknameError.textContent = 'Введи электронную почту и пароль.';
      return;
    }
    if (password.length < 6 && !reusingSignedInSession) {
      if (nicknameError) nicknameError.textContent = 'Пароль должен содержать минимум 6 символов.';
      return;
    }
    if (mode === 'signup' && !value && !currentAccountId) {
      if (nicknameError) nicknameError.textContent = 'Придумай игровой никнейм.';
      nicknameInput?.focus();
      return;
    }
    if (!globalSupabase) {
      if (nicknameError) nicknameError.textContent = 'Не удалось подключиться к серверу. Обнови страницу.';
      return;
    }

    const buttons = [document.getElementById('accountSignIn'), document.getElementById('accountSignUp')];
    buttons.forEach(button => { if (button) button.disabled = true; });
    if (nicknameError) nicknameError.textContent = mode === 'signup' ? 'Создаём аккаунт…' : 'Входим в аккаунт…';

    try {
      let session = null;

      // Если сессия уже существует, но профиль персонажа ещё не создан,
      // используем текущий аккаунт, не пытаясь регистрировать его повторно.
      if (currentAccountId && mode === 'signup') {
        const { data: sessionData, error: sessionError } = await globalSupabase.auth.getSession();
        if (sessionError) throw sessionError;
        session = sessionData?.session || null;
      } else if (mode === 'signup') {
        const result = await globalSupabase.auth.signUp({ email, password });
        if (result.error) throw result.error;
        session = result.data?.session || null;
      } else {
        const result = await globalSupabase.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        session = result.data?.session || null;
      }

      if (!session?.user) {
        if (nicknameError) nicknameError.textContent =
          'Supabase не вернул активную сессию. Проверь, что Confirm email выключен в настройках Authentication → Providers → Email.';
        return;
      }

      currentAccountId = session.user.id;
      currentUserMetadata = { ...(session.user.user_metadata || {}) };

      const existingProfile = currentUserMetadata.ballomania_profile;
      if (existingProfile && typeof existingProfile === 'object') {
        applySavedProfile(existingProfile);
      } else {
        const localCoins = (() => {
          try { return Math.max(0, Number(localStorage.getItem('bal-world-oge-coins')) || 0); }
          catch (_) { return 0; }
        })();
        const initialProfile = {
          version: 1,
          nickname: value || String(savedCharacter?.nickname || 'Игрок').trim().slice(0, 30),
          race: raceSelect?.value || savedCharacter?.race || 'human',
          class: classSelect?.value || savedCharacter?.class || 'mage',
          coins: localCoins,
          hp: PLAYER_MAX_HP,
          x: Number(player.x) || WORLD_W / 2,
          y: Number(player.y) || WORLD_H / 2,
          inventory: [],
          updated_at: new Date().toISOString()
        };

        // Игровой профиль хранится в user_metadata аккаунта Supabase Auth.
        // Пароль в metadata или в localStorage не записывается.
        const { data: updateData, error: updateError } = await globalSupabase.auth.updateUser({
          data: { ...currentUserMetadata, ballomania_profile: initialProfile }
        });
        if (updateError) throw updateError;
        currentUserMetadata = { ...(updateData?.user?.user_metadata || currentUserMetadata) };
        applySavedProfile(initialProfile);
      }

      try {
        localStorage.setItem('bal-rpg-character', JSON.stringify({
          nickname: playerNickname, race: playerRace, class: playerClass
        }));
      } catch (_) {}

      nicknameOverlay?.classList.remove('open');
      if (nicknameError) nicknameError.textContent = '';
      lastProfileSave = Date.now();
      updateCoins();
      updateBattleBars();
      sendPresence(true);
      sendMovement(true);
      draw();
    } catch (error) {
      console.error('Account sign-in error:', error);
      if (nicknameError) nicknameError.textContent =
        error.message || 'Не удалось выполнить вход. Проверь данные и попробуй снова.';
    } finally {
      buttons.forEach(button => { if (button) button.disabled = false; });
    }
  }

  document.getElementById('accountSignIn')?.addEventListener('click', () => acceptCharacterCreation('signin'));
  document.getElementById('accountSignUp')?.addEventListener('click', () => acceptCharacterCreation('signup'));
  nicknameInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') acceptCharacterCreation('signup');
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
    myCharacterId = localStorage.getItem(
      'bal-rpg-character-id'
    ) || '';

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

  let currentAccountId = '';
  let currentUserMetadata = {};
  let loadedAccountProfile = null;
  let lastProfileSave = 0;
  let profileSaveInFlight = false;
  let profileSaveQueued = false;
  let profileSaveTimer = null;

  const PROFILE_SAVE_MIN_INTERVAL = 15000;
  const PROFILE_AUTOSAVE_INTERVAL = 60000;

  function applySavedProfile(profile) {
    if (!profile || typeof profile !== 'object') return;
    playerNickname = String(profile.nickname || 'Игрок').trim().slice(0, 30);
    playerRace = String(profile.race || 'human');
    playerClass = String(profile.class || 'mage');
    player.emoji = classIcons[playerClass] || '🧙';
    coins = Math.max(0, Number(profile.coins) || 0);
    const savedHp = Number(profile.hp);
    playerHp = Number.isFinite(savedHp)
      ? Math.max(0, Math.min(PLAYER_MAX_HP, savedHp))
      : PLAYER_MAX_HP;
    if (Number.isFinite(Number(profile.x))) player.x = Number(profile.x);
    if (Number.isFinite(Number(profile.y))) player.y = Number(profile.y);
    loadedAccountProfile = { ...profile };
    if (nicknameInput) nicknameInput.value = playerNickname;
    if (raceSelect) raceSelect.value = playerRace;
    if (classSelect) classSelect.value = playerClass;
  }

  function scheduleProfileSave(delay = PROFILE_SAVE_MIN_INTERVAL) {
    if (profileSaveTimer) return;
    profileSaveTimer = setTimeout(() => {
      profileSaveTimer = null;
      savePlayerProfile(true);
    }, Math.max(250, delay));
  }

  async function savePlayerProfile(force = false) {
    if (!globalSupabase || !currentAccountId || nicknameOverlay?.classList.contains('open')) return;

    const now = Date.now();
    const elapsed = now - lastProfileSave;
    if (lastProfileSave && elapsed < PROFILE_SAVE_MIN_INTERVAL) {
      if (force) {
        profileSaveQueued = true;
        scheduleProfileSave(PROFILE_SAVE_MIN_INTERVAL - elapsed);
      }
      return;
    }
    if (!force && lastProfileSave && elapsed < PROFILE_AUTOSAVE_INTERVAL) return;
    if (profileSaveInFlight) {
      profileSaveQueued = true;
      return;
    }

    profileSaveInFlight = true;
    lastProfileSave = now;
    const profile = {
      version: 1,
      nickname: playerNickname || 'Игрок',
      race: playerRace || 'human',
      class: playerClass || 'mage',
      coins: Math.max(0, Number(coins) || 0),
      hp: Math.max(0, Math.min(PLAYER_MAX_HP, Number(playerHp) || 0)),
      x: Number(player.x) || 0,
      y: Number(player.y) || 0,
      inventory: Array.isArray(loadedAccountProfile?.inventory) ? loadedAccountProfile.inventory : [],
      updated_at: new Date().toISOString()
    };

    try {
      const { data, error } = await globalSupabase.auth.updateUser({
        data: { ...currentUserMetadata, ballomania_profile: profile }
      });
      if (error) throw error;
      currentUserMetadata = { ...(data?.user?.user_metadata || currentUserMetadata), ballomania_profile: profile };
      loadedAccountProfile = profile;
    } catch (error) {
      console.warn('Не удалось сохранить прогресс в metadata аккаунта:', error);
      // Не запускаем частые повторные запросы при сетевой ошибке.
    } finally {
      profileSaveInFlight = false;
      if (profileSaveQueued) {
        profileSaveQueued = false;
        const timeSinceSave = Date.now() - lastProfileSave;
        scheduleProfileSave(Math.max(250, PROFILE_SAVE_MIN_INTERVAL - timeSinceSave));
      }
    }
  }

  async function initializeAccount() {
    if (!window.supabase?.createClient) {
      if (nicknameError) nicknameError.textContent = 'Не загрузилась библиотека Supabase.';
      return;
    }

    globalSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    const { data, error } = await globalSupabase.auth.getSession();
    if (error) throw error;
    const session = data?.session;

    if (session?.user) {
      currentAccountId = session.user.id;
      currentUserMetadata = { ...(session.user.user_metadata || {}) };
      if (session.user.email && document.getElementById('accountEmail')) {
        document.getElementById('accountEmail').value = session.user.email;
      }

      const profile = currentUserMetadata.ballomania_profile;
      if (profile && typeof profile === 'object') {
        applySavedProfile(profile);
        nicknameOverlay?.classList.remove('open');
      } else if (nicknameError) {
        nicknameError.textContent = 'Аккаунт уже авторизован. Создай персонажа, чтобы начать игру.';
      }
    }
  }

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
    }).catch(err => {
      console.warn('Movement broadcast failed:', err);
    });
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
      if (!globalSupabase) {
        globalSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
      }

      globalChannel = globalSupabase.channel(
        GLOBAL_CHANNEL_NAME,
        {
          config: {
            presence: { key: myPresenceKey }
          }
        }
      );

      globalChannel
        .on(
          'presence',
          { event: 'sync' },
          syncOtherPlayers
        )
        .on(
          'presence',
          { event: 'join' },
          syncOtherPlayers
        )
        .on(
          'presence',
          { event: 'leave' },
          syncOtherPlayers
        )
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
                'Ты в глобальном открытом мире. Нажми на моба, чтобы начать бой.';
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
  // КАРТА И ГЕНЕРАЦИЯ МИРА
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

  const treeSprite = new Image();
  treeSprite.src = 'tree1.png';
  treeSprite.onload = () => draw();

  function getEditorImage(src) {
    if (!src) return null;

    if (editorImageCache.has(src)) {
      return editorImageCache.get(src);
    }

    const image = new Image();

    image.onload = () => draw();

    image.onerror = () => {
      console.warn(
        'Не удалось загрузить изображение уровня:',
        src
      );
    };

    image.src = src;
    editorImageCache.set(src, image);

    return image;
  }

  // =========================================================
  // ЗАГРУЗКА УРОВНЯ ИЗ РЕДАКТОРА
  // =========================================================
  async function loadEditorLevel() {
    let level = null;

    // Сначала проверяем локальное сохранение редактора.
    // Оно может содержать более свежие изменения, чем level.json.
    try {
      const saved = localStorage.getItem(
        'ballomania-world-editor'
      );

      if (saved) {
        const localLevel = JSON.parse(saved);

        if (
          localLevel?.format === 'BallomaniaWorldLevel' &&
          localLevel.world
        ) {
          level = localLevel;
          console.info(
            '[World] Загружен локальный уровень редактора.'
          );
        }
      }
    } catch (err) {
      console.warn(
        '[World] Не удалось прочитать локальное сохранение:',
        err
      );
    }

    // Если локального сохранения нет, загружаем опубликованный level.json.
    if (!level) {
      try {
        const response = await fetch(
          `level.json?v=${Date.now()}`,
          { cache: 'no-store' }
        );

        if (response.ok) {
          const fileLevel = await response.json();

          if (
            fileLevel?.format === 'BallomaniaWorldLevel' &&
            fileLevel.world
          ) {
            level = fileLevel;

            console.info('[World] Загружен level.json.');
          }
        }
      } catch (err) {
        console.warn(
          '[World] Не удалось загрузить level.json:',
          err
        );
      }
    }

    if (
      !level ||
      level.format !== 'BallomaniaWorldLevel' ||
      !level.world
    ) {
      console.warn(
        '[World] Уровень редактора не найден. Запущена обычная карта.'
      );

      return false;
    }

    editorLevel = level;

    WORLD_W = Math.max(
      TILE,
      Number(level.world.width) || WORLD_W
    );

    WORLD_H = Math.max(
      TILE,
      Number(level.world.height) || WORLD_H
    );

    WORLD_COLS = Math.max(
      1,
      Math.ceil(WORLD_W / TILE)
    );

    WORLD_ROWS = Math.max(
      1,
      Math.ceil(WORLD_H / TILE)
    );

    editorObjects = Array.isArray(level.objects)
      ? level.objects.filter(obj => obj && obj.visible !== false)
      : [];

    editorMapObjects = editorObjects.filter(
      obj => obj.type === 'map'
    );

    // Приводим старые и новые обозначения порталов к единому типу.
    editorColliders = Array.isArray(level.colliders)
      ? level.colliders.map(collider => ({
          ...collider,
          type:
            collider?.type === 'portal' ||
            collider?.kind === 'portal' ||
            collider?.action === 'teleport'
              ? 'portal'
              : (collider?.type || 'solid')
        }))
      : [];

    const portalSpriteCount = editorObjects.filter(
      obj => obj.type === 'portal'
    ).length;

    const portalColliderCount = editorColliders.filter(
      collider => collider.type === 'portal'
    ).length;

    console.info(
      `[World] Порталов: ${portalSpriteCount}; портальных коллайдеров: ${portalColliderCount}.`
    );

    // Природная зона начинается с первого блока карты world_*.
    const firstNatureTile = editorMapObjects
      .filter(obj =>
        /^world_(top|bottom)_1\.png$/i.test(
          String(obj.name || '')
        )
      )
      .sort((a, b) => a.x - b.x)[0];

    if (firstNatureTile) {
      natureStartX = Number(firstNatureTile.x) || 0;
    } else if (editorMapObjects.length) {
      // Запасной вариант: правую половину мира считаем природной зоной.
      natureStartX = WORLD_W * 0.48;
    } else {
      natureStartX = 0;
    }

    for (const obj of editorObjects) {
      if (obj.src) {
        getEditorImage(obj.src);
      }
    }

    const spawn = level.spawn || {};

    if (Number.isFinite(Number(spawn.x))) {
      player.x = Number(spawn.x);
    }

    if (Number.isFinite(Number(spawn.y))) {
      player.y = Number(spawn.y);
    }

    player.x = Math.max(
      0,
      Math.min(WORLD_W - 1, player.x)
    );

    player.y = Math.max(
      0,
      Math.min(WORLD_H - 1, player.y)
    );

    if (message) {
      message.textContent = 'Уровень загружен из редактора.';
    }

    return true;
  }

  // =========================================================
  // ОТРИСОВКА ОБЪЕКТОВ ИЗ РЕДАКТОРА
  // =========================================================
  function drawEditorObject(obj) {
    if (!obj || obj.visible === false || !obj.src) {
      return;
    }

    const image = getEditorImage(obj.src);

    if (
      !image ||
      !image.complete ||
      !image.naturalWidth
    ) {
      return;
    }

    const x = Number(obj.x || 0) - camera.x;
    const y = Number(obj.y || 0) - camera.y;

    const width = Math.max(
      1,
      Number(obj.width) || image.naturalWidth
    );

    const height = Math.max(
      1,
      Number(obj.height) || image.naturalHeight
    );

    if (
      x + width < -100 ||
      y + height < -100 ||
      x > viewW + 100 ||
      y > viewH + 100
    ) {
      return;
    }

    ctx.save();

    ctx.globalAlpha = Number.isFinite(Number(obj.opacity))
      ? Number(obj.opacity)
      : 1;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x, y, width, height);

    ctx.restore();
  }

  function drawEditorMaps() {
    for (const obj of editorMapObjects) {
      drawEditorObject(obj);
    }
  }

  function drawEditorObjects() {
    const objects = editorObjects
      .filter(obj => obj.type !== 'map')
      .slice()
      .sort((a, b) =>
        (Number(a.y) + Number(a.height)) -
        (Number(b.y) + Number(b.height))
      );

    for (const obj of objects) {
      drawEditorObject(obj);
    }
  }

  function isInNatureZone(x) {
    return (
      !editorMapObjects.length ||
      x >= natureStartX
    );
  }

  // =========================================================
  // ГЕНЕРАЦИЯ МИРА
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
          Math.hypot(cx - x, cy - y) <
          radius + 16
        ) {
          blockedGrid[r * WORLD_COLS + c] = 1;
        }
      }
    }
  }

  function blockRectGrid(rect) {
    const x = Number(rect.x) || 0;
    const y = Number(rect.y) || 0;

    const width = Math.max(
      1,
      Number(rect.width) || 1
    );

    const height = Math.max(
      1,
      Number(rect.height) || 1
    );

    const minCol = Math.max(
      0,
      Math.floor(x / TILE)
    );

    const maxCol = Math.min(
      WORLD_COLS - 1,
      Math.floor((x + width - 1) / TILE)
    );

    const minRow = Math.max(
      0,
      Math.floor(y / TILE)
    );

    const maxRow = Math.min(
      WORLD_ROWS - 1,
      Math.floor((y + height - 1) / TILE)
    );

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const cellLeft = col * TILE;
        const cellTop = row * TILE;

        const overlaps =
          cellLeft < x + width &&
          cellLeft + TILE > x &&
          cellTop < y + height &&
          cellTop + TILE > y;

        if (overlaps) {
          blockedGrid[row * WORLD_COLS + col] = 1;
        }
      }
    }
  }

  function applyEditorSolidCollisions() {
    for (const collider of editorColliders) {
      if (!collider || collider.type === 'portal') {
        continue;
      }

      blockRectGrid(collider);
    }

    for (const obj of editorObjects) {
      if (
        obj.type === 'map' ||
        obj.type === 'portal' ||
        !obj.solid
      ) {
        continue;
      }

      blockRectGrid(obj);
    }
  }

  function makeWorld() {
    lakes = editorMapObjects.length
      ? []
      : [{
          x: WORLD_W * 0.72,
          y: WORLD_H * 0.25,
          rx: 310,
          ry: 220
        }];

    trees = [];
    rocks = [];
    flowers = [];

    blockedGrid = new Uint8Array(
      WORLD_COLS * WORLD_ROWS
    );

    // Если карта собрана в редакторе, её декорации уже нарисованы в PNG.
    // Не добавляем поверх них случайные деревья и камни.
    if (editorMapObjects.length) {
      applyEditorSolidCollisions();

      const start = nearestWalkableCell(
        Math.floor(player.x / TILE),
        Math.floor(player.y / TILE)
      );

      if (start) {
        player.x = (start.c + 0.5) * TILE;
        player.y = (start.r + 0.5) * TILE;
      }

      return;
    }

    // Озеро блокирует клетки, в которые нельзя заходить.
    for (let r = 0; r < WORLD_ROWS; r++) {
      for (let c = 0; c < WORLD_COLS; c++) {
        const cx = (c + 0.5) * TILE;
        const cy = (r + 0.5) * TILE;

        if (inLake(cx, cy)) {
          blockedGrid[r * WORLD_COLS + c] = 1;
        }
      }
    }

    // Деревья.
    for (let i = 0; i < 520; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;

      if (
        inLake(x, y) ||
        Math.hypot(x - player.x, y - player.y) < 180
      ) {
        continue;
      }

      const tree = {
        x,
        y,
        size: 0.72 + rand() * 0.6,
        variant: Math.floor(rand() * 3),
        flip: rand() < 0.5
      };

      trees.push(tree);
      blockCircleGrid(x, y, 22 * tree.size);
    }

    // Камни.
    for (let i = 0; i < 240; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;

      if (inLake(x, y)) continue;

      const rock = {
        x,
        y,
        size: 5 + rand() * 12
      };

      rocks.push(rock);
      blockCircleGrid(x, y, rock.size + 5);
    }

    // Цветы.
    for (let i = 0; i < 480; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;

      if (inLake(x, y)) continue;

      flowers.push({
        x,
        y,
        color: [
          '#e9d46c',
          '#e7b5d4',
          '#d8e7a4',
          '#f4e6cf'
        ][Math.floor(rand() * 4)]
      });
    }

    applyEditorSolidCollisions();

    // Персонаж гарантированно появляется на свободной клетке.
    const start = nearestWalkableCell(
      Math.floor(player.x / TILE),
      Math.floor(player.y / TILE)
    );

    if (start) {
      player.x = (start.c + 0.5) * TILE;
      player.y = (start.r + 0.5) * TILE;
    }
  }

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
  // ПОИСК ПУТИ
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
    }
  ];

  let mobs = [];
  let nextMobId = 1;

  function randomFreePosition(minDistanceFromPlayer = 260) {
    const firstNatureCol = Math.max(
      0,
      Math.min(
        WORLD_COLS - 1,
        Math.floor(natureStartX / TILE)
      )
    );

    const availableCols = Math.max(
      1,
      WORLD_COLS - firstNatureCol
    );

    for (let attempt = 0; attempt < 1200; attempt++) {
      const col =
        firstNatureCol +
        Math.floor(rand() * availableCols);

      const row = Math.floor(rand() * WORLD_ROWS);

      if (!isWalkable(col, row)) continue;

      const x = (col + 0.5) * TILE;
      const y = (row + 0.5) * TILE;

      if (!isInNatureZone(x)) continue;

      if (
        Math.hypot(x - player.x, y - player.y) <
        minDistanceFromPlayer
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

    const fallbackX = Math.min(
      WORLD_W - 30,
      Math.max(natureStartX + 60, player.x + 300)
    );

    const fallbackY = Math.min(
      WORLD_H - 30,
      Math.max(30, player.y + 200)
    );

    return {
      x: fallbackX,
      y: fallbackY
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

  function drawMobs() {
    for (const mob of mobs) {
      if (!mob.alive || !visible(mob.x, mob.y, 55)) {
        continue;
      }

      const x = mob.x - camera.x;
      const y = mob.y - camera.y;

      ctx.save();
      ctx.globalAlpha = 1;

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
    savePlayerProfile(true);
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
      battleHeroName.textContent = playerNickname || 'Игрок';
    }

    if (battleEnemyName && currentBattleMob) {
      battleEnemyName.textContent = currentBattleMob.name;
    }

    if (battleEnemyEmoji && currentBattleMob) {
      battleEnemyEmoji.textContent = currentBattleMob.emoji;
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
      message.textContent = 'Победа над противником! +10 ОГЭшек.';
    }

    window.setTimeout(() => {
      if (
        battleOverlay?.classList.contains('open') &&
        currentBattleMob === defeatedMob
      ) {
        closeBattle();
      }

      // На месте побеждённого моба появляется новый противник.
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
  // ОТРИСОВКА МИРА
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

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    updateCamera();
    draw();
  }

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

  function tileVariation(col, row) {
    const n =
      Math.sin(col * 12.9898 + row * 78.233) *
      43758.5453;

    return n - Math.floor(n);
  }

  function drawGround() {
    ctx.fillStyle = '#668d4e';
    ctx.fillRect(0, 0, viewW, viewH);

    const startCol = Math.floor(camera.x / TILE);
    const endCol = Math.ceil(
      (camera.x + viewW) / TILE
    );

    const startRow = Math.floor(camera.y / TILE);
    const endRow = Math.ceil(
      (camera.y + viewH) / TILE
    );

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const x = col * TILE - camera.x;
        const y = row * TILE - camera.y;
        const v = tileVariation(col, row);

        ctx.fillStyle =
          v > 0.78
            ? '#709754'
            : v < 0.18
              ? '#5d8447'
              : '#668d4e';

        ctx.fillRect(x, y, TILE + 1, TILE + 1);

        if (v > 0.7) {
          ctx.fillStyle = '#a0b86c55';
          ctx.fillRect(x + 8, y + 12, 3, 3);
          ctx.fillRect(x + 30, y + 32, 2, 2);
        }
      }
    }

    drawPath();
    drawLakes();
  }

  function drawPath() {
    ctx.save();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    for (let i = 0; i <= 12; i++) {
      const t = i / 12;

      const x =
        WORLD_W * (0.12 + 0.76 * t) - camera.x;

      const y =
        WORLD_H * (
          0.56 +
          Math.sin(t * Math.PI * 2.15) * 0.19 +
          Math.sin(t * 9) * 0.035
        ) - camera.y;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.strokeStyle = '#8d774d';
    ctx.lineWidth = 74;
    ctx.stroke();

    ctx.strokeStyle = '#b9a06b';
    ctx.lineWidth = 62;
    ctx.stroke();

    ctx.strokeStyle = '#c5ad79';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 20]);
    ctx.stroke();

    ctx.restore();
  }

  function drawLakes() {
    for (const lake of lakes) {
      const x = lake.x - camera.x;
      const y = lake.y - camera.y;

      ctx.save();
      ctx.beginPath();

      ctx.ellipse(
        x,
        y,
        lake.rx,
        lake.ry,
        -0.12,
        0,
        Math.PI * 2
      );

      ctx.fillStyle = '#477e9a';
      ctx.fill();

      ctx.strokeStyle = '#91c5c3';
      ctx.lineWidth = 8;
      ctx.stroke();

      ctx.beginPath();

      ctx.ellipse(
        x,
        y,
        lake.rx * 0.82,
        lake.ry * 0.78,
        -0.12,
        0,
        Math.PI * 2
      );

      ctx.strokeStyle = '#7eafc2';
      ctx.lineWidth = 3;
      ctx.stroke();

      for (let i = 0; i < 18; i++) {
        const angle = i * 2.399;
        const radius = (i % 6) * 26;

        ctx.fillStyle = '#c2d9d466';

        ctx.fillRect(
          x + Math.cos(angle) * radius,
          y + Math.sin(angle) * radius,
          24 + (i % 4) * 8,
          2
        );
      }

      ctx.restore();
    }
  }

  function visible(x, y, margin = 40) {
    return (
      x >= camera.x - margin &&
      x <= camera.x + viewW + margin &&
      y >= camera.y - margin &&
      y <= camera.y + viewH + margin
    );
  }

  function drawDecorations() {
    // Если карта уже собрана в редакторе, её декорации находятся в PNG.
    if (editorMapObjects.length) return;

    for (const f of flowers) {
      if (!visible(f.x, f.y, 12)) continue;

      const x = f.x - camera.x;
      const y = f.y - camera.y;

      ctx.fillStyle = '#426e3b';
      ctx.fillRect(x, y, 2, 4);

      ctx.fillStyle = f.color;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    for (const rock of rocks) {
      if (!visible(rock.x, rock.y, rock.size)) continue;

      const x = rock.x - camera.x;
      const y = rock.y - camera.y;

      ctx.fillStyle = '#53615a';
      ctx.beginPath();

      ctx.ellipse(
        x,
        y + 2,
        rock.size,
        rock.size * 0.68,
        0.1,
        0,
        Math.PI * 2
      );

      ctx.fill();

      ctx.fillStyle = '#8c9890';
      ctx.beginPath();

      ctx.ellipse(
        x - 2,
        y - 2,
        rock.size * 0.65,
        rock.size * 0.42,
        -0.25,
        0,
        Math.PI * 2
      );

      ctx.fill();
    }

    for (const tree of trees) {
      drawTree(tree);
    }
  }

  function drawTree(tree) {
    if (!visible(tree.x, tree.y, 180)) return;

    const x = tree.x - camera.x;
    const y = tree.y - camera.y;
    const s = tree.size;

    ctx.save();

    ctx.fillStyle = 'rgba(35,50,30,.30)';
    ctx.beginPath();

    ctx.ellipse(
      x + 5 * s,
      y + 7 * s,
      43 * s,
      15 * s,
      0,
      0,
      Math.PI * 2
    );

    ctx.fill();

    if (
      treeSprite.complete &&
      treeSprite.naturalWidth > 0
    ) {
      const drawH = 178 * s;

      const drawW =
        drawH *
        (treeSprite.naturalWidth / treeSprite.naturalHeight);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (tree.flip) {
        ctx.translate(x, 0);
        ctx.scale(-1, 1);

        ctx.drawImage(
          treeSprite,
          -drawW / 2,
          y - drawH + 4 * s,
          drawW,
          drawH
        );
      } else {
        ctx.drawImage(
          treeSprite,
          x - drawW / 2,
          y - drawH + 4 * s,
          drawW,
          drawH
        );
      }
    } else {
      ctx.fillStyle = '#725335';
      ctx.fillRect(
        x - 5 * s,
        y - 2 * s,
        10 * s,
        22 * s
      );

      ctx.fillStyle = '#477a3d';
      ctx.beginPath();
      ctx.arc(
        x,
        y - 12 * s,
        29 * s,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.fillStyle = '#6a934c';
      ctx.beginPath();
      ctx.arc(
        x + 12 * s,
        y - 19 * s,
        18 * s,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.restore();
  }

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

  function drawPlayer() {
    const x = player.x - camera.x;
    const y = player.y - camera.y;

    ctx.save();
    ctx.globalAlpha = 1;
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
    ctx.globalAlpha = 1;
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
    ctx.restore();
  }

  function drawOtherPlayers() {
    for (const remote of otherPlayers.values()) {
      if (!visible(remote.x, remote.y, 55)) continue;

      const x = remote.x - camera.x;
      const y = remote.y - camera.y;

      ctx.save();
      ctx.globalAlpha = 1;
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

      ctx.globalAlpha = 1;
      ctx.font = '32px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(remote.emoji || '🧙', x, y);
      ctx.restore();

      drawNameLabel(
        remote.nickname || 'Игрок',
        x,
        y - 31,
        `${raceNames[remote.race] || 'Человек'} · ${classNames[remote.class] || 'Волшебник'}`
      );
    }
  }

  function draw() {
    if (!ctx || !viewW || !viewH) return;

    ctx.clearRect(0, 0, viewW, viewH);

    drawGround();
    drawEditorMaps();
    drawDecorations();
    drawEditorObjects();
    drawMobs();
    drawOtherPlayers();
    drawPlayer();

    if (coordsLabel) {
      coordsLabel.textContent =
        `X: ${Math.round(player.x)} · Y: ${Math.round(player.y)}`;
    }
  }

  // =========================================================
  // ПОРТАЛЫ И СПИСОК ТОЧЕК ТЕЛЕПОРТАЦИИ
  // =========================================================
  function isPortalMenuOpen() {
    return (
      !!portalMenuElement &&
      portalMenuElement.style.display === 'flex'
    );
  }

  function closePortalMenu() {
    if (portalMenuElement) {
      portalMenuElement.style.display = 'none';
    }
  }

  function ensurePortalMenu() {
    if (portalMenuElement) {
      return portalMenuElement;
    }

    const overlay = document.createElement('div');
    overlay.id = 'worldPortalMenu';

    overlay.style.cssText = `
      position:fixed;
      inset:0;
      z-index:10050;
      display:none;
      align-items:center;
      justify-content:center;
      padding:16px;
      background:rgba(3,8,15,.76);
      font-family:Arial,sans-serif;
    `;

    const panel = document.createElement('div');

    panel.style.cssText = `
      width:min(390px,94vw);
      max-height:80vh;
      overflow:auto;
      padding:20px;
      border:1px solid #5686a5;
      border-radius:12px;
      background:linear-gradient(#1a2c42,#101b2b);
      box-shadow:0 18px 55px rgba(0,0,0,.75);
      color:#edf8ff;
    `;

    const title = document.createElement('h2');
    title.className = 'portal-menu-title';
    title.textContent = 'Куда отправиться?';

    title.style.cssText = `
      margin:0 0 6px;
      text-align:center;
      color:#bdeeff;
      font-size:21px;
    `;

    const subtitle = document.createElement('p');
    subtitle.className = 'portal-menu-subtitle';

    subtitle.style.cssText = `
      margin:0 0 16px;
      text-align:center;
      color:#9db8c9;
      font-size:12px;
    `;

    const list = document.createElement('div');
    list.className = 'portal-menu-list';

    list.style.cssText = `
      display:flex;
      flex-direction:column;
      gap:8px;
    `;

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Закрыть';

    close.style.cssText = `
      display:block;
      margin:14px auto 0;
      padding:8px 20px;
      border:1px solid #62798a;
      border-radius:7px;
      background:#283846;
      color:#eaf6ff;
      cursor:pointer;
    `;

    close.addEventListener('click', closePortalMenu);

    panel.append(title, subtitle, list, close);
    overlay.appendChild(panel);

    overlay.addEventListener('click', event => {
      if (event.target === overlay) {
        closePortalMenu();
      }
    });

    document.body.appendChild(overlay);

    portalMenuElement = overlay;
    return overlay;
  }

  function getPortalDestinations(collider) {
    if (Array.isArray(collider.destinations)) {
      return collider.destinations
        .map(item => ({
          name: String(item?.name || '').trim(),
          x: Number(item?.x),
          y: Number(item?.y)
        }))
        .filter(item =>
          item.name &&
          Number.isFinite(item.x) &&
          Number.isFinite(item.y)
        );
    }

    // Поддержка старого текстового формата Название|X|Y.
    if (typeof collider.destinations === 'string') {
      return collider.destinations
        .split(/\r?\n/)
        .map(line => {
          const [name, x, y] = line.split('|');

          return {
            name: String(name || '').trim(),
            x: Number(x),
            y: Number(y)
          };
        })
        .filter(item =>
          item.name &&
          Number.isFinite(item.x) &&
          Number.isFinite(item.y)
        );
    }

    return [];
  }

  function openPortalMenu(collider) {
    const overlay = ensurePortalMenu();

    const title = overlay.querySelector('.portal-menu-title');
    const subtitle = overlay.querySelector('.portal-menu-subtitle');
    const list = overlay.querySelector('.portal-menu-list');

    title.textContent = 'Куда отправиться?';
    subtitle.textContent =
      collider.name || 'Выбери место назначения';

    list.replaceChildren();

    const destinations = getPortalDestinations(collider);

    if (!destinations.length) {
      const empty = document.createElement('div');

      empty.textContent =
        'Для этого портала пока не добавлены места назначения. Настрой их в редакторе уровней.';

      empty.style.cssText = `
        padding:14px;
        border:1px dashed #55758b;
        border-radius:8px;
        color:#b3c7d4;
        text-align:center;
        font-size:13px;
      `;

      list.appendChild(empty);
    } else {
      for (const destination of destinations) {
        const button = document.createElement('button');

        button.type = 'button';
        button.textContent = destination.name;

        button.style.cssText = `
          width:100%;
          padding:12px 14px;
          border:1px solid #416d8b;
          border-radius:8px;
          background:#1a3852;
          color:#eefaff;
          text-align:left;
          font-size:14px;
          cursor:pointer;
        `;

        button.addEventListener('mouseenter', () => {
          button.style.background = '#245778';
        });

        button.addEventListener('mouseleave', () => {
          button.style.background = '#1a3852';
        });

        button.addEventListener('click', () => {
          teleportPlayer(destination);
        });

        list.appendChild(button);
      }
    }

    overlay.style.display = 'flex';
  }

  function pointInsideRect(
    worldX,
    worldY,
    rect,
    padding = 5
  ) {
    const x = Number(rect?.x);
    const y = Number(rect?.y);
    const width = Number(rect?.width);
    const height = Number(rect?.height);

    if (
      ![
        x,
        y,
        width,
        height
      ].every(Number.isFinite)
    ) {
      return false;
    }

    return (
      worldX >= x - padding &&
      worldX <= x + width + padding &&
      worldY >= y - padding &&
      worldY <= y + height + padding
    );
  }

  function findPortalColliderAt(worldX, worldY) {
    // 1. Приоритет — специально созданный портальный коллайдер.
    for (
      let i = editorColliders.length - 1;
      i >= 0;
      i--
    ) {
      const collider = editorColliders[i];

      if (
        !collider ||
        collider.type !== 'portal'
      ) {
        continue;
      }

      if (pointInsideRect(worldX, worldY, collider)) {
        return collider;
      }
    }

    // 2. Резервный вариант: кликабельна сама PNG-область портала.
    // Это поддерживает старые level.json, где связанный коллайдер
    // отсутствует или сохранился в другом формате.
    for (
      let i = editorObjects.length - 1;
      i >= 0;
      i--
    ) {
      const portalObject = editorObjects[i];

      if (
        !portalObject ||
        portalObject.type !== 'portal'
      ) {
        continue;
      }

      if (!pointInsideRect(worldX, worldY, portalObject)) {
        continue;
      }

      const linkedCollider = editorColliders.find(collider =>
        collider && (
          collider.portalId === portalObject.id ||
          (
            collider.type === 'portal' &&
            Number(collider.x) === Number(portalObject.x) &&
            Number(collider.y) === Number(portalObject.y)
          )
        )
      );

      return linkedCollider || {
        id: `auto-${portalObject.id || 'portal'}`,
        type: 'portal',
        name: portalObject.name || 'Портал',
        x: portalObject.x,
        y: portalObject.y,
        width: portalObject.width,
        height: portalObject.height,
        destinations: portalObject.destinations || []
      };
    }

    return null;
  }

  function teleportPlayer(destination) {
    let x = Number(destination.x);
    let y = Number(destination.y);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return;
    }

    x = Math.max(
      0,
      Math.min(WORLD_W - 1, x)
    );

    y = Math.max(
      0,
      Math.min(WORLD_H - 1, y)
    );

    let col = Math.floor(x / TILE);
    let row = Math.floor(y / TILE);

    if (!isWalkable(col, row)) {
      const nearest = nearestWalkableCell(col, row);

      if (!nearest) {
        if (message) {
          message.textContent =
            'Рядом с этой точкой нет свободного места для появления.';
        }

        return;
      }

      col = nearest.c;
      row = nearest.r;

      x = (col + 0.5) * TILE;
      y = (row + 0.5) * TILE;
    }

    player.x = x;
    player.y = y;
    player.path = [];
    player.target = null;

    closePortalMenu();

    updateCamera();
    sendPresence(true);
    sendMovement(true);
    draw();
    drawMiniMap();

    if (message) {
      message.textContent =
        `Ты переместился: ${destination.name}.`;
    }
  }

  document.addEventListener('keydown', event => {
    if (
      event.key === 'Escape' &&
      isPortalMenuOpen()
    ) {
      closePortalMenu();
    }
  });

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
      nicknameOverlay?.classList.contains('open') ||
      isPortalMenuOpen()
    ) {
      return;
    }

    const point = canvasPoint(event);

    const worldX = point.x + camera.x;
    const worldY = point.y + camera.y;

    // Сначала проверяем портал, чтобы клик по нему
    // не запускал обычное перемещение.
    const portalCollider = findPortalColliderAt(
      worldX,
      worldY
    );

    if (portalCollider) {
      player.path = [];
      player.target = null;

      openPortalMenu(portalCollider);
      return;
    }

    const mob = findClickedMob(point.x, point.y);

    if (mob) {
      player.path = [];
      player.target = null;

      startBattle(mob);
      return;
    }

    const targetX = Math.max(
      0,
      Math.min(WORLD_W, worldX)
    );

    const targetY = Math.max(
      0,
      Math.min(WORLD_H, worldY)
    );

    const path = findPath(
      player.x,
      player.y,
      targetX,
      targetY
    );

    if (path.length) {
      player.path = path;
      player.target = path[path.length - 1];
    }
  });

  function updatePlayer(dt) {
    if (
      battleOverlay?.classList.contains('open') ||
      nicknameOverlay?.classList.contains('open') ||
      isPortalMenuOpen()
    ) {
      return;
    }

    let remaining = PLAYER_SPEED * dt;

    while (
      remaining > 0 &&
      player.path.length
    ) {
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
  // МИНИ-КАРТА — ИСПОЛЬЗУЕТ ТЕ ЖЕ PNG-СЕГМЕНТЫ, ЧТО И МИР
  // =========================================================
  let miniZoom = 1;

  function renderWorldMap(targetCtx, targetCanvas, zoom = 1) {
    if (!targetCtx || !targetCanvas) return;

    const w = targetCanvas.width;
    const h = targetCanvas.height;
    targetCtx.clearRect(0, 0, w, h);
    targetCtx.fillStyle = '#496d3c';
    targetCtx.fillRect(0, 0, w, h);

    const baseScale = Math.min(w / WORLD_W, h / WORLD_H);
    const scale = baseScale * Math.max(0.5, Number(zoom) || 1);

    // При масштабе 1 и меньше показываем весь мир целиком.
    // При увеличении центрируем участок на текущем положении игрока.
    let ox;
    let oy;
    if (zoom <= 1) {
      ox = (w - WORLD_W * scale) / 2;
      oy = (h - WORLD_H * scale) / 2;
    } else {
      ox = w / 2 - player.x * scale;
      oy = h / 2 - player.y * scale;
    }

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(0, 0, w, h);
    targetCtx.clip();
    targetCtx.imageSmoothingEnabled = false;

    let drewEditorMap = false;

    // Основной слой: настоящие фрагменты карты, размещённые в редакторе уровней.
    for (const obj of editorMapObjects) {
      if (!obj?.src || obj.visible === false) continue;
      const image = getEditorImage(obj.src);
      if (!image || !image.complete || !image.naturalWidth) continue;

      const x = ox + (Number(obj.x) || 0) * scale;
      const y = oy + (Number(obj.y) || 0) * scale;
      const width = Math.max(1, Number(obj.width) || image.naturalWidth) * scale;
      const height = Math.max(1, Number(obj.height) || image.naturalHeight) * scale;

      targetCtx.save();
      targetCtx.globalAlpha = Number.isFinite(Number(obj.opacity)) ? Number(obj.opacity) : 1;
      targetCtx.drawImage(image, x, y, width, height);
      targetCtx.restore();
      drewEditorMap = true;
    }

    // Запасной фон для обычного процедурного мира, если редакторская карта не загружена.
    if (!drewEditorMap) {
      targetCtx.fillStyle = '#668d4e';
      targetCtx.fillRect(ox, oy, WORLD_W * scale, WORLD_H * scale);

      targetCtx.fillStyle = '#477e9a';
      for (const lake of lakes) {
        targetCtx.beginPath();
        targetCtx.ellipse(
          ox + lake.x * scale,
          oy + lake.y * scale,
          lake.rx * scale,
          lake.ry * scale,
          -0.12,
          0,
          Math.PI * 2
        );
        targetCtx.fill();
      }

      targetCtx.strokeStyle = '#b9a06b';
      targetCtx.lineWidth = Math.max(1, scale * 62);
      targetCtx.lineCap = 'round';
      targetCtx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const x = ox + WORLD_W * (0.12 + 0.76 * t) * scale;
        const y = oy + WORLD_H * (
          0.56 + Math.sin(t * Math.PI * 2.15) * 0.19 + Math.sin(t * 9) * 0.035
        ) * scale;
        if (i === 0) targetCtx.moveTo(x, y);
        else targetCtx.lineTo(x, y);
      }
      targetCtx.stroke();

      targetCtx.fillStyle = '#294f2b';
      for (const tree of trees) {
        targetCtx.fillRect(
          ox + (tree.x - 12) * scale,
          oy + (tree.y - 12) * scale,
          Math.max(1, 24 * scale),
          Math.max(1, 24 * scale)
        );
      }
    }

    // Мобы и другие игроки — маркеры фиксированного размера, чтобы их было видно.
    for (const mob of mobs) {
      if (!mob.alive) continue;
      targetCtx.fillStyle = '#e85c4c';
      targetCtx.beginPath();
      targetCtx.arc(ox + mob.x * scale, oy + mob.y * scale, Math.max(1.8, Math.min(3.2, 2.3 * zoom)), 0, Math.PI * 2);
      targetCtx.fill();
    }

    for (const remote of otherPlayers.values()) {
      targetCtx.fillStyle = '#75d9ff';
      targetCtx.beginPath();
      targetCtx.arc(ox + remote.x * scale, oy + remote.y * scale, Math.max(1.8, Math.min(3.2, 2.3 * zoom)), 0, Math.PI * 2);
      targetCtx.fill();
    }

    // Прямоугольник показывает область, видимую на основном игровом экране.
    targetCtx.strokeStyle = '#fff4bd';
    targetCtx.lineWidth = 1.5;
    targetCtx.strokeRect(
      ox + camera.x * scale,
      oy + camera.y * scale,
      Math.max(2, viewW * scale),
      Math.max(2, viewH * scale)
    );

    // Игрок — золотая точка.
    targetCtx.fillStyle = '#ffe27b';
    targetCtx.strokeStyle = '#3a2a16';
    targetCtx.lineWidth = 1;
    targetCtx.beginPath();
    targetCtx.arc(ox + player.x * scale, oy + player.y * scale, Math.max(3, Math.min(5, 3.5 * zoom)), 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.stroke();

    // Контур всего мира.
    targetCtx.strokeStyle = '#e2d2a0';
    targetCtx.lineWidth = 1;
    targetCtx.strokeRect(ox, oy, WORLD_W * scale, WORLD_H * scale);
    targetCtx.restore();
  }

  function drawMiniMap() {
    if (!miniCtx || !miniCanvas) return;
    renderWorldMap(miniCtx, miniCanvas, miniZoom);
    if (miniZoomLabel) miniZoomLabel.textContent = `×${miniZoom.toFixed(1)}`;
  }

  document.querySelectorAll('[data-mini-zoom]').forEach(button => {
    button.addEventListener('click', () => {
      miniZoom = button.dataset.miniZoom === 'in'
        ? Math.min(4, miniZoom + 0.25)
        : Math.max(0.5, miniZoom - 0.25);
      drawMiniMap();
    });
  });

  // =========================================================
  // ПАНЕЛИ ИНВЕНТАРЯ И КАРТЫ
  // =========================================================
  const worldPanelOverlay = document.getElementById('worldPanelOverlay');
  const worldPanelElement = worldPanelOverlay?.querySelector('.world-panel');
  const worldPanelTitle = document.getElementById('worldPanelTitle');
  const inventoryPanelContent = document.getElementById('inventoryPanelContent');
  const inventoryAvatar = document.getElementById('inventoryAvatar');
  const inventoryPlayerName = document.getElementById('inventoryPlayerName');
  const inventoryPlayerRaceClass = document.getElementById('inventoryPlayerRaceClass');
  const inventoryPlayerHp = document.getElementById('inventoryPlayerHp');
  const inventoryPlayerHpText = document.getElementById('inventoryPlayerHpText');
  const inventoryPlayerCoins = document.getElementById('inventoryPlayerCoins');
  const inventoryGrid = document.getElementById('inventoryGrid');
  const mapPanelContent = document.getElementById('mapPanelContent');
  const largeMapCanvas = document.getElementById('largeMapCanvas');

  function renderInventory() {
    if (inventoryAvatar) inventoryAvatar.textContent = player.emoji || classIcons[playerClass] || '🧙';
    if (inventoryPlayerName) inventoryPlayerName.textContent = playerNickname || 'Игрок';
    if (inventoryPlayerRaceClass) {
      inventoryPlayerRaceClass.textContent = `${raceNames[playerRace] || 'Человек'} · ${classNames[playerClass] || 'Волшебник'}`;
    }
    if (inventoryPlayerHp) {
      const hpPercent = Math.max(0, Math.min(100, Number(playerHp) || 0));
      inventoryPlayerHp.style.width = `${hpPercent}%`;
    }
    if (inventoryPlayerHpText) inventoryPlayerHpText.textContent = `${Math.max(0, Number(playerHp) || 0)} / ${PLAYER_MAX_HP}`;
    if (inventoryPlayerCoins) inventoryPlayerCoins.textContent = String(Math.max(0, Number(coins) || 0));

    if (!inventoryGrid) return;
    inventoryGrid.replaceChildren();
    const items = Array.isArray(loadedAccountProfile?.inventory) ? loadedAccountProfile.inventory : [];

    // Ровно 8 столбцов × 10 строк = 80 ячеек.
    for (let index = 0; index < 80; index++) {
      const slot = document.createElement('div');
      slot.className = 'inventory-slot';
      slot.setAttribute('role', 'gridcell');
      slot.setAttribute('aria-label', `Ячейка ${index + 1}`);

      const item = items[index];
      if (item != null) {
        const icon = typeof item === 'string'
          ? item
          : String(item.icon || item.emoji || item.symbol || '📦');
        const itemName = typeof item === 'string'
          ? item
          : String(item.name || item.title || 'Предмет');
        slot.classList.add('has-item');
        slot.textContent = icon;
        slot.title = itemName;
        slot.setAttribute('aria-label', `Ячейка ${index + 1}: ${itemName}`);
      } else {
        slot.textContent = '';
      }

      inventoryGrid.appendChild(slot);
    }
  }

  function openWorldPanel(type) {
    if (!worldPanelOverlay) return;
    const isMap = type === 'map';
    worldPanelTitle.textContent = isMap ? 'Карта мира' : 'Инвентарь';
    inventoryPanelContent.hidden = isMap;
    mapPanelContent.hidden = !isMap;
    worldPanelElement?.classList.toggle('inventory-mode', !isMap);
    worldPanelOverlay.classList.add('open');

    if (isMap && largeMapCanvas) {
      renderWorldMap(largeMapCanvas.getContext('2d'), largeMapCanvas, 1);
    } else if (!isMap) {
      renderInventory();
    }
  }

  document.querySelectorAll('[data-world-panel]').forEach(button => {
    button.addEventListener('click', () => openWorldPanel(button.dataset.worldPanel));
  });
  document.getElementById('worldPanelClose')?.addEventListener('click', () => worldPanelOverlay?.classList.remove('open'));
  worldPanelOverlay?.addEventListener('click', event => {
    if (event.target === worldPanelOverlay) worldPanelOverlay.classList.remove('open');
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
    if (timestamp - lastProfileSave > PROFILE_AUTOSAVE_INTERVAL) savePlayerProfile();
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
  async function startGame() {
    await initializeAccount();
    await loadEditorLevel();
    if (loadedAccountProfile) {
      if (Number.isFinite(Number(loadedAccountProfile.x))) player.x = Number(loadedAccountProfile.x);
      if (Number.isFinite(Number(loadedAccountProfile.y))) player.y = Number(loadedAccountProfile.y);
    }

    makeWorld();
    spawnMobs();

    updateCoins();
    updateBattleBars();
    initGlobalWorld();

    window.addEventListener('pagehide', () => {
      savePlayerProfile(true);
      disconnectGlobalWorld();
    });

    window.addEventListener('resize', resize);

    resize();
    drawMiniMap();

    requestAnimationFrame(loop);
  }

  startGame().catch(error => {
    console.error('Ошибка запуска игрового мира:', error);

    if (message) {
      message.textContent =
        'Не удалось загрузить мир. Проверь консоль браузера.';
    }
  });
})();
