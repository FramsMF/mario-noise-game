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
    warrior: '🛡️', mage: '🧙', ranger: '🏹', cleric: '✨', rogue: '🗡️'
  };
  const raceNames = {
    human: 'Человек', elf: 'Эльф', dwarf: 'Дворф',
    orc: 'Орк', halfling: 'Полурослик'
  };
  const classNames = {
    warrior: 'Воин', mage: 'Волшебник', ranger: 'Лучник',
    cleric: 'Жрец', rogue: 'Разбойник'
  };

  let savedCharacter = null;
  try { savedCharacter = JSON.parse(localStorage.getItem('bal-rpg-character') || 'null'); }
  catch (_) {}

  let playerNickname = String(savedCharacter?.nickname || '').trim().slice(0, 30);
  let playerRace = String(savedCharacter?.race || 'human');
  let playerClass = String(savedCharacter?.class || 'mage');

  const nicknameOverlay = document.getElementById('nicknameOverlay');
  const nicknameInput = document.getElementById('characterNickname');
  const nicknameError = document.getElementById('nicknameError');
  const raceSelect = document.getElementById('characterRace');
  const classSelect = document.getElementById('characterClass');
  const accountEmail = document.getElementById('accountEmail');
  const accountPassword = document.getElementById('accountPassword');
  const accountSignIn = document.getElementById('accountSignIn');
  const accountSignUp = document.getElementById('accountSignUp');
  let currentAuthUser = null;
  let authBusy = false;

  if (nicknameInput && playerNickname) nicknameInput.value = playerNickname;
  if (raceSelect && savedCharacter?.race) raceSelect.value = playerRace;
  if (classSelect && savedCharacter?.class) classSelect.value = playerClass;
  if (nicknameOverlay) nicknameOverlay.classList.add('open');

  const TILE = 48;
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

  // Авторизация будет подключена к тому же клиенту Supabase,
  // который используется ниже для глобального Presence.

  // =========================================================
  // ГЛОБАЛЬНЫЙ ОНЛАЙН — SUPABASE PRESENCE
  // =========================================================
  const SUPABASE_URL = 'https://juchryyubxkuapnaqelj.supabase.co';
  const SUPABASE_PUBLIC_KEY = 'sb_publishable_l75mr1kAzXwX6aPUEvruEA_GfmLKIE-';
  const GLOBAL_CHANNEL_NAME = 'bal-open-world-global-v1';

  function getSupabaseClient() {
    if (globalSupabase) return globalSupabase;
    if (!window.supabase?.createClient) {
      throw new Error('Библиотека Supabase не загрузилась. Проверь подключение к интернету.');
    }
    globalSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
    return globalSupabase;
  }

  function showAuthMessage(text, isError = true) {
    if (!nicknameError) return;
    nicknameError.textContent = text;
    nicknameError.style.color = isError ? '#ff8d8d' : '#9be7a5';
  }

  function getProfileFromForm() {
    const nickname = String(nicknameInput?.value || '').trim().slice(0, 30);
    if (!nickname) {
      showAuthMessage('Введи игровой никнейм.');
      nicknameInput?.focus();
      return null;
    }
    return {
      nickname,
      race: raceSelect?.value || 'human',
      class: classSelect?.value || 'mage'
    };
  }

  function applyAuthenticatedProfile(user, profile) {
    if (!user) throw new Error('Supabase не вернул данные пользователя.');
    if (!profile || !String(profile.nickname || '').trim()) {
      throw new Error('У аккаунта пока нет персонажа. Введи никнейм и нажми «Создать аккаунт и персонажа» только если регистрируешься впервые.');
    }

    currentAuthUser = user;
    myCharacterId = user.id;
    loadQuestState();
    try { localStorage.setItem('bal-rpg-character-id', myCharacterId); } catch (_) {}

    playerNickname = String(profile.nickname).trim().slice(0, 30);
    playerRace = raceNames[profile.race] ? profile.race : 'human';
    playerClass = classNames[profile.class] ? profile.class : 'mage';
    player.emoji = classIcons[playerClass] || '🧙';

    const characterData = {
      nickname: playerNickname,
      race: playerRace,
      class: playerClass
    };
    try {
      localStorage.setItem('bal-rpg-character', JSON.stringify(characterData));
      localStorage.setItem('bal-character-nickname', playerNickname);
    } catch (_) {}

    if (nicknameInput) nicknameInput.value = playerNickname;
    if (raceSelect) raceSelect.value = playerRace;
    if (classSelect) classSelect.value = playerClass;
    if (nicknameOverlay) nicknameOverlay.classList.remove('open');
    if (nicknameError) nicknameError.textContent = '';

    sendPresence(true);
    sendMovement(true);
    draw();
    if (typeof updateBattleBars === 'function') updateBattleBars();
    if (typeof renderInventory === 'function') renderInventory();
    if (message) message.textContent = `Добро пожаловать, ${playerNickname}!`;
  }

  function setAuthButtonsBusy(busy) {
    authBusy = busy;
    if (accountSignIn) accountSignIn.disabled = busy;
    if (accountSignUp) accountSignUp.disabled = busy;
    if (accountSignIn) accountSignIn.textContent = busy ? 'Подожди...' : 'Войти в аккаунт';
    if (accountSignUp) accountSignUp.textContent = busy ? 'Подожди...' : 'Создать аккаунт и персонажа';
  }

  async function signInToAccount() {
    if (authBusy) return;
    const email = String(accountEmail?.value || '').trim().toLowerCase();
    const password = String(accountPassword?.value || '');
    if (!email || !password) {
      showAuthMessage('Введи электронную почту и пароль.');
      return;
    }

    setAuthButtonsBusy(true);
    showAuthMessage('Выполняется вход...', false);
    try {
      const client = getSupabaseClient();
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const profile = data.user?.user_metadata?.ballomania_profile;
      if (!profile?.nickname) {
        const enteredProfile = getProfileFromForm();
        if (!enteredProfile) {
          await client.auth.signOut();
          return;
        }
        const { data: updated, error: updateError } = await client.auth.updateUser({
          data: { ballomania_profile: enteredProfile }
        });
        if (updateError) throw updateError;
        applyAuthenticatedProfile(updated.user, enteredProfile);
      } else {
        applyAuthenticatedProfile(data.user, profile);
      }
    } catch (error) {
      console.error('Supabase sign-in error:', error);
      showAuthMessage(error?.message || 'Не удалось войти. Проверь почту и пароль.');
    } finally {
      setAuthButtonsBusy(false);
    }
  }

  async function signUpAccount() {
    if (authBusy) return;
    const email = String(accountEmail?.value || '').trim().toLowerCase();
    const password = String(accountPassword?.value || '');
    if (!email || !password) {
      showAuthMessage('Введи электронную почту и пароль.');
      return;
    }
    if (password.length < 6) {
      showAuthMessage('Пароль должен содержать не менее 6 символов.');
      return;
    }
    const profile = getProfileFromForm();
    if (!profile) return;

    setAuthButtonsBusy(true);
    showAuthMessage('Создаём аккаунт...', false);
    try {
      const client = getSupabaseClient();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { ballomania_profile: profile } }
      });
      if (error) throw error;

      if (data.session && data.user) {
        applyAuthenticatedProfile(data.user, profile);
      } else {
        showAuthMessage('Аккаунт создан, но Supabase требует подтверждение почты. Чтобы вход работал без письма, отключи Confirm email в настройках Authentication → Sign In / Providers → Email в панели Supabase.', true);
      }
    } catch (error) {
      console.error('Supabase sign-up error:', error);
      showAuthMessage(error?.message || 'Не удалось создать аккаунт.');
    } finally {
      setAuthButtonsBusy(false);
    }
  }

  async function restoreAuthSession() {
    try {
      const client = getSupabaseClient();
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      const user = data.session?.user;
      if (!user) return;
      const profile = user.user_metadata?.ballomania_profile;
      if (profile?.nickname) {
        applyAuthenticatedProfile(user, profile);
      } else {
        showAuthMessage('Сессия найдена, но профиль персонажа не заполнен. Введи никнейм и нажми «Войти в аккаунт» ещё раз.');
      }
    } catch (error) {
      console.error('Supabase session restore error:', error);
      showAuthMessage(error?.message || 'Не удалось проверить сессию аккаунта.');
    }
  }

  accountSignIn?.addEventListener('click', signInToAccount);
  accountSignUp?.addEventListener('click', signUpAccount);
  accountPassword?.addEventListener('keydown', event => {
    if (event.key === 'Enter') signInToAccount();
  });
  accountEmail?.addEventListener('keydown', event => {
    if (event.key === 'Enter') accountPassword?.focus();
  });

  // =========================================================
  // ЖУРНАЛ ЗАДАНИЙ И КВЕСТЫ НПС
  // Квесты берутся у НПС, размещённых в редакторе мира.
  // Прогресс хранится отдельно для каждого аккаунта в localStorage.
  // =========================================================
  const questJournalButton = document.getElementById('questJournalButton');
  const QUEST_STORAGE_PREFIX = 'bal-rpg-quest-state:';
  const QUEST_ITEMS = [
    { id: 'slime_gel', name: 'Слизь слайма', icon: '🟢' },
    { id: 'boar_tusk', name: 'Клык кабана', icon: '🦷' },
    { id: 'wolf_pelt', name: 'Шкура волка', icon: '🐺' },
    { id: 'healing_herb', name: 'Лечебная трава', icon: '🌿' },
    { id: 'health_potion', name: 'Зелье здоровья', icon: '🧪' },
    { id: 'mana_potion', name: 'Зелье маны', icon: '🔮' },
