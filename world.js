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

  // Короткие игровые звуковые эффекты.
  const gameSoundUrls = {
    questComplete: new URL('music/quest-complete.mp3', document.baseURI).href,
    teleport: new URL('music/teleport.mp3', document.baseURI).href
  };

  function playGameSound(name) {
    const url = gameSoundUrls[name];
    if (!url) return Promise.resolve(false);

    return new Promise(resolve => {
      const sound = new Audio(url);
      sound.preload = 'auto';
      sound.volume = 0.85;
      let finished = false;
      const finish = played => {
        if (finished) return;
        finished = true;
        window.clearTimeout(fallbackTimer);
        sound.onended = null;
        sound.onerror = null;
        resolve(played);
      };
      // Если браузер не отдаст событие ended/error, не блокируем игру бесконечно.
      const fallbackTimer = window.setTimeout(() => finish(false), 8000);
      sound.onended = () => finish(true);
      sound.onerror = () => {
        console.warn('[Audio] Не удалось загрузить звуковой файл:', name, url);
        finish(false);
      };

      try {
        const playback = sound.play();
        if (playback && typeof playback.catch === 'function') {
          playback.catch(error => {
            console.warn('[Audio] Не удалось воспроизвести звук:', name, error);
            finish(false);
          });
        }
      } catch (error) {
        console.warn('[Audio] Не удалось воспроизвести звук:', name, error);
        finish(false);
      }
    });
  }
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

    '50.5':  { answers: ['3'] },
    '100.5': { answers: ['3'] },
    '150.5': { answers: ['6'] },
    '200.5': { answers: ['21111'] },
    '250.5': { answers: ['12112'] },
    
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

  // =========================================================
  // ОТВЕТЫ ДЛЯ 7 КЛАССА
  // Формат ключа: 7.НомерЗадания.ТипЗадания
  // Например: assets/tasks/7.50.1.png
  // Заполняй answers правильными ответами к соответствующему PNG.
  // =========================================================
  const BALLOMANIA_CONTENT_7 = {
    '7.50.1': { answers: ['145'] },
    '7.50.2': { answers: ['3'] },
    '7.50.3': { answers: ['12133'] },
    '7.50.4': { answers: ['6231547'] },
    '7.50.5': { answers: ['213'] },
    '7.50.6': { answers: ['АМУНСАН'] },
    '7.50.7': { answers: ['2184'] },
    '7.50.8': { answers: ['60'] },
    '7.50.9': { answers: ['70'] },
    '7.50.10': { answers: ['3'] },
    '7.50.11': { answers: ['2'] },

    '7.100.1': { answers: ['146'] },
    '7.100.2': { answers: ['3'] },
    '7.100.3': { answers: ['22311'] },
    '7.100.4': { answers: ['174579738'] },
    '7.100.5': { answers: ['213'] },
    '7.100.6': { answers: ['ГБЕАЕА'] },
    '7.100.7': { answers: ['1024'] },
    '7.100.8': { answers: ['160'] },
    '7.100.9': { answers: ['500'] },
    '7.100.10': { answers: ['1'] },
    '7.100.11': { answers: ['3'] },
    
  };

  // =========================================================
  // ОТВЕТЫ ДЛЯ 8 КЛАССА
  // Формат ключа: 8.НомерЗадания.ТипЗадания
  // Например: assets/tasks/8.50.1.png
  // =========================================================
  const BALLOMANIA_CONTENT_8 = {
    '8.50.1': { answers: [] }
  };

  // =========================================================
  // ОТВЕТЫ ДЛЯ УЧЕБНЫХ МАНЕКЕНОВ ОГЭ
  // Картинки: assets/tasks/1/1.1.png, assets/tasks/1/1.2.png и т. д.
  // Добавляй ключ и правильный ответ для каждого этапа.
  // Количество заполненных ключей определяет число этапов.
  // =========================================================
  const TRAINING_DUMMY_CONTENT = {
    // '1.1': { answers: ['ответ'] },
    // '1.2': { answers: ['ответ'] },
    // '2.1': { answers: ['ответ'] },
  };
  function getTrainingDummyTaskIds(number) {
    const prefix = String(Math.max(1, Math.floor(Number(number) || 1))) + '.';
    return Object.keys(TRAINING_DUMMY_CONTENT)
      .filter(id => id.startsWith(prefix) && Array.isArray(TRAINING_DUMMY_CONTENT[id]?.answers) && TRAINING_DUMMY_CONTENT[id].answers.length)
      .sort((a,b) => Number(a.split('.')[1]) - Number(b.split('.')[1]));
  }
  const TASK_IDS = [
    ...Object.keys(BALLOMANIA_CONTENT),
    ...Object.keys(BALLOMANIA_CONTENT_7),
    ...Object.keys(BALLOMANIA_CONTENT_8)
  ];
  let previousTaskId = '';

  // Картинки заданий заранее загружаются и повторно используются в боях.
  const taskImageElements = new Map();
  let taskImagesPreloadPromise = null;

  function getTaskImagePath(taskId) {
    // Задания 7 класса хранятся в отдельной папке; задания 9 класса — в assets/tasks.
    if (String(taskId).startsWith('7.')) {
      return `assets/tasks/7%20%D0%BA%D0%BB%D0%B0%D1%81%D1%81/${taskId}.png`;
    }
    return `assets/tasks/${taskId}.png`;
  }

  function getTaskImageElement(taskId) {
    if (!taskImageElements.has(taskId)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = getTaskImagePath(taskId);
      taskImageElements.set(taskId, image);
    }
    return taskImageElements.get(taskId);
  }

  function preloadTaskImages() {
    if (taskImagesPreloadPromise) return taskImagesPreloadPromise;
    taskImagesPreloadPromise = (async () => {
      let nextIndex = 0;
      const workerCount = Math.min(4, TASK_IDS.length);
      const workers = Array.from({ length: workerCount }, async () => {
        while (nextIndex < TASK_IDS.length) {
          const taskId = TASK_IDS[nextIndex++];
          await waitForImageReady(getTaskImageElement(taskId));
        }
      });
      await Promise.all(workers);
    })();
    return taskImagesPreloadPromise;
  }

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

  // Каталог предметов должен совпадать с каталогом в world-editor.html.
  const QUEST_ITEMS = [
    { id: 'slime_gel', name: 'Слизь слайма', icon: '🟢' },
    { id: 'boar_tusk', name: 'Клык кабана', icon: '🦷' },
    { id: 'wolf_pelt', name: 'Шкура волка', icon: '🐺' },
    { id: 'healing_herb', name: 'Лечебная трава', icon: '🌿' },
    { id: 'health_potion', name: 'Зелье здоровья', icon: '🧪' },
    { id: 'mana_potion', name: 'Зелье маны', icon: '🔮' },
    { id: 'magic_crystal', name: 'Магический кристалл', icon: '💎' },
    { id: 'stone_core', name: 'Ядро голема', icon: '🪨' }
  ];

  function getQuestItem(itemId) {
    const custom = editorItemCatalog.find(item => item.id === itemId);
    if (custom) return { ...custom, icon: custom.image || custom.icon || '' };
    return QUEST_ITEMS.find(item => item.id === itemId) || {
      id: itemId || 'unknown_item', name: 'Неизвестный предмет', icon: '📦'
    };
  }

  function getEquipmentBonuses() {
    const totals = { attack: 0, defense: 0, hp: 0 };
    const equipped = loadedAccountProfile?.equipment || {};
    for (const item of Object.values(equipped)) {
      if (!item) continue;
      const id = typeof item === 'string' ? item : String(item.itemId || item.id || '');
      const definition = editorItemCatalog.find(entry => entry.id === id) || (typeof item === 'object' ? item : null);
      if (!definition) continue;
      totals.attack += Number(definition.attack) || 0;
      totals.defense += Number(definition.defense) || 0;
      totals.hp += Number(definition.hp) || 0;
    }
    return totals;
  }

  function getPlayerMaxHp() {
    return PLAYER_MAX_HP + getEquipmentBonuses().hp;
  }

  function getEquipmentSlotForItem(item) {
    const id = typeof item === 'string' ? item : String(item?.itemId || item?.id || '');
    const definition = editorItemCatalog.find(entry => entry.id === id) || (typeof item === 'object' ? item : null);
    const raw = String(definition?.slot || '').toLowerCase().replace(/[_\s-]/g, '');
    const slots = {
      helmet: 'head', head: 'head', amulet: 'amulet', neck: 'neck',
      chest: 'chest', ring: 'ring', waist: 'waist', boots: 'feet',
      feet: 'feet', legs: 'legs', weapon: 'mainHand', mainhand: 'mainHand',
      shield: 'offHand', offhand: 'offHand'
    };
    return slots[raw] || null;
  }

  function getItemDisplay(item) {
    const id = typeof item === 'string' ? item : String(item?.itemId || item?.id || item?.item_id || '');
    const definition = editorItemCatalog.find(entry => entry.id === id);
    return {
      id,
      name: definition?.name || (typeof item === 'object' ? item.name || item.title : '') || id || 'Предмет',
      image: definition?.image || (typeof item === 'object' && item.image ? item.image : '') || (typeof item === 'object' && typeof item.icon === 'string' && /^(data:image\/|https?:\/\/|[./])/i.test(item.icon) ? item.icon : ''),
      icon: (typeof item === 'object' ? item.icon : '') || definition?.icon || '📦',
      attack: Number(definition?.attack ?? item?.attack) || 0,
      defense: Number(definition?.defense ?? item?.defense) || 0,
      hp: Number(definition?.hp ?? item?.hp) || 0,
      description: definition?.description || (typeof item === 'object' ? item.description : '') || ''
    };
  }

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
  const nicknamePartOne = document.getElementById('nicknamePartOne');
  const nicknamePartTwo = document.getElementById('nicknamePartTwo');
  const nicknamePreview = document.getElementById('nicknamePreview');
  const nicknameStart = document.getElementById('nicknameStart');
  const nicknameError = document.getElementById('nicknameError');
  const raceSelect = document.getElementById('characterRace');
  const classSelect = document.getElementById('characterClass');

  if (nicknamePartOne && nicknamePartTwo) {
    const updateNicknamePreview = () => {
      if (nicknamePreview) nicknamePreview.textContent = `${nicknamePartOne.value} ${nicknamePartTwo.value}`;
    };
    nicknamePartOne.addEventListener('change', updateNicknamePreview);
    nicknamePartTwo.addEventListener('change', updateNicknamePreview);
    updateNicknamePreview();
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
  const worldRouteParams = new URLSearchParams(window.location.search);
  const hasWorldRouteOverride = worldRouteParams.has('world');
  const requestedWorldId = String(worldRouteParams.get('world') || 'main').trim();

  // =========================================================
  // ФАЙЛЫ МИРОВ — МЕНЯТЬ НАЗВАНИЯ ЗДЕСЬ.
  // Для 7 класса укажи worldId из JSON и имя самого JSON-файла.
  // Сейчас подключён новый мир 7 класса: world-mxqgiw79.json.
  // =========================================================
  const WORLD_FILES = {
    main: 'level.json',
    grade7: {
      worldId: 'world-mxqgiw79',
      file: 'world-mxqgiw79.json'
    }
  };

  function getWorldForSchoolGrade(grade) {
    return String(grade) === '7' ? WORLD_FILES.grade7.worldId : 'main';
  }

  function getSpawnForWorld(worldId) {
    return String(worldId) === WORLD_FILES.grade7.worldId
      ? { x: 2826, y: 600 }
      : { x: WORLD_W / 2, y: WORLD_H / 2 };
  }

  let currentWorldId = /^[a-z0-9_-]{1,60}$/i.test(requestedWorldId) ? requestedWorldId : 'main';
  const requestedWorldX = Number(worldRouteParams.get('x'));
  const requestedWorldY = Number(worldRouteParams.get('y'));

  // Размеры мира можно задать через редактор уровней.
  let WORLD_COLS = 100;
  let WORLD_ROWS = 80;
  let WORLD_W = WORLD_COLS * TILE;
  let WORLD_H = WORLD_ROWS * TILE;

  const PLAYER_SPEED = 185;

  // Данные, экспортируемые из world-editor.html.
  let editorLevel = null;
  let editorObjects = [];
  let editorRenderObjects = [];
  let editorMapObjects = [];
  let editorCloudObjects = [];
  let editorColliders = [];
  const cloudAnimationEpoch = performance.now();
  let editorItemCatalog = [];
  let natureStartX = 0;
  let regionBoundaries = [];
  let warmedAreaSignature = '';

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



  const authHome = document.getElementById('authHome');
  const authSignInForm = document.getElementById('authSignInForm');
  const authSignUpForm = document.getElementById('authSignUpForm');
  function showAuthScreen(screen) {
    if (authHome) authHome.hidden = screen !== 'home';
    if (authSignInForm) authSignInForm.hidden = screen !== 'signin';
    if (authSignUpForm) authSignUpForm.hidden = screen !== 'signup';
    if (nicknameError) nicknameError.textContent = '';
    const title = document.getElementById('nicknameTitle');
    if (title) title.textContent = screen === 'signin' ? 'Вход в Балломанию' : screen === 'signup' ? 'Регистрация персонажа' : 'Добро пожаловать в Балломанию';
  }
  document.getElementById('authShowSignIn')?.addEventListener('click', () => showAuthScreen('signin'));
  document.getElementById('authShowSignUp')?.addEventListener('click', () => showAuthScreen('signup'));
  document.querySelectorAll('[data-auth-back]').forEach(button => button.addEventListener('click', () => showAuthScreen('home')));
  document.getElementById('gameRulesLink')?.addEventListener('click', event => { event.preventDefault(); const modal = document.getElementById('gameRules'); if (modal) modal.hidden = false; });
  document.getElementById('gameRulesClose')?.addEventListener('click', () => { const modal = document.getElementById('gameRules'); if (modal) modal.hidden = true; });
  document.getElementById('gameRules')?.addEventListener('click', event => { if (event.target === event.currentTarget) event.currentTarget.hidden = true; });

  async function acceptCharacterCreation(mode = 'signup', event = null) {
    event?.preventDefault();
    const isSignup = mode === 'signup';
    const email = String(document.getElementById(isSignup ? 'accountEmail' : 'accountLoginEmail')?.value || '').trim().toLowerCase();
    const password = String(document.getElementById(isSignup ? 'accountPassword' : 'accountLoginPassword')?.value || '');
    const nickname = isSignup ? [nicknamePartOne?.value, nicknamePartTwo?.value].filter(Boolean).join(' ').slice(0, 30) : '';
    const grade = String(document.getElementById('characterGrade')?.value || '9');
    const rulesAccepted = !!document.getElementById('acceptGameRules')?.checked;
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) { if (nicknameError) nicknameError.textContent = 'Введи корректный адрес электронной почты.'; return; }
    if (password.length < 8) { if (nicknameError) nicknameError.textContent = 'Пароль должен содержать минимум 8 символов.'; return; }
    if (isSignup && (!nicknamePartOne?.value || !nicknamePartTwo?.value || nicknamePartOne.value === nicknamePartTwo.value)) { if (nicknameError) nicknameError.textContent = 'Выбери две разные части прозвища.'; nicknamePartOne?.focus(); return; }
    if (isSignup && !rulesAccepted) { if (nicknameError) nicknameError.textContent = 'Для регистрации необходимо принять правила игры.'; return; }
    try {
      ensureSupabaseClient();
    } catch (connectionError) {
      console.error('[Auth] Supabase client is unavailable:', connectionError);
      if (nicknameError) nicknameError.textContent = connectionError.message || 'Не удалось подключить Supabase.';
      return;
    }
    const buttons = [document.getElementById('accountSignIn'), document.getElementById('accountSignUp')];
    buttons.forEach(button => { if (button) button.disabled = true; });
    if (nicknameError) nicknameError.textContent = isSignup ? 'Создаём аккаунт…' : 'Входим в аккаунт…';
    try {
      const registrationWorldId = getWorldForSchoolGrade(grade);
      const registrationSpawn = getSpawnForWorld(registrationWorldId);
      const initialProfile = {
        version: 1, nickname, email, race: raceSelect?.value || 'human',
        class: classSelect?.value || 'mage', schoolGrade: grade, worldId: registrationWorldId,
        coins: Math.max(0, Number(localStorage.getItem('bal-world-oge-coins')) || 0),
        hp: PLAYER_MAX_HP, x: registrationSpawn.x, y: registrationSpawn.y,
        inventory: [], equipment: {}, skills: [], mobKills: { slime: 0, wolf: 0, boar: 0, golem: 0 },
        completedQuests: [], activeQuest: null, gameRulesAccepted: true,
        gameRulesAcceptedAt: new Date().toISOString(), updated_at: new Date().toISOString()
      };
      const rpcName = isSignup ? 'bal_register_player_v3' : 'bal_login_player_v3';
      const rpcArgs = isSignup
        ? { p_email: email, p_nickname: nickname, p_password: password, p_school_grade: Number(grade), p_rules_accepted: rulesAccepted, p_profile: initialProfile }
        : { p_email: email, p_password: password };
      const { data, error } = await globalSupabase.schema('public').rpc(rpcName, rpcArgs);
      if (error) throw error;
      const authData = Array.isArray(data) ? data[0] : data;
      if (!authData?.account_id || !authData?.session_token) throw new Error('Сервер вернул неполный ответ. Выполни SQL-файл supabase-email-auth-v3.sql.');
      currentAccountId = String(authData.account_id);
      accountNickname = String(authData.profile?.nickname || nickname || '');
      accountSessionToken = authData.session_token;
      try { localStorage.setItem(ACCOUNT_SESSION_STORAGE_KEY, accountSessionToken); } catch (storageError) { console.warn('Не удалось сохранить токен сессии:', storageError); }
      // Регистрация происходит поверх уже загруженного стартового мира.
      // Перезапускаем страницу с нужным миром, чтобы новый персонаж сразу появился на своём острове.
      if (isSignup && currentWorldId !== registrationWorldId) {
        const target = new URL(window.location.href);
        target.searchParams.set('world', registrationWorldId);
        target.searchParams.set('x', String(registrationSpawn.x));
        target.searchParams.set('y', String(registrationSpawn.y));
        window.location.assign(target.toString());
        return;
      }
      currentUserMetadata = {};
      const selectedProfile = chooseNewestProfile(authData.profile && typeof authData.profile === 'object' ? authData.profile : initialProfile, currentAccountId);
      const loginProfile = isSignup
        ? { ...initialProfile, ...selectedProfile, schoolGrade: grade, worldId: registrationWorldId, x: registrationSpawn.x, y: registrationSpawn.y }
        : selectedProfile;
      applySavedProfile(loginProfile);
      writeLocalProfileBackup(buildPlayerProfileSnapshot(), currentAccountId);
      try { localStorage.setItem('bal-rpg-character', JSON.stringify({ nickname: playerNickname, race: playerRace, class: playerClass, schoolGrade: loginProfile.schoolGrade || grade })); } catch (_) {}
      nicknameOverlay?.classList.remove('open');
      if (nicknameError) nicknameError.textContent = '';
      lastProfileSave = Date.now(); updateCoins(); updateBattleBars();
      initializeChatEncryption().then(() => announceCurrentPlayer()); announceCurrentPlayer(); draw();
    } catch (error) {
      console.error('Account sign-in error:', error);
      if (nicknameError) nicknameError.textContent = error.message || 'Не удалось выполнить авторизацию.';
    } finally {
      buttons.forEach(button => { if (button) button.disabled = false; });
    }
  }
  authSignInForm?.addEventListener('submit', event => acceptCharacterCreation('signin', event));
  authSignUpForm?.addEventListener('submit', event => acceptCharacterCreation('signup', event));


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

      localStorage.setItem('bal-rpg-character-id', myCharacterId);
    }
  } catch (_) {
    myCharacterId = `character-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  let globalSupabase = null;

  function ensureSupabaseClient() {
    if (globalSupabase) return globalSupabase;
    if (!window.supabase?.createClient) {
      throw new Error('Не загрузилась библиотека Supabase с CDN. Обнови страницу; если ошибка повторится, проверь доступ к cdn.jsdelivr.net.');
    }
    globalSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
      db: { schema: 'public' },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    return globalSupabase;
  }

  let globalChannel = null;
  let globalOnlineReady = false;
  const otherPlayers = new Map();
// =========================================================
// СЧЁТЧИК ИГРОКОВ НА СЕРВЕРЕ
// =========================================================

const onlineCountLabel = document.getElementById('onlinePlayerCount');
const playerCountLabel = document.getElementById('playerCount');

function updateOnlinePlayerCount() {
  if (!onlineCountLabel && !playerCountLabel) return;

  if (!globalChannel || !globalOnlineReady) {
    if (onlineCountLabel) onlineCountLabel.textContent = 'Онлайн сервера: 0';
    if (playerCountLabel) playerCountLabel.textContent = 'Игроков: 0';
    return;
  }

  const state = globalChannel.presenceState();
  const uniquePlayers = new Set();

  for (const entries of Object.values(state)) {
    if (!Array.isArray(entries)) continue;

    for (const info of entries) {
      if (info?.characterId) {
        uniquePlayers.add(String(info.characterId));
      }
    }
  }

  if (onlineCountLabel) onlineCountLabel.textContent = `Онлайн сервера: ${uniquePlayers.size}`;
  if (playerCountLabel) playerCountLabel.textContent = `Игроков: ${uniquePlayers.size}`;
}
  const myPresenceKey =
    (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `p-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  let presenceLastSent = 0;
  let movementLastSent = 0;
  let lastMovementX = NaN;
  let lastMovementY = NaN;
  const MOVEMENT_SEND_INTERVAL = 60;
  const PRESENCE_REFRESH_INTERVAL = 15000;

  let currentAccountId = '';
  let currentUserMetadata = {};
  let accountNickname = '';
  let accountSessionToken = '';
  const ACCOUNT_SESSION_STORAGE_KEY = 'bal-rpg-session-token';
  const ACCOUNT_PROFILE_CACHE_PREFIX = 'bal-rpg-profile-cache-v2:';
  let loadedAccountProfile = null;
  let lastProfileSave = 0;
  let profileSaveInFlight = false;
  let profileSaveQueued = false;
  let profileSaveTimer = null;
  let profileSaveRetryCount = 0;

  const PROFILE_SAVE_MIN_INTERVAL = 15000;
  const PROFILE_AUTOSAVE_INTERVAL = 60000;

  function getProfileCacheKey(accountId = currentAccountId) {
    const id = String(accountId || '').trim();
    return id ? ACCOUNT_PROFILE_CACHE_PREFIX + id : '';
  }

  function readLocalProfileBackup(accountId = currentAccountId) {
    const key = getProfileCacheKey(accountId);
    if (!key) return null;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const profile = JSON.parse(raw);
      return profile && typeof profile === 'object' ? profile : null;
    } catch (error) {
      console.warn('[Profile] Не удалось прочитать локальную резервную копию:', error);
      return null;
    }
  }

  function writeLocalProfileBackup(profile, accountId = currentAccountId) {
    const key = getProfileCacheKey(accountId);
    if (!key || !profile || typeof profile !== 'object') return false;
    try {
      const savedAt = Date.parse(profile.updated_at) || Date.now();
      localStorage.setItem(key, JSON.stringify({
        ...profile,
        __localSavedAt: savedAt
      }));
      return true;
    } catch (error) {
      console.warn('[Profile] Не удалось записать локальную резервную копию:', error);
      return false;
    }
  }

  function chooseNewestProfile(serverProfile, accountId) {
    const server = serverProfile && typeof serverProfile === 'object' ? serverProfile : {};
    const local = readLocalProfileBackup(accountId);
    if (!local) return server;

    const serverTime = Date.parse(server.updated_at) || 0;
    const localTime = Number(local.__localSavedAt) || Date.parse(local.updated_at) || 0;
    if (localTime <= serverTime) return server;

    const restored = { ...local };
    delete restored.__localSavedAt;
    console.warn('[Profile] Восстановлена более свежая локальная копия профиля.');
    return restored;
  }

  function normalizeSkillNumbers(values) {
    const source = Array.isArray(values) ? values : [];
    return [...new Set(source
      .map(value => Math.floor(Number(value)))
      .filter(value => Number.isInteger(value) && value > 0 && value <= 99))]
      .sort((a, b) => a - b);
  }

  function buildPlayerProfileSnapshot() {
    const profile = ensurePlayerProfile();
    return {
      version: 1,
      nickname: playerNickname || 'Игрок',
      nicknameColor: mailboxNicknameColor,
      race: playerRace || 'human',
      class: playerClass || 'mage',
      coins: Math.max(0, Number(coins) || 0),
      hp: Math.max(0, Math.min(getPlayerMaxHp(), Number(playerHp) || 0)),
      x: Number(player.x) || 0,
      y: Number(player.y) || 0,
      worldId: currentWorldId,
      schoolGrade: String(profile.schoolGrade || loadedAccountProfile?.schoolGrade || '9'),
      inventory: Array.isArray(profile.inventory) ? profile.inventory : [],
      equipment: profile.equipment && typeof profile.equipment === 'object' ? profile.equipment : {},
      mobKills: profile.mobKills || { slime: 0, wolf: 0, boar: 0, golem: 0 },
      completedQuests: Array.isArray(profile.completedQuests) ? profile.completedQuests : [],
      activeQuest: profile.activeQuest || null,
      trainingDummyQuests: profile.trainingDummyQuests || {},
      trainingDummyWins: profile.trainingDummyWins || {},
      trainingDummyQuestRefs: profile.trainingDummyQuestRefs || {},
      skills: normalizeSkillNumbers(profile.skills),
      friends: Array.isArray(profile.friends) ? profile.friends : [],
      clanId: String(profile.clanId || ''),
      shopBuyback: profile.shopBuyback && typeof profile.shopBuyback === 'object' ? profile.shopBuyback : {},
      updated_at: new Date().toISOString()
    };
  }

  function buildPublicCharacterProfile() {
    const equipped = loadedAccountProfile?.equipment && typeof loadedAccountProfile.equipment === 'object'
      ? loadedAccountProfile.equipment : {};
    const equipment = {};
    for (const [slot, item] of Object.entries(equipped)) {
      if (!item) continue;
      const display = getItemDisplay(item);
      equipment[slot] = {
        name: String(display.name || 'Предмет').slice(0, 60),
        icon: String(display.icon || '').slice(0, 12),
        image: /^((assets|images)\/|\.\/)/i.test(String(display.image || '')) ? String(display.image).slice(0, 240) : '',
        attack: Number(display.attack) || 0,
        defense: Number(display.defense) || 0,
        hp: Number(display.hp) || 0
      };
    }
    const bonuses = getEquipmentBonuses();
    return {
      hp: Math.max(0, Number(playerHp) || 0),
      maxHp: getPlayerMaxHp(),
      attack: MOB_DAMAGE + bonuses.attack,
      defense: bonuses.defense,
      equipment,
      skills: normalizeSkillNumbers(ensurePlayerProfile().skills)
    };
  }

  function applySavedProfile(profile) {
    if (!profile || typeof profile !== 'object') return;
    playerNickname = String(profile.nickname || 'Игрок').trim().slice(0, 30);
    playerRace = String(profile.race || 'human');
    playerClass = String(profile.class || 'mage');
    player.emoji = classIcons[playerClass] || '🧙';
    coins = Math.max(0, Number(profile.coins) || 0);
    if (Number.isFinite(Number(profile.x))) player.x = Number(profile.x);
    if (Number.isFinite(Number(profile.y))) player.y = Number(profile.y);
    loadedAccountProfile = {
      ...profile,
      inventory: Array.isArray(profile.inventory) ? profile.inventory : [],
      equipment: profile.equipment && typeof profile.equipment === 'object' ? profile.equipment : {},
      mobKills: {
        slime: Math.max(0, Number(profile.mobKills?.slime) || 0),
        wolf: Math.max(0, Number(profile.mobKills?.wolf) || 0),
        boar: Math.max(0, Number(profile.mobKills?.boar) || 0),
        golem: Math.max(0, Number(profile.mobKills?.golem) || 0)
      },
      completedQuests: Array.isArray(profile.completedQuests) ? profile.completedQuests : [],
      activeQuest: profile.activeQuest && typeof profile.activeQuest === 'object' ? profile.activeQuest : null,
      skills: normalizeSkillNumbers(profile.skills),
      friends: Array.isArray(profile.friends) ? profile.friends : [],
      clanId: String(profile.clanId || '')
    };
    const savedHp = Number(profile.hp);
    playerHp = Number.isFinite(savedHp)
      ? Math.max(0, Math.min(getPlayerMaxHp(), savedHp))
      : getPlayerMaxHp();
    if (raceSelect) raceSelect.value = playerRace;
    if (classSelect) classSelect.value = playerClass;
  }

  function ensurePlayerProfile() {
    if (!loadedAccountProfile) loadedAccountProfile = {};
    if (!Array.isArray(loadedAccountProfile.inventory)) loadedAccountProfile.inventory = [];
    if (!loadedAccountProfile.equipment || typeof loadedAccountProfile.equipment !== 'object') loadedAccountProfile.equipment = {};
    loadedAccountProfile.skills = normalizeSkillNumbers(loadedAccountProfile.skills);
    if (!Array.isArray(loadedAccountProfile.completedQuests)) loadedAccountProfile.completedQuests = [];
    if (!Array.isArray(loadedAccountProfile.friends)) loadedAccountProfile.friends = [];
    if (loadedAccountProfile.clanId == null) loadedAccountProfile.clanId = '';
    if (!loadedAccountProfile.trainingDummyQuests || typeof loadedAccountProfile.trainingDummyQuests !== 'object') loadedAccountProfile.trainingDummyQuests = {};
    if (!loadedAccountProfile.trainingDummyWins || typeof loadedAccountProfile.trainingDummyWins !== 'object') loadedAccountProfile.trainingDummyWins = {};
    if (!loadedAccountProfile.trainingDummyQuestRefs || typeof loadedAccountProfile.trainingDummyQuestRefs !== 'object') loadedAccountProfile.trainingDummyQuestRefs = {};
    if (!loadedAccountProfile.mobKills || typeof loadedAccountProfile.mobKills !== 'object') {
      loadedAccountProfile.mobKills = { slime: 0, wolf: 0, boar: 0, golem: 0 };
    }
    for (const kind of ['slime', 'wolf', 'boar', 'golem']) {
      loadedAccountProfile.mobKills[kind] = Math.max(0, Number(loadedAccountProfile.mobKills[kind]) || 0);
    }
    if (loadedAccountProfile.activeQuest === undefined) loadedAccountProfile.activeQuest = null;

    // Защита от старого сохранения: завершённый квест не может оставаться активным
    // и блокировать получение поручений у других НПС.
    const activeKey = loadedAccountProfile.activeQuest?.questKey;
    if (activeKey && isQuestCompleted(loadedAccountProfile, activeKey)) {
      loadedAccountProfile.activeQuest = null;
    }

    return loadedAccountProfile;
  }

  function getInventoryItemCount(itemId) {
    const inventory = ensurePlayerProfile().inventory;
    return inventory.reduce((total, item) => {
      if (typeof item === 'string') return total + (item === itemId ? 1 : 0);
      const key = item?.itemId || item?.id || item?.item_id;
      if (key !== itemId) return total;
      return total + Math.max(0, Number(item.quantity ?? item.count ?? 1) || 0);
    }, 0);
  }

  function addInventoryItem(itemId, quantity = 1, save = true) {
    const itemInfo = getQuestItem(itemId);
    const amount = Math.max(1, Math.floor(Number(quantity) || 1));
    const inventory = ensurePlayerProfile().inventory;
    let stack = inventory.find(item => item && typeof item === 'object' && (item.itemId || item.id) === itemId);
    if (stack) {
      stack.quantity = Math.max(1, Number(stack.quantity ?? stack.count ?? 1) || 1) + amount;
      stack.itemId = itemId;
      stack.name = itemInfo.name;
      stack.icon = itemInfo.icon;
      stack.slot = itemInfo.slot || stack.slot || '';
      stack.attack = Number(itemInfo.attack) || 0;
      stack.defense = Number(itemInfo.defense) || 0;
      stack.hp = Number(itemInfo.hp) || 0;
      stack.description = itemInfo.description || stack.description || '';
    } else {
      inventory.push({
        itemId, id: itemId, name: itemInfo.name, icon: itemInfo.icon,
        image: itemInfo.image || '', slot: itemInfo.slot || '',
        attack: Number(itemInfo.attack) || 0,
        defense: Number(itemInfo.defense) || 0,
        hp: Number(itemInfo.hp) || 0,
        description: itemInfo.description || '',
        quantity: amount
      });
    }
    checkActiveQuestCompletionSound();
    if (save) savePlayerProfile(true);
  }

  function removeInventoryItem(itemId, quantity = 1) {
    let remaining = Math.max(1, Math.floor(Number(quantity) || 1));
    const inventory = ensurePlayerProfile().inventory;
    for (let index = inventory.length - 1; index >= 0 && remaining > 0; index--) {
      const item = inventory[index];
      if (typeof item === 'string') {
        if (item === itemId) {
          inventory.splice(index, 1);
          remaining--;
        }
        continue;
      }
      if ((item?.itemId || item?.id || item?.item_id) !== itemId) continue;
      const stackCount = Math.max(1, Number(item.quantity ?? item.count ?? 1) || 1);
      const used = Math.min(stackCount, remaining);
      const left = stackCount - used;
      remaining -= used;
      if (left > 0) {
        item.quantity = left;
      } else {
        inventory.splice(index, 1);
      }
    }
    return remaining === 0;
  }

  function getNpcQuests(npc) {
    const source = Array.isArray(npc?.quests)
      ? npc.quests
      : (npc?.quest && typeof npc.quest === 'object' ? [npc.quest] : []);
    return source.filter(quest =>
      quest && typeof quest === 'object' && String(quest.name || '').trim()
    );
  }

  function normalizeQuestKey(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru-RU');
  }

  function isQuestCompleted(profile, questKey) {
    const completed = Array.isArray(profile?.completedQuests) ? profile.completedQuests : [];
    return completed.some(entry => {
      if (typeof entry === 'string') return entry === questKey;
      return entry && typeof entry === 'object' && entry.questKey === questKey;
    });
  }

  function isQuestPrerequisiteCompleted(profile, prerequisite) {
    if (!prerequisite?.questKey) return true;
    const completed = Array.isArray(profile?.completedQuests) ? profile.completedQuests : [];
    return completed.some(entry => {
      const key = typeof entry === 'string' ? entry : entry?.questKey;
      if (key !== prerequisite.questKey) return false;
      // Старые записи истории не содержат ID NPC и мира — сохраняем их совместимость.
      if (typeof entry === 'string') return true;
      const completedWorldId = String(entry.worldId || entry.npcWorldId || '');
      const completedNpcId = String(entry.npcId || '');
      if (completedWorldId && prerequisite.worldId && completedWorldId !== String(prerequisite.worldId)) return false;
      if (completedNpcId && prerequisite.npcId && completedNpcId !== String(prerequisite.npcId)) return false;
      return true;
    });
  }

  function getMobKillSnapshot() {
    const kills = ensurePlayerProfile().mobKills;
    return { slime: kills.slime || 0, wolf: kills.wolf || 0, boar: kills.boar || 0, golem: kills.golem || 0 };
  }

  function getQuestRequirementProgress(quest) {
    const req = quest?.requirement || {};
    const required = Math.max(1, Number(req.count) || 1);
    if (req.type === 'training') {
      const number = String(Math.max(1, Number(req.skillNumber ?? req.number) || 1));
      const done = !!ensurePlayerProfile().trainingDummyWins?.[number];
      return { current: done ? 1 : 0, required: 1, complete: done, label: `манекен задания №${number}` };
    }
    if (req.type === 'item') {
      const current = getInventoryItemCount(req.itemId);
      return { current, required, complete: current >= required, label: getQuestItem(req.itemId).name };
    }
    const now = getMobKillSnapshot();
    const baseline = quest.killBaseline || { slime: 0, wolf: 0, boar: 0, golem: 0 };
    const types = req.mobType === 'any' ? ['slime', 'wolf', 'boar', 'golem'] : [req.mobType || 'slime'];
    const current = types.reduce((sum, kind) => sum + Math.max(0, (now[kind] || 0) - (Number(baseline[kind]) || 0)), 0);
    const labels = { slime: 'слаймов', wolf: 'волков', boar: 'кабанов', golem: 'големов', any: 'любых мобов' };
    const label = labels[req.mobType] || labels.any;
    return { current, required, complete: current >= required, label };
  }

  // Звук проигрывается один раз при переходе активного задания в состояние
  // «цель выполнена, можно возвращаться к НПС». Сдача и награда — отдельно.
  const questCompletionSoundPlayed = new Set();

  function checkActiveQuestCompletionSound() {
    const active = ensurePlayerProfile().activeQuest;
    if (!active?.questKey || questCompletionSoundPlayed.has(active.questKey)) return;
    if (!getQuestRequirementProgress(active).complete) return;
    questCompletionSoundPlayed.add(active.questKey);
    playGameSound('questComplete');
  }

  function scheduleProfileSave(delay = PROFILE_SAVE_MIN_INTERVAL) {
    if (profileSaveTimer) return;
    profileSaveTimer = setTimeout(() => {
      profileSaveTimer = null;
      savePlayerProfile(true);
    }, Math.max(250, delay));
  }

  async function savePlayerProfile(force = false) {
    // Сначала синхронная копия в браузер: перезагрузка страницы не должна
    // уничтожать прогресс, даже если сетевой запрос не успеет завершиться.
    let profile;
    try {
      profile = buildPlayerProfileSnapshot();
      if (currentAccountId) writeLocalProfileBackup(profile, currentAccountId);
    } catch (snapshotError) {
      console.error('[Profile] Не удалось подготовить снимок профиля:', snapshotError);
      return false;
    }

    if (!globalSupabase || !currentAccountId || !accountSessionToken || nicknameOverlay?.classList.contains('open')) {
      return false;
    }

    const now = Date.now();
    const elapsed = now - lastProfileSave;
    if (!force && lastProfileSave && elapsed < PROFILE_AUTOSAVE_INTERVAL) return false;
    if (profileSaveInFlight) {
      profileSaveQueued = true;
      return false;
    }

    profileSaveInFlight = true;
    lastProfileSave = now;

    try {
      const { data, error } = await globalSupabase.schema('public').rpc('bal_save_player_profile_v2', {
        p_session_token: accountSessionToken,
        p_profile: profile
      });
      if (error) throw error;

      const saveResult = Array.isArray(data) ? data[0] : data;
      if (!saveResult || typeof saveResult !== 'object' || !saveResult.profile) {
        throw new Error('Supabase не подтвердил сохранение игрового профиля. Проверь функцию bal_save_player_profile_v2.');
      }

      profileSaveRetryCount = 0;
      // Локальная копия остаётся синхронной и с той же отметкой времени,
      // что и профиль, переданный серверу.
      writeLocalProfileBackup(profile, currentAccountId);
      refreshQuestJournalIfOpen();
      sendPlayerSnapshot();
      return true;
    } catch (error) {
      console.error('[Profile] Не удалось сохранить игровой профиль в Supabase:', error);
      if (message) {
        const details = String(error?.message || error?.details || 'неизвестная ошибка').slice(0, 180);
        message.textContent = 'Не удалось синхронизировать прогресс с облаком. Резервная копия сохранена в этом браузере. Ошибка: ' + details;
      }
      // Делаем ограниченное число повторных попыток, не создавая бесконечный цикл.
      if (profileSaveRetryCount < 2 && currentAccountId && accountSessionToken) {
        profileSaveRetryCount++;
        scheduleProfileSave(5000 * profileSaveRetryCount);
      }
      return false;
    } finally {
      profileSaveInFlight = false;
      if (profileSaveQueued) {
        profileSaveQueued = false;
        scheduleProfileSave(250);
      }
    }
  }
  window.addEventListener('pagehide', () => {
    if (currentAccountId && accountSessionToken) savePlayerProfile(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && currentAccountId && accountSessionToken) {
      savePlayerProfile(true);
    }
  });

  async function initializeAccount() {
    try {
      ensureSupabaseClient();
    } catch (error) {
      console.error('[Auth] Supabase initialization failed:', error);
      if (nicknameError) nicknameError.textContent = error.message || 'Не удалось подключить Supabase.';
      return;
    }

    // Восстанавливаем 24-часовую игровую сессию. Пароль в браузере не сохраняется.
    let savedToken = '';
    try {
      savedToken = localStorage.getItem(ACCOUNT_SESSION_STORAGE_KEY) || '';
    } catch (storageError) {
      console.warn('Не удалось прочитать сохранённую игровую сессию:', storageError);
    }

    if (!savedToken) return;

    try {
      const { data, error } = await globalSupabase.schema('public').rpc('bal_restore_player_v2', {
        p_session_token: savedToken
      });

      if (error) {
        const errorText = String(error.message || error.details || '');
        if (/SESSION_EXPIRED|SESSION_INVALID|Сессия истекла/i.test(errorText)) {
          try { localStorage.removeItem(ACCOUNT_SESSION_STORAGE_KEY); } catch (_) {}
          accountSessionToken = '';
          if (nicknameError) nicknameError.textContent = 'Сессия истекла. Войди в аккаунт снова.';
          return;
        }
        throw error;
      }

      if (!data?.account_id || !data?.profile) {
        try { localStorage.removeItem(ACCOUNT_SESSION_STORAGE_KEY); } catch (_) {}
        accountSessionToken = '';
        if (nicknameError) nicknameError.textContent = 'Не удалось восстановить сессию. Войди снова.';
        return;
      }

      currentAccountId = String(data.account_id);
      accountSessionToken = savedToken;
      accountNickname = String(data.profile.nickname || '');
      const restoredProfile = chooseNewestProfile(data.profile, currentAccountId);
      applySavedProfile(restoredProfile);
      writeLocalProfileBackup(buildPlayerProfileSnapshot(), currentAccountId);

      const emailInput = document.getElementById('accountLoginEmail');
      if (emailInput && data.profile.email) emailInput.value = String(data.profile.email);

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
      // Если восстановление сессии завершилось уже после запуска мира,
      // подготавливаем ключ ЛС и повторно публикуем присутствие игрока.
      initializeChatEncryption().then(() => announceCurrentPlayer());
    } catch (error) {
      console.error('Не удалось восстановить игровую сессию:', error);
      const messageText = String(error?.message || error?.details || 'Неизвестная ошибка Supabase');
      const codeText = error?.code ? ` [${error.code}]` : '';
      if (nicknameError) {
        nicknameError.textContent = `Ошибка проверки сессии: ${messageText}${codeText}`;
      }
    }
  }

  function multiplayerPayload() {
    return {
      characterId: myCharacterId,
      accountId: currentAccountId || '',
      dmPublicKey: chatDmPublicKey || null,
      sessionId: myPresenceKey,
      nickname: playerNickname || 'Игрок',
      nicknameColor: mailboxNicknameColor || '#f0e4c5',
      publicProfile: buildPublicCharacterProfile(),
      race: playerRace || 'human',
      class: playerClass || 'mage',
      emoji: player.emoji || '🧙',
      x: Number(player.x) || 0,
      y: Number(player.y) || 0,
      worldId: String(currentWorldId || 'main'),
      updatedAt: Date.now()
    };
  }

  function updateRemotePlayer(payload, options = {}) {
    if (
      !payload ||
      !payload.characterId ||
      !payload.nickname ||
      String(payload.worldId || 'main') !== String(currentWorldId || 'main')
    ) {
      return;
    }

    const id = String(payload.sessionId || payload.characterId);
    if (!id || id === myPresenceKey) return;

    const px = Number(payload.x);
    const py = Number(payload.y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;

    let remote = otherPlayers.get(id);
    const isNew = !remote;

    if (isNew) {
      remote = {
        key: id,
        sessionId: id,
        characterId: String(payload.characterId),
        accountId: String(payload.accountId || ''),
        dmPublicKey: payload.dmPublicKey || null,
        nickname: payload.nickname || 'Игрок',
        nicknameColor: payload.nicknameColor || '#f0e4c5',
        publicProfile: payload.publicProfile || null,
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
    } else if (options.updatePosition !== false) {
      const distance = Math.hypot(px - remote.targetX, py - remote.targetY);

      // После телепортации или большого скачка координат не тянем спрайт через всю карту.
      if (distance > 350) {
        remote.x = px;
        remote.y = py;
      }

      remote.targetX = px;
      remote.targetY = py;
    }

    remote.characterId = String(payload.characterId);
    remote.accountId = String(payload.accountId || remote.accountId || '');
    remote.dmPublicKey = payload.dmPublicKey || remote.dmPublicKey || null;
    remote.nickname = payload.nickname || remote.nickname || 'Игрок';
    remote.nicknameColor = payload.nicknameColor || remote.nicknameColor || '#f0e4c5';
    if (payload.publicProfile) remote.publicProfile = payload.publicProfile;
    remote.race = payload.race || remote.race || 'human';
    remote.class = payload.class || remote.class || 'mage';
    remote.emoji = payload.emoji || remote.emoji || '🧙';
    remote.lastUpdate = Date.now();
  }

  function syncOtherPlayers() {
    if (!globalChannel) return;

    const state = globalChannel.presenceState();
    const seen = new Set();

    for (const [presenceKey, entries] of Object.entries(state)) {
      if (!Array.isArray(entries)) continue;

      for (const info of entries) {
        if (!info || !info.characterId || !info.nickname) continue;

        const id = String(info.sessionId || info.characterId);
        if (presenceKey === myPresenceKey || id === myPresenceKey) continue;
        if (String(info.worldId || 'main') !== String(currentWorldId || 'main')) continue;

        seen.add(id);

        // Presence используется как список подключённых игроков и начальная позиция.
        // Текущие координаты приходят отдельными broadcast-сообщениями.
        updateRemotePlayer(info, { updatePosition: false });
      }
    }

    // Состояние Presence является актуальным списком подключённых клиентов.
    // Удаляем ушедших игроков сразу, чтобы не оставались невидимые "призраки".
    for (const id of otherPlayers.keys()) {
      if (!seen.has(id)) otherPlayers.delete(id);
    }

    updateOnlinePlayerCount();
  }

  function sendPresence(force = false) {
    if (!globalChannel || !globalOnlineReady || !currentAccountId || !playerNickname) {
      return Promise.resolve(false);
    }

    const now = Date.now();
    if (!force && now - presenceLastSent < PRESENCE_REFRESH_INTERVAL) {
      return Promise.resolve(true);
    }

    presenceLastSent = now;

    return globalChannel.track(multiplayerPayload())
      .then(() => {
        updateOnlinePlayerCount();
        return true;
      })
      .catch(err => {
        presenceLastSent = 0;
        console.warn('Presence track failed:', err);
        return false;
      });
  }

  function sendMovement(force = false) {
    if (!globalChannel || !globalOnlineReady || !currentAccountId || !playerNickname) return;

    const now = Date.now();
    const x = Number(player.x) || 0;
    const y = Number(player.y) || 0;

    if (!force) {
      const moved = !Number.isFinite(lastMovementX) ||
        Math.hypot(x - lastMovementX, y - lastMovementY) >= 0.8;

      // Не отправляем одинаковые координаты каждый кадр и ограничиваем поток до ~16 сообщений/сек.
      if (!moved || now - movementLastSent < MOVEMENT_SEND_INTERVAL) return;
    }

    movementLastSent = now;
    lastMovementX = x;
    lastMovementY = y;

    globalChannel.send({
      type: 'broadcast',
      event: 'player-move',
      payload: multiplayerPayload()
    }).catch(err => {
      console.warn('Movement broadcast failed:', err);
    });
  }

  function sendPlayerSnapshot() {
    if (!globalChannel || !globalOnlineReady || !currentAccountId || !playerNickname) return;

    globalChannel.send({
      type: 'broadcast',
      event: 'player-sync',
      payload: multiplayerPayload()
    }).catch(err => {
      console.warn('Player snapshot broadcast failed:', err);
    });
  }

  function requestPlayerSync() {
    if (!globalChannel || !globalOnlineReady || !currentAccountId || !playerNickname) return;

    globalChannel.send({
      type: 'broadcast',
      event: 'player-sync-request',
      payload: {
        requesterSessionId: myPresenceKey,
        worldId: String(currentWorldId || 'main'),
        requestedAt: Date.now()
      }
    }).catch(err => {
      console.warn('Player sync request failed:', err);
    });
  }

  function announceCurrentPlayer() {
    if (!currentAccountId || !playerNickname) return;

    sendPresence(true).then(tracked => {
      if (!tracked) return;
      sendMovement(true);
      requestPlayerSync();
    });
  }

  function handleRemoteMovement({ payload }) {
    updateRemotePlayer(payload, { updatePosition: true });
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
          db: { schema: 'public' },
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
      }

      connectWorldChatChannel();
      globalChannel = globalSupabase.channel(
        `${GLOBAL_CHANNEL_NAME}:${currentWorldId}`,
        {
          config: {
            presence: { key: myPresenceKey },
            broadcast: { self: false, ack: false }
          }
        }
      );

      globalChannel
        .on('presence', { event: 'sync' }, syncOtherPlayers)
        .on('presence', { event: 'join' }, syncOtherPlayers)
        .on('presence', { event: 'leave' }, syncOtherPlayers)
        .on('broadcast', { event: 'player-move' }, handleRemoteMovement)
        .on('broadcast', { event: 'player-sync' }, handleRemoteMovement)
        .on('broadcast', { event: 'player-sync-request' }, ({ payload }) => {
          if (
            !payload ||
            payload.requesterSessionId === myPresenceKey ||
            String(payload.worldId || 'main') !== String(currentWorldId || 'main')
          ) {
            return;
          }

          // Новый клиент просит уже находящихся в мире игроков отправить свои координаты.
          sendPlayerSnapshot();
        })
        .subscribe(status => {
          if (status === 'SUBSCRIBED') {
            globalOnlineReady = true;
            announceCurrentPlayer();
            updateOnlinePlayerCount();

            if (message) {
              message.textContent =
                'Ты в глобальном открытом мире. Нажми на моба, чтобы начать бой.';
            }
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            globalOnlineReady = false;

            if (message) {
              message.textContent =
                'Связь с онлайн-миром прервалась. Пробуем восстановить подключение...';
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

    if (globalChannel) {
      try { globalChannel.untrack(); } catch (_) {}
      try { globalSupabase?.removeChannel(globalChannel); } catch (_) {}
      globalChannel = null;
    }

    worldChatChannelReady = false;
    if (worldChatChannel) {
      try { globalSupabase?.removeChannel(worldChatChannel); } catch (_) {}
      worldChatChannel = null;
    }
  }

  // =========================================================
  // ЧАТ МИРА, ЛИЧНЫЕ СООБЩЕНИЯ И СПИСОК ДРУЗЕЙ
  // =========================================================
  let worldChat = null;
  let worldChatChannel = null;
  let worldChatChannelReady = false;
  let worldChatTab = 'world';
  let worldChatTarget = null;
  let worldChatCollapsed = false;
  let localChatBubble = null;
  const remoteChatBubbles = new Map();
  let worldSocialPanel = null;
  let worldSocialPanelType = '';
  let worldContextMenu = null;
  let worldContextDismissHandler = null;
  const CHAT_EMOJIS = ['😀','😄','😂','😉','😊','😍','😎','🤔','😮','😢','👍','👎','❤️','🔥','✨','🎉','⚔️','🛡️','🪙','🐺'];
  const CHAT_MAX_MESSAGES = 90;
  let chatDmPrivateKey = null;
  let chatDmPublicKey = null;
  let chatEncryptionPromise = null;

  function bytesToBase64(bytes) {
    let binary='';
    for(const byte of new Uint8Array(bytes))binary+=String.fromCharCode(byte);
    return btoa(binary);
  }

  function base64ToBytes(value) {
    const binary=atob(String(value||''));
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    return bytes;
  }

  function initializeChatEncryption() {
    if(chatDmPrivateKey&&chatDmPublicKey)return Promise.resolve(true);
    if(chatEncryptionPromise)return chatEncryptionPromise;
    chatEncryptionPromise=(async()=>{
      if(!currentAccountId||!window.crypto?.subtle)return false;
      const storageKey='ballomania-dm-keys-v1:'+currentAccountId;
      try {
        const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
        if(saved?.privateKey&&saved?.publicKey){
          chatDmPrivateKey=await window.crypto.subtle.importKey(
            'jwk',saved.privateKey,{name:'ECDH',namedCurve:'P-256'},false,['deriveBits']
          );
          chatDmPublicKey=saved.publicKey;
          return true;
        }
      } catch(error) {
        console.warn('[Chat] Не удалось восстановить ключ личных сообщений, создаём новый:',error);
      }
      try {
        const pair=await window.crypto.subtle.generateKey(
          {name:'ECDH',namedCurve:'P-256'},true,['deriveBits']
        );
        const privateJwk=await window.crypto.subtle.exportKey('jwk',pair.privateKey);
        const publicJwk=await window.crypto.subtle.exportKey('jwk',pair.publicKey);
        localStorage.setItem(storageKey,JSON.stringify({privateKey:privateJwk,publicKey:publicJwk}));
        chatDmPrivateKey=pair.privateKey;chatDmPublicKey=publicJwk;
        return true;
      } catch(error) {
        console.warn('[Chat] Шифрование ЛС недоступно:',error);
        chatDmPrivateKey=null;chatDmPublicKey=null;
        return false;
      }
    })();
    const currentPromise=chatEncryptionPromise;
    currentPromise.finally(()=>{if(chatEncryptionPromise===currentPromise)chatEncryptionPromise=null;});
    return currentPromise;
  }

  async function deriveDirectMessageKey(sharedBits,salt,usage) {
    const material=await window.crypto.subtle.importKey('raw',sharedBits,'HKDF',false,['deriveKey']);
    return window.crypto.subtle.deriveKey(
      {name:'HKDF',hash:'SHA-256',salt,info:new TextEncoder().encode('ballomania-direct-message-v1')},
      material,{name:'AES-GCM',length:256},false,[usage]
    );
  }

  async function encryptDirectMessage(recipientPublicJwk,plainText) {
    if(!chatDmPrivateKey||!recipientPublicJwk||!window.crypto?.subtle) {
      throw new Error('Не удалось получить ключ шифрования адресата. Попроси его обновить игру и снова открыть мир.');
    }
    const recipientKey=await window.crypto.subtle.importKey(
      'jwk',recipientPublicJwk,{name:'ECDH',namedCurve:'P-256'},false,[]
    );
    const ephemeral=await window.crypto.subtle.generateKey(
      {name:'ECDH',namedCurve:'P-256'},true,['deriveBits']
    );
    const shared=await window.crypto.subtle.deriveBits(
      {name:'ECDH',public:recipientKey},ephemeral.privateKey,256
    );
    const salt=window.crypto.getRandomValues(new Uint8Array(16));
    const iv=window.crypto.getRandomValues(new Uint8Array(12));
    const key=await deriveDirectMessageKey(shared,salt,'encrypt');
    const encrypted=await window.crypto.subtle.encrypt(
      {name:'AES-GCM',iv},key,new TextEncoder().encode(plainText)
    );
    return {
      encrypted:true,
      cipherText:bytesToBase64(encrypted),
      cipherIv:bytesToBase64(iv),
      cipherSalt:bytesToBase64(salt),
      ephemeralPublicKey:await window.crypto.subtle.exportKey('jwk',ephemeral.publicKey)
    };
  }

  async function decryptDirectMessage(payload) {
    if(!chatDmPrivateKey||!payload?.encrypted)throw new Error('Нет ключа для расшифровки личного сообщения.');
    const ephemeralKey=await window.crypto.subtle.importKey(
      'jwk',payload.ephemeralPublicKey,{name:'ECDH',namedCurve:'P-256'},false,[]
    );
    const shared=await window.crypto.subtle.deriveBits(
      {name:'ECDH',public:ephemeralKey},chatDmPrivateKey,256
    );
    const salt=base64ToBytes(payload.cipherSalt);
    const iv=base64ToBytes(payload.cipherIv);
    const key=await deriveDirectMessageKey(shared,salt,'decrypt');
    const decrypted=await window.crypto.subtle.decrypt(
      {name:'AES-GCM',iv},key,base64ToBytes(payload.cipherText)
    );
    return new TextDecoder().decode(decrypted);
  }

  function chatStorageKey(tab) {
    // Чат общий для всего сервера, поэтому история не зависит от локации.
    return `ballomania-chat-v1:${currentAccountId || 'guest'}:${tab}`;
  }

  function readChatHistory(tab) {
    try {
      const data = JSON.parse(localStorage.getItem(chatStorageKey(tab)) || '[]');
      return Array.isArray(data) ? data.slice(-CHAT_MAX_MESSAGES) : [];
    } catch (_) { return []; }
  }

  function saveChatHistory(tab, entries) {
    try { localStorage.setItem(chatStorageKey(tab),JSON.stringify(entries.slice(-CHAT_MAX_MESSAGES))); }
    catch (error) { console.warn('[Chat] Не удалось сохранить историю:',error); }
  }

  function appendChatMessage(tab, entry) {
    const history = readChatHistory(tab);
    if (entry.id && history.some(item=>item.id===entry.id)) return;
    history.push(entry);
    saveChatHistory(tab,history);
    if (worldChat && worldChatTab===tab) renderWorldChatMessages();
  }

  function ensureWorldChat() {
    if (worldChat) return worldChat;
    const style=document.createElement('style');
    style.id='ballomaniaWorldChatStyles';
    style.textContent=`
      .world-chat{position:absolute;left:12px;bottom:12px;z-index:24;width:min(300px,calc(100% - 24px));height:226px;display:flex;flex-direction:column;overflow:hidden;border:2px ridge #8d7951;outline:1px solid #c0a878;background:linear-gradient(145deg,#302c23,#171813 42%,#25231c);color:#e7dfc9;font-family:Georgia,serif;box-shadow:0 14px 45px #000c,inset 0 0 20px #0008}
      .world-chat:before{content:"";position:absolute;inset:5px;border:1px solid #786947;pointer-events:none}
      .world-chat-header{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;min-height:38px;padding:5px 10px;border-bottom:1px solid #786947;background:linear-gradient(90deg,#514938,#211f19)}
      .world-chat-title{font-size:15px;color:#f0dfbd;text-shadow:0 2px 3px #000}
      .world-chat-collapse{width:28px;height:26px;border:1px solid #8a7650;background:linear-gradient(#514938,#211f19);color:#f0dfbd;font-size:18px;cursor:pointer}
      .world-chat-body{position:relative;z-index:1;display:flex;flex:1;min-height:0;flex-direction:column;padding:7px 8px 6px}
      .world-chat-log{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px;padding:4px 4px 8px;background:#0808067a;border:1px solid #514735}
      .world-chat-line{padding:5px 7px;border-left:2px solid #9c8151;background:#302b21bb;font:12px/1.4 Arial,sans-serif;overflow-wrap:anywhere}
      .world-chat-line.system{border-left-color:#c6a96c;color:#e8d4a7;font-style:italic}
      .world-chat-line .chat-name{color:#e4c78b;font-weight:bold}
      .world-chat-line .chat-time{float:right;color:#a99a7e;font-size:10px;margin-left:8px}
      .world-chat-empty{margin:auto;padding:16px;color:#b8aa8e;text-align:center;font:12px/1.5 Arial,sans-serif}
      .world-chat-compose{display:flex;gap:5px;margin-top:7px}
      .world-chat-emoji{flex:0 0 34px;width:34px;height:34px;border:1px solid #88734e;background:linear-gradient(#5a4c36,#29231a);color:#f5e6c7;font-size:18px;cursor:pointer}
      .world-chat-input{min-width:0;flex:1;height:34px;padding:6px 9px;border:1px solid #756344;background:#171510;color:#f2e8d5;font:12px Arial,sans-serif;outline:none}
      .world-chat-input:focus{border-color:#d5b77c;box-shadow:0 0 0 1px #d5b77c55}
      .world-chat-input:disabled{opacity:.55}
      .world-chat-send{padding:0 12px;border:2px ridge #9a875c;background:linear-gradient(#6b6048,#29251d);color:#f2e5c9;font:13px Georgia,serif;cursor:pointer}
      .world-chat-send:disabled{opacity:.45;cursor:default}
      .world-chat-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-top:7px}
      .world-chat-tab{min-width:0;padding:7px 3px;border:1px solid #64563f;background:linear-gradient(#40392d,#211f19);color:#cfc1a5;font:11px Georgia,serif;cursor:pointer}
      .world-chat-tab.active{border-color:#c8a86b;background:linear-gradient(#806846,#49351f);color:#fff0c6;box-shadow:inset 0 0 0 1px #f4d79b33}
      .world-chat-emoji-picker{position:absolute;left:8px;bottom:88px;z-index:5;display:none;grid-template-columns:repeat(5,34px);gap:3px;padding:7px;border:1px solid #9a8155;background:#211d16;box-shadow:0 5px 18px #000b}
      .world-chat-emoji-picker.open{display:grid}
      .world-chat-emoji-picker button{height:32px;border:1px solid #5f513b;background:#3a3123;font-size:18px;cursor:pointer}
      .world-chat.collapsed{height:auto}
      .world-chat.collapsed .world-chat-body{display:none}
      .world-chat.collapsed .world-chat-header{border-bottom:0}
      .world-player-context{position:fixed;z-index:16000;min-width:190px;padding:5px;border:2px ridge #a58a59;background:linear-gradient(145deg,#393226,#191812 60%,#29251c);box-shadow:0 8px 25px #000c;font-family:Georgia,serif}
      .world-player-context button{display:block;width:100%;padding:9px 11px;text-align:left;border:0;border-bottom:1px solid #806b47;background:transparent;color:#eee2c6;font:13px Georgia,serif;cursor:pointer}
      .world-player-context button:hover{background:#665236;color:#fff0c6}
      .world-player-context button:disabled{opacity:.45;cursor:default}
      @media(max-width:560px){.world-chat{left:8px;bottom:8px;width:min(280px,calc(100% - 16px));height:210px}.world-chat-tab{font-size:10px;padding:6px 1px}}
    `;
    document.head.appendChild(style);
    const panel=document.createElement('section');
    panel.className='world-chat';panel.id='worldChat';panel.setAttribute('aria-label','Игровой чат');
    const header=document.createElement('header');header.className='world-chat-header';
    const title=document.createElement('strong');title.className='world-chat-title';title.textContent='Чат мира';
    const collapse=document.createElement('button');collapse.type='button';collapse.className='world-chat-collapse';collapse.textContent='−';collapse.title='Свернуть чат';
    header.append(title,collapse);
    const body=document.createElement('div');body.className='world-chat-body';
    const log=document.createElement('div');log.className='world-chat-log';
    const emojiPicker=document.createElement('div');emojiPicker.className='world-chat-emoji-picker';
    const compose=document.createElement('div');compose.className='world-chat-compose';
    const emojiButton=document.createElement('button');emojiButton.type='button';emojiButton.className='world-chat-emoji';emojiButton.textContent='☺';emojiButton.title='Эмодзи';
    const input=document.createElement('input');input.type='text';input.className='world-chat-input';input.maxLength=400;input.placeholder='Напиши сообщение…';
    const send=document.createElement('button');send.type='button';send.className='world-chat-send';send.textContent='Отправить';
    compose.append(emojiButton,input,send);
    for(const emoji of CHAT_EMOJIS){
      const button=document.createElement('button');button.type='button';button.textContent=emoji;
      button.addEventListener('click',()=>{input.value+=emoji;input.focus();emojiPicker.classList.remove('open');});
      emojiPicker.appendChild(button);
    }
    const tabs=document.createElement('nav');tabs.className='world-chat-tabs';
    const tabButtons={};
    for(const [key,label] of [['world','Общий'],['announcements','Объявления'],['dm','ЛС'],['clan','Клан']]){
      const button=document.createElement('button');button.type='button';button.className='world-chat-tab';button.textContent=label;
      button.addEventListener('click',()=>switchWorldChatTab(key));tabs.appendChild(button);tabButtons[key]=button;
    }
    body.append(log,emojiPicker,compose,tabs);panel.append(header,body);
    const gameFrame=document.querySelector('.world-frame');
    (gameFrame||document.body).appendChild(panel);
    collapse.addEventListener('click',()=>{
      worldChatCollapsed=!worldChatCollapsed;panel.classList.toggle('collapsed',worldChatCollapsed);
      collapse.textContent=worldChatCollapsed?'+':'−';collapse.title=worldChatCollapsed?'Развернуть чат':'Свернуть чат';
      try{localStorage.setItem('ballomania-chat-collapsed',worldChatCollapsed?'1':'0');}catch(_){}
    });
    emojiButton.addEventListener('click',()=>emojiPicker.classList.toggle('open'));
    send.addEventListener('click',sendWorldChatMessage);
    input.addEventListener('keydown',event=>{if(event.key==='Enter')sendWorldChatMessage();if(event.key==='Escape')emojiPicker.classList.remove('open');});
    document.addEventListener('pointerdown',event=>{if(!panel.contains(event.target))emojiPicker.classList.remove('open');});
    try{worldChatCollapsed=localStorage.getItem('ballomania-chat-collapsed')==='1';}catch(_){}
    panel.classList.toggle('collapsed',worldChatCollapsed);collapse.textContent=worldChatCollapsed?'+':'−';
    worldChat={panel,title,log,input,send,tabButtons,emojiPicker,collapse};
    switchWorldChatTab('world');
    return worldChat;
  }

  function switchWorldChatTab(tab) {
    const chat=ensureWorldChat();worldChatTab=tab;
    const labels={world:'Общий чат',announcements:'Объявления',dm:'Личные сообщения',clan:'Клановый чат'};
    chat.title.textContent=labels[tab]||'Чат';
    Object.entries(chat.tabButtons).forEach(([key,button])=>button.classList.toggle('active',key===tab));
    const noClan=tab==='clan'&&!ensurePlayerProfile().clanId;
    chat.input.disabled=tab==='announcements'||noClan|| (tab==='dm'&&!worldChatTarget?.accountId);
    chat.send.disabled=chat.input.disabled;
    chat.input.placeholder=tab==='announcements'?'Объявления публикуются администрацией':
      noClan?'Сначала вступи в клан':
      tab==='dm'&&!worldChatTarget?.accountId?'Выбери игрока и нажми «Написать в ЛС»':
      tab==='dm'?`Сообщение для ${worldChatTarget.nickname}…`:'Напиши сообщение…';
    renderWorldChatMessages();
  }

  function renderWorldChatMessages() {
    if(!worldChat)return;
    const log=worldChat.log;log.replaceChildren();
    const history=readChatHistory(worldChatTab);
    if(!history.length){
      const empty=document.createElement('div');empty.className='world-chat-empty';
      empty.textContent=worldChatTab==='announcements'?'Здесь будут появляться объявления сервера.':
        worldChatTab==='clan'&&!ensurePlayerProfile().clanId?'Ты пока не состоишь в клане.':
        worldChatTab==='dm'?'Личные сообщения появятся здесь после начала переписки.':'Пока сообщений нет. Начни разговор!';
      log.appendChild(empty);return;
    }
    for(const entry of history){
      const line=document.createElement('div');line.className='world-chat-line'+(entry.system?' system':'');
      const time=document.createElement('span');time.className='chat-time';
      time.textContent=new Date(entry.sentAt||Date.now()).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
      const name=document.createElement('span');name.className='chat-name';name.textContent=entry.system?'Система':(entry.fromNickname||'Игрок');
      const content=document.createElement('span');content.textContent=': '+String(entry.text||'');
      line.append(time,name,content);log.appendChild(line);
    }
    log.scrollTop=log.scrollHeight;
  }

  async function sendWorldChatMessage() {
    const chat=ensureWorldChat();const textValue=String(chat.input.value||'').trim();
    if(!textValue||textValue.length>400)return;
    if(!currentAccountId||!worldChatChannel||!worldChatChannelReady){
      if(message)message.textContent=!currentAccountId?'Войди в аккаунт, чтобы пользоваться чатом.':'Чат недоступен: нет подключения к серверному чату.';
      return;
    }
    if(worldChatTab==='announcements'||(worldChatTab==='clan'&&!ensurePlayerProfile().clanId)||
       (worldChatTab==='dm'&&(!worldChatTarget?.accountId||!worldChatTarget?.dmPublicKey)))return;
    const payload={
      id:(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():`chat-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      channel:worldChatTab,fromAccountId:currentAccountId,fromNickname:playerNickname||'Игрок',
      toAccountId:worldChatTab==='dm'?worldChatTarget.accountId:'',
      toNickname:worldChatTab==='dm'?worldChatTarget.nickname:'',
      clanId:worldChatTab==='clan'?ensurePlayerProfile().clanId:'',
      text:worldChatTab==='dm'?'':textValue,sentAt:new Date().toISOString()
    };
    if(worldChatTab==='dm'){
      try {
        Object.assign(payload,await encryptDirectMessage(worldChatTarget.dmPublicKey,textValue));
      } catch(error) {
        if(message)message.textContent=error.message||'Не удалось зашифровать ЛС.';
        return;
      }
    }
    appendChatMessage(worldChatTab,{...payload,text:textValue,encrypted:false});
    if(worldChatTab==='world') localChatBubble={text:textValue,expiresAt:Date.now()+5200};
    chat.input.value='';
    worldChatChannel.send({type:'broadcast',event:'world-chat-message',payload})
      .catch(error=>console.warn('[Chat] Не удалось отправить сообщение:',error));
  }

  async function handleWorldChatMessage({payload}) {
    if(!payload||!payload.id||payload.fromAccountId===currentAccountId)return;
    if(payload.channel==='world'&&payload.text){
      appendChatMessage('world',payload);
      if(payload.fromAccountId)remoteChatBubbles.set(String(payload.fromAccountId),{text:String(payload.text),expiresAt:Date.now()+5200});
    }
    else if(payload.channel==='dm'&&payload.toAccountId===currentAccountId){
      try {
        const plainText=await decryptDirectMessage(payload);
        appendChatMessage('dm',{...payload,text:plainText,encrypted:false});
      } catch(error) {
        console.warn('[Chat] Не удалось расшифровать ЛС:',error);
        appendChatMessage('dm',{
          id:payload.id,fromNickname:payload.fromNickname,
          text:'Не удалось расшифровать сообщение на этом устройстве.',
          sentAt:payload.sentAt,system:true
        });
      }
    } else if(payload.channel==='clan'&&payload.text&&payload.clanId&&payload.clanId===ensurePlayerProfile().clanId) {
      appendChatMessage('clan',payload);
    }
  }

  function handleWorldAnnouncement({payload}) {
    if(!payload||!payload.text)return;
    appendChatMessage('announcements',{
      id:payload.id||`announcement-${Date.now()}`,fromNickname:payload.title||'Объявление сервера',
      text:payload.text,sentAt:payload.sentAt||new Date().toISOString(),system:true
    });
  }

  function connectWorldChatChannel() {
    if(!globalSupabase||worldChatChannel)return;
    try {
      worldChatChannel=globalSupabase.channel('ballomania-chat-global-v1',{
        config:{broadcast:{self:false,ack:false}}
      });
      worldChatChannel
        .on('broadcast',{event:'world-chat-message'},handleWorldChatMessage)
        .on('broadcast',{event:'world-chat-announcement'},handleWorldAnnouncement)
        .subscribe(status=>{
          if(status==='SUBSCRIBED')worldChatChannelReady=true;
          else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED')worldChatChannelReady=false;
        });
    } catch(error) {
      worldChatChannelReady=false;
      console.warn('[Chat] Не удалось подключить общий канал:',error);
    }
  }

  function addPlayerToFriends(remote) {
    if(!remote?.accountId||remote.accountId===currentAccountId)return;
    const profile=ensurePlayerProfile();
    if(!profile.friends.some(friend=>friend?.accountId===remote.accountId)){
      profile.friends.push({accountId:remote.accountId,nickname:String(remote.nickname||'Игрок').slice(0,30),addedAt:new Date().toISOString()});
      savePlayerProfile(true);
    }
    closeWorldPlayerContextMenu();
    if(worldSocialPanelType==='friends')openWorldSocialPanel('friends');
    if(message)message.textContent=`${remote.nickname||'Игрок'} добавлен в список друзей.`;
  }

  function closeWorldPlayerContextMenu() {
    worldContextMenu?.remove();worldContextMenu=null;
    if(worldContextDismissHandler){
      document.removeEventListener('pointerdown',worldContextDismissHandler,true);
      worldContextDismissHandler=null;
    }
  }

  let worldPlayerProfileOverlay = null;

  function closeWorldPlayerProfile() {
    worldPlayerProfileOverlay?.remove();
    worldPlayerProfileOverlay = null;
  }

  function openWorldPlayerProfile(remote) {
    if (!remote) return;
    closeWorldPlayerContextMenu();
    closeWorldPlayerProfile();

    const publicProfile = remote.publicProfile || {};
    const sourcePanel = document.querySelector('#inventoryPanelContent > .equipment-panel');
    if (!sourcePanel) return;

    const overlay = document.createElement('div');
    overlay.className = 'world-panel-overlay open world-player-profile-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    const windowPanel = document.createElement('div');
    windowPanel.className = 'world-panel world-player-profile-window';
    const panel = sourcePanel.cloneNode(true);
    panel.classList.add('world-player-profile-clone');

    // Удаляем ID клонированных элементов, чтобы не конфликтовать с окном своего персонажа.
    panel.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
    panel.removeAttribute('id');

    const header = panel.querySelector('.equipment-pane-header');
    const close = header?.querySelector('.pane-close');
    if (close) {
      close.addEventListener('click', closeWorldPlayerProfile);
      close.setAttribute('aria-label', 'Закрыть профиль');
    }

    const avatar = panel.querySelector('.inventory-avatar');
    if (avatar) avatar.textContent = remote.emoji || '🧙';
    const name = panel.querySelector('.equipment-character h3');
    if (name) name.textContent = remote.nickname || 'Игрок';
    const raceClass = panel.querySelector('.inventory-player-class');
    if (raceClass) raceClass.textContent =
      (raceNames[remote.race] || 'Человек') + ' · ' + (classNames[remote.class] || 'Волшебник');

    const hpText = panel.querySelector('.equipment-stat-list > div:first-child b');
    if (hpText) hpText.textContent =
      (Number(publicProfile.hp) || 0) + ' / ' + (Number(publicProfile.maxHp) || PLAYER_MAX_HP);
    const hpFill = panel.querySelector('.equipment-stat-track i');
    if (hpFill) {
      const maxHp = Math.max(1, Number(publicProfile.maxHp) || PLAYER_MAX_HP);
      hpFill.style.width = Math.max(0, Math.min(100, (Number(publicProfile.hp) || 0) / maxHp * 100)) + '%';
    }
    const statValues = panel.querySelectorAll('.equipment-stat-list > div b');
    if (statValues[1]) statValues[1].textContent = String(Number(publicProfile.attack) || PLAYER_DAMAGE);
    if (statValues[2]) statValues[2].textContent = String(Number(publicProfile.defense) || 0);
    if (statValues[3]) statValues[3].textContent = String(Number(publicProfile.maxHp) > PLAYER_MAX_HP
      ? Number(publicProfile.maxHp) - PLAYER_MAX_HP : 0);

    const equipment = publicProfile.equipment || {};
    const slotNames = {head:'Голова',helmet:'Голова',chest:'Тело',amulet:'Амулет',neck:'Шея',ring:'Кольцо',waist:'Пояс',legs:'Ноги',feet:'Обувь',boots:'Обувь',mainHand:'Правая рука',offHand:'Левая рука'};
    panel.querySelectorAll('[data-equipment-slot]').forEach(slot => {
      const slotId = slot.dataset.equipmentSlot;
      const item = equipment[slotId];
      slot.replaceChildren();
      slot.disabled = true;
      slot.setAttribute('aria-label', slotNames[slotId] || slotId);
      if (item) {
        if (item.image) {
          const img = document.createElement('img');
          img.src = item.image; img.alt = item.name || ''; img.draggable = false;
          slot.appendChild(img);
        } else {
          const icon = document.createElement('span');
          icon.className = 'inventory-fallback-icon';
          icon.textContent = item.icon || '◇';
          slot.appendChild(icon);
        }
        slot.classList.add('has-item');
        slot.title = item.name || 'Экипированный предмет';
      } else {
        const mark = document.createElement('span');
        mark.className = 'empty-slot-mark'; mark.textContent = '✧';
        slot.appendChild(mark); slot.classList.remove('has-item');
        slot.title = 'Пустой слот';
      }
    });

    const equipmentView = panel.querySelector('.equipment-content');
    const glyphsView = panel.querySelector('.glyphs-view');
    const glyphsTree = panel.querySelector('.glyph-tree');
    const glyphsSummary = panel.querySelector('.glyphs-heading p');
    const tabs = [...panel.querySelectorAll('[data-equipment-tab]')];
    const skills = Array.isArray(publicProfile.skills) ? publicProfile.skills : [];
    if (glyphsSummary) glyphsSummary.textContent = skills.length
      ? 'Изучено глифов: ' + skills.length + ' · Номера: ' + skills.map(number => '№' + number).join(', ')
      : 'Пока нет изученных глифов.';
    if (glyphsTree) {
      glyphsTree.replaceChildren();
      const root = document.createElement('div');
      root.className = 'glyph-tree-root'; root.textContent = '✧ Древо навыков ✧';
      glyphsTree.appendChild(root);
      const levels = document.createElement('div'); levels.className = 'glyph-tree-levels';
      const maxSkill = Math.max(9, ...skills.map(Number));
      for (let first = 1; first <= maxSkill; first += 3) {
        const level = document.createElement('div'); level.className = 'glyph-tree-level';
        for (let n = first; n < first + 3 && n <= maxSkill; n++) {
          const unlocked = skills.includes(n);
          const node = document.createElement('div');
          node.className = 'glyph-tree-node ' + (unlocked ? 'unlocked' : 'locked');
          const icon = document.createElement('div'); icon.className = 'glyph-node-icon'; icon.textContent = unlocked ? '✦' : '◇';
          const title = document.createElement('strong'); title.textContent = 'Навык №' + n;
          const state = document.createElement('small'); state.textContent = unlocked ? 'Изучен' : 'Не изучен';
          node.append(icon, title, state); level.appendChild(node);
        }
        levels.appendChild(level);
      }
      glyphsTree.appendChild(levels);
    }
    tabs.forEach(tab => tab.addEventListener('click', () => {
      const showGlyphs = tab.dataset.equipmentTab === 'glyphs';
      if (equipmentView) equipmentView.hidden = showGlyphs;
      if (glyphsView) glyphsView.hidden = !showGlyphs;
      tabs.forEach(button => {
        const active = button === tab;
        button.classList.toggle('equipment-tab-active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }));

    // Профиль показывает только экипировку и глифы: секция инвентаря в окно не копируется.
    windowPanel.appendChild(panel);
    overlay.appendChild(windowPanel);
    overlay.addEventListener('pointerdown', event => {
      if (event.target === overlay) closeWorldPlayerProfile();
    });
    document.body.appendChild(overlay);
    worldPlayerProfileOverlay = overlay;
  }

  function openWorldPlayerContextMenu(remote,clientX,clientY) {
    if(!remote)return;closeWorldPlayerContextMenu();
    const menu=document.createElement('div');menu.className='world-player-context';menu.setAttribute('role','menu');
    const add=document.createElement('button');add.type='button';
    const already=ensurePlayerProfile().friends.some(friend=>friend?.accountId===remote.accountId);
    add.textContent=already?'✓ Уже в друзьях':'Добавить в друзья';add.disabled=already||!remote.accountId;
    add.addEventListener('click',()=>addPlayerToFriends(remote));
    const profileButton=document.createElement('button');profileButton.type='button';
    profileButton.textContent='Профиль';
    profileButton.addEventListener('click',()=>openWorldPlayerProfile(remote));
    const dm=document.createElement('button');dm.type='button';
    dm.textContent=remote.dmPublicKey?'Написать в ЛС':'ЛС недоступны: нет ключа';
    dm.disabled=!remote.accountId||!remote.dmPublicKey;
    dm.addEventListener('click',()=>openDirectMessageToRemote(remote));
    menu.append(profileButton,add,dm);document.body.appendChild(menu);
    const left = Math.max(8, Math.min(clientX, window.innerWidth - menu.offsetWidth - 8));
    const top = Math.max(8, Math.min(clientY, window.innerHeight - menu.offsetHeight - 8));
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    worldContextMenu=menu;
    worldContextDismissHandler=event=>{
      if(!menu.contains(event.target))closeWorldPlayerContextMenu();
    };
    document.addEventListener('pointerdown',worldContextDismissHandler,true);
  }


  function openDirectMessageToRemote(remote) {
    if(!remote?.accountId||!remote?.dmPublicKey)return;
    worldChatTarget={accountId:remote.accountId,nickname:String(remote.nickname||'Игрок'),dmPublicKey:remote.dmPublicKey};
    const chat=ensureWorldChat();
    worldChatCollapsed=false;
    chat.panel.classList.remove('collapsed');
    chat.collapse.textContent='−';
    switchWorldChatTab('dm');
    chat.input.value=worldChatTarget.nickname+', ';
    chat.input.focus();
    chat.input.setSelectionRange(chat.input.value.length,chat.input.value.length);
    closeWorldSocialPanel();
    closeWorldPlayerContextMenu();
  }

  function closeWorldSocialPanel() {
    worldSocialPanel?.remove();
    worldSocialPanel=null;
    worldSocialPanelType='';
  }

  function openWorldSocialPanel(type) {
    closeWorldSocialPanel();
    const panel=document.createElement('section');
    panel.className='world-social-panel';
    panel.setAttribute('role','dialog');
    const header=document.createElement('header');
    header.className='world-social-header';
    const title=document.createElement('strong');
    title.textContent=type==='friends'?'Друзья':'Клан';
    const close=document.createElement('button');
    close.type='button';close.className='world-social-close';close.textContent='×';
    close.setAttribute('aria-label','Закрыть');
    close.addEventListener('click',closeWorldSocialPanel);
    header.append(title,close);
    const content=document.createElement('div');
    content.className='world-social-content';
    panel.append(header,content);

    if(type==='friends'){
      const friends=ensurePlayerProfile().friends;
      if(!friends.length){
        const empty=document.createElement('p');
        empty.className='world-social-empty';
        empty.textContent='Список пока пуст. Нажми правой кнопкой мыши на игрока и выбери «Добавить в друзья».';
        content.appendChild(empty);
      } else {
        for(const friend of friends){
          if(!friend?.accountId)continue;
          const row=document.createElement('div');
          row.className='world-social-friend';
          const details=document.createElement('div');
          details.className='world-social-friend-details';
          const name=document.createElement('strong');
          name.textContent=String(friend.nickname||'Игрок');
          const remote=[...otherPlayers.values()].find(item=>item.accountId===friend.accountId);
          const status=document.createElement('small');
          status.textContent=remote?'В текущей локации':'Не в текущей локации';
          details.append(name,status);
          row.appendChild(details);
          if(remote?.dmPublicKey){
            const dm=document.createElement('button');
            dm.type='button';dm.className='world-social-small-button';dm.textContent='ЛС';
            dm.addEventListener('click',()=>openDirectMessageToRemote(remote));
            row.appendChild(dm);
          }
          content.appendChild(row);
        }
      }
    } else {
      const clanId=String(ensurePlayerProfile().clanId||'');
      const info=document.createElement('p');
      info.className='world-social-empty';
      info.textContent=clanId
        ? 'Ты состоишь в клане. Идентификатор клана: '+clanId
        : 'Ты пока не состоишь в клане. Когда появится членство в клане, здесь будет информация о нём.';
      content.appendChild(info);
      const chatButton=document.createElement('button');
      chatButton.type='button';chatButton.className='world-social-wide-button';
      chatButton.textContent='Открыть клановый чат';
      chatButton.disabled=!clanId;
      chatButton.addEventListener('click',()=>{
        const chat=ensureWorldChat();
        worldChatCollapsed=false;chat.panel.classList.remove('collapsed');chat.collapse.textContent='−';
        switchWorldChatTab('clan');
        closeWorldSocialPanel();
      });
      content.appendChild(chatButton);
    }

    const frame=document.querySelector('.world-frame');
    (frame||document.body).appendChild(panel);
    worldSocialPanel=panel;
    worldSocialPanelType=type;
  }

  function ensureSocialButtons() {
    const actionBar=document.querySelector('.world-action-buttons');
    if(!actionBar)return;
    if(!document.getElementById('worldClanButton')){
      const button=document.createElement('button');
      button.type='button';button.id='worldClanButton';
      button.className='world-action-button world-social-action-button';
      button.title='Клан';button.setAttribute('aria-label','Клан');
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 5v6c0 5-3.4 8.5-8 11-4.6-2.5-8-6-8-11V5l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg><span>Клан</span>';
      button.addEventListener('click',()=>openWorldSocialPanel('clan'));
      actionBar.appendChild(button);
    }
    if(!document.getElementById('worldFriendsButton')){
      const button=document.createElement('button');
      button.type='button';button.id='worldFriendsButton';
      button.className='world-action-button world-social-action-button';
      button.title='Список друзей';button.setAttribute('aria-label','Список друзей');
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 19c0-3.2 2.4-5.5 6-5.5s6 2.3 6 5.5M17 5.5a3 3 0 0 1 0 5.8M17 14c2.4.3 4 2.1 4 4.5"/></svg><span>Друзья</span>';
      button.addEventListener('click',()=>openWorldSocialPanel('friends'));
      actionBar.appendChild(button);
    }
    if(!document.getElementById('worldSocialPanelStyles')){
      const style=document.createElement('style');
      style.id='worldSocialPanelStyles';
      style.textContent=`
        .world-social-action-button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px 2px}
        .world-social-action-button svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
        .world-social-action-button span{font:10px/1 Arial,sans-serif;color:#fff0c6;white-space:nowrap}
        .world-social-panel{position:absolute;right:16px;bottom:92px;z-index:36;width:min(320px,calc(100% - 24px));max-height:min(360px,calc(100% - 112px));display:flex;flex-direction:column;overflow:hidden;border:2px ridge #8d7951;outline:1px solid #c0a878;background:linear-gradient(145deg,#302c23,#171813 48%,#25231c);color:#e7dfc9;font-family:Georgia,serif;box-shadow:0 12px 35px #000c}
        .world-social-header{display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border-bottom:1px solid #786947;background:linear-gradient(90deg,#514938,#211f19);color:#f0dfbd;font-size:15px}
        .world-social-close{width:27px;height:27px;border:1px solid #8a7650;background:#211f19;color:#f0dfbd;font-size:20px;cursor:pointer}
        .world-social-content{min-height:0;overflow:auto;padding:10px}
        .world-social-empty{margin:0;padding:12px;color:#c6b594;font:12px/1.55 Arial,sans-serif}
        .world-social-friend{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px;border-bottom:1px solid #78694755;background:#ffffff08}
        .world-social-friend-details{min-width:0;display:flex;flex-direction:column;gap:3px}
        .world-social-friend-details strong{overflow-wrap:anywhere;color:#f0dfbd;font:13px Georgia,serif}
        .world-social-friend-details small{color:#b6a889;font:10px Arial,sans-serif}
        .world-social-small-button,.world-social-wide-button{padding:7px 12px;border:1px solid #9c885f;background:linear-gradient(#8a7549,#40331d);color:#fff0c5;font:12px Georgia,serif;cursor:pointer}
        .world-social-wide-button{display:block;width:100%;margin-top:8px}
        .world-social-wide-button:disabled{opacity:.4;cursor:default}
        @media(max-width:560px){.world-social-panel{right:8px;bottom:78px;width:min(300px,calc(100% - 16px));max-height:calc(100% - 95px)}.world-social-action-button{width:46px;height:46px}.world-social-action-button svg{width:20px;height:20px}.world-social-action-button span{font-size:9px}}
      `;
      document.head.appendChild(style);
    }
  }

  if (!document.getElementById('worldPlayerProfileStyles')) {
    const style = document.createElement('style');
    style.id = 'worldPlayerProfileStyles';
    style.textContent = `
      .world-player-profile-overlay{position:fixed;inset:0;z-index:10020;display:flex;align-items:center;justify-content:center;padding:16px;background:#000b}
      .world-player-profile{box-sizing:border-box;width:min(430px,100%);max-height:min(650px,90vh);overflow:auto;border:3px ridge #a58a59;background:linear-gradient(145deg,#393226,#191812 60%,#29251c);color:#eee2c6;box-shadow:0 16px 50px #000;font-family:Georgia,serif;padding:14px}
      .world-player-profile-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:10px;border-bottom:1px solid #806b47;color:#f5dca7;font-size:18px}
      .world-player-profile-head button{width:30px;height:30px;border:1px solid #a88c5a;border-radius:50%;background:#211c14;color:#ffe5b3;font-size:22px;line-height:20px;cursor:pointer}
      .world-player-profile-identity{display:grid;grid-template-columns:48px 1fr;align-items:center;gap:3px 10px;padding:14px 2px}
      .world-player-profile-identity span{grid-row:span 2;font-size:36px;text-align:center}
      .world-player-profile-identity strong{font-size:17px;color:#f6e4bd}
      .world-player-profile-identity small{color:#bcae8e;font:11px Arial}
      .world-player-profile-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:4px 0 14px}
      .world-player-profile-stats>div{padding:9px 6px;text-align:center;border:1px solid #665337;background:#17150f}
      .world-player-profile-stats small{display:block;color:#bcae8e;font:10px Arial}
      .world-player-profile-stats strong{display:block;margin-top:5px;color:#f4dfb5;font: bold 16px Arial}
      .world-player-profile h3{margin:12px 0 8px;color:#e8c987;font-size:14px}
      .world-player-profile-equipment{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
      .world-player-profile-gear{display:grid;grid-template-columns:32px 1fr;grid-template-rows:auto auto;align-items:center;gap:2px 7px;min-width:0;padding:7px;border:1px solid #5e4d32;background:#17150f}
      .world-player-profile-gear>span{grid-row:span 2;width:30px;height:30px;display:grid;place-items:center;font-size:20px}
      .world-player-profile-gear img{width:28px;height:28px;object-fit:contain}
      .world-player-profile-gear small{color:#bcae8e;font:10px Arial}
      .world-player-profile-gear strong{overflow-wrap:anywhere;color:#f0dfbd;font:12px Arial}
      .world-player-profile-glyphs{display:flex;flex-wrap:wrap;gap:6px}
      .world-player-profile-glyphs span{padding:7px 9px;border:1px solid #8d7548;background:#292216;color:#f4d78e;font:12px Arial}
      .world-player-profile-empty{margin:4px 0;color:#b9aa8d;font:12px Arial}
      @media(max-width:420px){.world-player-profile-equipment{grid-template-columns:1fr}.world-player-profile-stats strong{font-size:13px}}
    `;
    document.head.appendChild(style);
  }

  function findRemotePlayerAt(screenX,screenY) {
    let closest=null;let best=38;
    for(const remote of otherPlayers.values()){
      if(!visible(remote.x,remote.y,55))continue;
      const distance=Math.hypot(screenX-(remote.x-camera.x),screenY-(remote.y-camera.y));
      if(distance<best){best=distance;closest=remote;}
    }
    return closest;
  }

    function updateOtherPlayers(dt) {
    const blend = 1 - Math.exp(-Math.max(0, dt) * 18);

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
  treeSprite.decoding = 'async';
  treeSprite.fetchPriority = 'low';
  treeSprite.src = 'tree1.png';
  treeSprite.onload = () => draw();

  function getEditorImage(src) {
    if (!src) return null;

    if (editorImageCache.has(src)) {
      return editorImageCache.get(src);
    }

    const image = new Image();
    image.decoding = 'async';
    // Image создаётся вне DOM. loading='lazy' может отложить загрузку
    // такого изображения до бесконечности, поэтому используем обычную загрузку.
    image.fetchPriority = 'low';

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

 
  // Ждём декодирования изображения, а не только завершения загрузки файла.
  function waitForImageReady(image) {
    if (!image) return Promise.resolve(false);

    const decodeIfPossible = async () => {
      if (!image.naturalWidth) return false;
      if (typeof image.decode === 'function') {
        try { await image.decode(); } catch (_) {}
      }
      return image.naturalWidth > 0;
    };

    if (image.complete) return decodeIfPossible();

    return new Promise(resolve => {
      let settled = false;
      const timeoutId = window.setTimeout(() => finish(false), 8000);
      const finish = async success => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        image.removeEventListener('load', onLoad);
        image.removeEventListener('error', onError);
        resolve(success ? await decodeIfPossible() : false);
      };
      const onLoad = () => { finish(true); };
      const onError = () => { finish(false); };
      image.addEventListener('load', onLoad, { once: true });
      image.addEventListener('error', onError, { once: true });
      if (image.complete) finish(image.naturalWidth > 0);
    });
  }

  async function waitForVisibleWorldImages() {
    // Не загружаем всю карту целиком перед запуском. Берём только изображения
    // в текущем экране и небольшой запас вокруг него; остальные подтянутся
    // автоматически, когда камера приблизится к ним.
    const marginX = Math.max(260, viewW * 0.55);
    const marginY = Math.max(220, viewH * 0.55);
    const left = camera.x - marginX;
    const top = camera.y - marginY;
    const right = camera.x + viewW + marginX;
    const bottom = camera.y + viewH + marginY;

    const requiredObjects = editorObjects.filter(obj => {
      if (!obj || obj.visible === false || !obj.src) return false;
      if (!isCurrentAreaObject(obj)) return false;
      const x = Number(obj.x) || 0;
      const y = Number(obj.y) || 0;
      const width = Math.max(1, Number(obj.width) || 1);
      const height = Math.max(1, Number(obj.height) || 1);
      return x < right && x + width > left && y < bottom && y + height > top;
    });

    const sources = [...new Set(requiredObjects.map(obj => obj.src))];
    const needsProceduralTree = editorMapObjects.length === 0;
    if (!sources.length && !needsProceduralTree) return;

    setLoadingProgress(55, 'Загружаем ближайшие изображения мира...');
    let completed = 0;
    const total = sources.length + (needsProceduralTree ? 1 : 0);
    let nextIndex = 0;
    const workerCount = Math.min(3, sources.length);
    const workers = Array.from({length: workerCount}, async () => {
      while (nextIndex < sources.length) {
        const src = sources[nextIndex++];
        const ok = await waitForImageReady(getEditorImage(src));
        completed++;
        setLoadingProgress(
          55 + (completed / Math.max(1, total)) * 40,
          `Подготавливаем ближайшие участки... ${completed} / ${total}`
        );
        if (!ok) console.warn('[World] Не удалось загрузить изображение:', src);
      }
    });
    // Даже если отдельный файл завис или сервер не отвечает, запуск игры
    // не должен ждать его бесконечно. Недостающие изображения появятся позже
    // при повторной загрузке/переходе к соответствующей области.
    await Promise.race([
      Promise.all(workers),
      new Promise(resolve => window.setTimeout(() => {
        console.warn('[World] Превышено время ожидания изображений стартовой области. Запускаем игру без оставшихся файлов.');
        resolve(null);
      }, 12000))
    ]);

    if (needsProceduralTree) {
      const treeReady = await Promise.race([
        waitForImageReady(treeSprite),
        new Promise(resolve => window.setTimeout(() => resolve(false), 1500))
      ]);
      completed++;
      setLoadingProgress(55 + (completed / Math.max(1, total)) * 40, 'Подготавливаем декорации...');
      if (!treeReady) console.warn('[World] tree1.png пока недоступен, продолжаем запуск.');
    }
    draw();
  }

  function warmCurrentAreaImages() {
    // Загружаем все изображения только текущей локации.
    // Соседнюю область начинаем подготавливать заранее у её границы.
    const bounds = getCurrentAreaBounds();
    const preloadNextDistance = Math.max(900, viewW * 1.5);
    const targetRanges = [{ left: bounds.left, right: bounds.right }];

    if (player.x - bounds.left <= preloadNextDistance && bounds.left > 0) {
      const previousBoundary = [...regionBoundaries].reverse().find(value => value < bounds.left);
      targetRanges.push({ left: previousBoundary ?? 0, right: bounds.left });
    }
    if (bounds.right - player.x <= preloadNextDistance && bounds.right < WORLD_W) {
      const nextBoundary = regionBoundaries.find(value => value > bounds.right);
      targetRanges.push({ left: bounds.right, right: nextBoundary ?? WORLD_W });
    }

    const signature = targetRanges.map(range => `${range.left}:${range.right}`).join('|');
    if (signature === warmedAreaSignature) return;
    warmedAreaSignature = signature;

    const sources = [...new Set(editorObjects
      .filter(obj => {
        if (!obj || obj.visible === false || !obj.src) return false;
        const centerX = (Number(obj.x) || 0) + Math.max(1, Number(obj.width) || 1) / 2;
        return targetRanges.some(range => centerX >= range.left && centerX < range.right);
      })
      .map(obj => obj.src))];

    let nextIndex = 0;
    const workerCount = Math.min(2, sources.length);
    for (let worker = 0; worker < workerCount; worker++) {
      (async () => {
        while (nextIndex < sources.length) {
          const src = sources[nextIndex++];
          await waitForImageReady(getEditorImage(src));
        }
      })().catch(error => console.warn('[World] Фоновая загрузка локации:', error));
    }
  }

  async function readSavedEditorLevelFromDatabase(key = 'current', expectedWorldId = 'main') {
    if (!('indexedDB' in window)) return null;
    return new Promise(resolve => {
      let request;
      try { request = indexedDB.open('ballomania-world-editor-db', 1); }
      catch (_) { resolve(null); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('levels')) db.createObjectStore('levels');
      };
      request.onerror = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        try {
          const tx = db.transaction('levels', 'readonly');
          const get = tx.objectStore('levels').get(key);
          get.onsuccess = () => {
            const value = get.result;
            db.close();
            resolve(value?.format === 'BallomaniaWorldLevel' && value.world && (!value.worldId || String(value.worldId) === String(expectedWorldId)) ? value : null);
          };
          get.onerror = () => { db.close(); resolve(null); };
        } catch (_) { db.close(); resolve(null); }
      };
    });
  }

  async function fetchPublishedWorld(worldId) {
    const configuredWorld = Object.values(WORLD_FILES).find(item =>
      item && typeof item === 'object' && String(item.worldId) === String(worldId)
    );
    const fileName = worldId === 'main'
      ? WORLD_FILES.main
      : (configuredWorld?.file || `${worldId}.json`);
    const publishedUrl = new URL(fileName, window.location.href);
    publishedUrl.searchParams.set('v', String(Date.now()));
    const response = await fetch(publishedUrl.toString(), {
      cache: 'no-store',
      credentials: 'same-origin'
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.format === 'BallomaniaWorldLevel' && data.world && (!data.worldId || String(data.worldId) === String(worldId)) ? data : null;
  }

  async function applyPublishedWorldSettings(level, worldId) {
    if (!level || worldId !== 'main') return level;
    try {
      const settingsUrl = new URL('world-settings.json', window.location.href);
      settingsUrl.searchParams.set('v', String(Date.now()));
      const response = await fetch(settingsUrl.toString(), {
        cache: 'no-store',
        credentials: 'same-origin'
      });
      if (!response.ok) return level;
      const settings = await response.json();
      if (settings?.format !== 'BallomaniaWorldSettings' || settings.worldId !== 'main') return level;

      const existingBoundaries = Array.isArray(level.world?.boundaries) ? level.world.boundaries : [];
      const configuredBoundaries = Array.isArray(settings.boundaries) ? settings.boundaries : [];
      level.world = {
        ...(level.world || {}),
        boundaries: [...new Set([...existingBoundaries, ...configuredBoundaries]
          .map(Number)
          .filter(value => Number.isFinite(value) && value > 0 && value < Number(level.world?.width || WORLD_W)))]
          .sort((a, b) => a - b)
      };

      if (Array.isArray(settings.clouds) && !level.editorSettings?.cloudsConfigured) {
        if (!Array.isArray(level.objects)) level.objects = [];
        const existingCloudIds = new Set(level.objects
          .filter(item => item?.type === 'cloud' && item.id)
          .map(item => String(item.id)));
        for (const cloud of settings.clouds) {
          if (!cloud || cloud.type !== 'cloud' || !cloud.id || existingCloudIds.has(String(cloud.id))) continue;
          level.objects.push({ ...cloud, masks: Array.isArray(cloud.masks) ? cloud.masks.map(mask => ({ ...mask })) : [] });
          existingCloudIds.add(String(cloud.id));
        }
        level.editorSettings = { ...(level.editorSettings || {}), cloudsConfigured: true };
      }

      if (settings.portalDestinations && Array.isArray(level.colliders)) {
        for (const [colliderId, destinations] of Object.entries(settings.portalDestinations)) {
          const collider = level.colliders.find(item => item?.id === colliderId);
          if (!collider || !Array.isArray(destinations)) continue;
          const existing = Array.isArray(collider.destinations) ? collider.destinations : [];
          const merged = existing.filter(item =>
            !destinations.some(next =>
              (next.worldId || '') === (item?.worldId || '') &&
              String(next.name || '') === String(item?.name || '')
            )
          );
          collider.destinations = [...merged, ...destinations];
        }
      }
      console.info('[World] Загружены настройки территорий и порталов.');
    } catch (error) {
      console.warn('[World] Не удалось загрузить world-settings.json:', error);
    }
    return level;
  }

  async function loadEditorLevel(worldId = currentWorldId) {
    let level = null;
    const safeWorldId = /^[a-z0-9_-]{1,60}$/i.test(String(worldId)) ? String(worldId) : 'main';

    if (safeWorldId === 'main') {
      // Основная опубликованная карта приоритетнее локальной копии редактора.
      try {
        level = await fetchPublishedWorld('main');
        if (level) console.info('[World] Загружен опубликованный level.json.');
      } catch (err) {
        console.warn('[World] Не удалось загрузить level.json:', err);
      }
      if (!level) {
        try {
          level = await readSavedEditorLevelFromDatabase('current', 'main');
          if (level) console.info('[World] Загружен основной мир из IndexedDB.');
        } catch (err) {
          console.warn('[World] Не удалось прочитать основной мир из IndexedDB:', err);
        }
      }
      if (!level) {
        try {
          const saved = localStorage.getItem('ballomania-world-editor');
          if (saved) {
            const localLevel = JSON.parse(saved);
            if (localLevel?.format === 'BallomaniaWorldLevel' && localLevel.world && (!localLevel.worldId || localLevel.worldId === 'main')) {
              level = localLevel;
              console.info('[World] Загружен старый локальный уровень.');
            }
          }
        } catch (err) {
          console.warn('[World] Не удалось прочитать старое локальное сохранение:', err);
        }
      }
    } else {
      try {
        level = await readSavedEditorLevelFromDatabase(`world:${safeWorldId}`, safeWorldId);
        if (level) console.info('[World] Загружен отдельный мир из IndexedDB:', safeWorldId);
      } catch (err) {
        console.warn('[World] Не удалось прочитать отдельный мир из IndexedDB:', err);
      }
      if (!level) {
        try {
          level = await fetchPublishedWorld(safeWorldId);
          if (level) console.info('[World] Загружен отдельный опубликованный мир:', safeWorldId);
        } catch (err) {
          console.warn('[World] Не удалось загрузить отдельный мир:', safeWorldId, err);
        }
      }
    }

    if (level && safeWorldId === 'main') {
      level = await applyPublishedWorldSettings(level, safeWorldId);
    }

    if (!level || level.format !== 'BallomaniaWorldLevel' || !level.world) {
      console.warn('[World] Уровень не найден:', safeWorldId);
      if (message) message.textContent = `Карта «${safeWorldId}» не найдена. Вернись на основной мир.`;
      return false;
    }

    warmedAreaSignature = '';
    editorLevel = level;
    editorItemCatalog = Array.isArray(level.itemCatalog) ? level.itemCatalog : [];
    if (loadedAccountProfile && Number.isFinite(Number(loadedAccountProfile.hp))) {
      playerHp = Math.max(0, Math.min(getPlayerMaxHp(), Number(loadedAccountProfile.hp)));
    }
    WORLD_W = Math.max(TILE, Number(level.world.width) || WORLD_W);
    WORLD_H = Math.max(TILE, Number(level.world.height) || WORLD_H);
    WORLD_COLS = Math.max(1, Math.ceil(WORLD_W / TILE));
    WORLD_ROWS = Math.max(1, Math.ceil(WORLD_H / TILE));

    editorObjects = Array.isArray(level.objects)
      ? level.objects.filter(obj => obj && obj.visible !== false)
      : [];
    editorMapObjects = editorObjects.filter(obj => obj.type === 'map');
    editorCloudObjects = editorObjects.filter(obj => obj.type === 'cloud');
    // Облака находятся между картой и обычными объектами.
    editorRenderObjects = editorObjects
      .filter(obj => obj.type !== 'map' && obj.type !== 'cloud' && obj.type !== 'trainingDummy')
      .slice()
      .sort((a, b) =>
        (Number(a.y) + Number(a.height)) -
        (Number(b.y) + Number(b.height))
      );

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

    const firstNatureTile = editorMapObjects
      .filter(obj => /^world_(top|bottom)_1\.png$/i.test(String(obj.name || '')))
      .sort((a, b) => a.x - b.x)[0];

    natureStartX = firstNatureTile
      ? (Number(firstNatureTile.x) || 0)
      : (safeWorldId === 'main' && editorMapObjects.length ? WORLD_W * 0.48 : 0);

    const explicitBoundaries = Array.isArray(level.world.boundaries)
      ? level.world.boundaries.map(Number).filter(x => Number.isFinite(x) && x > 0 && x < WORLD_W)
      : [];
    regionBoundaries = [...new Set([...(natureStartX > 0 ? [natureStartX] : []), ...explicitBoundaries])]
      .sort((a, b) => a - b);
    console.info('[World] Границы областей:', regionBoundaries);

    // Не запускаем загрузку изображений всего мира сразу.
    // Ресурсы запрашиваются для текущей и ближайшей локации по мере игры.

    const spawn = level.spawn || {};
    if (Number.isFinite(Number(spawn.x))) player.x = Number(spawn.x);
    if (Number.isFinite(Number(spawn.y))) player.y = Number(spawn.y);
    player.x = Math.max(0, Math.min(WORLD_W - 1, player.x));
    player.y = Math.max(0, Math.min(WORLD_H - 1, player.y));

    if (message) {
      message.textContent = safeWorldId === 'main'
        ? 'Основной мир загружен.'
        : `Загружена отдельная локация: ${level.name || safeWorldId}.`;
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

  function getAreaBoundsForX(worldX) {
    let left = 0;
    let right = WORLD_W;
    for (const boundary of regionBoundaries) {
      if (worldX >= boundary) left = boundary;
      else { right = boundary; break; }
    }
    return { left, right };
  }

  function getCurrentAreaBounds() {
    return getAreaBoundsForX(player.x);
  }

  function isCurrentAreaObject(obj) {
    if (!editorMapObjects.length) return true;
    const centerX = (Number(obj.x) || 0) + Math.max(1, Number(obj.width) || 1) / 2;
    const bounds = getCurrentAreaBounds();
    return centerX >= bounds.left && centerX < bounds.right;
  }

  function drawEditorMaps() {
    for (const obj of editorMapObjects) {
      if (isCurrentAreaObject(obj)) drawEditorObject(obj);
    }
  }

  function wrapCloudCoordinate(value, span, size) {
    const range = Math.max(1, span + size);
    return ((value + size) % range + range) % range - size;
  }

  function drawEditorClouds() {
    if (!editorCloudObjects.length) return;
    const elapsed = Math.max(0, (performance.now() - cloudAnimationEpoch) / 1000);
    for (const cloud of editorCloudObjects) {
      if (!cloud || cloud.visible === false || !cloud.src || !isCurrentAreaObject(cloud)) continue;
      const image = getEditorImage(cloud.src);
      if (!image || !image.complete || !image.naturalWidth) continue;
      const width = Math.max(1, Number(cloud.width) || image.naturalWidth);
      const height = Math.max(1, Number(cloud.height) || image.naturalHeight);
      const speedX = Number.isFinite(Number(cloud.speedX)) ? Number(cloud.speedX) : 0;
      const speedY = Number.isFinite(Number(cloud.speedY)) ? Number(cloud.speedY) : 0;
      // Облако циклично движется внутри своей территории, а не уходит на другой край всего мира.
      const cloudArea = getAreaBoundsForX(Number(cloud.x) || 0);
      const cloudAreaWidth = Math.max(1, cloudArea.right - cloudArea.left);
      const relativeX = (Number(cloud.x) || 0) - cloudArea.left;
      const worldX = cloudArea.left + wrapCloudCoordinate(relativeX + speedX * elapsed, cloudAreaWidth, width);
      const worldY = wrapCloudCoordinate((Number(cloud.y) || 0) + speedY * elapsed, WORLD_H, height);
      const x = worldX - camera.x;
      const y = worldY - camera.y;
      if (x + width < -100 || y + height < -100 || x > viewW + 100 || y > viewH + 100) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      for (const mask of (Array.isArray(cloud.masks) ? cloud.masks : [])) {
        const mx = (Number(mask.x) || 0) - camera.x;
        const my = (Number(mask.y) || 0) - camera.y;
        const mw = Math.max(1, Number(mask.width) || 1);
        const mh = Math.max(1, Number(mask.height) || 1);
        ctx.rect(mx, my, mw, mh);
      }
      ctx.clip('evenodd');
      ctx.globalAlpha = Number.isFinite(Number(cloud.opacity)) ? Number(cloud.opacity) : 1;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, x, y, width, height);
      ctx.restore();
    }
  }

  function getNpcQuestMarker(npc) {
    if (!npc || npc.type !== 'npc' || npc.shop?.enabled) return '';
    const quests = getNpcQuests(npc);
    if (!quests.length) return '';
    const currentProfile = ensurePlayerProfile();
    const active = currentProfile.activeQuest;
    const activeQuestForNpc = active && quests.some(quest =>
      normalizeQuestKey(quest.name) === active.questKey
    );
    if (activeQuestForNpc) {
      return getQuestRequirementProgress(active).complete ? '!' : '';
    }
    if (active) return '';
    return quests.some(quest =>
      !isQuestCompleted(currentProfile, normalizeQuestKey(quest.name))
    ) ? '?' : '';
  }

  function drawNpcQuestMarker(marker, x, y) {
    if (!marker) return;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.font = 'bold 25px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2c1b0c';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.strokeText(marker, x, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = marker === '!' ? '#ffe45c' : '#ffd84b';
    ctx.fillText(marker, x, y);
    ctx.restore();
  }

  function drawEditorObjects() {
    for (const obj of editorRenderObjects) {
      if (!isCurrentAreaObject(obj)) continue;
      drawEditorObject(obj);
      if (obj.type === 'npc' && visible(Number(obj.x) + Number(obj.width) / 2, Number(obj.y), 100)) {
        const labelX = Number(obj.x) + Number(obj.width) / 2 - camera.x;
        const labelY = Number(obj.y) - camera.y - 12;
        drawNameLabel(String(obj.name || 'НПС'), labelX, labelY, obj.shop?.enabled ? 'Торговец' : 'Задание');
        drawNpcQuestMarker(getNpcQuestMarker(obj), labelX, labelY - 29);
      }
    }
  }
  function isInNatureZone(x) {
    return currentWorldId === 'main'
      ? (!editorMapObjects.length || x >= natureStartX)
      : true;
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
      if (!collider || collider.type === 'portal' || collider.type === 'mobSpawn') {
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

    // Заполняем границы стеной в сетке поиска пути.
    // Переход между соседними территориями остаётся через стрелку у края экрана.
    for (const boundary of regionBoundaries) {
      blockRectGrid({
        x: boundary - TILE / 2,
        y: 0,
        width: TILE,
        height: WORLD_H
      });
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

    // Восемь направлений: персонаж может идти и по диагонали.
    // Диагональный переход разрешаем только тогда, когда обе соседние
    // прямые клетки свободны — так персонаж не срезает углы стен и объектов.
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1]
    ];

    while (head < tail && !visited[goal]) {
      const current = queue[head++];
      const col = current % WORLD_COLS;
      const row = Math.floor(current / WORLD_COLS);

      for (const [dc, dr] of dirs) {
        const nc = col + dc;
        const nr = row + dr;

        if (!isWalkable(nc, nr)) continue;
        if (dc !== 0 && dr !== 0 &&
            (!isWalkable(col + dc, row) || !isWalkable(col, row + dr))) continue;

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
  const golemSprite = new Image();
  golemSprite.decoding = 'async';
  golemSprite.onload = () => draw();
  golemSprite.onerror = () => console.warn('[Golem] Не удалось загрузить assets/interface/golem.png');
  golemSprite.src = 'assets/interface/golem.png';
  const GOLEM_IDLE_ROWS = { down: 0, up: 1, left: 2, right: 3 };
  const GOLEM_WALK_ROWS = { down: 4, up: 5, left: 6, right: 7 };

  const mobTypes = [
    {
      id: 'slime',
      name: 'Лесной слизень',
      emoji: '🟢',
      hp: 100
    },
    {
      id: 'wolf',
      name: 'Лесной волк',
      emoji: '🐺',
      hp: 100
    },
    {
      id: 'boar',
      name: 'Дикий кабан',
      emoji: '🐗',
      hp: 100
    },
    {
      id: 'golem', name: 'Каменный голем', emoji: '🗿', hp: 180
    },
    { id: 'trainingDummy', name: 'Учебный манекен', emoji: '🧍', hp: 100 }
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

  function findMobSpawnArea(kind) {
    const areas = editorColliders.filter(area =>
      area && area.type === 'mobSpawn' && (area.mobType || 'slime') === kind
    );
    return areas.length ? areas[Math.floor(rand() * areas.length)] : null;
  }

  function randomPointInMobArea(area) {
    if (!area) return randomFreePosition();
    const left = Math.max(0, Number(area.x) || 0);
    const top = Math.max(0, Number(area.y) || 0);
    const right = Math.min(WORLD_W, left + Math.max(TILE, Number(area.width) || TILE));
    const bottom = Math.min(WORLD_H, top + Math.max(TILE, Number(area.height) || TILE));
    for (let attempt = 0; attempt < 600; attempt++) {
      const x = left + rand() * Math.max(1, right - left);
      const y = top + rand() * Math.max(1, bottom - top);
      if (!isWalkable(Math.floor(x / TILE), Math.floor(y / TILE))) continue;
      if (mobs.some(m => m.alive && Math.hypot(x - m.x, y - m.y) < 70)) continue;
      return { x, y };
    }
    // Не переносим моба за пределы назначенной зоны, если в ней нет свободной клетки.
    return null;
  }

  function isMagicSchoolWorld() {
    const worldId = String(currentWorldId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const worldName = String(editorLevel?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    // В опубликованном файле ID записан как Magic_shcool, а имя — Magic_school.
    return worldId === 'magicshcool' || worldId === 'magicschool'
      || worldName === 'magicshcool' || worldName === 'magicschool';
  }

  function createMob(kind = null, forcedArea = null) {
    // В магической школе обычные мобы не появляются и не возрождаются.
    if (isMagicSchoolWorld()) return null;
    const availableMobTypes = mobTypes.filter(item => item.id !== 'trainingDummy' && (currentWorldId !== 'main' || item.id !== 'golem'));
    const type = kind
      ? (mobTypes.find(item => item.id === kind) || mobTypes[0])
      : availableMobTypes[Math.floor(rand() * availableMobTypes.length)];
    const spawnArea = forcedArea || findMobSpawnArea(type.id);
    const pos = randomPointInMobArea(spawnArea);
    if (!pos) return null;
    return {
      id: nextMobId++,
      kind: type.id,
      name: type.name,
      emoji: type.emoji,
      x: Math.max(30, Math.min(WORLD_W - 30, pos.x)),
      y: Math.max(30, Math.min(WORLD_H - 30, pos.y)),
      hp: type.hp,
      maxHp: type.hp,
      radius: 24,
      alive: true,
      spawnArea: spawnArea ? { x:Number(spawnArea.x), y:Number(spawnArea.y), width:Number(spawnArea.width), height:Number(spawnArea.height), trainingNumber:Math.max(1,Number(spawnArea.trainingNumber)||1) } : null,
      wanderTarget: null,
      wanderTimer: rand() * 2,
      trainingNumber: Math.max(1, Number(spawnArea?.trainingNumber) || 1),
      moveSpeed: type.id === 'trainingDummy' ? 0 : (type.id === 'wolf' ? 48 : (type.id === 'boar' ? 38 : (type.id === 'golem' ? 22 : 28))),
      facing: 'down',
      moving: false
    };
  }

  function chooseMobWanderTarget(mob) {
    const area = mob.spawnArea;
    const left = area ? Math.max(0, area.x) : natureStartX;
    const top = area ? Math.max(0, area.y) : 0;
    const right = area ? Math.min(WORLD_W, area.x + area.width) : WORLD_W;
    const bottom = area ? Math.min(WORLD_H, area.y + area.height) : WORLD_H;
    for (let attempt = 0; attempt < 100; attempt++) {
      const x = left + rand() * Math.max(1, right - left);
      const y = top + rand() * Math.max(1, bottom - top);
      if (!isWalkable(Math.floor(x / TILE), Math.floor(y / TILE))) continue;
      if (area && (x < area.x || x > area.x + area.width || y < area.y || y > area.y + area.height)) continue;
      if (Math.hypot(x - mob.x, y - mob.y) < 55) continue;
      return { x, y };
    }
    return null;
  }

  function updateMobs(dt) {
    if (battleOverlay?.classList.contains('open') || nicknameOverlay?.classList.contains('open')) return;
    for (const mob of mobs) {
      if (!mob.alive || mob.kind === 'trainingDummy') { if (mob.kind === 'trainingDummy') mob.moving = false; continue; }
      mob.wanderTimer -= dt;
      if (!mob.wanderTarget || mob.wanderTimer <= 0) {
        mob.wanderTarget = chooseMobWanderTarget(mob);
        mob.wanderTimer = 2.5 + rand() * 4;
      }
      if (!mob.wanderTarget) { mob.moving = false; continue; }
      const dx = mob.wanderTarget.x - mob.x;
      const dy = mob.wanderTarget.y - mob.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 5) { mob.wanderTarget = null; mob.moving = false; continue; }
      if (Math.abs(dx) > Math.abs(dy)) mob.facing = dx < 0 ? 'left' : 'right';
      else mob.facing = dy < 0 ? 'up' : 'down';
      const step = Math.min(distance, mob.moveSpeed * dt);
      const nx = mob.x + dx / distance * step;
      const ny = mob.y + dy / distance * step;
      const area = mob.spawnArea;
      const insideArea = !area || (nx >= area.x + 4 && nx <= area.x + area.width - 4 && ny >= area.y + 4 && ny <= area.y + area.height - 4);
      if (insideArea && isWalkable(Math.floor(nx / TILE), Math.floor(ny / TILE))) {
        mob.x = nx; mob.y = ny; mob.moving = true;
      } else {
        mob.wanderTarget = null; mob.wanderTimer = 0; mob.moving = false;
      }
    }
  }

  function spawnMobs() {
    mobs = [];
    const spawnAreas = editorColliders.filter(area => area && area.type === 'mobSpawn' && area.mobType !== 'trainingDummy');
    // Манекены создаются только из размещённых в редакторе объектов, а не спавнером.
    for (const obj of editorObjects.filter(item => item && item.type === 'trainingDummy' && item.visible !== false)) {
      const type = mobTypes.find(item => item.id === 'trainingDummy');
      if (!type) continue;
      mobs.push({id:nextMobId++,kind:'trainingDummy',name:obj.name||type.name,emoji:type.emoji,x:Number(obj.x)+Math.max(1,Number(obj.width)||1)/2,y:Number(obj.y)+Math.max(1,Number(obj.height)||1)/2,hp:type.hp,maxHp:type.hp,radius:24,alive:true,spawnArea:null,trainingNumber:Math.max(1,Number(obj.trainingNumber)||1),moveSpeed:0,facing:'down',moving:false,src:obj.src,width:Number(obj.width)||64,height:Number(obj.height)||96});
    }

    // В магической школе оставляем только расставленные вручную учебные манекены.
    if (isMagicSchoolWorld()) return;

    // В мире 7 класса отключён автоматический спавн.
    // Мобы появятся только после того, как в редакторе будут добавлены mobSpawn-зоны.
    if (currentWorldId === 'world-mxqgiw79' && !spawnAreas.length) return;

    if (spawnAreas.length) {
      // Если зоны заданы в редакторе, каждый тип появляется только в назначенных ему областях.
      for (const area of spawnAreas) {
        const kind = mobTypes.some(type => type.id === area.mobType) ? area.mobType : 'slime';
        const spawnCount = 6;
        for (let i = 0; i < spawnCount; i++) {
          const mob = createMob(kind, area);
          if (mob) mobs.push(mob);
        }
      }
      return;
    }

    for (let i = 0; i < 18; i++) {
      const mob = createMob();
      if (mob) mobs.push(mob);
    }
  }

  function drawMobs() {
    for (const mob of mobs) {
      if (!mob.alive || !isCurrentAreaObject({x:mob.x,y:mob.y,width:1,height:1}) || !visible(mob.x, mob.y, 75)) continue;
      const x = mob.x - camera.x;
      const y = mob.y - camera.y;
      const isGolem = mob.kind === 'golem';
      const isDummy = mob.kind === 'trainingDummy';
      const labelY = isGolem ? y - 52 : (isDummy ? y - (mob.height||96)/2 - 12 : y - 28);

      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.filter = 'none';
      ctx.shadowColor = 'rgba(0,0,0,.75)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;

      if (isDummy && mob.src) {
        const dummyImage = getEditorImage(mob.src);
        if (dummyImage?.complete && dummyImage.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(dummyImage, x-(mob.width||64)/2, y-(mob.height||96)/2, mob.width||64, mob.height||96);
        } else { ctx.font='34px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(mob.emoji,x,y); }
      } else if (isGolem && golemSprite.complete && golemSprite.naturalWidth > 0) {
        const frameWidth = golemSprite.naturalWidth / 3;
        const frameHeight = golemSprite.naturalHeight / 8;
        const direction = mob.facing || 'down';
        const row = (mob.moving ? GOLEM_WALK_ROWS : GOLEM_IDLE_ROWS)[direction] ?? 0;
        const frame = mob.moving
          ? Math.floor((performance.now() / 190 + (Number(mob.id) || 0) * 0.37) % 3)
          : 1;
        const sx = Math.round(frame * frameWidth);
        const sy = Math.round(row * frameHeight);
        const sw = Math.round((frame + 1) * frameWidth) - sx;
        const sh = Math.round((row + 1) * frameHeight) - sy;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(golemSprite, sx, sy, sw, sh, x - 55, y - 48, 110, 96);
      } else {
        ctx.font = isGolem ? '48px serif' : '34px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mob.emoji, x, y);
      }

      ctx.font = 'bold 11px Arial';
      ctx.fillStyle = '#fff5d5';
      ctx.strokeStyle = '#25351f';
      ctx.lineWidth = 3;
      ctx.strokeText(mob.name, x, labelY);
      ctx.fillText(mob.name, x, labelY);

      if (mob.hp < mob.maxHp) {
        const barY = isGolem ? y + 40 : y + 22;
        const barWidth = isGolem ? 44 : 36;
        ctx.fillStyle = '#2c2925';
        ctx.fillRect(x - barWidth / 2, barY, barWidth, 5);
        ctx.fillStyle = '#d34a3b';
        ctx.fillRect(x - barWidth / 2, barY, barWidth * Math.max(0, mob.hp / mob.maxHp), 5);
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

  let playerHp = getPlayerMaxHp();
  let currentBattleMob = null;
  let currentTaskId = '';
  let currentTrainingTaskIds = [];
  let currentTrainingTaskIndex = 0;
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

  function getTaskSkillNumber(taskId) {
    const match = String(taskId || '').trim().match(/\.(\d+)$/);
    return match ? Number(match[1]) : 0;
  }

  function getPlayerTaskSkillNumbers() {
    const profile = ensurePlayerProfile();
    const skills = normalizeSkillNumbers(profile.skills);
    const activeReward = profile.activeQuest?.reward;

    // Принятый квест-навык уже открывает соответствующую категорию заданий.
    // После сдачи квеста тот же номер сохраняется в profile.skills.
    if (activeReward?.type === 'skill') {
      const activeSkillNumber = Math.floor(Number(
        activeReward.skillNumber ?? activeReward.skillId ?? activeReward.number
      ));
      if (Number.isInteger(activeSkillNumber) && activeSkillNumber > 0 && activeSkillNumber <= 99) {
        skills.push(activeSkillNumber);
      }
    }

    return normalizeSkillNumbers(skills);
  }

  function getBallomaniaContentForCurrentWorld() {
    if (currentWorldId === 'world-mxqgiw79') return BALLOMANIA_CONTENT_7;

    // Для будущего мира 8 класса используем отдельный набор,
    // когда в ID или названии загруженного мира будет указан 8 класс.
    const worldLabel = `${currentWorldId || ''} ${editorLevel?.name || ''}`;
    if (/(?:^|[^0-9])8(?:[^0-9]|$)/.test(worldLabel)) return BALLOMANIA_CONTENT_8;

    return BALLOMANIA_CONTENT;
  }

  function getAvailableTaskIds() {
    const content = getBallomaniaContentForCurrentWorld();
    const skills = getPlayerTaskSkillNumbers();
    const availableIds = Object.keys(content);

    // Только если у персонажа нет ни одного навыка и нет активного квеста-навыка,
    // действует стартовый набор заданий. Иначе строго ограничиваем выбор.
    if (!skills.length) return availableIds;
    return availableIds.filter(taskId => skills.includes(getTaskSkillNumber(taskId)));
  }

  function chooseRandomTask() {
    const available = getAvailableTaskIds();
    if (!available.length) return '';

    let choices = available.filter(id => id !== previousTaskId);
    if (!choices.length) choices = available;

    const id = choices[Math.floor(Math.random() * choices.length)];
    previousTaskId = id;
    return id;
  }

  function setNextTask() {
    if (currentBattleMob?.kind === 'trainingDummy') {
      currentTaskId = currentTrainingTaskIds[currentTrainingTaskIndex] || '';
      if (!currentTaskId) return;
      if (battleTaskImageFallback) { battleTaskImageFallback.style.display = 'none'; battleTaskImageFallback.textContent = ''; }
      if (battleTaskImage) {
        battleTaskImage.style.display = 'block';
        battleTaskImage.alt = `Разбор задания №${currentBattleMob.trainingNumber}, этап ${currentTrainingTaskIndex + 1}`;
        battleTaskImage.onload = () => { battleTaskImage.style.display = 'block'; if (battleTaskImageFallback) battleTaskImageFallback.style.display = 'none'; };
        battleTaskImage.onerror = () => { battleTaskImage.style.display = 'none'; if (battleTaskImageFallback) { battleTaskImageFallback.style.display = 'block'; battleTaskImageFallback.textContent = `Не найден файл assets/tasks/${currentBattleMob.trainingNumber}/${currentTaskId}.png`; } };
        battleTaskImage.src = `assets/tasks/${currentBattleMob.trainingNumber}/${currentTaskId}.png`;
      }
      if (battleAnswer) { battleAnswer.value = ''; battleAnswer.disabled = false; battleAnswer.focus(); }
      if (battleSubmit) battleSubmit.disabled = false;
      if (battleFeedback) battleFeedback.textContent = `Разбор задания №${currentBattleMob.trainingNumber}: этап ${currentTrainingTaskIndex + 1} из ${currentTrainingTaskIds.length}. Изучи картинку и введи ответ.`;
      return;
    }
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
            `Не удалось загрузить файл assets/tasks/7 класс/${currentTaskId}.png.`;
        }
      };

      // Берём изображение через загрузчик: кеш пуст, если предзагрузка отключена.
      battleTaskImage.src = getTaskImageElement(currentTaskId).src;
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

  function updatePlayerHud() {
    const avatar = document.getElementById('playerHudAvatar');
    const name = document.getElementById('playerHudName');
    const hpText = document.getElementById('playerHudHpText');
    const hpFill = document.getElementById('playerHudHpFill');
    const maxHp = getPlayerMaxHp();
    const currentHp = Math.max(0, Number(playerHp) || 0);
    if (avatar) avatar.textContent = player.emoji || classIcons[playerClass] || '🧙';
    if (name) name.textContent = playerNickname || 'Игрок';
    if (hpText) hpText.textContent = `${currentHp} / ${maxHp}`;
    if (hpFill) hpFill.style.width = `${Math.max(0, Math.min(100, currentHp / Math.max(1, maxHp) * 100))}%`;
  }

  function updateBattleBars() {
    updatePlayerHud();
    if (battlePlayerHp) {
      battlePlayerHp.style.width =
        `${Math.max(0, playerHp / getPlayerMaxHp()) * 100}%`;
    }

    if (battlePlayerHpText) {
      battlePlayerHpText.textContent =
        `${playerHp}/${getPlayerMaxHp()}`;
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
    if (mob.kind === 'trainingDummy') {
      const number = String(Math.max(1, Number(mob.trainingNumber) || 1));
      const stages = getTrainingDummyTaskIds(number);
      if (ensurePlayerProfile().trainingDummyWins?.[number]) { if (message) message.textContent = `Разбор задания №${number} уже завершён. Иди к волшебнику за навыком.`; return; }
      if (!ensurePlayerProfile().trainingDummyQuests?.[number]) { if (message) message.textContent = `Сначала возьми у волшебника квест на разбор задания №${number}.`; return; }
      if (!stages.length) { if (message) message.textContent = `Для манекена №${number} не добавлены ответы в TRAINING_DUMMY_CONTENT.`; return; }
      currentTrainingTaskIds = stages; currentTrainingTaskIndex = 0;
      mob.maxHp = stages.length * 100; mob.hp = mob.maxHp;
    } else { currentTrainingTaskIds = []; currentTrainingTaskIndex = 0; }
    if (mob.kind !== 'trainingDummy' && !getAvailableTaskIds().length) {
      const skills = normalizeSkillNumbers(ensurePlayerProfile().skills);
      if (message) message.textContent = skills.length
        ? `Для навыков №${skills.join(', №')} пока нет заданий. Проверь номера файлов в assets/tasks.`
        : 'Для боя пока нет доступных заданий.';
      return;
    }

    currentBattleMob = mob;

    if (playerHp <= 0) {
      playerHp = getPlayerMaxHp();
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
    currentTrainingTaskIds = [];
    currentTrainingTaskIndex = 0;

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

    // Учитываем победу для квестов. Счётчик хранится в профиле игрока.
    const profile = ensurePlayerProfile();
    if (defeatedMob.kind === 'trainingDummy') {
      if (!profile.trainingDummyWins || typeof profile.trainingDummyWins !== 'object') profile.trainingDummyWins = {};
      const trainingNumber = String(Math.max(1, Number(defeatedMob.trainingNumber) || 1));
      profile.trainingDummyWins[trainingNumber] = true;
      const questRefs = Array.isArray(profile.trainingDummyQuestRefs?.[trainingNumber]) ? profile.trainingDummyQuestRefs[trainingNumber] : [];
      for (const ref of questRefs) {
        if (!ref?.questKey || isQuestCompleted(profile, ref.questKey)) continue;
        profile.completedQuests.push({ questKey:ref.questKey, name:ref.name || ref.questKey, npcId:String(ref.npcId || ''), worldId:String(ref.npcWorldId || currentWorldId), npcName:ref.npcName || 'Волшебник', description:'Разбор задания ОГЭ завершён.', requirement:{type:'training',skillNumber:Number(trainingNumber)}, completedAt:new Date().toISOString() });
      }
      savePlayerProfile(true);
    }
    const mobKind = ['slime', 'wolf', 'boar', 'golem'].includes(defeatedMob.kind) ? defeatedMob.kind : 'slime';
    if (defeatedMob.kind !== 'trainingDummy') profile.mobKills[mobKind] = (Number(profile.mobKills[mobKind]) || 0) + 1;
    checkActiveQuestCompletionSound();

    // Если в редакторе настроена таблица добычи, используем её вероятности.
    // Старые гарантированные трофеи остаются резервным режимом для старых карт.
    let droppedNames = [];
    if (defeatedMob.kind === 'trainingDummy') { droppedNames = []; }
    else if (editorItemCatalog.length) {
      for (const item of editorItemCatalog) {
        const chance = Math.max(0, Math.min(100, Number(item.drops?.[mobKind]) || 0));
        if (chance > 0 && Math.random() * 100 < chance) {
          addInventoryItem(item.id, 1, false);
          droppedNames.push(item.name);
        }
      }
    } else {
      const legacyDrop = { slime:'slime_gel', wolf:'wolf_pelt', boar:'boar_tusk', golem:'stone_core' }[mobKind];
      addInventoryItem(legacyDrop, 1, false);
      droppedNames.push(getQuestItem(legacyDrop).name);
    }

    if (defeatedMob.kind !== 'trainingDummy') coins += 10;
    updateCoins();
    savePlayerProfile(true);
    updateBattleBars();

    battleLocked = true;

    if (battleAnswer) {
      battleAnswer.disabled = true;
    }

    if (battleSubmit) {
      battleSubmit.disabled = true;
    }

    const lootText = droppedNames.length ? ` Предметы: ${droppedNames.join(', ')}.` : ' Предметы не выпали.';
    if (battleFeedback) {
      battleFeedback.textContent = defeatedMob.kind === 'trainingDummy' ? `Разбор задания №${defeatedMob.trainingNumber} завершён! Теперь у волшебника доступен квест на соответствующий навык.` : `Победа! ${defeatedMob.name} повержен. Ты получил 10 ОГЭшек.${lootText}`;
    }

    if (message) {
      message.textContent = defeatedMob.kind === 'trainingDummy' ? `Манекен задания №${defeatedMob.trainingNumber} побеждён! Навык можно получить у волшебника.` : `Победа над противником! +10 ОГЭшек.${lootText}`;
    }

    window.setTimeout(() => {
      if (
        battleOverlay?.classList.contains('open') &&
        currentBattleMob === defeatedMob
      ) {
        closeBattle();
      }

      // Новый моб сохраняет тип и область спавна побеждённого противника.
      const replacementMob = defeatedMob.spawnArea
        ? createMob(defeatedMob.kind, defeatedMob.spawnArea)
        : createMob();
      if (replacementMob) mobs.push(replacementMob);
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

    const currentWorldTaskContent = getBallomaniaContentForCurrentWorld();
    const variants = currentBattleMob.kind === 'trainingDummy'
      ? (TRAINING_DUMMY_CONTENT[currentTaskId]?.answers || [])
      : (currentWorldTaskContent[currentTaskId]?.answers || []);

    const correct = variants.some(
      answer => normalizeAnswer(answer) === typed
    );

    if (correct && currentBattleMob.kind === 'trainingDummy') {
      currentTrainingTaskIndex++;
      currentBattleMob.hp = Math.max(0, currentBattleMob.maxHp * (1 - currentTrainingTaskIndex / currentTrainingTaskIds.length));
      updateBattleBars();
      if (currentTrainingTaskIndex >= currentTrainingTaskIds.length) { finishVictory(); return; }
      if (battleFeedback) battleFeedback.textContent = 'Верно! Переходим к следующему этапу разбора.';
      window.setTimeout(() => { if (!battleOverlay?.classList.contains('open') || !currentBattleMob || currentBattleMob.kind !== 'trainingDummy') return; battleLocked = false; setNextTask(); updateBattleBars(); }, 180);
      return;
    }
    if (correct) {
      currentBattleMob.hp = Math.max(
        0,
        currentBattleMob.hp - (MOB_DAMAGE + getEquipmentBonuses().attack)
      );

      updateBattleBars();

      if (currentBattleMob.hp <= 0) {
        finishVictory();
        return;
      }

      if (battleFeedback) {
        battleFeedback.textContent =
          `Верно! Противник получил ${MOB_DAMAGE + getEquipmentBonuses().attack} урона. Следующее задание...`;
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
      }, 160);

    } else {
      const damageTaken = Math.max(1, PLAYER_DAMAGE - getEquipmentBonuses().defense);
      playerHp = Math.max(0, playerHp - damageTaken);

      updateBattleBars();

      if (playerHp <= 0) {
        if (battleFeedback) {
          battleFeedback.textContent =
            `Неверно. Ты получил ${damageTaken} урона. Здоровье закончилось — бой окончен. Закрой окно, чтобы восстановить силы.`;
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
          `Неверно. Ты получил ${damageTaken} урона. Попробуй следующее задание.`;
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
      }, 160);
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
    const bounds = getCurrentAreaBounds();
    const minCameraX = bounds.left;
    const maxCameraX = Math.max(minCameraX, bounds.right - viewW);
    camera.x = Math.max(minCameraX, Math.min(maxCameraX, player.x - viewW / 2));
    camera.y = Math.max(0, Math.min(Math.max(0, WORLD_H - viewH), player.y - viewH / 2));
  }

  const areaTransitionButton = document.createElement('button');
  areaTransitionButton.type = 'button';
  areaTransitionButton.id = 'areaTransitionButton';
  areaTransitionButton.textContent = '➜';
  areaTransitionButton.hidden = true;
  areaTransitionButton.setAttribute('aria-label', 'Перейти в соседнюю область');
  areaTransitionButton.style.cssText = 'position:absolute;z-index:80;top:50%;transform:translateY(-50%);width:58px;height:76px;border:2px solid #d8bd79;border-radius:12px;background:linear-gradient(145deg,#344c3b,#17271e);color:#fff0c6;font:44px/1 Arial,sans-serif;box-shadow:0 5px 16px #0009;cursor:pointer;display:none;';
  canvas.parentElement?.appendChild(areaTransitionButton);
  let areaTransitionTarget = null;
  function hideAreaTransition(){
    areaTransitionButton.hidden=true;
    areaTransitionButton.style.display='none';
    areaTransitionTarget=null;
  }
  function showAreaTransition(side){
    areaTransitionButton.textContent=side==='right'?'➜':'⬅';
    areaTransitionButton.style.left=side==='left'?'10px':'auto';
    areaTransitionButton.style.right=side==='right'?'10px':'auto';
    areaTransitionButton.hidden=false;
    areaTransitionButton.style.display='block';
  }
  function moveToNeighbourArea(){
    if(!areaTransitionTarget) return;
    const boundary=areaTransitionTarget.boundary;
    const side=areaTransitionTarget.side;
    teleportPlayer({
      name:'Соседняя территория',
      x:side==='right'?Math.min(WORLD_W-player.radius-1,boundary+72):Math.max(player.radius+1,boundary-72),
      y:player.y
    });
    hideAreaTransition();
  }
  areaTransitionButton.addEventListener('click',moveToNeighbourArea);
  canvas.addEventListener('pointermove',event=>{
    if(!regionBoundaries.length||battleOverlay?.classList.contains('open')||nicknameOverlay?.classList.contains('open')){
      hideAreaTransition();
      return;
    }
    const point=canvasPoint(event);
    const bounds=getCurrentAreaBounds();
    const candidates=[];
    if(bounds.left>0) candidates.push({boundary:bounds.left,side:'left'});
    if(bounds.right<WORLD_W) candidates.push({boundary:bounds.right,side:'right'});
    const nearest=candidates.sort((a,b)=>Math.abs(player.x-a.boundary)-Math.abs(player.x-b.boundary))[0];
    if(!nearest||Math.abs(player.x-nearest.boundary)>190){
      hideAreaTransition();
      return;
    }
    const atEdge=nearest.side==='right'?point.x>=viewW-70:point.x<=70;
    if(atEdge){
      areaTransitionTarget=nearest;
      showAreaTransition(nearest.side);
    } else hideAreaTransition();
  });
  canvas.addEventListener('pointerleave',event=>{
    if(event.relatedTarget!==areaTransitionButton) hideAreaTransition();
  });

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

    ctx.fillStyle = 'rgba(35,50,30,1)';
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

  function getPlayerTitle(nickname) {
    const normalized = String(nickname || '').trim().toLocaleLowerCase('ru-RU');
    if (normalized === 'розовыйпони'.toLocaleLowerCase('ru-RU')) return 'Хулиган';
    return '';
  }

  function drawNameLabel(name, x, y, subline = '', nameColor = '#fff2cf') {
    ctx.save();

    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const width = Math.min(
      190,
      ctx.measureText(name).width + 18
    );

    ctx.fillStyle = 'rgba(24,39,28,1)';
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

    ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(String(nameColor)) ? nameColor : '#fff2cf';
    ctx.fillText(name, x, y);

    if (subline) {
      ctx.font = '11px Arial';
      ctx.fillStyle = '#f5e7c8';
      ctx.fillText(subline, x, y + 14);
    }

    ctx.restore();
  }

  function drawSpeechBubble(bubble, x, anchorY) {
    if (!bubble || !bubble.text) return;
    if (Date.now() > Number(bubble.expiresAt || 0)) return;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.font = '12px Arial';
    const maxTextWidth = 190;
    const words = String(bubble.text).replace(/\s+/g, ' ').trim().split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width > maxTextWidth && line) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    if (lines.length > 3) {
      lines.length = 3;
      let last = lines[2];
      while (last.length > 3 && ctx.measureText(last + '…').width > maxTextWidth) last = last.slice(0, -1);
      lines[2] = last + '…';
    }
    const textWidth = Math.max(0, ...lines.map(item => ctx.measureText(item).width));
    const boxWidth = Math.max(76, Math.min(210, textWidth + 18));
    const boxHeight = lines.length * 15 + 12;
    const boxX = Math.max(5, Math.min(viewW - boxWidth - 5, x - boxWidth / 2));
    const boxY = anchorY - boxHeight - 11;
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#f3ead3';
    ctx.strokeStyle = '#8c7048';
    ctx.lineWidth = 1.5;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 7);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
      ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);
    }
    ctx.beginPath();
    ctx.moveTo(x - 5, boxY + boxHeight - 1);
    ctx.lineTo(x, boxY + boxHeight + 7);
    ctx.lineTo(x + 5, boxY + boxHeight - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b261d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((item,index)=>ctx.fillText(item,x,boxY+9+index*15));
    ctx.restore();
  }

  // Направленные спрайты персонажей: воин, маг-человек и дворф.
  // Дворф сохраняет собственный внешний вид независимо от выбранного класса.
  function loadDirectionalSheets(folder, prefix) {
    const sheets = { up: new Image(), down: new Image(), left: new Image(), right: new Image() };
    Object.entries(sheets).forEach(([direction, image]) => {
      image.src = `assets/${folder}/${prefix}_${direction}.png`;
    });
    return sheets;
  }

  const wizardSheets = loadDirectionalSheets('wizard_sheet', 'wizard_sheet');
  const dwarfSheets = loadDirectionalSheets('dwarf_sheet', 'dwarf_sheet');
  const knightSheets = {
    up: new Image(),
    down: new Image(),
    left: new Image(),
    right: new Image()
  };
  knightSheets.up.src = 'assets/Knight_sheet/knight_sheet_up.png';
  knightSheets.down.src = 'assets/Knight_sheet/Knight_sheet_down.png';
  knightSheets.left.src = 'assets/Knight_sheet/knight_sheet_left.png';
  knightSheets.right.src = 'assets/Knight_sheet/knight_sheet_right.png';

  const SPRITE_FRAME_SIZE = 128;
  const SPRITE_COLUMNS = 7;
  const WIZARD_FRAME_COUNT = 43; // 7x7, последние 6 ячеек не используются.
  const DWARF_FRAME_COUNT = 42;  // 7x6.
  const KNIGHT_FRAME_COUNT = 43;
  const SPRITE_FRAME_MS = 95;
  const SPRITE_DRAW_SIZE = 70; // Небольшое увеличение персонажей примерно на 9%.

  function getWizardDirection(dx, dy, fallback = 'down') {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01)) return fallback;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  function drawDirectionalSprite(sheets, frameCount, x, y, direction, moving, animationOffset = 0) {
    const image = sheets[direction] || sheets.down;
    if (!image.complete || image.naturalWidth < SPRITE_FRAME_SIZE || image.naturalHeight < SPRITE_FRAME_SIZE) return false;
    const frame = moving
      ? Math.floor((performance.now() + animationOffset) / SPRITE_FRAME_MS) % frameCount
      : 0;
    const sx = (frame % SPRITE_COLUMNS) * SPRITE_FRAME_SIZE;
    const sy = Math.floor(frame / SPRITE_COLUMNS) * SPRITE_FRAME_SIZE;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      image, sx, sy, SPRITE_FRAME_SIZE, SPRITE_FRAME_SIZE,
      x - SPRITE_DRAW_SIZE / 2, y - SPRITE_DRAW_SIZE / 2,
      SPRITE_DRAW_SIZE, SPRITE_DRAW_SIZE
    );
    return true;
  }

  function drawWizardSprite(x, y, direction, moving, animationOffset = 0) {
    return drawDirectionalSprite(wizardSheets, WIZARD_FRAME_COUNT, x, y, direction, moving, animationOffset);
  }

  function drawDwarfSprite(x, y, direction, moving, animationOffset = 0) {
    return drawDirectionalSprite(dwarfSheets, DWARF_FRAME_COUNT, x, y, direction, moving, animationOffset);
  }

  function drawKnightSprite(x, y, direction, moving, animationOffset = 0) {
    return drawDirectionalSprite(knightSheets, KNIGHT_FRAME_COUNT, x, y, direction, moving, animationOffset);
  }

  function drawPlayer() {
    const x = player.x - camera.x;
    const y = player.y - camera.y;
    const next = player.path?.[0];
    const dx = next ? next.x - player.x : 0;
    const dy = next ? next.y - player.y : 0;
    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      player.spriteFacing = getWizardDirection(dx, dy, player.spriteFacing || 'down');
    }
    const isDwarf = playerRace === 'dwarf';
    const isWizard = playerRace === 'human' && playerClass === 'mage';
    const isWarrior = playerClass === 'warrior' && !isDwarf;

    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;

    const moving = !!player.path?.length;
    const drawn = isDwarf
      ? drawDwarfSprite(x, y, player.spriteFacing || 'down', moving)
      : isWarrior
        ? drawKnightSprite(x, y, player.spriteFacing || 'down', moving)
        : isWizard && drawWizardSprite(x, y, player.spriteFacing || 'down', moving);
    if (!drawn) {
      ctx.font = '32px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(player.emoji || '🧙', x, y);
    }
    ctx.restore();

    drawNameLabel(
      playerNickname || 'Игрок',
      x,
      y - 42,
      getPlayerTitle(playerNickname),
      mailboxNicknameColor
    );
    drawSpeechBubble(localChatBubble, x, y - 45);
    if(localChatBubble && Date.now()>localChatBubble.expiresAt)localChatBubble=null;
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
      const rdx = (Number(remote.targetX) || remote.x) - remote.x;
      const rdy = (Number(remote.targetY) || remote.y) - remote.y;
      if (Math.abs(rdx) > 0.01 || Math.abs(rdy) > 0.01) {
        remote.spriteFacing = getWizardDirection(rdx, rdy, remote.spriteFacing || 'down');
      }
      const remoteIsDwarf = remote.race === 'dwarf';
      const remoteIsWizard = remote.race === 'human' && remote.class === 'mage';
      const remoteIsWarrior = remote.class === 'warrior' && !remoteIsDwarf;
      const remoteMoving = Math.hypot(rdx, rdy) > 2;
      const remoteAnimationOffset = String(remote.key || '').length * 37;
      const remoteDrawn = remoteIsDwarf
        ? drawDwarfSprite(x, y, remote.spriteFacing || 'down', remoteMoving, remoteAnimationOffset)
        : remoteIsWarrior
          ? drawKnightSprite(x, y, remote.spriteFacing || 'down', remoteMoving, remoteAnimationOffset)
          : remoteIsWizard && drawWizardSprite(
              x, y, remote.spriteFacing || 'down', remoteMoving, remoteAnimationOffset
            );
      if (!remoteDrawn) {
        ctx.font = '32px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(remote.emoji || '🧙', x, y);
      }
      ctx.restore();

      drawNameLabel(
        remote.nickname || 'Игрок',
        x,
        y - 35,
        getPlayerTitle(remote.nickname),
        remote.nicknameColor || '#fff2cf'
      );
      const remoteBubble=remoteChatBubbles.get(String(remote.accountId||''));
      if(remoteBubble){
        if(Date.now()>remoteBubble.expiresAt)remoteChatBubbles.delete(String(remote.accountId||''));
        else drawSpeechBubble(remoteBubble,x,y-38);
      }
    }
  }

  function draw() {
    if (!ctx || !viewW || !viewH) return;

    // Возвращаем базовое состояние контекста перед каждым полным кадром.
    // Это защищает все игровые спрайты от случайно оставленной прозрачности.
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.clearRect(0, 0, viewW, viewH);

    drawGround();
    drawEditorMaps();
    drawEditorClouds();
    drawDecorations();
    drawEditorObjects();
    drawQuestGuide();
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
      (portalMapSelectionMode && !!worldPanelOverlay?.classList.contains('open')) ||
      (!!portalMenuElement && portalMenuElement.style.display === 'flex')
    );
  }

  function closePortalMenu() {
    if (portalMenuElement) portalMenuElement.style.display = 'none';
    if (portalMapSelectionMode) {
      portalMapSelectionMode = false;
      portalSourcePortalId = '';
      portalSourceCollider = null;
      selectedMapPortalId = '';
      selectedMapPortalData = null;
      mapPanelContent?.classList.remove('map-portal-select-mode');
      worldPanelOverlay?.classList.remove('open');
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
          worldId: String(item?.worldId || '').trim(),
          x: Number(item?.x),
          y: Number(item?.y)
        }))
        .filter(item =>
          item.name &&
          Number.isFinite(item.x) &&
          Number.isFinite(item.y) &&
          (!item.worldId || /^[a-z0-9_-]{1,60}$/i.test(item.worldId))
        );
    }

    // Старый формат: Название|X|Y. Новый: Название|ID_мира|X|Y.
    if (typeof collider.destinations === 'string') {
      return collider.destinations
        .split(/\r?\n/)
        .map(line => {
          const parts = line.split('|');
          const hasWorldId = parts.length >= 4;
          return {
            name: String(parts[0] || '').trim(),
            worldId: hasWorldId ? String(parts[1] || '').trim() : '',
            x: Number(hasWorldId ? parts[2] : parts[1]),
            y: Number(hasWorldId ? parts[3] : parts[2])
          };
        })
        .filter(item =>
          item.name &&
          Number.isFinite(item.x) &&
          Number.isFinite(item.y) &&
          (!item.worldId || /^[a-z0-9_-]{1,60}$/i.test(item.worldId))
        );
    }
    return [];
  }

  function openPortalMenu(collider) {
    if (!collider) return;
    openPortalMapSelection(collider);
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
    const targetWorldId = String(destination.worldId || currentWorldId).trim();

    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!/^[a-z0-9_-]{1,60}$/i.test(targetWorldId)) {
      if (message) message.textContent = 'У портала указан некорректный ID мира.';
      return;
    }
    if (targetWorldId !== currentWorldId) {
      const targetUrl = new URL('world.html', window.location.href);
      targetUrl.searchParams.set('world', targetWorldId);
      targetUrl.searchParams.set('x', String(x));
      targetUrl.searchParams.set('y', String(y));
      closePortalMenu();
      // Не выгружаем страницу, пока звук телепортации не закончится.
      playGameSound('teleport').finally(() => {
        window.location.assign(targetUrl.toString());
      });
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

    playGameSound('teleport');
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

  // =========================================================
  // КВЕСТЫ НПС
  // =========================================================
  let npcQuestDialog = null;
  let currentNpcObject = null;
  let npcQuestActionMode = '';
  let npcQuestSelectedKey = '';

  function ensureNpcQuestDialog() {
    if (npcQuestDialog) return npcQuestDialog;

    const style = document.createElement('style');
    style.textContent = `
      .npc-quest-overlay{position:fixed;inset:0;z-index:14000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(12,8,4,.78);backdrop-filter:blur(3px);font-family:Georgia,'Times New Roman',serif}
      .npc-quest-overlay.open{display:flex}
      .npc-quest-card{position:relative;width:min(980px,96vw);height:min(760px,92vh);max-height:92vh;overflow:hidden;padding:0;background:url('assets/interface/questUI.png') center/100% 100% no-repeat;color:#4a321d;box-shadow:0 22px 65px #000b}
      .npc-quest-close-hit{
        position:absolute;right:4.1%;top:4%;z-index:6;
        width:clamp(34px,4vw,44px);height:clamp(34px,4vw,44px);
        display:grid;place-items:center;padding:0;
        border:2px solid #e0c18a;border-radius:50%;
        background:radial-gradient(circle at 35% 28%,#a77e4e 0%,#704a2c 58%,#3b2417 100%);
        color:#fff0d2;font:30px/1 Arial,sans-serif;font-weight:normal;
        text-shadow:0 2px 2px #241307;
        box-shadow:inset 0 1px 3px #fff5d466,0 2px 8px #241307aa;
        cursor:pointer;transition:transform .15s ease,filter .15s ease,box-shadow .15s ease;
      }
      .npc-quest-close-hit:hover{
        filter:brightness(1.2);
        transform:scale(1.07);
        box-shadow:inset 0 1px 3px #fff5d488,0 0 0 2px #e4c58b55,0 3px 10px #241307cc;
      }
      .npc-quest-close-hit:active{transform:scale(.96)}
      .npc-quest-close-hit:focus-visible{outline:2px solid #fff0c7;outline-offset:3px}
      .npc-quest-pages{position:absolute;left:6.5%;right:6.5%;top:24%;bottom:5.5%;display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:5.2%;width:auto;height:auto;min-height:0}
      .npc-quest-left,.npc-quest-right{min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden;padding:1.5% 0 0} .npc-quest-left{padding-left:22%;padding-right:4%} .npc-quest-right{padding-left:3%;padding-right:10%}
      .npc-quest-section-title{flex:0 0 auto;margin:0 0 7px;padding:0 0 5px;border-bottom:1px solid #9a784a;color:#5b3b20;font:bold clamp(16px,2vw,23px) Georgia,serif;line-height:1.1;text-align:center;text-shadow:0 1px #fff4d2}
      .npc-quest-list{display:flex;flex:1 1 auto;flex-direction:column;gap:4px;min-height:0;overflow:auto;overscroll-behavior:contain;padding:2px 5px 4px 2px}
      .npc-quest-entry{appearance:none;display:block;flex:0 0 auto;width:100%;padding:5px 2px;text-align:left;border:0;border-radius:0;background:transparent;color:#4b321d;font:normal 14px/1.25 Georgia,serif;cursor:pointer;box-shadow:none;text-shadow:0 1px #fff4d2} .npc-quest-entry:hover{background:transparent;color:#805326;text-decoration:underline;text-underline-offset:2px} .npc-quest-entry:focus-visible{outline:0;text-decoration:underline;text-underline-offset:3px}
      .npc-quest-entry.active{border:0;background:transparent;color:#6d431f;font-weight:bold;text-decoration:underline;text-decoration-color:#a17b49;text-underline-offset:3px;box-shadow:none}
      .npc-quest-entry small{display:block;margin-top:2px;color:#80603b;font:10px/1.2 Arial,sans-serif;text-decoration:none} .npc-quest-entry.active small{color:#74512d;font-weight:normal}
      .npc-quest-empty{padding:12px;color:#80603b;font:13px Arial,sans-serif;line-height:1.5}
      .npc-quest-npc{flex:none;margin:0 0 9px;color:#78532e;font:italic 12px Georgia,serif;text-align:center}
      .npc-quest-description{flex:1 1 0;min-height:64px;overflow:auto;white-space:pre-wrap;line-height:1.4;margin:0 0 7px;padding:8px 10px;border:1px solid #b49465;background:#f1dfbd99;color:#4b3824;font:clamp(12px,1.4vw,14px) Georgia,serif}
      .npc-quest-meta{flex:0 0 auto;margin:3px 0;font:12px/1.35 Arial,sans-serif;color:#5b432a}
      .npc-quest-status{flex:0 0 auto;margin-top:7px;padding:7px 9px;border:1px solid #a17b49;background:#ddc397;color:#533719;font:12px/1.35 Arial,sans-serif}
      .npc-quest-actions{display:flex;flex:0 0 auto;gap:8px;margin-top:8px}
      .npc-quest-actions button{width:100%;min-height:34px;padding:7px 12px;border:2px ridge #a17b49;background:linear-gradient(#987346,#624522);color:#fff0cf;font:bold 13px Georgia,serif;cursor:pointer;text-shadow:0 1px #39230e}
      .npc-quest-actions button:hover{filter:brightness(1.1)}
      @media(max-width:620px){.npc-quest-card{width:100vw;height:88vh}.npc-quest-close-hit{right:5%;top:4%;width:36px;height:36px;font-size:26px}.npc-quest-pages{left:5%;right:5%;top:24%;bottom:5%;gap:3%;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)}.npc-quest-left{padding:1.5% 4% 0 17%}.npc-quest-right{padding:1.5% 8% 0 2%}.npc-quest-section-title{margin-bottom:6px;padding-bottom:4px;font-size:16px}.npc-quest-list{gap:6px;padding:2px 4px 3px 2px}.npc-quest-entry{padding:5px 2px;font-size:12px}.npc-quest-entry small{margin-top:3px;font-size:10px}.npc-quest-description{min-height:58px;font-size:12px;padding:7px;line-height:1.35}.npc-quest-meta,.npc-quest-status{font-size:10px}.npc-quest-status{padding:6px 7px}.npc-quest-actions{margin-top:6px}.npc-quest-actions button{min-height:30px;padding:6px;font-size:11px}}
    `;
    document.head.appendChild(style);

    const overlay = document.createElement('div');
    overlay.className = 'npc-quest-overlay';
    overlay.id = 'npcQuestDialog';

    const card = document.createElement('div');
    card.className = 'npc-quest-card';

    const closeHit = document.createElement('button');
    closeHit.className = 'npc-quest-close-hit';
    closeHit.type = 'button';
    closeHit.setAttribute('aria-label', 'Закрыть книгу');
    closeHit.title = 'Закрыть';
    closeHit.textContent = '×';
    closeHit.addEventListener('click', () => overlay.classList.remove('open'));

    const pages = document.createElement('div');
    pages.className = 'npc-quest-pages';
    const left = document.createElement('section');
    left.className = 'npc-quest-left';
    const listTitle = document.createElement('h3');
    listTitle.className = 'npc-quest-section-title';
    listTitle.textContent = 'Задания';
    const questList = document.createElement('div');
    questList.className = 'npc-quest-list';
    left.append(listTitle, questList);

    const right = document.createElement('section');
    right.className = 'npc-quest-right';
    const title = document.createElement('h2');
    title.className = 'npc-quest-section-title';
    title.textContent = 'Выбери задание';
    const npcName = document.createElement('p');
    npcName.className = 'npc-quest-npc';
    const description = document.createElement('div');
    description.className = 'npc-quest-description';
    const requirement = document.createElement('div');
    requirement.className = 'npc-quest-meta';
    const reward = document.createElement('div');
    reward.className = 'npc-quest-meta';
    const status = document.createElement('div');
    status.className = 'npc-quest-status';
    const actions = document.createElement('div');
    actions.className = 'npc-quest-actions';
    const action = document.createElement('button');
    action.type = 'button';
    action.addEventListener('click', () => {
      if (!currentNpcObject) return;
      const selectedQuest = getNpcQuests(currentNpcObject).find(quest =>
        normalizeQuestKey(quest.name) === npcQuestSelectedKey
      );
      if (!selectedQuest) return;
      if (npcQuestActionMode === 'accept') acceptNpcQuest(currentNpcObject, selectedQuest);
      else if (npcQuestActionMode === 'turnin') turnInNpcQuest(currentNpcObject, selectedQuest);
    });
    actions.append(action);
    right.append(title, npcName, description, requirement, reward, status, actions);
    pages.append(left, right);
    card.append(closeHit, pages);
    overlay.appendChild(card);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) overlay.classList.remove('open');
    });
    document.body.appendChild(overlay);

    npcQuestDialog = { overlay, title, npcName, description, requirement, reward, status, action, questList };
    return npcQuestDialog;
  }
  function isNpcQuestDialogOpen() {
    return !!npcQuestDialog?.overlay.classList.contains('open');
  }

  function questRequirementText(quest) {
    const req = quest?.requirement || {};
    const count = Math.max(1, Number(req.count) || 1);
    if (req.type === 'training') return `Условие: пройти разбор задания №${Math.max(1, Number(req.skillNumber ?? req.number) || 1)} у учебного манекена`;
    if (req.type === 'item') {
      const item = getQuestItem(req.itemId);
      return `Условие: принести ${count} шт. предмета «${item.name}» ${item.icon}`;
    }
    const mobName = req.mobType === 'slime' ? 'слаймов' : req.mobType === 'boar' ? 'кабанов' : 'любых мобов';
    return `Условие: победить ${count} ${mobName}`;
  }

  function questRewardText(quest) {
    const reward = quest?.reward || {};
    if (reward.type === 'item') {
      const item = getQuestItem(reward.itemId);
      return `Награда: ${Math.max(1, Number(reward.count) || 1)} шт. «${item.name}» ${item.icon}`;
    }
    if (reward.type === 'skill') {
      const skillNumber = Math.max(1, Math.floor(Number(reward.skillNumber ?? reward.skillId ?? reward.number) || 1));
      return `Награда: навык №${skillNumber} ✦`;
    }
    return `Награда: ${Math.max(1, Number(reward.coins) || 1)} ОГЭшек 🪙`;
  }

  // Торин может выдавать навыки без предварительного разбора у манекена.
  // Имя/идентификатор NPC в данных редактора может храниться в разных полях.
  function isTorinNpc(npc) {
    if (!npc || typeof npc !== 'object') return false;
    const identity = [
      npc.id, npc.name, npc.displayName, npc.title, npc.npcName,
      npc.type, npc.role, npc.key
    ].map(value => String(value ?? '').trim().toLocaleLowerCase('ru-RU'));
    return identity.some(value =>
      value === 'npc_66' || value.includes('торин') || value.includes('torin')
    );
  }

  function renderNpcQuestDialog(npc, requestedQuestKey = '') {
    const dialog = ensureNpcQuestDialog();
    const quests = getNpcQuests(npc);
    const profile = ensurePlayerProfile();
    const active = profile.activeQuest;
    const availableKeys = new Set(quests.map(quest => normalizeQuestKey(quest.name)));

    let selectedKey = String(requestedQuestKey || '');
    if (!availableKeys.has(selectedKey)) {
      if (active?.questKey && availableKeys.has(active.questKey)) {
        selectedKey = active.questKey;
      } else if (availableKeys.has(npcQuestSelectedKey)) {
        selectedKey = npcQuestSelectedKey;
      } else {
        const firstUncompleted = quests.find(quest =>
          !isQuestCompleted(profile, normalizeQuestKey(quest.name))
        );
        selectedKey = normalizeQuestKey((firstUncompleted || quests[0])?.name || '');
      }
    }
    npcQuestSelectedKey = selectedKey;

    dialog.questList.replaceChildren();
    if (!quests.length) {
      const empty = document.createElement('div');
      empty.className = 'npc-quest-empty';
      empty.textContent = 'У этого персонажа пока нет заданий. Добавь квесты в редакторе мира.';
      dialog.questList.appendChild(empty);
    } else {
      quests.forEach((quest, index) => {
        const questKey = normalizeQuestKey(quest.name);
        const completed = isQuestCompleted(profile, questKey);
        const isTrainingQuest = quest.requirement?.type === 'training';
        const trainingNumber = String(Math.max(1, Number(quest.requirement?.skillNumber ?? quest.requirement?.number) || 1));
        const isActive = isTrainingQuest ? !!profile.trainingDummyQuests?.[trainingNumber] : active?.questKey === questKey;
        const entry = document.createElement('button');
        entry.type = 'button';
        entry.className = 'npc-quest-entry';
        if (questKey === selectedKey) entry.classList.add('active');
        const entryName = document.createElement('span');
        entryName.textContent = quest.name || `Задание ${index + 1}`;
        const entryState = document.createElement('small');
        entryState.textContent = completed
          ? 'Выполнено'
          : isActive
            ? 'В процессе'
            : (!isTrainingQuest && active)
              ? 'Сначала заверши активный квест'
              : 'Доступно';
        entry.append(entryName, entryState);
        entry.addEventListener('click', () => renderNpcQuestDialog(npc, questKey));
        dialog.questList.appendChild(entry);
      });
    }

    const quest = quests.find(item => normalizeQuestKey(item.name) === selectedKey) || null;
    const questName = String(quest?.name || '').trim();
    const questKey = normalizeQuestKey(questName);
    const completed = !!quest && isQuestCompleted(profile, questKey);
    const prerequisiteCompleted = !!quest && isQuestPrerequisiteCompleted(profile, quest.prerequisite);

    dialog.title.textContent = questName || (quests.length ? 'Выбери задание' : 'Задания отсутствуют');
    dialog.npcName.textContent = `Персонаж: ${String(npc.name || 'НПС')}`;
    dialog.description.textContent = quest
      ? (quest.description || 'Описание задания не указано.')
      : 'Этот персонаж пока не подготовил ни одного поручения.';
    dialog.requirement.textContent = quest ? questRequirementText(quest) : '';
    dialog.reward.textContent = quest ? questRewardText(quest) : '';
    dialog.action.hidden = true;
    dialog.action.textContent = '';
    npcQuestActionMode = '';

    if (!quest) {
      dialog.status.textContent = 'Открой редактор мира и добавь этому НПС хотя бы один квест.';
    } else if (completed) {
      dialog.status.textContent = 'Ты уже выполнил это задание. Этот квест повторно получить нельзя.';
    } else if (quest.prerequisite?.questKey && !prerequisiteCompleted) {
      dialog.status.textContent = `Это задание закрыто. Сначала выполни «${quest.prerequisite.questName || quest.prerequisite.questKey}» у персонажа «${quest.prerequisite.npcName || 'НПС'}».`;
    } else if (quest.reward?.type === 'skill' && !isTorinNpc(npc) && !profile.trainingDummyWins?.[String(Math.max(1, Number(quest.reward.skillNumber ?? quest.reward.skillId ?? quest.reward.number) || 1))]) {
      const number = Math.max(1, Number(quest.reward.skillNumber ?? quest.reward.skillId ?? quest.reward.number) || 1);
      dialog.status.textContent = `Это задание пока закрыто. Сначала пройди разбор задания №${number} у учебного манекена.`;
    } else if (quest.requirement?.type === 'training') {
      const number = String(Math.max(1, Number(quest.requirement.skillNumber ?? quest.requirement.number) || 1));
      const accepted = !!profile.trainingDummyQuests?.[number];
      const progress = getQuestRequirementProgress(quest);
      if (progress.complete) dialog.status.textContent = `Разбор задания №${number} завершён. Теперь можно получить навык у волшебника.`;
      else if (accepted) dialog.status.textContent = `Квест принят. Найди учебный манекен для задания №${number} и пройди все этапы разбора.`;
      else { dialog.status.textContent = 'Прими задание, чтобы открыть соответствующий учебный манекен.'; dialog.action.hidden = false; dialog.action.textContent = 'Взять квест'; npcQuestActionMode = 'accept'; }
    } else if (active) {
      if (active.questKey === questKey) {
        const progress = getQuestRequirementProgress(active);
        dialog.status.textContent = progress.complete
          ? `Условие выполнено: ${progress.current} / ${progress.required}. Можно сдать задание.`
          : `Текущий прогресс: ${progress.current} / ${progress.required}. Нужно: ${progress.required} — ${progress.label}.`;
        if (progress.complete) {
          dialog.action.hidden = false;
          dialog.action.textContent = 'Сдать квест';
          npcQuestActionMode = 'turnin';
        }
      } else {
        dialog.status.textContent = `Сначала заверши активный квест «${active.name || 'Без названия'}», затем сможешь взять новый.`;
      }
    } else {
      dialog.status.textContent = 'Ты ещё не взял это задание. Прими поручение, чтобы начать выполнять условие.';
      dialog.action.hidden = false;
      dialog.action.textContent = 'Взять квест';
      npcQuestActionMode = 'accept';
    }

    dialog.overlay.classList.add('open');
  }
  function openNpcQuest(npc) {
    currentNpcObject = npc;
    npcQuestSelectedKey = '';
    renderNpcQuestDialog(npc);
  }
  let npcShopOverlay = null;

  function openNpcShop(npc) {
    if (!npc?.shop?.enabled) return;
    npcShopOverlay?.remove();
    if (!document.getElementById('ballomaniaNpcShopStyles')) {
      const style=document.createElement('style');
      style.id='ballomaniaNpcShopStyles';
      style.textContent=`
        .npc-shop-overlay{position:fixed;inset:0;z-index:14500;display:flex;align-items:center;justify-content:center;padding:12px;background:#050604d9;font-family:Georgia,'Times New Roman',serif;color:#e7dfc9}
        .npc-shop-card{width:min(780px,97vw);height:min(820px,94vh);min-height:520px;display:flex;flex-direction:column;overflow:hidden;position:relative;padding:12px;border:3px ridge #8d7951;outline:1px solid #c0a878;background:linear-gradient(145deg,#302c23,#171813 40%,#25231c);box-shadow:0 18px 65px #000e,inset 0 0 28px #000b}
        .npc-shop-card:before{content:'';position:absolute;inset:5px;border:1px solid #786947;pointer-events:none}
        .npc-shop-head{height:38px;display:flex;align-items:center;justify-content:center;position:relative;flex:none;border-bottom:1px solid #786947;color:#e7d7b5;text-shadow:0 2px 3px #000}
        .npc-shop-head h2{font-size:19px;font-weight:normal;margin:0}
        .npc-shop-close{position:absolute;right:4px;top:0;width:34px;height:32px;border:1px solid #8a7650;background:linear-gradient(#514938,#211f19);color:#e5d6b6;font-size:22px;cursor:pointer}
        .npc-shop-balance{padding:8px 7px 5px;text-align:right;color:#f2d88d;font:13px Arial,sans-serif;flex:none}
        .npc-shop-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;flex:none;margin:2px 4px 7px}
        .npc-shop-tab{height:39px;border:2px ridge #81775e;background:linear-gradient(#625b4c,#292820 55%,#171813);color:#e3dac7;font:16px Georgia,serif;cursor:pointer;text-shadow:0 1px 2px #000}
        .npc-shop-tab.active{background:linear-gradient(#827456,#4a4435 55%,#29251c);border-color:#c3aa77;color:#fff0c5;box-shadow:inset 0 0 12px #c4a66b55}
        .npc-shop-content{display:flex;flex-direction:column;flex:1;min-height:0;padding:0 5px}
        .npc-shop-caption{padding:5px 2px;color:#d8c69e;font:13px Arial,sans-serif;border-bottom:1px solid #5b5544;flex:none}
        .npc-shop-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-auto-rows:68px;gap:3px;overflow:auto;padding:6px 4px;align-content:start;flex:1;min-height:0;background:#090b09a8;border:1px solid #4e4b3d}
        .npc-shop-slot{position:relative;min-width:0;border:1px solid #4c4b41;background:linear-gradient(135deg,#25231e,#11120f);padding:3px;color:#e9e1cf;cursor:pointer;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
        .npc-shop-slot:hover,.npc-shop-slot.selected{border-color:#d2b36f;background:linear-gradient(135deg,#49402d,#242016)}
        .npc-shop-slot:disabled{opacity:.4;cursor:not-allowed}
        .npc-shop-icon{width:36px;height:36px;object-fit:contain;image-rendering:pixelated;font:25px Arial,sans-serif}
        .npc-shop-slot-name{font:10px Arial,sans-serif;line-height:1.1;max-height:22px;overflow:hidden;overflow-wrap:anywhere}
        .npc-shop-slot-price{font:10px Arial,sans-serif;color:#f1d78d}
        .npc-shop-bottom{flex:none;margin-top:7px;border-top:1px solid #74694f;padding-top:6px}
        .npc-shop-bottom-title{font:13px Arial,sans-serif;color:#d8c69e;margin:0 0 5px}
        .npc-shop-cart{height:112px;overflow:auto;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:3px;padding:3px;background:#080a08a8;border:1px solid #4e4b3d}
        .npc-shop-cart-item{position:relative;min-width:0;border:1px solid #665b43;background:#242219;padding:3px;text-align:center;font:10px Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
        .npc-shop-cart-item img{width:27px;height:27px;object-fit:contain}
        .npc-shop-cart-item button{position:absolute;right:1px;top:0;border:0;background:#3b211b;color:#fff;padding:0 4px;cursor:pointer}
        .npc-shop-cart-item input{width:42px;padding:2px;font-size:10px;text-align:center}
        .npc-shop-total{display:flex;justify-content:space-between;align-items:center;padding:7px 2px;color:#f1d78d;font:14px Arial,sans-serif}
        .npc-shop-actions{display:flex;gap:8px;justify-content:flex-end}
        .npc-shop-action{min-width:140px;padding:9px 16px;border:2px ridge #9a875c;background:linear-gradient(#6b6048,#29251d);color:#f2e5c9;font:15px Georgia,serif;cursor:pointer}
        .npc-shop-action.primary{background:linear-gradient(#8a7549,#40331d);color:#fff0c5}
        .npc-shop-action:disabled{opacity:.4;cursor:not-allowed}
        .npc-shop-empty{grid-column:1/-1;display:flex;align-items:center;justify-content:center;color:#b9ae91;font:13px Arial,sans-serif;text-align:center;padding:18px}
        @media(max-width:560px){.npc-shop-card{height:94vh;min-height:0;padding:8px}.npc-shop-grid,.npc-shop-cart{grid-template-columns:repeat(5,minmax(0,1fr))}.npc-shop-grid{grid-auto-rows:64px}.npc-shop-action{min-width:0;flex:1}.npc-shop-tab{font-size:13px}}
      `;
      document.head.appendChild(style);
    }

    const profile=ensurePlayerProfile();
    if(!profile.shopBuyback || typeof profile.shopBuyback!=='object') profile.shopBuyback={};
    const merchantKey=String(npc.id||npc.name||'merchant');
    if(!Array.isArray(profile.shopBuyback[merchantKey])) profile.shopBuyback[merchantKey]=[];
    const overlay=document.createElement('div');overlay.className='npc-shop-overlay';
    const card=document.createElement('div');card.className='npc-shop-card';
    const head=document.createElement('div');head.className='npc-shop-head';
    const title=document.createElement('h2');title.textContent=String(npc.shop.title||npc.name||'Магазин');
    const close=document.createElement('button');close.className='npc-shop-close';close.type='button';close.textContent='×';
    close.addEventListener('click',()=>overlay.remove());head.append(title,close);
    const balance=document.createElement('div');balance.className='npc-shop-balance';
    const tabs=document.createElement('div');tabs.className='npc-shop-tabs';
    const content=document.createElement('div');content.className='npc-shop-content';
    const bottom=document.createElement('div');bottom.className='npc-shop-bottom';
    card.append(head,balance,tabs,content,bottom);overlay.appendChild(card);
    overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove();});
    document.body.appendChild(overlay);npcShopOverlay=overlay;

    const configured=Array.isArray(npc.shop.items)?npc.shop.items:[];
    const available=configured.map(entry=>{
      const config=typeof entry==='string'?{itemId:entry}:entry;
      const item=getQuestItem(config.itemId||config.id);
      return {...item,price:Math.max(1,Math.floor(Number(config.price)||Number(item.price)||10))};
    }).filter(item=>item.id);
    const cart=new Map();
    const sellCart=new Map();
    let activeTab='buy';
    const tabDefs=[['buy','Купить'],['sell','Продать'],['back','Повторить']];
    const tabButtons={};
    for(const [key,label] of tabDefs){
      const button=document.createElement('button');button.type='button';button.className='npc-shop-tab';button.textContent=label;
      button.addEventListener('click',()=>{activeTab=key;render();});
      tabs.appendChild(button);tabButtons[key]=button;
    }

    function inventoryEntries(){
      const inventory = Array.isArray(ensurePlayerProfile().inventory)
        ? ensurePlayerProfile().inventory
        : [];
      const grouped = new Map();
      for (const entry of inventory) {
        if (entry == null) continue;
        const id = typeof entry === 'string'
          ? entry
          : String(entry.itemId || entry.id || entry.item_id || '');
        if (!id) continue;
        const info = getQuestItem(id);
        const quantity = typeof entry === 'string'
          ? 1
          : Math.max(1, Number(entry.quantity ?? entry.count ?? 1) || 1);
        const existing = grouped.get(id);
        if (existing) {
          existing.quantity += quantity;
          continue;
        }
        // Экипировка хранится отдельно от массива inventory, поэтому
        // предметы из сумки доступны для продажи даже при наличии такого
        // же экземпляра в одном из слотов экипировки.
        grouped.set(id, {
          ...info,
          ...(typeof entry === 'object' ? entry : {}),
          id,
          itemId: id,
          quantity,
          equipped: false
        });
      }
      return [...grouped.values()];
    }
    function iconNode(item,size=36){
      if(item.image){
        const img=document.createElement('img');img.className='npc-shop-icon';img.src=item.image;img.alt=item.name||'';img.style.width=size+'px';img.style.height=size+'px';return img;
      }
      const span=document.createElement('span');span.className='npc-shop-icon';span.textContent=item.icon||'📦';return span;
    }
    function emptyGrid(message){
      const empty=document.createElement('div');empty.className='npc-shop-empty';empty.textContent=message;grid.appendChild(empty);
    }
    const caption=document.createElement('div');caption.className='npc-shop-caption';
    const grid=document.createElement('div');grid.className='npc-shop-grid';
    const cartTitle=document.createElement('div');cartTitle.className='npc-shop-bottom-title';
    const cartGrid=document.createElement('div');cartGrid.className='npc-shop-cart';
    const total=document.createElement('div');total.className='npc-shop-total';
    const totalLabel=document.createElement('span');
    const totalValue=document.createElement('strong');
    total.append(totalLabel,totalValue);
    const actions=document.createElement('div');actions.className='npc-shop-actions';
    const confirmButton=document.createElement('button');confirmButton.type='button';confirmButton.className='npc-shop-action primary';
    const cancelButton=document.createElement('button');cancelButton.type='button';cancelButton.className='npc-shop-action';cancelButton.textContent='Отменить';
    actions.append(confirmButton,cancelButton);
    content.append(caption,grid);bottom.append(cartTitle,cartGrid,total,actions);

    function render(){
      balance.textContent='Баланс: '+Math.max(0,Number(coins)||0).toLocaleString('ru-RU')+' ОГЭшек  🪙';
      Object.entries(tabButtons).forEach(([key,button])=>button.classList.toggle('active',key===activeTab));
      grid.replaceChildren();cartGrid.replaceChildren();actions.hidden=false;
      if(activeTab==='buy'){
        caption.textContent='Выбери товары продавца. Нажатие на предмет добавляет его в список покупки.';
        cartTitle.textContent='Покупка';
        const list=available;
        if(!list.length)emptyGrid('У этого торговца пока нет товаров. Добавь ассортимент в world-edit.');
        list.forEach(item=>{
          const button=document.createElement('button');button.type='button';button.className='npc-shop-slot';
          button.append(iconNode(item),Object.assign(document.createElement('span'),{className:'npc-shop-slot-name',textContent:item.name}));
          button.append(Object.assign(document.createElement('span'),{className:'npc-shop-slot-price',textContent:item.price.toLocaleString('ru-RU')+' 🪙'}));
          button.addEventListener('click',()=>{const current=cart.get(item.id)||{item,quantity:0};current.quantity++;cart.set(item.id,current);render();});
          grid.appendChild(button);
        });
        renderCart(cart,'buy');
        const sum=[...cart.values()].reduce((n,x)=>n+x.item.price*x.quantity,0);
        totalLabel.textContent='Цена покупки';totalValue.textContent=sum.toLocaleString('ru-RU')+' ОГЭшек';
        confirmButton.textContent='Купить';confirmButton.disabled=!cart.size||sum>coins;
        confirmButton.title=sum>coins?'Недостаточно ОГЭшек':'';
        cancelButton.disabled=!cart.size;
        confirmButton.onclick=()=>{
          const amount=[...cart.values()].reduce((n,x)=>n+x.item.price*x.quantity,0);
          if(!cart.size||amount>coins)return;
          coins-=amount;
          for(const {item,quantity} of cart.values())addInventoryItem(item.id,quantity,false);
          cart.clear();savePlayerProfile(true);updateCoins();renderInventory();render();
        };
        cancelButton.onclick=()=>{cart.clear();render();};
      }else if(activeTab==='sell'){
        caption.textContent='Выбери предметы из инвентаря. Экипированные предметы продавать нельзя.';
        cartTitle.textContent='Продажа';
        const inventory=inventoryEntries().filter(item=>!item.equipped);
        if(!inventory.length)emptyGrid('Нет предметов, доступных для продажи.');
        inventory.forEach(item=>{
          const unitPrice=Math.max(1,Math.floor((Number(item.price)||10)/2));
          const button=document.createElement('button');button.type='button';button.className='npc-shop-slot';
          button.append(iconNode(item),Object.assign(document.createElement('span'),{className:'npc-shop-slot-name',textContent:item.name||item.id}));
          button.append(Object.assign(document.createElement('span'),{className:'npc-shop-slot-price',textContent:'Продажа '+unitPrice+' 🪙'}));
          const selected=sellCart.get(item.id)||0;
          if(selected)button.classList.add('selected');
          button.addEventListener('click',()=>{const next=(sellCart.get(item.id)||0)+1;if(next>item.quantity)return;sellCart.set(item.id,next);render();});
          grid.appendChild(button);
        });
        renderCart(sellCart,'sell');
        const sum=[...sellCart.entries()].reduce((n,[id,q])=>{
          const item=inventory.find(entry=>entry.id===id)||getQuestItem(id);
          return n+Math.max(1,Math.floor((Number(item.price)||10)/2))*q;
        },0);
        totalLabel.textContent='Выручка';totalValue.textContent=sum.toLocaleString('ru-RU')+' ОГЭшек';
        confirmButton.textContent='Продать';confirmButton.disabled=!sellCart.size;
        cancelButton.disabled=!sellCart.size;
        confirmButton.onclick=()=>{
          const inv=inventoryEntries();
          for(const [id,q] of sellCart){const item=inv.find(x=>x.id===id);if(!item||item.equipped||item.quantity<q)return;}
          for(const [id,q] of sellCart){
            const item=inv.find(x=>x.id===id);
            const unitPrice=Math.max(1,Math.floor((Number(item.price)||10)/2));
            if(!removeInventoryItem(id,q))return;
            coins+=unitPrice*q;
            profile.shopBuyback[merchantKey].unshift({
              itemId:id,name:item.name,icon:item.icon||'',image:item.image||'',
              slot:item.slot||'',attack:Number(item.attack)||0,defense:Number(item.defense)||0,hp:Number(item.hp)||0,
              description:item.description||'',quantity:q,buybackPrice:unitPrice*q,soldAt:new Date().toISOString()
            });
          }
          profile.shopBuyback[merchantKey]=profile.shopBuyback[merchantKey].slice(0,40);
          sellCart.clear();savePlayerProfile(true);updateCoins();renderInventory();render();
        };
        cancelButton.onclick=()=>{sellCart.clear();render();};
      }else{
        caption.textContent='Недавно проданные этому торговцу предметы. Их можно выкупить обратно.';
        cartTitle.textContent='Повторная покупка';
        const history=profile.shopBuyback[merchantKey]||[];
        if(!history.length)emptyGrid('Здесь появятся предметы, которые ты продашь этому торговцу.');
        history.forEach((entry,index)=>{
          const item={...getQuestItem(entry.itemId),...entry};
          const button=document.createElement('button');button.type='button';button.className='npc-shop-slot';
          button.append(iconNode(item),Object.assign(document.createElement('span'),{className:'npc-shop-slot-name',textContent:(item.name||item.itemId)+' ×'+entry.quantity}));
          button.append(Object.assign(document.createElement('span'),{className:'npc-shop-slot-price',textContent:Number(entry.buybackPrice||0).toLocaleString('ru-RU')+' 🪙'}));
          button.disabled=coins<Number(entry.buybackPrice||0);
          button.addEventListener('click',()=>{
            const price=Math.max(0,Number(entry.buybackPrice)||0);
            if(coins<price)return;
            coins-=price;addInventoryItem(entry.itemId,entry.quantity||1,false);
            profile.shopBuyback[merchantKey].splice(index,1);
            savePlayerProfile(true);updateCoins();renderInventory();render();
          });
          grid.appendChild(button);
        });
        cartTitle.textContent='Повторная покупка';
        cartTitle.textContent='Выбери проданный предмет, чтобы вернуть его в инвентарь.';
        cartGrid.hidden=true;total.hidden=true;actions.hidden=true;
      }
      if(activeTab!=='back'){cartGrid.hidden=false;total.hidden=false;}
    }
    function renderCart(source,mode){
      if(!source.size){const empty=document.createElement('div');empty.className='npc-shop-empty';empty.textContent='Список пуст';cartGrid.appendChild(empty);return;}
      for(const [id,value] of source){
        const item=mode==='buy'
          ? value.item
          : (inventoryEntries().find(entry=>entry.id===id)||getQuestItem(id));
        const quantity=mode==='buy'?value.quantity:value;
        const box=document.createElement('div');box.className='npc-shop-cart-item';
        box.append(iconNode(item,27));
        const name=document.createElement('span');name.textContent=item.name||id;box.appendChild(name);
        const count=document.createElement('input');count.type='number';count.min='1';count.max='999';count.value=String(quantity);count.setAttribute('aria-label','Количество');
        count.addEventListener('change',()=>{
          const next=Math.max(1,Math.min(999,Math.floor(Number(count.value)||1)));
          if(mode==='sell'){
            const owned=inventoryEntries().find(x=>x.id===id)?.quantity||0;
            if(next>owned){count.value=String(owned);return;}
            source.set(id,next);
          }else{value.quantity=next;source.set(id,value);}
          render();
        });
        box.appendChild(count);
        const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.title='Убрать из списка';
        remove.addEventListener('click',()=>{source.delete(id);render();});
        box.appendChild(remove);cartGrid.appendChild(box);
      }
    }
    render();
  }

  function acceptNpcQuest(npc, selectedQuest = null) {
    const quest = selectedQuest || getNpcQuests(npc).find(item => normalizeQuestKey(item.name) === npcQuestSelectedKey) || {};
    const name = String(quest.name || '').trim();
    const questKey = normalizeQuestKey(name);
    const profile = ensurePlayerProfile();
    if (!name) {
      if (npcQuestDialog) npcQuestDialog.status.textContent = 'В редакторе нужно указать название квеста.';
      return;
    }
    if (isQuestCompleted(profile, questKey)) {
      renderNpcQuestDialog(npc);
      return;
    }
    if (!isQuestPrerequisiteCompleted(profile, quest.prerequisite)) {
      if (npcQuestDialog) npcQuestDialog.status.textContent = `Сначала выполни квест «${quest.prerequisite?.questName || 'предварительное задание'}» у персонажа «${quest.prerequisite?.npcName || 'НПС'}».`;
      renderNpcQuestDialog(npc, questKey);
      return;
    }
    if (quest.requirement?.type === 'training') {
      const number = String(Math.max(1, Number(quest.requirement.skillNumber ?? quest.requirement.number) || 1));
      if (!profile.trainingDummyQuests || typeof profile.trainingDummyQuests !== 'object') profile.trainingDummyQuests = {};
      profile.trainingDummyQuests[number] = true;
      if (!profile.trainingDummyQuestRefs || typeof profile.trainingDummyQuestRefs !== 'object') profile.trainingDummyQuestRefs = {};
      if (!Array.isArray(profile.trainingDummyQuestRefs[number])) profile.trainingDummyQuestRefs[number] = [];
      if (!profile.trainingDummyQuestRefs[number].some(ref => ref.questKey === questKey)) profile.trainingDummyQuestRefs[number].push({questKey,name,npcId:String(npc.id || ''),npcWorldId:currentWorldId,npcName:String(npc.name || 'Волшебник')});
      savePlayerProfile(true); refreshQuestJournalIfOpen();
      if (message) message.textContent = `Открыт учебный манекен для задания №${number}.`;
      renderNpcQuestDialog(npc, questKey);
      return;
    }
    if (profile.activeQuest) {
      renderNpcQuestDialog(npc);
      return;
    }
    profile.activeQuest = {
      questKey,
      name,
      npcId: String(npc.id || ''),
      npcName: String(npc.name || 'НПС'),
      npcWorldId: currentWorldId,
      npcX: (Number(npc.x) || 0) + Math.max(1, Number(npc.width) || 1) / 2,
      npcY: (Number(npc.y) || 0) + Math.max(1, Number(npc.height) || 1) * 0.82,
      description: String(quest.description || ''),
      requirement: JSON.parse(JSON.stringify(quest.requirement || { type: 'kill', mobType: 'any', count: 1 })),
      reward: JSON.parse(JSON.stringify(quest.reward || { type: 'coins', coins: 10 })),
      killBaseline: getMobKillSnapshot(),
      acceptedAt: new Date().toISOString()
    };
    savePlayerProfile(true);
    checkActiveQuestCompletionSound();
    refreshQuestJournalIfOpen();
    if (message) message.textContent = `Взят квест: ${name}.`;
    renderNpcQuestDialog(npc, questKey);
    if (npcQuestDialog) npcQuestDialog.status.textContent = `Квест «${name}» принят. ${questRequirementText(profile.activeQuest)}.`;
  }

  function turnInNpcQuest(npc, selectedQuest = null) {
    const profile = ensurePlayerProfile();
    const active = profile.activeQuest;
    const quest = selectedQuest || getNpcQuests(npc).find(item => normalizeQuestKey(item.name) === npcQuestSelectedKey) || {};
    const questKey = normalizeQuestKey(quest.name);
    if (!active || active.questKey !== questKey) {
      renderNpcQuestDialog(npc);
      return;
    }
    const progress = getQuestRequirementProgress(active);
    if (!progress.complete) {
      renderNpcQuestDialog(npc);
      return;
    }
    const requirement = active.requirement || {};
    if (requirement.type === 'item') {
      const needed = Math.max(1, Number(requirement.count) || 1);
      if (!removeInventoryItem(requirement.itemId, needed)) {
        if (npcQuestDialog) npcQuestDialog.status.textContent = 'Предметов уже недостаточно для сдачи квеста.';
        savePlayerProfile(true);
        return;
      }
    }

    const reward = active.reward || {};
    if (reward.type === 'skill') {
      const requiredTrainingNumber = String(Math.max(1, Number(reward.skillNumber ?? reward.skillId ?? reward.number) || 1));
      if (!isTorinNpc(npc) && !profile.trainingDummyWins?.[requiredTrainingNumber]) {
        if (npcQuestDialog) npcQuestDialog.status.textContent = `Сначала пройди разбор задания №${requiredTrainingNumber} у учебного манекена.`;
        return;
      }
    }
    let rewardMessage = 'Награда получена.';
    if (reward.type === 'skill') {
      const skillNumber = Math.max(1, Math.floor(Number(reward.skillNumber ?? reward.skillId ?? reward.number) || 1));
      profile.skills = normalizeSkillNumbers(profile.skills);
      if (!profile.skills.includes(skillNumber)) profile.skills.push(skillNumber);
      profile.skills = normalizeSkillNumbers(profile.skills);
      rewardMessage = `Получен навык №${skillNumber}.`;
    } else if (reward.type === 'item') {
      const rewardCount = Math.max(1, Number(reward.count) || 1);
      addInventoryItem(reward.itemId, rewardCount, false);
      rewardMessage = 'Предметная награда получена.';
    } else {
      coins += Math.max(1, Number(reward.coins) || 1);
      updateCoins();
      rewardMessage = 'ОГЭшки получены.';
    }

    if (!isQuestCompleted(profile, questKey)) {
      profile.completedQuests.push({
        questKey,
        name: active.name,
        npcName: active.npcName,
        npcId: String(active.npcId || ''),
        worldId: String(active.npcWorldId || currentWorldId),
        description: active.description || '',
        requirement: active.requirement || {},
        reward: active.reward || {},
        completedAt: new Date().toISOString()
      });
    }
    profile.activeQuest = null;
    savePlayerProfile(true);
    refreshQuestJournalIfOpen();
    if (message) message.textContent = `Квест «${active.name}» выполнен. ${rewardMessage}`;
    renderNpcQuestDialog(npc, questKey);
    if (npcQuestDialog) npcQuestDialog.status.textContent = `Квест «${active.name}» выполнен! ${rewardMessage} Теперь можно брать другие задания.`;
    const inventory = document.getElementById('inventoryGrid');
    if (inventory && document.getElementById('worldPanelOverlay')?.classList.contains('open')) {
      inventory.replaceChildren();
      renderInventory();
    }
  }



  // =========================================================
  // ЖУРНАЛ ЗАДАНИЙ — КНОПКА И ОКНО В СТИЛЕ MMORPG
  // =========================================================
  let questJournal = null;
  let selectedJournalQuestKey = '';
  let questJournalButton = null;

  function ensureQuestJournalStyles() {
    if (document.getElementById('ballomaniaQuestJournalStyles')) return;
      const style = document.createElement('style');
      style.id = 'ballomaniaQuestJournalStyles';
      style.textContent = `
        .quest-journal-button.has-active-quest{border-color:#f1d27b;box-shadow:0 4px 0 #14271b,0 7px 18px #0008,inset 0 0 0 2px #f1d27b44}
        .quest-journal-overlay{position:fixed;inset:0;z-index:15000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(3,8,14,.8);backdrop-filter:blur(3px);font-family:Arial,sans-serif}
        .quest-journal-overlay.open{display:flex}
        .quest-journal-window{width:min(920px,96vw);height:min(620px,88vh);display:flex;flex-direction:column;overflow:hidden;border:2px solid #927548;border-radius:12px;background:linear-gradient(145deg,#27364a,#111c2b 72%);color:#e8e2d2;box-shadow:0 22px 70px #000c}
        .quest-journal-header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 18px;border-bottom:1px solid #796644;background:linear-gradient(90deg,#3c4b5b,#1b2938)}
        .quest-journal-title{margin:0;color:#f1d99d;font-size:22px;letter-spacing:.3px}
        .quest-journal-close{width:36px;height:36px;border:1px solid #927548;border-radius:7px;background:#344354;color:#fff;font-size:24px;cursor:pointer}
        .quest-journal-body{flex:1;min-height:0;display:grid;grid-template-columns:280px minmax(0,1fr)}
        .quest-journal-sidebar{min-height:0;overflow:auto;padding:14px;background:rgba(8,15,24,.55);border-right:1px solid #66583f}
        .quest-journal-group-title{margin:8px 0 9px;color:#c8ae76;font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:1px}
        .quest-journal-entry{display:block;width:100%;margin:0 0 7px;padding:10px 11px;text-align:left;border:1px solid #4d5c69;border-radius:6px;background:linear-gradient(110deg,#26394c,#1b2a3a);color:#e4eaf0;cursor:pointer}
        .quest-journal-entry:hover{border-color:#c0a36a;background:#34465a}
        .quest-journal-entry.active{border-color:#e0bd70;background:linear-gradient(110deg,#574a30,#293747);color:#fff0c6}
        .quest-journal-entry small{display:block;margin-top:4px;color:#aebdca;font-size:10px}
        .quest-journal-empty-list{padding:10px 3px;color:#93a2ad;font-size:12px;line-height:1.5}
        .quest-journal-details{min-height:0;overflow:auto;padding:25px 28px;background:radial-gradient(ellipse at 70% 5%,rgba(113,133,147,.13),transparent 55%)}
        .quest-journal-status{display:inline-block;margin-bottom:13px;padding:5px 9px;border:1px solid #8e794e;border-radius:4px;background:#403927;color:#f3d99a;font-size:10px;font-weight:bold;letter-spacing:.8px;text-transform:uppercase}
        .quest-journal-quest-title{margin:0 0 12px;color:#f3d99a;font-size:25px}
        .quest-journal-description{margin:0 0 22px;color:#d5dce1;font-size:14px;line-height:1.65;white-space:pre-wrap}
        .quest-journal-info{margin:0 0 13px;padding:12px 14px;border:1px solid #4b5c68;border-radius:7px;background:rgba(10,18,27,.55);font-size:13px;line-height:1.55;color:#e6e3da}
        .quest-journal-info b{display:block;margin-bottom:4px;color:#c9b27f;font-size:10px;letter-spacing:.7px;text-transform:uppercase}
        .quest-journal-progress{height:12px;margin-top:10px;overflow:hidden;border:1px solid #53606a;border-radius:10px;background:#101820}
        .quest-journal-progress span{display:block;height:100%;background:linear-gradient(90deg,#8b9f55,#d2bd73);transition:width .2s}
        .quest-journal-hint{margin-top:15px;color:#a8b7c1;font-size:12px;line-height:1.5}
        .quest-journal-footer{display:flex;justify-content:flex-end;padding:11px 16px;border-top:1px solid #66583f;background:#182636}
        .quest-journal-footer button{padding:9px 20px;border:1px solid #927548;border-radius:6px;background:#344354;color:#f2ead7;cursor:pointer}
        @media(max-width:640px){.quest-journal-body{grid-template-columns:125px minmax(0,1fr)}.quest-journal-sidebar{padding:9px}.quest-journal-details{padding:16px}.quest-journal-title{font-size:18px}.quest-journal-quest-title{font-size:20px}.quest-journal-entry{padding:8px;font-size:11px}}
      `;
      style.textContent += `
        .quest-journal-overlay{background:rgba(13,9,5,.82)}
        .quest-journal-window{position:relative;border:3px ridge #8d7951;border-radius:3px;background:linear-gradient(145deg,#302c23,#171813 44%,#25231c);color:#e7dfc9;box-shadow:0 22px 70px #000d,inset 0 0 26px #000a}
        .quest-journal-window:before{content:"";position:absolute;inset:7px;border:1px solid #786947;pointer-events:none;z-index:0}
        .quest-journal-header{position:relative;z-index:1;padding:14px 18px;border-bottom:1px solid #786947;background:linear-gradient(90deg,#514938,#211f19)}
        .quest-journal-title{color:#f0dfbd;font:normal 24px Georgia,serif;text-shadow:0 2px 3px #000}
        .quest-journal-close{border:1px solid #8a7650;border-radius:0;background:linear-gradient(#514938,#211f19);color:#e5d6b6}
        .quest-journal-body{position:relative;z-index:1;grid-template-columns:290px minmax(0,1fr)}
        .quest-journal-sidebar{background:linear-gradient(180deg,#211f19dd,#100f0ddd);border-right:1px solid #786947}
        .quest-journal-group-title{color:#d3b77e;font:bold 11px Georgia,serif;letter-spacing:1.2px}
        .quest-journal-entry{border:1px solid #5e513a;border-radius:2px;background:linear-gradient(110deg,#3c3529,#211f19);color:#e7dfc9;box-shadow:inset 0 1px #fff1}
        .quest-journal-entry:hover{border-color:#b59a65;background:linear-gradient(110deg,#51452f,#2b261d)}
        .quest-journal-entry.active{border-color:#d2b36f;background:linear-gradient(110deg,#705b37,#3c3020);color:#fff0c6;box-shadow:inset 0 0 0 1px #d2b36f66,0 2px 7px #0008}
        .quest-journal-entry small{color:#c5b18d}
        .quest-journal-empty-list{color:#b7a98e}
        .quest-journal-details{background:linear-gradient(135deg,#d9c49b18,#8b693014),repeating-linear-gradient(0deg,transparent 0 29px,#a17a4320 30px 31px)}
        .quest-journal-status{border:1px solid #a17b49;border-radius:2px;background:linear-gradient(#78603a,#4a3821);color:#fff0c6}
        .quest-journal-quest-title{color:#f0d8a8;font:normal 27px Georgia,serif;text-shadow:0 2px 3px #000}
        .quest-journal-description{color:#e7dfc9}
        .quest-journal-info{border:1px solid #756344;border-radius:2px;background:linear-gradient(120deg,#352f24dd,#1d1b16dd);color:#e5dcc8}
        .quest-journal-info b{color:#d5b77c}
        .quest-journal-progress{border:1px solid #806b49;border-radius:0;background:#17140f}
        .quest-journal-progress span{background:linear-gradient(90deg,#79532c,#d6b56c)}
        .quest-journal-hint{color:#cbb995}
        .quest-journal-footer{position:relative;z-index:1;border-top:1px solid #786947;background:linear-gradient(#302c23,#171813)}
        .quest-journal-footer button{border:2px ridge #9a875c;border-radius:0;background:linear-gradient(#6b6048,#29251d);color:#f2e5c9}
        @media(max-width:640px){.quest-journal-body{grid-template-columns:125px minmax(0,1fr)}}
      `;
      document.head.appendChild(style);
  }

  function ensureQuestJournalButton() {
    const actionBar = document.querySelector('.world-action-buttons');
    const candidates = Array.from(document.querySelectorAll('#questJournalButton, .quest-journal-button'));
    questJournalButton = candidates.find(button => actionBar && actionBar.contains(button)) || candidates[0] || null;

    // На странице должна оставаться одна кнопка журнала, даже если старый HTML
    // или повторная инициализация оставили дубликаты.
    for (const duplicate of candidates) {
      if (duplicate !== questJournalButton) duplicate.remove();
    }

    if (!questJournalButton) {
      if (!actionBar) {
        console.warn('Не найден контейнер .world-action-buttons для кнопки заданий.');
        return null;
      }
      questJournalButton = document.createElement('button');
      questJournalButton.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 3.5h12a2 2 0 0 1 2 2v15H6a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3Z"/>
          <path d="M6 3.5v17M9 8h7M9 12h7M9 16h5"/>
        </svg>
      `;
      actionBar.appendChild(questJournalButton);
    } else if (actionBar && !actionBar.contains(questJournalButton)) {
      actionBar.appendChild(questJournalButton);
    }

    questJournalButton.type = 'button';
    questJournalButton.id = 'questJournalButton';
    questJournalButton.classList.add('world-action-button', 'quest-journal-button');
    questJournalButton.title = 'Журнал заданий';
    questJournalButton.setAttribute('aria-label', 'Журнал заданий');
    questJournalButton.onclick = openQuestJournal;

    // Стили нужны и для кнопки, заданной непосредственно в HTML.
    ensureQuestJournalStyles();
    updateQuestJournalButton();
    return questJournalButton;
  }

  function updateQuestJournalButton() {
    if (!questJournalButton) return;
    const active = ensurePlayerProfile().activeQuest;
    questJournalButton.classList.toggle('has-active-quest', !!active);
    questJournalButton.title = active
      ? `Журнал заданий — ${active.name || 'есть активное задание'}`
      : 'Журнал заданий';
    questJournalButton.setAttribute('aria-label', questJournalButton.title);
  }

  function ensureQuestJournal() {
    if (questJournal) return questJournal;
    ensureQuestJournalButton();

    const overlay = document.createElement('div');
    overlay.id = 'questJournalOverlay';
    overlay.className = 'quest-journal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Журнал заданий');

    const windowElement = document.createElement('div');
    windowElement.className = 'quest-journal-window';

    const header = document.createElement('header');
    header.className = 'quest-journal-header';
    const title = document.createElement('h2');
    title.className = 'quest-journal-title';
    title.textContent = 'Журнал заданий';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'quest-journal-close';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Закрыть журнал');
    close.addEventListener('click', closeQuestJournal);
    header.append(title, close);

    const body = document.createElement('div');
    body.className = 'quest-journal-body';
    const sidebar = document.createElement('aside');
    sidebar.className = 'quest-journal-sidebar';
    const details = document.createElement('section');
    details.className = 'quest-journal-details';
    body.append(sidebar, details);

    const footer = document.createElement('footer');
    footer.className = 'quest-journal-footer';
    const footerClose = document.createElement('button');
    footerClose.type = 'button';
    footerClose.textContent = 'Закрыть';
    footerClose.addEventListener('click', closeQuestJournal);
    footer.appendChild(footerClose);

    windowElement.append(header, body, footer);
    overlay.appendChild(windowElement);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) closeQuestJournal();
    });
    document.body.appendChild(overlay);

    questJournal = { overlay, sidebar, details };
    return questJournal;
  }

  function resolveCompletedQuest(entry) {
    if (entry && typeof entry === 'object') return entry;
    const questKey = String(entry || '');
    let matchedNpc = null;
    let matchedQuest = null;
    for (const npc of editorObjects) {
      if (npc?.type !== 'npc') continue;
      const quest = getNpcQuests(npc).find(item => normalizeQuestKey(item.name) === questKey);
      if (quest) {
        matchedNpc = npc;
        matchedQuest = quest;
        break;
      }
    }
    return {
      questKey,
      name: matchedQuest?.name || questKey || 'Выполненное задание',
      npcName: matchedNpc?.name || 'НПС',
      description: matchedQuest?.description || 'Задание выполнено.',
      requirement: matchedQuest?.requirement || {},
      reward: matchedQuest?.reward || {},
      completedAt: ''
    };
  }

  function appendQuestJournalGroup(sidebar, label, entries, status) {
    const heading = document.createElement('div');
    heading.className = 'quest-journal-group-title';
    heading.textContent = label;
    sidebar.appendChild(heading);

    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'quest-journal-empty-list';
      empty.textContent = status === 'active'
        ? 'Нет активных заданий.'
        : 'Выполненных заданий пока нет.';
      sidebar.appendChild(empty);
      return;
    }

    for (const quest of entries) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quest-journal-entry';
      if (selectedJournalQuestKey === quest.questKey) button.classList.add('active');
      const name = document.createElement('span');
      name.textContent = quest.name || 'Задание без названия';
      const meta = document.createElement('small');
      meta.textContent = status === 'active' ? 'В процессе' : 'Выполнено';
      button.append(name, meta);
      button.addEventListener('click', () => {
        selectedJournalQuestKey = quest.questKey;
        renderQuestJournal();
      });
      sidebar.appendChild(button);
    }
  }

  function appendQuestJournalInfo(details, label, value) {
    const block = document.createElement('div');
    block.className = 'quest-journal-info';
    const title = document.createElement('b');
    title.textContent = label;
    const text = document.createElement('span');
    text.textContent = value;
    block.append(title, text);
    details.appendChild(block);
  }

  function renderQuestJournalDetails(details, quest, status) {
    details.replaceChildren();
    if (!quest) {
      const empty = document.createElement('div');
      empty.className = 'quest-journal-empty-list';
      empty.textContent = 'Здесь появятся задания. Найди НПС на карте и нажми на него, чтобы получить поручение.';
      details.appendChild(empty);
      return;
    }

    const badge = document.createElement('div');
    badge.className = 'quest-journal-status';
    badge.textContent = status === 'active' ? 'Активное задание' : 'Выполнено';
    const title = document.createElement('h3');
    title.className = 'quest-journal-quest-title';
    title.textContent = quest.name || 'Задание';
    const description = document.createElement('p');
    description.className = 'quest-journal-description';
    description.textContent = quest.description || 'Описание задания не указано.';
    details.append(badge, title, description);
    appendQuestJournalInfo(details, 'Кто выдал', quest.npcName || 'НПС');
    appendQuestJournalInfo(details, 'Цель', questRequirementText(quest));
    appendQuestJournalInfo(details, 'Награда', questRewardText(quest));

    if (status === 'active') {
      const progress = getQuestRequirementProgress(quest);
      const progressBox = document.createElement('div');
      progressBox.className = 'quest-journal-info';
      const label = document.createElement('b');
      label.textContent = 'Прогресс выполнения';
      const value = document.createElement('span');
      value.textContent = `${progress.current} / ${progress.required} · ${progress.label}`;
      const bar = document.createElement('div');
      bar.className = 'quest-journal-progress';
      const fill = document.createElement('span');
      fill.style.width = `${Math.min(100, progress.current / progress.required * 100)}%`;
      bar.appendChild(fill);
      progressBox.append(label, value, bar);
      details.appendChild(progressBox);

      const hint = document.createElement('div');
      hint.className = 'quest-journal-hint';
      hint.textContent = progress.complete
        ? 'Цель выполнена. Вернись к НПС, который выдал поручение, чтобы сдать задание и получить награду.'
        : 'Продолжай выполнять поручение. Прогресс обновится после победы над противником или получения предмета.';
      details.appendChild(hint);
    } else if (quest.completedAt) {
      const hint = document.createElement('div');
      hint.className = 'quest-journal-hint';
      hint.textContent = `Выполнено: ${new Date(quest.completedAt).toLocaleString('ru-RU')}`;
      details.appendChild(hint);
    }
  }

  function renderQuestJournal() {
    const journal = ensureQuestJournal();
    const profile = ensurePlayerProfile();
    journal.sidebar.replaceChildren();
    const active = profile.activeQuest ? [profile.activeQuest] : [];
    const completed = [...profile.completedQuests].map(resolveCompletedQuest).reverse();

    appendQuestJournalGroup(journal.sidebar, 'Текущие задания', active, 'active');
    appendQuestJournalGroup(journal.sidebar, 'Выполненные', completed, 'completed');

    let selected = null;
    let status = '';

    if (selectedJournalQuestKey) {
      if (profile.activeQuest?.questKey === selectedJournalQuestKey) {
        selected = profile.activeQuest;
        status = 'active';
      } else {
        selected = completed.find(item => item.questKey === selectedJournalQuestKey) || null;
        status = 'completed';
      }
    }
    if (!selected && profile.activeQuest) {
      selected = profile.activeQuest;
      status = 'active';
      selectedJournalQuestKey = selected.questKey;
    }
    if (!selected && completed.length) {
      selected = completed[0];
      status = 'completed';
      selectedJournalQuestKey = selected.questKey;
    }
    if (!selected) selectedJournalQuestKey = '';
    renderQuestJournalDetails(journal.details, selected, status);
    updateQuestJournalButton();
  }

  function refreshQuestJournalIfOpen() {
    updateQuestJournalButton();
    if (questJournal?.overlay.classList.contains('open')) renderQuestJournal();
  }

  function openQuestJournal() {
    const journal = ensureQuestJournal();
    const profile = ensurePlayerProfile();
    selectedJournalQuestKey = profile.activeQuest?.questKey || '';
    if (!selectedJournalQuestKey && profile.completedQuests.length) {
      const last = resolveCompletedQuest(profile.completedQuests[profile.completedQuests.length - 1]);
      selectedJournalQuestKey = last.questKey;
    }
    renderQuestJournal();
    journal.overlay.classList.add('open');
  }

  function closeQuestJournal() {
    questJournal?.overlay.classList.remove('open');
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && questJournal?.overlay.classList.contains('open')) {
      closeQuestJournal();
    }
  });

  function findClickedNpc(worldX, worldY) {
    for (let index = editorObjects.length - 1; index >= 0; index--) {
      const npc = editorObjects[index];
      if (!npc || npc.type !== 'npc' || npc.visible === false) continue;
      const x = Number(npc.x) || 0;
      const y = Number(npc.y) || 0;
      const width = Math.max(1, Number(npc.width) || 1);
      const height = Math.max(1, Number(npc.height) || 1);
      const padding = Math.min(28, Math.max(12, Math.min(width, height) * 0.12));
      if (worldX >= x - padding && worldX <= x + width + padding && worldY >= y - padding && worldY <= y + height + padding) return npc;
    }
    return null;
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
      isPortalMenuOpen() ||
      isNpcQuestDialogOpen()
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

    const npc = findClickedNpc(worldX, worldY);
    if (npc) {
      player.path = [];
      player.target = null;
      if (npc.shop?.enabled) openNpcShop(npc);
      else openNpcQuest(npc);
      return;
    }

    const mob = findClickedMob(point.x, point.y);

    if (mob) {
      player.path = [];
      player.target = null;

      startBattle(mob);
      return;
    }

    const areaBounds = getCurrentAreaBounds();
    const targetX = Math.max(areaBounds.left + player.radius, Math.min(areaBounds.right - player.radius, worldX));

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

  canvas.addEventListener('contextmenu',event=>{
    event.preventDefault();
    if(battleOverlay?.classList.contains('open')||nicknameOverlay?.classList.contains('open')||
       isPortalMenuOpen()||isNpcQuestDialogOpen())return;
    const point=canvasPoint(event);
    const remote=findRemotePlayerAt(point.x,point.y);
    if (remote) {
      const rect = canvas.getBoundingClientRect();
      const playerScreenX = rect.left + (remote.x - camera.x);
      const playerScreenY = rect.top + (remote.y - camera.y);
      openWorldPlayerContextMenu(remote, playerScreenX + 28, playerScreenY + 8);
    }
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeWorldPlayerContextMenu();closeWorldPlayerProfile();}});
  window.addEventListener('resize',closeWorldPlayerContextMenu);

  function updatePlayer(dt) {
    if (
      battleOverlay?.classList.contains('open') ||
      nicknameOverlay?.classList.contains('open') ||
      isPortalMenuOpen() ||
      isNpcQuestDialogOpen() ||
      npcShopOverlay?.isConnected
    ) {
      return;
    }

    // Ограничиваем движение текущей территорией, используя все границы,
    // заданные в редакторе (включая новые участки после леса).
    const areaBounds = getCurrentAreaBounds();
    const areaMinX = Math.max(player.radius, areaBounds.left + player.radius);
    const areaMaxX = Math.min(WORLD_W - player.radius, areaBounds.right - player.radius);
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
        player.x = Math.max(areaMinX, Math.min(areaMaxX, next.x));
        player.y = next.y;

        player.path.shift();
        remaining -= distance;
      } else {
        player.x = Math.max(areaMinX, Math.min(areaMaxX, player.x + dx / distance * remaining));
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
  let miniZoom = 1.55;
  let mapViewMode = 'local';
  let selectedMapPortalId = '';
  let selectedMapPortalData = null;
  let mapPortalMarkers = [];
  let mapAreaFocusX = null;
  let portalMapSelectionMode = false;
  let portalSourcePortalId = '';
  let portalSourceCollider = null;
  let mapIslandCardBounds = null;
  let mapTransform = null;
  let questGuidePath = [];
  let questGuideLastUpdate = 0;
  let questGuideStartX = NaN;
  let questGuideStartY = NaN;
  let questGuideTargetKey = '';

  function getAreaNameForX(worldX) {
    if (currentWorldId !== 'main') {
      return String(editorLevel?.name || currentWorldId || 'Текущая территория');
    }
    const x = Number.isFinite(Number(worldX)) ? Number(worldX) : player.x;
    const index = regionBoundaries.filter(boundary => x >= boundary).length;
    return ['Столица', 'Лес', 'Хребет'][Math.min(2, index)] || 'Территория';
  }

  function getCurrentAreaName() {
    return getAreaNameForX(player.x);
  }

  function getPortalMapPoint(portal) {
    const button = portal?.mapButton && typeof portal.mapButton === 'object'
      ? portal.mapButton
      : null;
    const hasButtonX = button && button.x !== null && button.x !== '' && Number.isFinite(Number(button.x));
    const hasButtonY = button && button.y !== null && button.y !== '' && Number.isFinite(Number(button.y));
    if (hasButtonX && hasButtonY) {
      return { x: Number(button.x), y: Number(button.y) };
    }
    // Старые порталы без Button используют точку у основания изображения,
    // а не центр прямоугольника коллайдера.
    return {
      x: (Number(portal?.x) || 0) + Math.max(1, Number(portal?.width) || 1) / 2,
      y: (Number(portal?.y) || 0) + Math.max(1, Number(portal?.height) || 1)
    };
  }

  function getPortalMapName(portal) {
    return getAreaNameForX(getPortalMapPoint(portal).x);
  }

  function getMapPortalObjects(mode) {
    const portals = editorColliders.filter(item =>
      item && (item.type === 'portal' || item.kind === 'portal' || item.action === 'teleport')
    );
    if (mode !== 'local') return portals;
    const focusX = typeof mapAreaFocusX === 'number' && Number.isFinite(mapAreaFocusX) ? mapAreaFocusX : player.x;
    const area = getAreaBoundsForX(focusX);
    return portals.filter(portal => {
      const point = getPortalMapPoint(portal);
      return point.x >= area.left && point.x < area.right;
    });
  }

  function getMapBounds(mode) {
    if (mode === 'local') {
      const focusX = typeof mapAreaFocusX === 'number' && Number.isFinite(mapAreaFocusX) ? mapAreaFocusX : player.x;
      const area = getAreaBoundsForX(focusX);
      return { left: area.left, right: area.right, top: 0, bottom: WORLD_H };
    }
    return { left: 0, right: WORLD_W, top: 0, bottom: WORLD_H };
  }

  function drawMapParchment(targetCtx, width, height) {
    const gradient = targetCtx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#d7c08d');
    gradient.addColorStop(0.52, '#bda06e');
    gradient.addColorStop(1, '#94764e');
    targetCtx.fillStyle = gradient;
    targetCtx.fillRect(0, 0, width, height);
    targetCtx.save();
    targetCtx.globalAlpha = 0.12;
    targetCtx.strokeStyle = '#6f5431';
    targetCtx.lineWidth = 1;
    for (let x = 20; x < width; x += 38) {
      targetCtx.beginPath();
      targetCtx.moveTo(x, 0);
      targetCtx.lineTo(x - 24, height);
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  function drawMapTiles(targetCtx, bounds, transform) {
    let drewMap = false;
    const clipLeft = transform.ox + bounds.left * transform.scale;
    const clipTop = transform.oy + bounds.top * transform.scale;
    const clipWidth = Math.max(1, (bounds.right - bounds.left) * transform.scale);
    const clipHeight = Math.max(1, (bounds.bottom - bounds.top) * transform.scale);

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(clipLeft, clipTop, clipWidth, clipHeight);
    targetCtx.clip();

    for (const obj of editorMapObjects) {
      if (!obj?.src || obj.visible === false) continue;
      const x = Number(obj.x) || 0;
      const y = Number(obj.y) || 0;
      const width = Math.max(1, Number(obj.width) || 1);
      const height = Math.max(1, Number(obj.height) || 1);
      if (x + width < bounds.left || x > bounds.right || y + height < bounds.top || y > bounds.bottom) continue;
      const image = getEditorImage(obj.src);
      if (!image || !image.complete || !image.naturalWidth) continue;
      targetCtx.save();
      targetCtx.globalAlpha = Number.isFinite(Number(obj.opacity)) ? Number(obj.opacity) : 1;
      targetCtx.imageSmoothingEnabled = false;
      targetCtx.drawImage(image, transform.ox + x * transform.scale, transform.oy + y * transform.scale, width * transform.scale, height * transform.scale);
      targetCtx.restore();
      drewMap = true;
    }

    if (!drewMap) {
      targetCtx.fillStyle = '#718b50';
      targetCtx.fillRect(clipLeft, clipTop, clipWidth, clipHeight);
    }
    targetCtx.restore();
    return drewMap;
  }

  function drawMapPortalPin(targetCtx, portal, transform, selected, trackMarker) {
    const mapPoint = getPortalMapPoint(portal);
    const x = mapPoint.x;
    const y = mapPoint.y;
    const px = transform.ox + x * transform.scale;
    const py = transform.oy + y * transform.scale;
    targetCtx.save();
    targetCtx.shadowColor = '#2a1708';
    targetCtx.shadowBlur = selected ? 9 : 5;
    targetCtx.fillStyle = selected ? '#fff1a3' : '#edc66d';
    targetCtx.strokeStyle = '#4a2d12';
    targetCtx.lineWidth = selected ? 2.7 : 1.8;
    targetCtx.beginPath();
    targetCtx.arc(px, py, selected ? 8 : 6, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.beginPath();
    targetCtx.moveTo(px, py - 4);
    targetCtx.lineTo(px + 3, py);
    targetCtx.lineTo(px, py + 4);
    targetCtx.lineTo(px - 3, py);
    targetCtx.closePath();
    targetCtx.fillStyle = '#7a4d1f';
    targetCtx.fill();
    targetCtx.restore();

    if (trackMarker !== false) {
      mapPortalMarkers.push({
        id: String(portal.id || ''),
        name: getPortalMapName(portal),
        destinations: Array.isArray(portal.destinations) ? portal.destinations : [],
        worldId: currentWorldId,
        x: px,
        y: py,
        worldX: x,
        worldY: y,
        mapButton: true
      });
    }
  }

  function drawMapNpcPins(targetCtx, bounds, transform) {
    const profile = ensurePlayerProfile();
    for (const npc of editorRenderObjects) {
      if (!npc || npc.type !== 'npc' || npc.visible === false) continue;
      const worldX = (Number(npc.x) || 0) + Math.max(1, Number(npc.width) || 1) / 2;
      const worldY = (Number(npc.y) || 0) + Math.max(1, Number(npc.height) || 1) * 0.82;
      if (worldX < bounds.left || worldX > bounds.right || worldY < bounds.top || worldY > bounds.bottom) continue;

      const x = transform.ox + worldX * transform.scale;
      const y = transform.oy + worldY * transform.scale;
      const npcQuests = getNpcQuests(npc);
      const completed = npcQuests.length > 0 && npcQuests.every(quest =>
        isQuestCompleted(profile, normalizeQuestKey(quest.name))
      );

      targetCtx.save();
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.shadowColor = '#24170b';
      targetCtx.shadowBlur = 5;
      if (completed) {
        targetCtx.font = 'bold 19px Georgia, serif';
        targetCtx.lineWidth = 3;
        targetCtx.strokeStyle = '#3a2410';
        targetCtx.fillStyle = '#ffe27b';
        targetCtx.strokeText('★', x, y);
        targetCtx.fillText('★', x, y);
      } else {
        targetCtx.fillStyle = '#83c69a';
        targetCtx.strokeStyle = '#3a2410';
        targetCtx.lineWidth = 2;
        targetCtx.beginPath();
        targetCtx.arc(x, y, 4.5, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.stroke();
      }
      targetCtx.restore();
    }
  }

  function drawMapPlayerPin(targetCtx, transform, radius) {
    const x = transform.ox + player.x * transform.scale;
    const y = transform.oy + player.y * transform.scale;
    targetCtx.save();
    targetCtx.shadowColor = '#38210c';
    targetCtx.shadowBlur = 7;
    targetCtx.fillStyle = '#ffe27b';
    targetCtx.strokeStyle = '#3a2410';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.arc(x, y, radius || 5, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.restore();
  }

  function renderWorldOverview(targetCtx, targetCanvas) {
    const width = targetCanvas.width;
    const height = targetCanvas.height;
    drawMapParchment(targetCtx, width, height);
    targetCtx.save();
    targetCtx.fillStyle = '#51391f55';
    targetCtx.fillRect(30, 30, width - 60, height - 60);
    targetCtx.fillStyle = '#d1b987';
    targetCtx.fillRect(36, 36, width - 72, height - 72);
    targetCtx.strokeStyle = '#74522e';
    targetCtx.lineWidth = 5;
    targetCtx.strokeRect(36, 36, width - 72, height - 72);
    targetCtx.fillStyle = '#4b321b';
    targetCtx.font = 'bold 27px Georgia, serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('ВЕСЬ МИР', 70, 88);

    const card = { x: 70, y: 145, width: 650, height: 330 };
    mapIslandCardBounds = { left: card.x, top: card.y, right: card.x + card.width, bottom: card.y + card.height };
    targetCtx.save();
    targetCtx.shadowColor = '#3d2815aa';
    targetCtx.shadowBlur = 14;
    targetCtx.fillStyle = '#9b7c4c';
    targetCtx.fillRect(card.x, card.y, card.width, card.height);
    targetCtx.restore();
    targetCtx.fillStyle = '#c9ad7c';
    targetCtx.fillRect(card.x + 7, card.y + 7, card.width - 14, card.height - 14);

    const bounds = { left: 0, right: WORLD_W, top: 0, bottom: WORLD_H };
    const scale = Math.min((card.width - 30) / WORLD_W, (card.height - 78) / WORLD_H);
    const transform = {
      scale,
      ox: card.x + (card.width - WORLD_W * scale) / 2,
      oy: card.y + 40 + (card.height - 58 - WORLD_H * scale) / 2
    };
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(card.x + 10, card.y + 35, card.width - 20, card.height - 46);
    targetCtx.clip();
    drawMapTiles(targetCtx, bounds, transform);
    targetCtx.restore();

    mapPortalMarkers = [];
    for (const portal of getMapPortalObjects('island')) {
      drawMapPortalPin(targetCtx, portal, transform, String(portal.id || '') === selectedMapPortalId, true);
    }
    drawMapNpcPins(targetCtx, bounds, transform);
    drawMapPlayerPin(targetCtx, transform, 5);
    targetCtx.strokeStyle = '#5d3d1d';
    targetCtx.lineWidth = 2;
    targetCtx.strokeRect(card.x + 7, card.y + 7, card.width - 14, card.height - 14);
    targetCtx.fillStyle = '#4b321b';
    targetCtx.font = 'bold 20px Georgia, serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('ОСТРОВ I · НАЧАЛЬНЫЕ ЗЕМЛИ', card.x + card.width / 2, card.y + card.height - 17);

    const islands = [
      { x: 850, y: 235, rx: 105, ry: 68, title: 'ОСТРОВ II', subtitle: 'Скоро' },
      { x: 850, y: 485, rx: 91, ry: 61, title: 'ОСТРОВ III', subtitle: 'Скоро' }
    ];
    for (const island of islands) {
      targetCtx.save();
      targetCtx.shadowColor = '#4a321d88';
      targetCtx.shadowBlur = 13;
      targetCtx.fillStyle = '#80633d';
      targetCtx.beginPath();
      targetCtx.ellipse(island.x, island.y, island.rx + 6, island.ry + 6, -0.18, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
      targetCtx.fillStyle = '#a99161';
      targetCtx.beginPath();
      targetCtx.ellipse(island.x, island.y, island.rx, island.ry, -0.18, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.strokeStyle = '#5d4426';
      targetCtx.lineWidth = 3;
      targetCtx.stroke();
      targetCtx.fillStyle = '#4b321b';
      targetCtx.font = 'bold 18px Georgia, serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText(island.title, island.x, island.y - 2);
      targetCtx.font = 'italic 15px Georgia, serif';
      targetCtx.fillText(island.subtitle, island.x, island.y + 22);
    }
    targetCtx.fillStyle = '#684a28';
    targetCtx.font = '14px Georgia, serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Другие острова будут открываться по мере развития мира.', 70, height - 62);
    targetCtx.restore();
    mapTransform = transform;
  }

  function renderWorldMap(targetCtx, targetCanvas, zoom, options) {
    if (!targetCtx || !targetCanvas) return;
    const mode = options?.mode || 'local';
    const width = targetCanvas.width;
    const height = targetCanvas.height;
    targetCtx.clearRect(0, 0, width, height);
    if (mode !== 'minimap') mapPortalMarkers = [];

    if (mode === 'world') {
      renderWorldOverview(targetCtx, targetCanvas);
      return;
    }

    drawMapParchment(targetCtx, width, height);
    const bounds = getMapBounds(mode);
    let transform;

    if (mode === 'minimap') {
      const diameter = Math.min(width, height);
      const visibleWorldDiameter = 1100 / Math.max(0.8, Number(zoom) || 1);
      const scale = diameter / visibleWorldDiameter;
      transform = {
        scale,
        ox: width / 2 - player.x * scale,
        oy: height / 2 - player.y * scale
      };
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.arc(width / 2, height / 2, diameter / 2 - 1, 0, Math.PI * 2);
      targetCtx.clip();
      targetCtx.fillStyle = '#6e8750';
      targetCtx.fillRect(0, 0, width, height);
      drawMapTiles(targetCtx, bounds, transform);
      for (const portal of getMapPortalObjects('local')) {
        drawMapPortalPin(targetCtx, portal, transform, false, false);
      }
      for (const mob of mobs) {
        if (!mob.alive) continue;
        const x = transform.ox + mob.x * scale;
        const y = transform.oy + mob.y * scale;
        targetCtx.fillStyle = '#b84b3e';
        targetCtx.beginPath();
        targetCtx.arc(x, y, 2.6, 0, Math.PI * 2);
        targetCtx.fill();
      }
      drawMapPlayerPin(targetCtx, transform, 5);
      targetCtx.restore();
      return;
    }

    const padding = 28;
    const mapWidth = Math.max(1, bounds.right - bounds.left);
    const mapHeight = Math.max(1, bounds.bottom - bounds.top);
    const scale = Math.min((width - padding * 2) / mapWidth, (height - padding * 2) / mapHeight);
    transform = {
      scale,
      ox: (width - mapWidth * scale) / 2 - bounds.left * scale,
      oy: (height - mapHeight * scale) / 2 - bounds.top * scale
    };
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(8, 8, width - 16, height - 16);
    targetCtx.clip();
    targetCtx.fillStyle = '#718b50';
    targetCtx.fillRect(transform.ox + bounds.left * scale, transform.oy + bounds.top * scale, mapWidth * scale, mapHeight * scale);
    drawMapTiles(targetCtx, bounds, transform);
    for (const portal of getMapPortalObjects(mode)) {
      drawMapPortalPin(targetCtx, portal, transform, String(portal.id || '') === selectedMapPortalId, true);
    }
    drawMapNpcPins(targetCtx, bounds, transform);
    drawMapPlayerPin(targetCtx, transform, 6);
    targetCtx.restore();
    targetCtx.strokeStyle = '#684a28';
    targetCtx.lineWidth = 3;
    targetCtx.strokeRect(10, 10, width - 20, height - 20);
    mapTransform = transform;
  }

  function drawMiniMap() {
    if (!miniCtx || !miniCanvas) return;
    renderWorldMap(miniCtx, miniCanvas, miniZoom, { mode: 'minimap' });
    if (miniZoomLabel) miniZoomLabel.textContent = '×' + miniZoom.toFixed(1);
  }

  document.querySelectorAll('[data-mini-zoom]').forEach(button => {
    button.addEventListener('click', () => {
      miniZoom = button.dataset.miniZoom === 'in'
        ? Math.min(3.2, miniZoom + 0.2)
        : Math.max(0.8, miniZoom - 0.2);
      drawMiniMap();
    });
  });

  function getActiveQuestNpcTarget() {
    const active = ensurePlayerProfile().activeQuest;
    if (!active || (active.npcWorldId && active.npcWorldId !== currentWorldId)) return null;
    let npc = null;
    if (active.npcId) {
      npc = editorRenderObjects.find(item => item.type === 'npc' && String(item.id || '') === String(active.npcId));
    }
    if (!npc) {
      npc = editorRenderObjects.find(item =>
        item.type === 'npc' &&
        (getNpcQuests(item).some(quest => normalizeQuestKey(quest.name) === active.questKey) || String(item.name || '') === String(active.npcName || ''))
      );
    }
    if (npc) {
      return {
        x: (Number(npc.x) || 0) + Math.max(1, Number(npc.width) || 1) / 2,
        y: (Number(npc.y) || 0) + Math.max(1, Number(npc.height) || 1) * 0.82
      };
    }
    if (Number.isFinite(Number(active.npcX)) && Number.isFinite(Number(active.npcY))) {
      return { x: Number(active.npcX), y: Number(active.npcY) };
    }
    return null;
  }

  function updateQuestGuideRoute(now) {
    const active = ensurePlayerProfile().activeQuest;
    if (!active || !getQuestRequirementProgress(active).complete) {
      questGuidePath = [];
      questGuideTargetKey = '';
      return;
    }
    const target = getActiveQuestNpcTarget();
    if (!target) {
      questGuidePath = [];
      return;
    }
    const key = String(active.questKey || '') + ':' + currentWorldId + ':' + Math.round(target.x) + ':' + Math.round(target.y);
    const moved = !Number.isFinite(questGuideStartX) || Math.hypot(player.x - questGuideStartX, player.y - questGuideStartY) > 65;
    if (key === questGuideTargetKey && !moved && now - questGuideLastUpdate < 850) return;
    questGuideTargetKey = key;
    questGuideLastUpdate = now;
    questGuideStartX = player.x;
    questGuideStartY = player.y;
    const route = findPath(player.x, player.y, target.x, target.y);
    questGuidePath = [{ x: player.x, y: player.y }];
    if (Array.isArray(route) && route.length) questGuidePath.push(...route);
    if (Math.hypot(questGuidePath[questGuidePath.length - 1].x - target.x, questGuidePath[questGuidePath.length - 1].y - target.y) > 8) {
      questGuidePath.push({ x: target.x, y: target.y });
    }
  }

  function drawQuestGuide() {
    if (questGuidePath.length < 2) return;
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.shadowColor = '#2a1705';
    ctx.shadowBlur = 7;
    ctx.fillStyle = '#f6c94e';
    ctx.strokeStyle = '#754713';
    ctx.lineWidth = 1.2;
    const spacing = 29;
    let carried = 0;
    for (let i = 1; i < questGuidePath.length; i++) {
      const from = questGuidePath[i - 1];
      const to = questGuidePath[i];
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.hypot(dx, dy);
      if (!length) continue;
      let distance = spacing - carried;
      while (distance <= length) {
        const x = from.x + dx * (distance / length) - camera.x;
        const y = from.y + dy * (distance / length) - camera.y;
        if (x > -12 && x < viewW + 12 && y > -12 && y < viewH + 12) {
          ctx.beginPath();
          ctx.arc(x, y, 4.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        distance += spacing;
      }
      carried = (carried + length) % spacing;
    }
    const target = questGuidePath[questGuidePath.length - 1];
    const x = target.x - camera.x;
    const y = target.y - camera.y;
    if (x > -20 && x < viewW + 20 && y > -20 && y < viewH + 20) {
      ctx.fillStyle = '#fff0a0';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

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
  const equipmentView = document.getElementById('equipmentView');
  const glyphsView = document.getElementById('glyphsView');
  const glyphsTree = document.getElementById('glyphsTree');
  const glyphsSummary = document.getElementById('glyphsSummary');
  const mapPanelContent = document.getElementById('mapPanelContent');
  const largeMapCanvas = document.getElementById('largeMapCanvas');

  let selectedInventoryIndex = -1;
  let currentEquipmentTab = 'equipment';

  function setEquipmentTab(tab) {
    currentEquipmentTab = tab === 'glyphs' ? 'glyphs' : 'equipment';
    const showGlyphs = currentEquipmentTab === 'glyphs';
    if (equipmentView) equipmentView.hidden = showGlyphs;
    if (glyphsView) glyphsView.hidden = !showGlyphs;
    document.querySelectorAll('[data-equipment-tab]').forEach(button => {
      const active = button.dataset.equipmentTab === currentEquipmentTab;
      button.classList.toggle('equipment-tab-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (showGlyphs) renderGlyphsTree();
  }

  document.querySelectorAll('[data-equipment-tab]').forEach(button => {
    button.addEventListener('click', () => setEquipmentTab(button.dataset.equipmentTab));
  });

  function renderGlyphsTree() {
    if (!glyphsTree) return;
    const skills = normalizeSkillNumbers(ensurePlayerProfile().skills);
    const maxSkillNumber = Math.max(9, ...skills);
    if (glyphsSummary) {
      glyphsSummary.textContent = skills.length
        ? `Изучено глифов: ${skills.length} · Номера: ${skills.map(number => '№' + number).join(', ')}`
        : 'Пока нет изученных глифов. Получай навыки за выполнение квестов у НПС.';
    }

    glyphsTree.replaceChildren();
    const root = document.createElement('div');
    root.className = 'glyph-tree-root';
    root.textContent = '✧ Древо навыков ✧';
    glyphsTree.appendChild(root);

    const levels = document.createElement('div');
    levels.className = 'glyph-tree-levels';
    for (let first = 1; first <= maxSkillNumber; first += 3) {
      const level = document.createElement('div');
      level.className = 'glyph-tree-level';
      for (let skillNumber = first; skillNumber < first + 3 && skillNumber <= maxSkillNumber; skillNumber++) {
        const unlocked = skills.includes(skillNumber);
        const node = document.createElement('div');
        node.className = 'glyph-tree-node' + (unlocked ? ' unlocked' : ' locked');
        node.dataset.skillNumber = String(skillNumber);
        const icon = document.createElement('div');
        icon.className = 'glyph-node-icon';
        icon.textContent = unlocked ? '✦' : '◇';
        const title = document.createElement('strong');
        title.textContent = `Навык №${skillNumber}`;
        const state = document.createElement('small');
        state.textContent = unlocked ? 'Изучен' : 'Не изучен';
        node.title = unlocked
          ? `Навык №${skillNumber} получен`
          : `Навык №${skillNumber} можно получить за соответствующий квест НПС`;
        node.append(icon, title, state);
        level.appendChild(node);
      }
      levels.appendChild(level);
    }
    glyphsTree.appendChild(levels);
  }

  function appendItemArt(host, item) {
    const display = getItemDisplay(item);
    if (display.image) {
      const img = document.createElement('img');
      img.src = display.image;
      img.alt = display.name;
      img.draggable = false;
      host.appendChild(img);
    } else {
      const icon = document.createElement('span');
      icon.className = 'inventory-fallback-icon';
      icon.textContent = display.icon || '📦';
      host.appendChild(icon);
    }
  }

  function getConsumableHealAmount(item) {
    const id = typeof item === 'string' ? item : String(item?.itemId || item?.id || item?.item_id || '');
    const definition = editorItemCatalog.find(entry => entry.id === id) || (typeof item === 'object' ? item : {});
    const explicit = Number(definition.heal ?? definition.restoreHp ?? definition.healthRestore ?? item?.heal ?? item?.restoreHp);
    if (Number.isFinite(explicit) && explicit > 0) return Math.floor(explicit);
    const name = String(definition.name || item?.name || id).toLocaleLowerCase('ru-RU');
    const key = (id + ' ' + name).toLocaleLowerCase('ru-RU');
    if (/health_potion|health-potion|healing_potion|зелье здоровья|зелье восстановления/.test(key)) return 50;
    if (/bread|хлеб/.test(key)) return 25;
    if (/healing_herb|лечебная трава/.test(key)) return 20;
    return 0;
  }

  let inventoryItemContextMenu = null;
  function closeInventoryItemContextMenu() { inventoryItemContextMenu?.remove(); inventoryItemContextMenu = null; }
  function showInventoryItemContextMenu(index, x, y) {
    closeInventoryItemContextMenu();
    const item = ensurePlayerProfile().inventory[index];
    if (!item) return;
    const healAmount = getConsumableHealAmount(item);
    const canEquip = !!getEquipmentSlotForItem(item);
    const menu = document.createElement('div');
    menu.className = 'inventory-item-context-menu';
    menu.setAttribute('role', 'menu');
    const apply = document.createElement('button');
    apply.type = 'button'; apply.textContent = 'Применить'; apply.disabled = !canEquip && !healAmount;
    apply.addEventListener('click', event => {
      event.stopPropagation(); closeInventoryItemContextMenu();
      if (canEquip) { equipInventoryItem(index); return; }
      if (healAmount > 0) {
        const maxHp = getPlayerMaxHp();
        if (playerHp >= maxHp) { if (message) message.textContent = 'Здоровье уже полностью восстановлено.'; return; }
        const bag = ensurePlayerProfile().inventory; const current = bag[index]; if (!current) return;
        const before = playerHp; playerHp = Math.min(maxHp, playerHp + healAmount);
        const quantity = typeof current === 'string' ? 1 : Math.max(1, Number(current.quantity ?? current.count ?? 1) || 1);
        if (quantity > 1 && typeof current === 'object') current.quantity = quantity - 1; else bag.splice(index, 1);
        selectedInventoryIndex = -1; savePlayerProfile(true); updateBattleBars(); renderInventory();
        if (message) message.textContent = 'Восстановлено здоровья: +' + (playerHp - before) + ' HP.';
      }
    });
    const discard = document.createElement('button');
    discard.type = 'button'; discard.textContent = 'Выбросить';
    discard.addEventListener('click', event => {
      event.stopPropagation(); const bag = ensurePlayerProfile().inventory; const current = bag[index];
      if (!current) { closeInventoryItemContextMenu(); return; }
      const quantity = typeof current === 'string' ? 1 : Math.max(1, Number(current.quantity ?? current.count ?? 1) || 1);
      if (quantity > 1 && typeof current === 'object') current.quantity = quantity - 1; else bag.splice(index, 1);
      selectedInventoryIndex = -1; closeInventoryItemContextMenu(); savePlayerProfile(true); renderInventory();
      if (message) message.textContent = 'Предмет выброшен из инвентаря.';
    });
    menu.append(apply, discard); document.body.appendChild(menu); inventoryItemContextMenu = menu;
    const margin = 8; const rect = menu.getBoundingClientRect();
    menu.style.left = Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin)) + 'px';
    menu.style.top = Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin)) + 'px';
  }
  function ensureInventoryItemContextMenuStyles() {
    if (document.getElementById('inventoryItemContextMenuStyles')) return;
    const style = document.createElement('style'); style.id = 'inventoryItemContextMenuStyles';
    style.textContent = '.inventory-item-context-menu{position:fixed;z-index:22000;min-width:150px;padding:6px;display:grid;gap:4px;background:linear-gradient(145deg,#684326,#382316);border:1px solid #c59a55;border-radius:7px;box-shadow:0 8px 22px #000b,inset 0 0 0 1px #f2d49a22}.inventory-item-context-menu button{border:1px solid #9b7546;border-radius:4px;padding:8px 12px;background:linear-gradient(#795333,#54351f);color:#f4e4c4;font:600 13px Georgia,serif;text-align:left;cursor:pointer}.inventory-item-context-menu button:hover:not(:disabled){background:linear-gradient(#987044,#6b4829);border-color:#e2bd76}.inventory-item-context-menu button:disabled{opacity:.45;cursor:not-allowed}';
    document.head.appendChild(style);
  }
  ensureInventoryItemContextMenuStyles();
  document.addEventListener('click', event => { if (inventoryItemContextMenu && !inventoryItemContextMenu.contains(event.target)) closeInventoryItemContextMenu(); });
  document.addEventListener('contextmenu', event => { if (inventoryItemContextMenu && !inventoryItemContextMenu.contains(event.target)) closeInventoryItemContextMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeInventoryItemContextMenu(); });
  function renderInventoryDetails() {
    const host = document.getElementById('inventoryItemDetails');
    const button = document.getElementById('equipSelectedButton');
    const inventory = ensurePlayerProfile().inventory;
    const item = inventory[selectedInventoryIndex];
    if (!host || !button) return;
    host.querySelector('.inventory-item-detail-text, .inventory-item-empty')?.remove();
    if (item == null) {
      const empty = document.createElement('div');
      empty.className = 'inventory-item-empty';
      empty.textContent = 'Выбери предмет, чтобы посмотреть характеристики';
      host.prepend(empty);
      button.disabled = true;
      button.textContent = 'Надеть';
      return;
    }
    const d = getItemDisplay(item);
    const details = document.createElement('div');
    details.className = 'inventory-item-detail-text';
    const title = document.createElement('b');
    title.textContent = d.name;
    const info = document.createElement('div');
    info.textContent = [d.description, d.attack ? 'Атака +' + d.attack : '', d.defense ? 'Защита +' + d.defense : '', d.hp ? 'Здоровье +' + d.hp : ''].filter(Boolean).join(' · ') || 'Нет дополнительных характеристик';
    details.append(title, info);
    host.prepend(details);
    button.disabled = !getEquipmentSlotForItem(item);
    button.textContent = 'Надеть';
  }

  function addEquipmentItemToBag(item) {
    if (!item) return;
    const bag = ensurePlayerProfile().inventory;
    const id = typeof item === 'string' ? item : String(item.itemId || item.id || '');
    if (!id) return;
    const existingIndex = bag.findIndex(entry =>
      String(typeof entry === 'string' ? entry : entry?.itemId || entry?.id || '') === id
    );
    if (existingIndex >= 0) {
      const existing = bag[existingIndex];
      if (typeof existing === 'string') {
        bag[existingIndex] = { itemId: id, id, quantity: 2 };
      } else {
        existing.itemId = id;
        existing.id = id;
        existing.quantity = Math.max(1, Number(existing.quantity ?? existing.count ?? 1) || 1) + 1;
      }
      return;
    }
    bag.push(typeof item === 'string'
      ? { itemId: id, id, quantity: 1 }
      : { ...item, itemId: id, id, quantity: 1 });
  }

  function equipInventoryItem(index, forcedSlot = '') {
    const profile = ensurePlayerProfile();
    const bag = profile.inventory;
    const item = bag[index];
    if (!item) return false;
    const targetSlot = forcedSlot || getEquipmentSlotForItem(item);
    if (!targetSlot || (forcedSlot && getEquipmentSlotForItem(item) !== forcedSlot)) {
      if (message) message.textContent = 'Этот предмет нельзя надеть в выбранный слот.';
      return false;
    }
    const oldEquipment = profile.equipment[targetSlot];
    const oneItem = typeof item === 'string'
      ? { itemId: item, id: item, quantity: 1 }
      : { ...item, itemId: item.itemId || item.id, id: item.itemId || item.id, quantity: 1 };
    const quantity = typeof item === 'string' ? 1 : Math.max(1, Number(item.quantity ?? item.count ?? 1) || 1);
    // Перемещаем ровно одну единицу из сумки в слот экипировки.
    if (quantity > 1 && typeof item === 'object') {
      item.quantity = quantity - 1;
    } else {
      bag.splice(index, 1);
    }
    if (oldEquipment) addEquipmentItemToBag(oldEquipment);
    profile.equipment[targetSlot] = oneItem;
    playerHp = Math.min(playerHp, getPlayerMaxHp());
    selectedInventoryIndex = -1;
    savePlayerProfile(true);
    updateBattleBars();
    renderInventory();
    return true;
  }

  function unequipItem(slotId) {
    const profile = ensurePlayerProfile();
    const item = profile.equipment[slotId];
    if (!item) return;
    const itemId = typeof item === 'string' ? item : String(item.itemId || item.id || '');
    const alreadyStacked = profile.inventory.some(entry =>
      String(typeof entry === 'string' ? entry : entry?.itemId || entry?.id || '') === itemId
    );
    if (profile.inventory.length >= 80 && !alreadyStacked) {
      if (message) message.textContent = 'В рюкзаке нет свободной ячейки.';
      return;
    }
    addEquipmentItemToBag(item);
    delete profile.equipment[slotId];
    savePlayerProfile(true);
    updateBattleBars();
    renderInventory();
  }

  function renderInventory() {
    if (inventoryAvatar) inventoryAvatar.textContent = player.emoji || classIcons[playerClass] || '🧙';
    if (inventoryPlayerName) inventoryPlayerName.textContent = playerNickname || 'Игрок';
    if (inventoryPlayerRaceClass) inventoryPlayerRaceClass.textContent = `${raceNames[playerRace] || 'Человек'} · ${classNames[playerClass] || 'Волшебник'}`;
    const bonuses = getEquipmentBonuses();
    const maxHp = getPlayerMaxHp();
    if (inventoryPlayerHp) inventoryPlayerHp.style.width = `${Math.max(0, Math.min(100, playerHp / maxHp * 100))}%`;
    if (inventoryPlayerHpText) inventoryPlayerHpText.textContent = `${Math.max(0, Number(playerHp) || 0)} / ${maxHp}`;
    if (inventoryPlayerCoins) inventoryPlayerCoins.textContent = String(Math.max(0, Number(coins) || 0));
    renderGlyphsTree();
    const attackValue = document.getElementById('equipmentAttackValue');
    const defenseValue = document.getElementById('equipmentDefenseValue');
    const hpValue = document.getElementById('equipmentHpValue');
    if (attackValue) attackValue.textContent = String(bonuses.attack);
    if (defenseValue) defenseValue.textContent = String(bonuses.defense);
    if (hpValue) hpValue.textContent = String(bonuses.hp);

    const equipment = ensurePlayerProfile().equipment;
    document.querySelectorAll('[data-equipment-slot]').forEach(slot => {
      const slotId = slot.dataset.equipmentSlot;
      const item = equipment[slotId];
      slot.replaceChildren();
      if (item) {
        appendItemArt(slot, item);
        const d = getItemDisplay(item);
        slot.title = `${d.name} · Атака +${d.attack} · Защита +${d.defense} · Здоровье +${d.hp}`;
        slot.classList.add('has-item');
      } else {
        const mark = document.createElement('span');
        mark.className = 'empty-slot-mark';
        mark.textContent = '✧';
        slot.appendChild(mark);
        slot.title = 'Пустой слот — перетащи сюда подходящий предмет';
        slot.classList.remove('has-item');
      }
    });

    if (inventoryGrid) {
      inventoryGrid.replaceChildren();
      const items = ensurePlayerProfile().inventory;
      for (let index = 0; index < 80; index++) {
        const slot = document.createElement('div');
        slot.className = 'inventory-slot';
        slot.dataset.inventoryIndex = String(index);
        slot.setAttribute('role', 'gridcell');
        slot.setAttribute('aria-label', `Ячейка ${index + 1}`);
        const item = items[index];
        if (item != null) {
          slot.classList.add('has-item');
          if (index === selectedInventoryIndex) slot.classList.add('selected');
          appendItemArt(slot, item);
          const quantity = typeof item === 'string' ? 1 : Math.max(1, Number(item.quantity ?? item.count ?? 1) || 1);
          const d = getItemDisplay(item);
          if (quantity > 1) {
            const badge = document.createElement('span');
            badge.className = 'inventory-slot-count';
            badge.textContent = String(quantity);
            slot.appendChild(badge);
          }
          slot.title = `${d.name}${quantity > 1 ? ' × ' + quantity : ''}`;
          slot.setAttribute('aria-label', `Ячейка ${index + 1}: ${d.name}, количество ${quantity}`);
          slot.draggable = true;
          slot.addEventListener('dragstart', event => {
            event.dataTransfer.setData('text/plain', String(index));
            event.dataTransfer.effectAllowed = 'move';
          });
          slot.addEventListener('click', () => {
            selectedInventoryIndex = index;
            renderInventory();
          });
          slot.addEventListener('contextmenu', event => {
            event.preventDefault(); event.stopPropagation(); selectedInventoryIndex = index;
            renderInventory(); showInventoryItemContextMenu(index, event.clientX, event.clientY);
          });
        }
        inventoryGrid.appendChild(slot);
      }
    }
    renderInventoryDetails();
  }

  document.querySelectorAll('[data-equipment-slot]').forEach(slot => {
    slot.addEventListener('click', () => unequipItem(slot.dataset.equipmentSlot));
    slot.addEventListener('dragover', event => { event.preventDefault(); slot.classList.add('drag-over'); });
    slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
    slot.addEventListener('drop', event => {
      event.preventDefault(); slot.classList.remove('drag-over');
      const rawIndex = event.dataTransfer.getData('text/plain');
      if (!/^\d+$/.test(rawIndex)) return;
      const index = Number(rawIndex);
      if (Number.isInteger(index)) equipInventoryItem(index, slot.dataset.equipmentSlot);
    });
  });
  document.getElementById('equipSelectedButton')?.addEventListener('click', () => {
    if (selectedInventoryIndex >= 0) equipInventoryItem(selectedInventoryIndex);
  });

  const mapPortalList = document.getElementById('mapPortalList');
  const mapPortalTooltip = document.getElementById('mapPortalTooltip');
  const mapViewWorldButton = document.getElementById('mapViewWorldBtn');
  const mapViewIslandButton = document.getElementById('mapViewIslandBtn');
  const mapCurrentAreaTitle = document.getElementById('mapCurrentAreaTitle');
  const mapMainHeading = document.getElementById('mapMainHeading');
  const mapPortalIntro = document.getElementById('mapPortalIntro');
  const mapPanelHint = document.getElementById('mapPanelHint');

  function renderMapPortalList() {
    if (!mapPortalList) return;
    mapPortalList.replaceChildren();

    const sidebarHeading = mapPortalList.closest('.map-portal-sidebar')?.querySelector('h3');
    const activePortal = portalMapSelectionMode
      ? portalSourceCollider
      : selectedMapPortalData || editorColliders.find(item =>
          item && String(item.id || '') === selectedMapPortalId &&
          (item.type === 'portal' || item.kind === 'portal' || item.action === 'teleport')
        );

    if (activePortal) {
      if (sidebarHeading) sidebarHeading.textContent = 'Куда телепортироваться';
      if (mapPortalIntro) {
        const portalName = getPortalMapName(activePortal);
        mapPortalIntro.textContent = `Выбери точку назначения из портала «${portalName}».`;
      }

      const backButton = document.createElement('button');
      backButton.type = 'button';
      backButton.className = 'map-portal-entry map-portal-back';
      const backTitle = document.createElement('strong');
      backTitle.textContent = '← Все порталы';
      const backDescription = document.createElement('small');
      backDescription.textContent = 'Вернуться к списку порталов';
      backButton.append(backTitle, backDescription);
      backButton.addEventListener('click', () => {
        selectedMapPortalId = '';
        selectedMapPortalData = null;
        if (portalMapSelectionMode) {
          portalMapSelectionMode = false;
          portalSourcePortalId = '';
          portalSourceCollider = null;
        }
        mapPanelContent?.classList.remove('map-portal-select-mode');
        renderLargeMapView();
      });
      mapPortalList.appendChild(backButton);

      const destinations = getPortalDestinations(activePortal);
      if (!destinations.length) {
        const empty = document.createElement('p');
        empty.className = 'map-portal-empty';
        empty.textContent = 'У этого портала пока не настроены точки назначения.';
        mapPortalList.appendChild(empty);
      }

      destinations.forEach(destination => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'map-portal-entry map-destination-entry';

        const name = document.createElement('strong');
        name.textContent = destination.name;

        const description = document.createElement('small');
        description.textContent = destination.worldId && destination.worldId !== currentWorldId
          ? `Перейти в другой мир · ${destination.worldId}`
          : `Перейти · X: ${Math.round(destination.x)} · Y: ${Math.round(destination.y)}`;

        button.append(name, description);
        button.addEventListener('click', () => {
          worldPanelOverlay?.classList.remove('open');
          teleportPlayer(destination);
        });
        mapPortalList.appendChild(button);
      });
      return;
    }

    if (sidebarHeading) sidebarHeading.textContent = 'Точки телепортации';
    if (mapPortalIntro) {
      mapPortalIntro.textContent = 'Выбери портал, чтобы увидеть все доступные направления, включая подземелья.';
    }

    const portals = getMapPortalObjects(mapViewMode === 'local' ? 'local' : 'island');
    if (!portals.length) {
      const empty = document.createElement('p');
      empty.className = 'map-portal-empty';
      empty.textContent = 'На этой карте пока нет точек телепортации.';
      mapPortalList.appendChild(empty);
    }

    portals.forEach(portal => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'map-portal-entry';
      if (String(portal.id || '') === selectedMapPortalId) button.classList.add('selected');

      const name = document.createElement('strong');
      name.textContent = getPortalMapName(portal);

      const description = document.createElement('small');
      description.textContent = 'Нажми, чтобы посмотреть направления';

      button.append(name, description);
      button.addEventListener('click', () => {
        const point = getPortalMapPoint(portal);
        if (mapViewMode === 'world' || mapViewMode === 'island') {
          setMapViewMode('local', point.x);
        }
        selectedMapPortalId = String(portal.id || '');
        selectedMapPortalData = portal;
        renderLargeMapView();
      });
      mapPortalList.appendChild(button);
    });

    if (mapViewMode === 'world') {
      const heading = document.createElement('div');
      heading.className = 'map-portal-subheading';
      heading.textContent = 'Другие острова';
      mapPortalList.appendChild(heading);
      [
        { title: '7 класс', subtitle: 'Учебный мир пока не подключён' },
        { title: '8 класс', subtitle: 'Учебный мир пока не подключён' }
      ].forEach(item => {
        const row = document.createElement('div');
        row.className = 'map-future-island';
        const strong = document.createElement('strong');
        strong.textContent = item.title;
        const small = document.createElement('small');
        small.textContent = item.subtitle;
        row.append(strong, small);
        mapPortalList.appendChild(row);
      });
    }
  }

  function updateMapViewLabels() {
    const islandName = currentWorldId === 'main' ? '9 класс · Основной мир' : String(editorLevel?.name || 'Отдельный мир');
    const focusX = typeof mapAreaFocusX === 'number' && Number.isFinite(mapAreaFocusX) ? mapAreaFocusX : player.x;
    const areaName = getAreaNameForX(focusX);

    if (mapViewIslandButton) mapViewIslandButton.textContent = islandName;
    if (mapCurrentAreaTitle) {
      mapCurrentAreaTitle.textContent = mapViewMode === 'world' ? 'Все острова' : mapViewMode === 'island' ? islandName : areaName;
    }
    if (mapMainHeading) {
      mapMainHeading.textContent = mapViewMode === 'world' ? 'Все острова' : mapViewMode === 'island' ? islandName : areaName;
    }
    if (worldPanelTitle) {
      worldPanelTitle.textContent = mapViewMode === 'world' ? 'Карта всего мира' : mapViewMode === 'island' ? 'Карта — ' + islandName : 'Карта — ' + areaName;
    }

    mapPanelContent?.classList.toggle('map-world-view', mapViewMode === 'world');
    mapPanelContent?.classList.toggle('map-local-view', mapViewMode === 'local');
    mapPanelContent?.classList.toggle('map-portal-select-mode', portalMapSelectionMode);
    mapViewWorldButton?.classList.toggle('active', mapViewMode === 'world');
    mapViewIslandButton?.classList.toggle('active', mapViewMode === 'island');

    if (mapPortalIntro) {
      mapPortalIntro.textContent = portalMapSelectionMode
        ? 'Выбери направление в списке справа, чтобы переместиться.'
        : 'Золотые точки показывают порталы, кружки и звёзды — местонахождение НПС.';
    }
    if (mapPanelHint) {
      mapPanelHint.textContent = portalMapSelectionMode
        ? 'Выбери точку назначения в правой панели, чтобы попасть в нужную локацию или подземелье.'
        : mapViewMode === 'world'
          ? 'На верхнем острове расположен основной мир 9 класса. Нажми «9 класс», чтобы открыть его карту.'
          : mapViewMode === 'island'
            ? 'Нажми на портал, чтобы рассмотреть территорию, где он находится.'
            : 'На карте отмечены порталы и НПС. Звёздочка означает, что задание этого НПС уже выполнено.';
    }
  }

  function warmMapImagesForView() {
    const sources = [...new Set(editorMapObjects.filter(obj => obj?.src && obj.visible !== false).map(obj => obj.src))];
    if (!sources.length) return;
    let index = 0;
    const workers = Array.from({ length: Math.min(4, sources.length) }, async () => {
      while (index < sources.length) {
        const src = sources[index++];
        await waitForImageReady(getEditorImage(src));
      }
    });
    Promise.all(workers).then(() => {
      if (worldPanelOverlay?.classList.contains('open') && !mapPanelContent?.hidden) renderLargeMapView();
    }).catch(error => console.warn('[World Map] Не удалось полностью подготовить карту:', error));
  }

  function renderLargeMapView() {
    if (!largeMapCanvas) return;
    updateMapViewLabels();
    const artwork = document.getElementById('worldMapArtwork');
    const gradeSevenHotspot = document.getElementById('mapGradeSevenHotspot');
    const gradeEightHotspot = document.getElementById('mapGradeEightHotspot');
    const gradeNineHotspot = document.getElementById('mapGradeNineHotspot');
    const showArtwork = mapViewMode === 'world' && !portalMapSelectionMode;
    if (artwork) artwork.hidden = !showArtwork;
    if (gradeSevenHotspot) gradeSevenHotspot.hidden = !showArtwork;
    if (gradeEightHotspot) gradeEightHotspot.hidden = !showArtwork;
    if (gradeNineHotspot) gradeNineHotspot.hidden = !showArtwork;
    largeMapCanvas.hidden = showArtwork;
    if (!showArtwork) {
      renderWorldMap(largeMapCanvas.getContext('2d'), largeMapCanvas, 1, { mode: mapViewMode });
    }
    mapPortalList?.closest('.map-portal-sidebar')?.toggleAttribute('hidden', showArtwork);
    renderMapPortalList();
  }

  function setMapViewMode(mode, focusX = null) {
    mapViewMode = ['local', 'island', 'world'].includes(mode) ? mode : 'local';
    mapAreaFocusX = mapViewMode === 'local'
      ? (focusX !== null && focusX !== undefined && Number.isFinite(Number(focusX)) ? Number(focusX) : player.x)
      : null;
    selectedMapPortalId = '';
    selectedMapPortalData = null;
    if (mapPortalTooltip) mapPortalTooltip.hidden = true;
    renderLargeMapView();
  }

  function openPortalMapSelection(collider) {
    portalMapSelectionMode = true;
    portalSourcePortalId = String(collider?.id || '');
    portalSourceCollider = collider || null;
    openWorldPanel('map');
    setMapViewMode('island');
    selectedMapPortalId = portalSourcePortalId;
    selectedMapPortalData = portalSourceCollider;
    renderLargeMapView();
  }

  function openWorldPanel(type) {
    if (!worldPanelOverlay) return;
    const isMap = type === 'map';
    worldPanelTitle.textContent = isMap ? 'Карта' : 'Инвентарь';
    inventoryPanelContent.hidden = isMap;
    mapPanelContent.hidden = !isMap;
    worldPanelElement?.classList.toggle('inventory-mode', !isMap);
    worldPanelElement?.classList.toggle('map-mode', isMap);
    worldPanelOverlay.classList.add('open');
    if (isMap) {
      setMapViewMode('world');
      warmMapImagesForView();
    } else {
      renderInventory();
    }
  }

  mapViewWorldButton?.addEventListener('click', () => setMapViewMode('world'));
  mapViewIslandButton?.addEventListener('click', () => setMapViewMode('island'));

  function openGradeWorldFromMap(worldId, gradeLabel) {
    portalMapSelectionMode = false;
    portalSourcePortalId = '';
    portalSourceCollider = null;
    selectedMapPortalId = '';
    selectedMapPortalData = null;

    if (String(currentWorldId) !== String(worldId)) {
      const target = new URL(window.location.href);
      target.searchParams.set('world', worldId);
      // Общая точка входа для выбранного учебного мира.
      target.searchParams.set('x', '1600');
      target.searchParams.set('y', '1570');
      window.location.assign(target.toString());
      return;
    }

    setMapViewMode('island');
  }

  document.getElementById('mapGradeSevenHotspot')?.addEventListener('click', () => {
    openGradeWorldFromMap(WORLD_FILES.grade7.worldId, '7 класс');
  });

  document.getElementById('mapGradeNineHotspot')?.addEventListener('click', () => {
    openGradeWorldFromMap('main', '9 класс');
  });

  document.getElementById('mapGradeEightHotspot')?.addEventListener('click', () => {
    if (mapPanelHint) {
      mapPanelHint.textContent = 'Мир 8 класса пока не подключён. Кнопка уже добавлена; переход заработает после добавления файла мира 8 класса.';
    }
  });

  function findMapPortalAtPointer(event) {
    if (!largeMapCanvas) return null;
    const rect = largeMapCanvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (largeMapCanvas.width / Math.max(1, rect.width));
    const y = (event.clientY - rect.top) * (largeMapCanvas.height / Math.max(1, rect.height));
    let nearest = null;
    let bestDistance = 25;
    for (const marker of mapPortalMarkers) {
      const distance = Math.hypot(x - marker.x, y - marker.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        nearest = marker;
      }
    }
    return nearest ? { marker: nearest, rect } : null;
  }

  function isPointerInsideIslandCard(event) {
    if (!largeMapCanvas || !mapIslandCardBounds) return false;
    const rect = largeMapCanvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (largeMapCanvas.width / Math.max(1, rect.width));
    const y = (event.clientY - rect.top) * (largeMapCanvas.height / Math.max(1, rect.height));
    return x >= mapIslandCardBounds.left && x <= mapIslandCardBounds.right &&
      y >= mapIslandCardBounds.top && y <= mapIslandCardBounds.bottom;
  }

  largeMapCanvas?.addEventListener('pointermove', event => {
    const found = findMapPortalAtPointer(event);
    if (!mapPortalTooltip) return;
    if (!found) {
      mapPortalTooltip.hidden = true;
      return;
    }

    mapPortalTooltip.textContent = found.marker.name;
    const anchorX = found.marker.x * (found.rect.width / largeMapCanvas.width);
    const anchorY = found.marker.y * (found.rect.height / largeMapCanvas.height);
    const tooltipWidth = mapPortalTooltip.offsetWidth || 160;
    const tooltipHeight = mapPortalTooltip.offsetHeight || 28;
    mapPortalTooltip.style.left = Math.max(8, Math.min(largeMapCanvas.clientWidth - tooltipWidth - 8, anchorX + 12)) + 'px';
    mapPortalTooltip.style.top = Math.max(8, Math.min(largeMapCanvas.clientHeight - tooltipHeight - 8, anchorY - tooltipHeight - 8)) + 'px';
    mapPortalTooltip.hidden = false;
  });

  largeMapCanvas?.addEventListener('pointerleave', () => {
    if (mapPortalTooltip) mapPortalTooltip.hidden = true;
  });
  largeMapCanvas?.addEventListener('click', event => {
    const found = findMapPortalAtPointer(event);

    if (found) {
      // При открытии карты через игровой портал направления уже показаны справа.
      // Клик по точке на карте не должен обходить настроенный список назначений.
      if (portalMapSelectionMode) return;

      const marker = found.marker;
      const portal = editorColliders.find(item =>
        item && String(item.id || '') === marker.id &&
        (item.type === 'portal' || item.kind === 'portal' || item.action === 'teleport')
      ) || {
        id: marker.id,
        type: 'portal',
        name: marker.name,
        destinations: marker.destinations || []
      };

      if (mapViewMode === 'world' || mapViewMode === 'island') {
        setMapViewMode('local', marker.worldX);
      }
      selectedMapPortalId = marker.id;
      selectedMapPortalData = portal;
      renderLargeMapView();
      return;
    }

    if (mapViewMode === 'world' && isPointerInsideIslandCard(event)) {
      setMapViewMode('island');
    }
  });

  document.querySelectorAll('[data-world-panel]').forEach(button => {
    button.addEventListener('click', () => openWorldPanel(button.dataset.worldPanel));
  });
  function closeWorldPanel() {
    if (portalMapSelectionMode) {
      closePortalMenu();
      return;
    }
    worldPanelOverlay?.classList.remove('open');
  }
  document.getElementById('worldPanelClose')?.addEventListener('click', closeWorldPanel);
  document.getElementById('equipmentPanelClose')?.addEventListener('click', closeWorldPanel);
  worldPanelOverlay?.addEventListener('click', event => {
    if (event.target === worldPanelOverlay) closeWorldPanel();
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
    updateMobs(dt);
    updateOtherPlayers(dt);
    if (timestamp - lastProfileSave > PROFILE_AUTOSAVE_INTERVAL) savePlayerProfile();
    updateCamera();
    updateQuestGuideRoute(timestamp);
    warmCurrentAreaImages();
    draw();

    if (timestamp - lastMiniMapTime > 180) {
      drawMiniMap();
      lastMiniMapTime = timestamp;
    }

    requestAnimationFrame(loop);
  }

     // =========================================================
  // ЗАГРУЗОЧНЫЙ ЭКРАН
  // =========================================================

  const loadingStyle = document.createElement('style');

  loadingStyle.textContent = `
    #ballomaniaLoadingScreen {
      position: fixed;
      inset: 0;
      z-index: 999999;
      overflow: hidden;
      background: #101923;
      opacity: 1;
      visibility: visible;
      transition: opacity .45s ease, visibility .45s ease;
      font-family: Arial, sans-serif;
    }

    #ballomaniaLoadingScreen.hidden {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
    }

    #ballomaniaLoadingBackground {
      position: absolute;
      inset: 0;
      background-image: url("assets/interface/backgrounds/background.png");
      background-position: center;
      background-repeat: no-repeat;
      background-size: cover;
    }

    #ballomaniaLoadingBottom {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      padding: 22px 24px 25px;
      background: linear-gradient(
        to top,
        rgba(0, 0, 0, .88),
        rgba(0, 0, 0, .48),
        transparent
      );
    }

    #ballomaniaLoadingText {
      margin: 0 auto 12px;
      max-width: 700px;
      color: #fff;
      text-align: center;
      font-size: 14px;
      font-weight: bold;
      text-shadow: 0 2px 5px #000;
    }

    #ballomaniaLoadingTrack {
      width: min(700px, 90vw);
      height: 13px;
      margin: 0 auto;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,.65);
      border-radius: 10px;
      background: rgba(0,0,0,.65);
      box-shadow: 0 2px 8px #000;
    }

    #ballomaniaLoadingFill {
      width: 0%;
      height: 100%;
      border-radius: 10px;
      background: linear-gradient(
        90deg,
        #4b9bd1,
        #8bd6ff,
        #d5f4ff
      );
      box-shadow: 0 0 12px rgba(100,190,255,.75);
      transition: width .2s ease;
    }
  `;

  document.head.appendChild(loadingStyle);

  const loadingScreen = document.createElement('div');
  loadingScreen.id = 'ballomaniaLoadingScreen';

  const loadingBackground = document.createElement('div');
  loadingBackground.id = 'ballomaniaLoadingBackground';

  const loadingBottom = document.createElement('div');
  loadingBottom.id = 'ballomaniaLoadingBottom';

  const loadingText = document.createElement('div');
  loadingText.id = 'ballomaniaLoadingText';
  loadingText.textContent = 'Загрузка мира...';

  const loadingTrack = document.createElement('div');
  loadingTrack.id = 'ballomaniaLoadingTrack';

  const loadingFill = document.createElement('div');
  loadingFill.id = 'ballomaniaLoadingFill';

  loadingTrack.appendChild(loadingFill);
  loadingBottom.append(loadingText, loadingTrack);
  loadingScreen.append(loadingBackground, loadingBottom);

  // Показываем заставку только на этапе подготовки игрового мира.
  // Ожидание загрузки всех изображений в неё не входит: ресурсы догружаются в фоне.
  document.body.appendChild(loadingScreen);

  let loadingProgress = 0;

  function setLoadingProgress(value, text) {
    loadingProgress = Math.max(
      0,
      Math.min(100, Number(value) || 0)
    );

    loadingFill.style.width = `${loadingProgress}%`;

    if (text) {
      loadingText.textContent = text;
    }
  }

  const loadingProgressTimer = window.setInterval(() => {
    if (loadingProgress < 90) {
      const difference = 90 - loadingProgress;
      const increase = Math.max(0.25, difference * 0.035);

      setLoadingProgress(
        Math.min(90, loadingProgress + increase),
        'Загрузка мира...'
      );
    }
  }, 120);

  function finishLoadingScreen(text = 'Мир загружен!') {
    window.clearInterval(loadingProgressTimer);

    setLoadingProgress(100, text);

    window.setTimeout(() => {
      loadingScreen.classList.add('hidden');

      window.setTimeout(() => {
        loadingScreen.remove();
        loadingStyle.remove();
      }, 500);
    }, 300);
  }

  // =========================================================
  // МУЗЫКА В ЗАВИСИМОСТИ ОТ МЕСТОПОЛОЖЕНИЯ
  // =========================================================

  const WORLD_MUSIC = {
    forest: 'music/03 - Crossroad at Dawn.mp3',
    capital: 'music/05 - Merchant Ships From The East.mp3'
  };

  const worldMusic = new Audio();

  worldMusic.loop = true;
  worldMusic.volume = 0.35;
  worldMusic.preload = 'auto';

  let activeMusicLocation = '';
  let musicUnlocked = false;

  function getMusicLocation() {
    return player.x >= natureStartX
      ? 'forest'
      : 'capital';
  }

  function updateWorldMusic(force = false) {
    const location = getMusicLocation();

    if (!force && location === activeMusicLocation) {
      return;
    }

    activeMusicLocation = location;

    const musicFile = WORLD_MUSIC[location];

    if (!musicFile) return;

    worldMusic.pause();
    worldMusic.src = musicFile;
    worldMusic.load();

    if (musicUnlocked) {
      const playback = worldMusic.play();

      if (playback && typeof playback.catch === 'function') {
        playback.catch(error => {
          console.warn(
            '[World Music] Не удалось запустить музыку:',
            error
          );
        });
      }
    }

    console.info(
      `[World Music] Местность: ${location}; трек: ${musicFile}`
    );
  }

  function unlockWorldMusic() {
    if (musicUnlocked) return;

    musicUnlocked = true;
    updateWorldMusic(true);
  }

  document.addEventListener('pointerdown', unlockWorldMusic);
  document.addEventListener('keydown', unlockWorldMusic);

  worldMusic.addEventListener('error', () => {
    console.warn(
      '[World Music] Не удалось загрузить музыкальный файл:',
      worldMusic.src
    );
  });

  const musicLocationTimer = window.setInterval(() => {
    updateWorldMusic();
  }, 250);

  // =========================================================
  // ИСХОДНАЯ ФУНКЦИЯ ЗАПУСКА ИГРЫ
  // =========================================================


  // Внутриигровая почта. Чтение доступно всем игрокам, отправка — только администратору.
  let mailboxAdmin = false;
  let mailboxNicknameColor = String(playerNickname || '').trim().toLocaleLowerCase('en-US') === 'xxx_cucumber_xxx' ? '#ffd84d' : '#f0e4c5';
  let mailboxUI = null;
  let mailboxRows = [];

  async function mailboxCall(fn,args={}) {
    if(!globalSupabase||!currentAccountId||!accountSessionToken) throw new Error('Войди в аккаунт.');
    const {data,error}=await globalSupabase.schema('public').rpc(fn,{p_session_token:accountSessionToken,...args});
    if(error) throw error;
    return data;
  }

  function ensureMailbox() {
    if(mailboxUI) return mailboxUI;
    const style=document.createElement('style');
    style.textContent=`
      .bal-mail-btn{position:absolute;z-index:43;right:18px;top:16px;width:46px;height:46px;border-radius:50%;border:2px solid #d6bd7d;background:linear-gradient(145deg,#655238,#211b13);color:#fff0c6;cursor:pointer;box-shadow:0 3px 12px #000b;font-size:22px}
      .bal-mail-count{position:absolute;right:-3px;top:-3px;background:#a83228;color:white;border-radius:12px;padding:2px 5px;font:10px Arial}
      .bal-mail-panel{display:none;position:absolute;z-index:44;right:14px;top:70px;bottom:12px;width:min(390px,calc(100% - 28px));max-height:none;overflow:hidden;border:2px ridge #9b8155;background:#211f19;color:#eee3c9;box-shadow:0 14px 40px #000d;font-family:Georgia,serif;grid-template-rows:auto 1fr auto}
      .bal-mail-panel.open{display:grid}
      .bal-mail-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:#403727;border-bottom:1px solid #8b754e}
      .bal-mail-head strong{font-size:16px;color:#f3dfb4}
      .bal-mail-head-actions{display:flex;gap:6px}
      .bal-mail-head button,.bal-mail-compose-toggle{background:#211f19;color:#f0dfbd;border:1px solid #8a7650;border-radius:5px;padding:6px 9px;cursor:pointer}
      .bal-mail-list{overflow:auto;min-height:0}
      .bal-mail-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 8px;width:100%;padding:12px;border:0;border-bottom:1px solid #6f5b3d;background:#ffffff08;color:#eee3c9;text-align:left;cursor:pointer}
      .bal-mail-row:hover{background:#ffffff15}
      .bal-mail-row.unread{background:#d7b65f12;border-left:3px solid #d7b65f;padding-left:9px}
      .bal-mail-row strong{font: bold 13px Arial,sans-serif;color:#f3dfb4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bal-mail-row small{font:10px Arial,sans-serif;color:#b9aa8d;white-space:nowrap}
      .bal-mail-row span{grid-column:1/-1;font:11px Arial,sans-serif;color:#b9aa8d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bal-mail-empty{padding:18px;text-align:center;color:#b9aa8d;font:12px Arial}
      .bal-mail-detail,.bal-mail-compose-view{display:none;min-height:0;overflow:auto;padding:14px}
      .bal-mail-detail.open,.bal-mail-compose-view.open{display:block}
      .bal-mail-detail h3{margin:12px 0 6px;color:#f3dfb4;font: bold 17px Arial}
      .bal-mail-detail small{color:#b9aa8d;font:11px Arial}
      .bal-mail-detail p{margin-top:18px;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.55 Arial;color:#eee3c9}
      .bal-mail-compose-toggle{display:none}
      .bal-mail-compose-toggle.show{display:inline-block}
      .bal-mail-compose-view input,.bal-mail-compose-view textarea,.bal-mail-compose-view select{box-sizing:border-box;width:100%;margin:7px 0;padding:9px;background:#242018;color:#f2e8d5;border:1px solid #756344;border-radius:4px}
      .bal-mail-compose-view textarea{min-height:150px;resize:vertical}
      .bal-mail-compose-view button{padding:8px 12px;background:#604c2f;color:#fff0c6;border:1px solid #b49a65;border-radius:5px;cursor:pointer}
      .bal-mail-status{margin:0;padding:7px 10px;color:#d9c38f;font:11px Arial;background:#191710;border-top:1px solid #55472f}
      @media(max-width:560px){.bal-mail-btn{right:10px;top:10px;width:40px;height:40px}.bal-mail-panel{right:8px;top:58px;bottom:8px;width:calc(100% - 16px)}}
    `;
    document.head.appendChild(style);

    const btn=document.createElement('button');
    btn.className='bal-mail-btn';btn.type='button';btn.title='Почта';btn.setAttribute('aria-label','Почта');btn.textContent='✉';
    const badge=document.createElement('span');badge.className='bal-mail-count';badge.hidden=true;badge.textContent='0';btn.appendChild(badge);
    const panel=document.createElement('section');panel.className='bal-mail-panel';
    panel.innerHTML=`
      <div class="bal-mail-head"><strong>Почта</strong><div class="bal-mail-head-actions"><button type="button" class="bal-mail-compose-toggle">Написать</button><button type="button" class="bal-mail-close" aria-label="Закрыть">×</button></div></div>
      <div class="bal-mail-list"><div class="bal-mail-empty">Загрузка…</div></div>
      <div class="bal-mail-detail"><button type="button" class="bal-mail-back">← Все письма</button><h3></h3><small></small><p></p></div>
      <form class="bal-mail-compose-view"><select name="to"><option value="">Всем игрокам</option></select><input name="subject" maxlength="120" placeholder="Тема письма" required><textarea name="body" maxlength="5000" placeholder="Текст письма" required></textarea><button type="submit">Отправить</button><button type="button" class="bal-mail-cancel">Отмена</button></form>
      <p class="bal-mail-status" aria-live="polite"></p>`;
    const frame=document.querySelector('.world-frame')||document.body;frame.append(btn,panel);
    mailboxUI={
      btn,badge,panel,list:panel.querySelector('.bal-mail-list'),
      detail:panel.querySelector('.bal-mail-detail'),
      compose:panel.querySelector('.bal-mail-compose-view'),
      composeToggle:panel.querySelector('.bal-mail-compose-toggle'),
      status:panel.querySelector('.bal-mail-status')
    };
    const showView=view=>{
      mailboxUI.list.style.display=view==='list'?'block':'none';
      mailboxUI.detail.classList.toggle('open',view==='detail');
      mailboxUI.compose.classList.toggle('open',view==='compose');
      mailboxUI.status.textContent='';
    };
    btn.addEventListener('click',()=>{panel.classList.toggle('open');if(panel.classList.contains('open'))loadMailbox();});
    panel.querySelector('.bal-mail-close').addEventListener('click',()=>panel.classList.remove('open'));
    panel.querySelector('.bal-mail-back').addEventListener('click',()=>showView('list'));
    panel.querySelector('.bal-mail-cancel').addEventListener('click',()=>showView('list'));
    mailboxUI.composeToggle.addEventListener('click',()=>showView('compose'));
    mailboxUI.form=mailboxUI.compose;
    mailboxUI.form.addEventListener('submit',async e=>{
      e.preventDefault();
      if(!mailboxAdmin){mailboxUI.status.textContent='Отправлять письма может только администрация.';return;}
      const f=e.currentTarget;const d=new FormData(f);const send=f.querySelector('[type="submit"]');
      send.disabled=true;mailboxUI.status.textContent='Отправка…';
      try{
        await mailboxCall('bal_mail_send_v1',{p_recipient_nickname:String(d.get('to')||''),p_subject:String(d.get('subject')||''),p_body:String(d.get('body')||'')});
        f.reset();showView('list');mailboxUI.status.textContent='Письмо отправлено.';await loadMailbox();
      }catch(err){mailboxUI.status.textContent=err.message||'Не удалось отправить письмо.';}
      finally{send.disabled=false;}
    });
    return mailboxUI;
  }

  function openMailboxMessage(mail) {
    const ui=ensureMailbox();
    ui.list.style.display='none';ui.detail.classList.add('open');ui.compose.classList.remove('open');
    ui.detail.querySelector('h3').textContent=mail.subject||'Без темы';
    ui.detail.querySelector('small').textContent=(mail.sender_nickname||'Система')+' · '+new Date(mail.created_at).toLocaleString('ru-RU');
    ui.detail.querySelector('p').textContent=mail.body||'';
    ui.status.textContent='';
  }

  async function loadMailbox(){
    if(!currentAccountId||!accountSessionToken)return;
    const ui=ensureMailbox();ui.list.style.display='block';ui.detail.classList.remove('open');ui.compose.classList.remove('open');
    ui.list.replaceChildren();
    const loading=document.createElement('div');loading.className='bal-mail-empty';loading.textContent='Загрузка писем…';ui.list.appendChild(loading);
    try{
      const access=await mailboxCall('bal_get_player_access_v1');
      mailboxAdmin=access?.role==='admin';
      const profileColor=String(loadedAccountProfile?.nicknameColor||'');
      mailboxNicknameColor=/^#[0-9a-f]{6}$/i.test(String(access?.nickname_color||''))?access.nickname_color:(/^#[0-9a-f]{6}$/i.test(profileColor)?profileColor:'#f0e4c5');
      ui.composeToggle.classList.toggle('show',mailboxAdmin);
      const [letters,people]=await Promise.all([
        mailboxCall('bal_mail_list_v1'),
        mailboxAdmin?mailboxCall('bal_mail_recipients_v1'):Promise.resolve([])
      ]);
      if(mailboxAdmin){
        const sel=ui.compose.elements.to;sel.replaceChildren();
        const all=document.createElement('option');all.value='';all.textContent='Всем игрокам';sel.appendChild(all);
        for(const person of people||[]){const option=document.createElement('option');option.value=person.nickname;option.textContent=person.nickname;sel.appendChild(option);}
      }
      mailboxRows=Array.isArray(letters)?letters:[];
      const unread=mailboxRows.filter(mail=>!mail.read_at).length;
      ui.badge.hidden=!unread;ui.badge.textContent=unread>99?'99+':String(unread);
      ui.list.replaceChildren();
      if(!mailboxRows.length){const empty=document.createElement('div');empty.className='bal-mail-empty';empty.textContent='Писем пока нет.';ui.list.appendChild(empty);}
      for(const mail of mailboxRows){
        const row=document.createElement('button');row.type='button';row.className='bal-mail-row'+(mail.read_at?'':' unread');
        const subject=document.createElement('strong');subject.textContent=mail.subject||'Без темы';
        const date=document.createElement('small');date.textContent=new Date(mail.created_at).toLocaleDateString('ru-RU');
        const sender=document.createElement('span');sender.textContent=mail.sender_nickname||'Система';
        row.append(subject,date,sender);
        row.addEventListener('click',async()=>{
          openMailboxMessage(mail);
          if(!mail.read_at){
            mail.read_at=new Date().toISOString();row.classList.remove('unread');
            const left=mailboxRows.filter(item=>!item.read_at).length;
            ui.badge.hidden=!left;ui.badge.textContent=left>99?'99+':String(left);
            try{await mailboxCall('bal_mail_mark_read_v1',{p_mail_id:mail.id});}catch(err){console.warn('Не удалось отметить письмо прочитанным:',err);}
          }
        });
        ui.list.appendChild(row);
      }
      // Обновляем цвет локального ника и рассылаем его остальным игрокам после получения роли.
      updatePlayerHud();
      if(globalChannel&&globalOnlineReady)announceCurrentPlayer();
      draw();
    }catch(err){
      mailboxAdmin=false;
      ui.composeToggle.classList.remove('show');
      ui.list.replaceChildren();
      const error=document.createElement('div');error.className='bal-mail-empty';error.textContent=err.message||'Не удалось загрузить почту. Проверь SQL-настройку.';
      ui.list.appendChild(error);
    }
  }


  async function startGame() {
    ensureQuestJournalButton();
    // Чат временно отключён; исходная функция ensureWorldChat() и весь код чата сохранены.
    // ensureWorldChat();
    ensureSocialButtons();

    // Картинки заданий загружаются только при открытии конкретного задания.
    // Массовая предзагрузка всех заданий не должна задерживать вход в игру.

    // Инициализируем аккаунт, но не позволяем недоступному серверу
    // навсегда удерживать загрузочный экран. Одиночный мир должен открываться локально.
    await Promise.race([
      initializeAccount(),
      new Promise(resolve => window.setTimeout(() => {
        console.warn('[World] Проверка аккаунта заняла слишком много времени. Продолжаем запуск локального мира.');
        resolve(null);
      }, 10000))
    ]);
    if (currentAccountId) { ensureMailbox(); await loadMailbox(); }
    if (currentAccountId) {
      const cryptoReady = await initializeChatEncryption();
      if (cryptoReady) console.info('[Chat] Ключ шифрования личных сообщений готов.');
    }

    // Если портал не передал карту, продолжаем в последнем сохранённом мире.
    if (!hasWorldRouteOverride) {
      const savedGrade = String(loadedAccountProfile?.schoolGrade || '9');
      const profileWorldId = String(loadedAccountProfile?.worldId || getWorldForSchoolGrade(savedGrade));
      currentWorldId = /^[a-z0-9_-]{1,60}$/i.test(profileWorldId) ? profileWorldId : getWorldForSchoolGrade(savedGrade);
    }

    // Загружаем именно выбранную карту, а не основной уровень поверх неё.
    const worldLoaded = await loadEditorLevel(currentWorldId);
    if (!worldLoaded && currentWorldId !== 'main') {
      currentWorldId = 'main';
      await loadEditorLevel('main');
    }

    // Координаты из URL имеют приоритет при входе/выходе через портал.
    if (hasWorldRouteOverride && Number.isFinite(requestedWorldX)) player.x = requestedWorldX;
    else if (String(loadedAccountProfile?.worldId || 'main') === currentWorldId && Number.isFinite(Number(loadedAccountProfile?.x))) player.x = Number(loadedAccountProfile.x);
    if (hasWorldRouteOverride && Number.isFinite(requestedWorldY)) player.y = requestedWorldY;
    else if (String(loadedAccountProfile?.worldId || 'main') === currentWorldId && Number.isFinite(Number(loadedAccountProfile?.y))) player.y = Number(loadedAccountProfile.y);

    // Подготавливаем мир.
    makeWorld();
    spawnMobs();

    updateCoins();
    updateBattleBars();

    // Подключаем онлайн.
    initGlobalWorld();

    // Сохраняем прогресс и отключаем онлайн при выходе.
    window.addEventListener('pagehide', () => {
      savePlayerProfile(true);
      disconnectGlobalWorld();
    });

    window.addEventListener('resize', resize);

    // Рассчитываем камеру и сразу запускаем игровой цикл.
    // Не ждём интернет-загрузку изображений: они появляются по мере готовности.
    resize();
    warmCurrentAreaImages();
    drawMiniMap();
    draw();

    // Экран загрузки будет закрыт после первого кадра игрового мира.
    requestAnimationFrame(loop);

    // Подготовка изображений стартовой области идёт отдельно и не блокирует вход.
    waitForVisibleWorldImages().then(() => {
      warmCurrentAreaImages();
      draw();
    }).catch(error => {
      console.warn('[World] Фоновая загрузка изображений стартовой области:', error);
    });
  }

  // =========================================================
  // ЗАПУСК ИГРЫ И ЗАКРЫТИЕ ЗАГРУЗОЧНОГО ЭКРАНА
  // =========================================================

  async function launchBallomania() {
    try {
      setLoadingProgress(5, 'Подготовка игры...');

      await startGame();

      setLoadingProgress(95, 'Подготавливаем игровой мир...');

      // Музыка выбирается по координатам персонажа.
      updateWorldMusic(true);

      finishLoadingScreen('Мир загружен!');

    } catch (error) {
      console.error(
        'Ошибка запуска игрового мира:',
        error
      );

      if (message) {
        message.textContent =
          'Не удалось загрузить мир. Проверь консоль браузера.';
      }

      finishLoadingScreen('Ошибка загрузки мира');
    }
  }

  // =========================================================
  // ЗАВЕРШЕНИЕ РАБОТЫ
  // =========================================================

  window.addEventListener('pagehide', () => {
    worldMusic.pause();
    window.clearInterval(musicLocationTimer);
  });

  launchBallomania();
})();
