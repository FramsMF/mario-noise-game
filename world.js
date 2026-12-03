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
    { id: 'magic_crystal', name: 'Магический кристалл', icon: '💎' }
  ];

  function createEmptyQuestState() {
    return {
      activeQuest: null,
      completedQuests: [],
      mobKills: { slime: 0, wolf: 0, boar: 0 },
      inventory: []
    };
  }

  function getQuestStorageKey() {
    return `${QUEST_STORAGE_PREFIX}${currentAuthUser?.id || 'guest'}`;
  }

  let questState = createEmptyQuestState();
  let questCloudSaveTimer = null;
  let questCloudSaveInFlight = false;
  let questCloudSaveQueued = false;

  function loadQuestState() {
    let saved = currentAuthUser?.user_metadata?.ballomania_profile?.questProgress || null;
    try {
      if (!saved) saved = JSON.parse(localStorage.getItem(getQuestStorageKey()) || 'null');
    } catch (error) {
      console.warn('Не удалось прочитать прогресс заданий:', error);
    }

    const next = createEmptyQuestState();
    if (saved && typeof saved === 'object') {
      next.activeQuest = saved.activeQuest && typeof saved.activeQuest === 'object'
        ? saved.activeQuest
        : null;
      next.completedQuests = Array.isArray(saved.completedQuests)
        ? saved.completedQuests.map(item => {
            if (typeof item === 'string') return { questKey: item, name: item, npcName: 'НПС', completedAt: '' };
            return item && typeof item === 'object' ? item : null;
          }).filter(Boolean)
        : [];
      next.mobKills = {
        slime: Math.max(0, Number(saved.mobKills?.slime) || 0),
        wolf: Math.max(0, Number(saved.mobKills?.wolf) || 0),
        boar: Math.max(0, Number(saved.mobKills?.boar) || 0)
      };
      next.inventory = Array.isArray(saved.inventory) ? saved.inventory : [];
    }
    questState = next;
    try { localStorage.setItem(getQuestStorageKey(), JSON.stringify(questState)); } catch (_) {}
    updateQuestButton();
    if (questJournal?.overlay?.classList.contains('open')) renderQuestJournal();
  }

  function scheduleQuestCloudSave() {
    if (!currentAuthUser) return;
    if (questCloudSaveTimer) window.clearTimeout(questCloudSaveTimer);
    questCloudSaveTimer = window.setTimeout(() => {
      questCloudSaveTimer = null;
      saveQuestStateToAccount();
    }, 900);
  }

  async function saveQuestStateToAccount() {
    if (!currentAuthUser) return;
    if (questCloudSaveInFlight) {
      questCloudSaveQueued = true;
      return;
    }

    questCloudSaveInFlight = true;
    try {
      const metadata = { ...(currentAuthUser.user_metadata || {}) };
      const oldProfile = metadata.ballomania_profile && typeof metadata.ballomania_profile === 'object'
        ? metadata.ballomania_profile
        : {};
      const questProgress = JSON.parse(JSON.stringify(questState));
      metadata.ballomania_profile = { ...oldProfile, questProgress };
      const { data, error } = await getSupabaseClient().auth.updateUser({ data: metadata });
      if (error) throw error;
      if (data?.user) currentAuthUser = data.user;
      else currentAuthUser = { ...currentAuthUser, user_metadata: metadata };
    } catch (error) {
      // Локальная копия уже сохранена, поэтому временная ошибка сети не теряет прогресс.
      console.warn('Не удалось синхронизировать журнал заданий с аккаунтом:', error);
    } finally {
      questCloudSaveInFlight = false;
      if (questCloudSaveQueued) {
        questCloudSaveQueued = false;
        scheduleQuestCloudSave();
      }
    }
  }

  function saveQuestState() {
    try {
      localStorage.setItem(getQuestStorageKey(), JSON.stringify(questState));
    } catch (error) {
      console.warn('Не удалось сохранить прогресс заданий:', error);
    }
    updateQuestButton();
    if (questJournal?.overlay?.classList.contains('open')) renderQuestJournal();
    if (worldPanelOverlay?.classList.contains('open') && !mapPanelContent?.hidden) renderInventory();
    scheduleQuestCloudSave();
  }

  function getQuestItem(itemId) {
    return QUEST_ITEMS.find(item => item.id === itemId) || {
      id: itemId || 'unknown_item', name: 'Неизвестный предмет', icon: '📦'
    };
  }

  function normalizeQuestKey(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru-RU');
  }

  function getQuestInventoryCount(itemId) {
    return questState.inventory.reduce((total, item) => {
      if (!item || item.itemId !== itemId) return total;
      return total + Math.max(0, Number(item.quantity) || 0);
    }, 0);
  }

  function addQuestItem(itemId, quantity = 1, shouldSave = true) {
    if (!itemId) return;
    const amount = Math.max(1, Math.floor(Number(quantity) || 1));
    const info = getQuestItem(itemId);
    let stack = questState.inventory.find(item => item && item.itemId === itemId);
    if (!stack) {
      stack = { itemId, name: info.name, icon: info.icon, quantity: 0 };
      questState.inventory.push(stack);
    }
    stack.name = info.name;
    stack.icon = info.icon;
    stack.quantity = Math.max(0, Number(stack.quantity) || 0) + amount;
    if (shouldSave) saveQuestState();
  }

  function removeQuestItem(itemId, quantity = 1) {
    let remaining = Math.max(1, Math.floor(Number(quantity) || 1));
    for (let index = questState.inventory.length - 1; index >= 0 && remaining > 0; index--) {
      const stack = questState.inventory[index];
      if (!stack || stack.itemId !== itemId) continue;
      const available = Math.max(0, Number(stack.quantity) || 0);
      const used = Math.min(available, remaining);
      stack.quantity = available - used;
      remaining -= used;
      if (stack.quantity <= 0) questState.inventory.splice(index, 1);
    }
    return remaining === 0;
  }

  function getMobKillSnapshot() {
    return {
      slime: questState.mobKills.slime || 0,
      wolf: questState.mobKills.wolf || 0,
      boar: questState.mobKills.boar || 0
    };
  }

  function getQuestRequirementProgress(quest) {
    const requirement = quest?.requirement || {};
    const required = Math.max(1, Number(requirement.count) || 1);

    if (requirement.type === 'item') {
      const item = getQuestItem(requirement.itemId);
      const current = getQuestInventoryCount(requirement.itemId);
      return { current, required, complete: current >= required, label: item.name, type: 'item' };
    }

    const baseline = quest?.killBaseline || { slime: 0, wolf: 0, boar: 0 };
    const kinds = requirement.mobType === 'any'
      ? ['slime', 'wolf', 'boar']
      : [(['slime', 'wolf', 'boar'].includes(requirement.mobType) ? requirement.mobType : 'slime')];
    const current = kinds.reduce((sum, kind) => {
      return sum + Math.max(0, (questState.mobKills[kind] || 0) - (Number(baseline[kind]) || 0));
    }, 0);
    const labels = { slime: 'слаймов', wolf: 'волков', boar: 'кабанов', any: 'любых противников' };
    return {
      current,
      required,
      complete: current >= required,
      label: labels[requirement.mobType] || labels.any,
      type: 'kill'
    };
  }

  function questRequirementText(quest) {
    const req = quest?.requirement || {};
    const count = Math.max(1, Number(req.count) || 1);
    if (req.type === 'item') {
      const item = getQuestItem(req.itemId);
      return `Принести ${count} шт. предмета «${item.name}» ${item.icon}`;
    }
    const labels = { slime: 'слаймов', wolf: 'волков', boar: 'кабанов', any: 'любых противников' };
    return `Победить ${count} ${labels[req.mobType] || labels.any}`;
  }

  function questRewardText(quest) {
    const reward = quest?.reward || {};
    if (reward.type === 'item') {
      const item = getQuestItem(reward.itemId);
      return `${Math.max(1, Number(reward.count) || 1)} шт. «${item.name}» ${item.icon}`;
    }
    return `${Math.max(1, Number(reward.coins) || 1)} ОГЭшек 🪙`;
  }

  function isQuestCompleted(questKey) {
    return questState.completedQuests.some(item => item?.questKey === questKey);
  }

  function updateQuestButton() {
    if (!questJournalButton) return;
    const count = questState.activeQuest ? 1 : 0;
    questJournalButton.setAttribute('aria-label', count ? `Журнал заданий. Активное задание: ${questState.activeQuest.name}` : 'Журнал заданий');
    questJournalButton.title = count ? `Задания · ${questState.activeQuest.name}` : 'Журнал заданий';
    questJournalButton.classList.toggle('has-active-quest', count > 0);
  }

  // ---------- Окно журнала заданий ----------
  let questJournal = null;
  let selectedJournalQuestKey = '';

  function ensureQuestJournal() {
    if (questJournal) return questJournal;

    const style = document.createElement('style');
    style.id = 'ballomaniaQuestStyles';
    style.textContent = `
      .quest-journal-overlay{position:fixed;inset:0;z-index:15000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(3,8,14,.78);backdrop-filter:blur(3px);font-family:Arial,sans-serif}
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
      .quest-journal-bottom{display:flex;justify-content:flex-end;padding:11px 16px;border-top:1px solid #66583f;background:#182636}
      .quest-journal-bottom button{padding:9px 20px;border:1px solid #927548;border-radius:6px;background:#344354;color:#f2ead7;cursor:pointer}
      .npc-quest-overlay{position:fixed;inset:0;z-index:14500;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(7,14,10,.78);backdrop-filter:blur(3px);font-family:Arial,sans-serif}
      .npc-quest-overlay.open{display:flex}
      .npc-quest-card{width:min(520px,96vw);max-height:88vh;overflow:auto;padding:22px;border:2px solid #c5a96a;border-radius:12px;background:linear-gradient(160deg,#304b36,#172b20);color:#f4ead2;box-shadow:0 18px 55px #000b}
      .npc-quest-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px}
      .npc-quest-head h2{margin:0;color:#f0d48e;font-size:22px}
      .npc-quest-close{width:36px;height:36px;border:1px solid #b69a5e;border-radius:8px;background:#405d3d;color:#fff;font-size:23px;cursor:pointer}
      .npc-quest-npc{margin:0 0 3px;color:#b9d4aa;font-size:13px}
      .npc-quest-description{white-space:pre-wrap;line-height:1.5;margin:13px 0;padding:12px;border-radius:8px;background:#101f17a8;border:1px solid #718b5b}
      .npc-quest-meta{font-size:13px;line-height:1.6;color:#dfebd2;margin:6px 0}
      .npc-quest-status{margin-top:13px;padding:11px;border-radius:8px;background:#18271edb;color:#ffe9ad;border:1px solid #88784f;line-height:1.45}
      .npc-quest-actions{display:flex;gap:8px;margin-top:16px}
      .npc-quest-actions button{flex:1;padding:11px;border:1px solid #c5a96a;border-radius:7px;background:#6f934a;color:#fff;font-weight:bold;cursor:pointer}
      .npc-quest-actions button.secondary{background:#354c3a;border-color:#788b6b}
      @media(max-width:640px){.quest-journal-body{grid-template-columns:120px minmax(0,1fr)}.quest-journal-sidebar{padding:9px}.quest-journal-details{padding:16px}.quest-journal-title{font-size:18px}.quest-journal-quest-title{font-size:20px}.quest-journal-entry{padding:8px;font-size:11px}}
    `;
    document.head.appendChild(style);

    const overlay = document.createElement('div');
    overlay.id = 'questJournalOverlay';
    overlay.className = 'quest-journal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Журнал заданий');

    const windowEl = document.createElement('div');
    windowEl.className = 'quest-journal-window';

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
    footer.className = 'quest-journal-bottom';
    const footerClose = document.createElement('button');
    footerClose.type = 'button';
    footerClose.textContent = 'Закрыть';
    footerClose.addEventListener('click', closeQuestJournal);
    footer.appendChild(footerClose);

    windowEl.append(header, body, footer);
    overlay.appendChild(windowEl);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) closeQuestJournal();
    });
    document.body.appendChild(overlay);

    questJournal = { overlay, sidebar, details };
    return questJournal;
  }

  function appendJournalGroup(sidebar, label, items, status) {
    const heading = document.createElement('div');
    heading.className = 'quest-journal-group-title';
    heading.textContent = label;
    sidebar.appendChild(heading);

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'quest-journal-empty-list';
      empty.textContent = status === 'active' ? 'Нет активных заданий.' : 'Выполненных заданий пока нет.';
      sidebar.appendChild(empty);
      return;
    }

    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quest-journal-entry';
      if (selectedJournalQuestKey === item.questKey) button.classList.add('active');
      const name = document.createElement('span');
      name.textContent = item.name || 'Задание без названия';
      const meta = document.createElement('small');
      meta.textContent = status === 'active' ? 'В процессе' : 'Выполнено';
      button.append(name, meta);
      button.addEventListener('click', () => {
        selectedJournalQuestKey = item.questKey;
        renderQuestJournal();
      });
      sidebar.appendChild(button);
    }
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
    if (!globalChannel || !globalOnlineReady || !playerNickname || !currentAuthUser) return;
    const now = Date.now();
    if (!force && now - presenceLastSent < 1500) return;
    presenceLastSent = now;
    globalChannel.track(multiplayerPayload()).catch(err => console.warn('Presence track failed:', err));
  }

  function sendMovement(force = false) {
    if (!globalChannel || !globalOnlineReady || !playerNickname || !currentAuthUser) return;
    const now = Date.now();
    if (!force && now - movementLastSent < 100) return;
    movementLastSent = now;
    globalChannel.send({
      type: 'broadcast', event: 'player-move', payload: multiplayerPayload()
    }).catch(err => console.warn('Movement broadcast failed:', err));
  }

  function syncOtherPlayers() {
    if (!globalChannel) return;
    const state = globalChannel.presenceState();
    const seen = new Set();
    for (const entries of Object.values(state)) {
      if (!Array.isArray(entries)) continue;
      for (const info of entries) {
        if (!info || !info.characterId || info.characterId === myCharacterId || !info.nickname) continue;
        const id = info.characterId;
        seen.add(id);
        const px = Number(info.x) || 0;
        const py = Number(info.y) || 0;
        let remote = otherPlayers.get(id);
        if (!remote) {
          remote = {
            key: id, characterId: id, nickname: info.nickname,
            race: info.race || 'human', class: info.class || 'mage',
            emoji: info.emoji || '🧙', x: px, y: py,
            targetX: px, targetY: py, lastUpdate: Date.now()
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
      if (!seen.has(id) && Date.now() - (remote.lastUpdate || 0) > 12000) otherPlayers.delete(id);
    }
  }

  function initGlobalWorld() {
    if (!window.supabase?.createClient) {
      if (message) message.textContent = 'Онлайн недоступен, но одиночный открытый мир работает.';
      return;
    }
    try {
      globalSupabase = getSupabaseClient();
      globalChannel = globalSupabase.channel(GLOBAL_CHANNEL_NAME, {
        config: { presence: { key: myPresenceKey } }
      });
      globalChannel
        .on('presence', { event: 'sync' }, syncOtherPlayers)
        .on('presence', { event: 'join' }, syncOtherPlayers)
        .on('presence', { event: 'leave' }, syncOtherPlayers)
        .on('broadcast', { event: 'player-move' }, ({ payload }) => {
          if (!payload?.characterId || payload.characterId === myCharacterId) return;
          const id = payload.characterId;
          const px = Number(payload.x) || 0;
          const py = Number(payload.y) || 0;
          let remote = otherPlayers.get(id);
          if (!remote) {
            remote = {
              key: id, characterId: id, nickname: payload.nickname || 'Игрок',
              race: payload.race || 'human', class: payload.class || 'mage',
              emoji: payload.emoji || '🧙', x: px, y: py,
              targetX: px, targetY: py, lastUpdate: Date.now()
            };
            otherPlayers.set(id, remote);
          }
          remote.nickname = payload.nickname || remote.nickname || 'Игрок';
          remote.race = payload.race || remote.race || 'human';
          remote.class = payload.class || remote.class || 'mage';
          remote.emoji = payload.emoji || remote.emoji || '🧙';
          remote.targetX = px;
          remote.targetY = py;
          remote.lastUpdate = Date.now();
        })
        .subscribe(status => {
          if (status === 'SUBSCRIBED') {
            globalOnlineReady = true;
            sendPresence(true);
            sendMovement(true);
            if (message) message.textContent = 'Ты в глобальном открытом мире. Нажми на моба, чтобы начать бой.';
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            if (message) message.textContent = 'Не удалось подключиться к онлайну. Одиночный мир продолжает работать.';
          }
        });
    } catch (err) {
      console.error('Global world connection error:', err);
      if (message) message.textContent = 'Ошибка подключения к онлайну. Одиночный мир продолжает работать.';
    }
  }

  function disconnectGlobalWorld() {
    globalOnlineReady = false;
    if (!globalChannel) return;
    try { globalChannel.untrack(); } catch (_) {}
    try { globalSupabase?.removeChannel(globalChannel); } catch (_) {}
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
  let blockedGrid = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const treeSprite = new Image();
  treeSprite.src = 'tree1.png';
  treeSprite.onload = () => draw();

  function getEditorImage(src) {
    if (!src) return null;
    if (editorImageCache.has(src)) return editorImageCache.get(src);
    const image = new Image();
    image.onload = () => { draw(); if (worldPanelOverlay?.classList.contains('open') && mapPanelContent?.hidden === false) drawLargeMap(); };
    image.onerror = () => console.warn('Не удалось загрузить изображение уровня:', src);
    image.src = src;
    editorImageCache.set(src, image);
    return image;
  }

  async function loadEditorLevel() {
    let level = null;

    // Сначала пробуем опубликованный level.json, затем локальное сохранение редактора.
    try {
      const response = await fetch(`level.json?v=${Date.now()}`, { cache: 'no-store' });
      if (response.ok) level = await response.json();
    } catch (_) {
      // Например, при запуске страницы без веб-сервера.
    }

    if (!level || level.format !== 'BallomaniaWorldLevel') {
      try {
        const saved = localStorage.getItem('ballomania-world-editor');
        if (saved) level = JSON.parse(saved);
      } catch (err) {
        console.warn('Не удалось прочитать сохранение редактора:', err);
      }
    }

    if (!level || level.format !== 'BallomaniaWorldLevel' || !level.world) {
      return false;
    }

    editorLevel = level;
    WORLD_W = Math.max(TILE, Number(level.world.width) || WORLD_W);
    WORLD_H = Math.max(TILE, Number(level.world.height) || WORLD_H);
    WORLD_COLS = Math.max(1, Math.ceil(WORLD_W / TILE));
    WORLD_ROWS = Math.max(1, Math.ceil(WORLD_H / TILE));

    editorObjects = Array.isArray(level.objects)
      ? level.objects.filter(obj => obj && obj.visible !== false)
      : [];
    editorMapObjects = editorObjects.filter(obj => obj.type === 'map');
    editorColliders = Array.isArray(level.colliders) ? level.colliders : [];

    // Природная зона начинается с первого блока карты world_*.
    const firstNatureTile = editorMapObjects
      .filter(obj => /^world_(top|bottom)_1\.png$/i.test(String(obj.name || '')))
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
      if (obj.src) getEditorImage(obj.src);
    }

    const spawn = level.spawn || {};
    if (Number.isFinite(Number(spawn.x))) player.x = Number(spawn.x);
    if (Number.isFinite(Number(spawn.y))) player.y = Number(spawn.y);
    player.x = Math.max(0, Math.min(WORLD_W - 1, player.x));
    player.y = Math.max(0, Math.min(WORLD_H - 1, player.y));

    if (message) message.textContent = 'Уровень загружен из редактора.';
    return true;
  }

  function drawEditorObject(obj) {
    if (!obj || obj.visible === false || !obj.src) return;
    const image = getEditorImage(obj.src);
    if (!image || !image.complete || !image.naturalWidth) return;

    const x = Number(obj.x || 0) - camera.x;
    const y = Number(obj.y || 0) - camera.y;
    const width = Math.max(1, Number(obj.width) || image.naturalWidth);
    const height = Math.max(1, Number(obj.height) || image.naturalHeight);
    if (x + width < -100 || y + height < -100 || x > viewW + 100 || y > viewH + 100) return;

    ctx.save();
    ctx.globalAlpha = Number.isFinite(Number(obj.opacity)) ? Number(obj.opacity) : 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x, y, width, height);
    ctx.restore();
  }

  function drawEditorMaps() {
    for (const obj of editorMapObjects) drawEditorObject(obj);
  }

  function drawEditorObjects() {
    const objects = editorObjects
      .filter(obj => obj.type !== 'map')
      .slice()
      .sort((a, b) => (Number(a.y) + Number(a.height)) - (Number(b.y) + Number(b.height)));
    for (const obj of objects) drawEditorObject(obj);
  }

  function isInNatureZone(x) {
    return !editorMapObjects.length || x >= natureStartX;
  }

  function randomFactory(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }
  const rand = randomFactory(347829);

  function inLake(x, y) {
    return lakes.some(l => ((x - l.x) / l.rx) ** 2 + ((y - l.y) / l.ry) ** 2 < 1);
  }

  function blockCircleGrid(x, y, radius) {
    const minCol = Math.max(0, Math.floor((x - radius) / TILE));
    const maxCol = Math.min(WORLD_COLS - 1, Math.floor((x + radius) / TILE));
    const minRow = Math.max(0, Math.floor((y - radius) / TILE));
    const maxRow = Math.min(WORLD_ROWS - 1, Math.floor((y + radius) / TILE));
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const cx = (c + 0.5) * TILE;
        const cy = (r + 0.5) * TILE;
        if (Math.hypot(cx - x, cy - y) < radius + 16) blockedGrid[r * WORLD_COLS + c] = 1;
      }
    }
  }

  function blockRectGrid(rect) {
    const x = Number(rect.x) || 0;
    const y = Number(rect.y) || 0;
    const width = Math.max(1, Number(rect.width) || 1);
    const height = Math.max(1, Number(rect.height) || 1);
    const minCol = Math.max(0, Math.floor(x / TILE));
    const maxCol = Math.min(WORLD_COLS - 1, Math.floor((x + width - 1) / TILE));
    const minRow = Math.max(0, Math.floor(y / TILE));
    const maxRow = Math.min(WORLD_ROWS - 1, Math.floor((y + height - 1) / TILE));

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const cellLeft = col * TILE;
        const cellTop = row * TILE;
        const overlaps = cellLeft < x + width && cellLeft + TILE > x &&
          cellTop < y + height && cellTop + TILE > y;
        if (overlaps) blockedGrid[row * WORLD_COLS + col] = 1;
      }
    }
  }

  function applyEditorSolidCollisions() {
    for (const collider of editorColliders) {
      if (!collider || collider.type === 'portal') continue;
      blockRectGrid(collider);
    }
    for (const obj of editorObjects) {
      if (obj.type === 'map' || obj.type === 'portal' || !obj.solid) continue;
      blockRectGrid(obj);
    }
  }
      }

  function renderQuestDetails(details, quest, status) {
    details.replaceChildren();
    if (!quest) {
      const empty = document.createElement('div');
      empty.className = 'quest-journal-empty-list';
      empty.textContent = 'Здесь появится описание задания. Найди НПС на карте и нажми на него, чтобы получить поручение.';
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
    const npc = document.createElement('div');
    npc.className = 'quest-journal-info';
    npc.innerHTML = '<b>Кто выдал</b>';
    npc.append(document.createTextNode(quest.npcName || 'НПС'));
    const requirement = document.createElement('div');
    requirement.className = 'quest-journal-info';
    requirement.innerHTML = '<b>Цель</b>';
    requirement.append(document.createTextNode(questRequirementText(quest)));
    const reward = document.createElement('div');
    reward.className = 'quest-journal-info';
    reward.innerHTML = '<b>Награда</b>';
    reward.append(document.createTextNode(questRewardText(quest)));
    details.append(badge, title, description, npc, requirement, reward);

    if (status === 'active') {
      const progress = getQuestRequirementProgress(quest);
      const progressBox = document.createElement('div');
      progressBox.className = 'quest-journal-info';
      const label = document.createElement('b');
      label.textContent = 'Прогресс';
      const text = document.createElement('span');
      text.textContent = `${progress.current} / ${progress.required} · ${progress.label}`;
      const bar = document.createElement('div');
      bar.className = 'quest-journal-progress';
      const fill = document.createElement('span');
      fill.style.width = `${Math.min(100, progress.current / progress.required * 100)}%`;
      bar.appendChild(fill);
      progressBox.append(label, text, bar);
      details.appendChild(progressBox);
      const hint = document.createElement('div');
      hint.className = 'quest-journal-hint';
      hint.textContent = progress.complete
        ? 'Цель выполнена. Вернись к выдавшему задание НПС, чтобы получить награду.'
        : 'Продолжай выполнять поручение. Прогресс обновится после победы над противником или получения предмета.';
      details.appendChild(hint);
    } else if (quest.completedAt) {
      const done = document.createElement('div');
      done.className = 'quest-journal-hint';
      done.textContent = `Дата выполнения: ${new Date(quest.completedAt).toLocaleString('ru-RU')}`;
      details.appendChild(done);
    }
  }

  function renderQuestJournal() {
    const journal = ensureQuestJournal();
    journal.sidebar.replaceChildren();
    const active = questState.activeQuest ? [questState.activeQuest] : [];
    const completed = [...questState.completedQuests].reverse();
    appendJournalGroup(journal.sidebar, 'Текущие задания', active, 'active');
    appendJournalGroup(journal.sidebar, 'Выполненные', completed, 'completed');

    let selected = null;
    let status = '';
    if (selectedJournalQuestKey) {
      if (questState.activeQuest?.questKey === selectedJournalQuestKey) {
        selected = questState.activeQuest;
        status = 'active';
      } else {
        selected = questState.completedQuests.find(item => item?.questKey === selectedJournalQuestKey) || null;
        status = 'completed';
      }
    }
    if (!selected && questState.activeQuest) {
      selected = questState.activeQuest;
      status = 'active';
      selectedJournalQuestKey = selected.questKey;
    }
    if (!selected && completed.length) {
      selected = completed[0];
      status = 'completed';
      selectedJournalQuestKey = selected.questKey;
    }
    if (!selected) selectedJournalQuestKey = '';
    renderQuestDetails(journal.details, selected, status);
  }

  function openQuestJournal() {
    const journal = ensureQuestJournal();
    selectedJournalQuestKey = questState.activeQuest?.questKey || questState.completedQuests.at(-1)?.questKey || '';
    renderQuestJournal();
    journal.overlay.classList.add('open');
  }

  function closeQuestJournal() {
    questJournal?.overlay.classList.remove('open');
  }

  questJournalButton?.addEventListener('click', openQuestJournal);

  // ---------- Диалог с НПС и принятие / сдача заданий ----------
  let npcQuestDialog = null;
  let currentNpcObject = null;
  let npcQuestActionMode = '';

  function ensureNpcQuestDialog() {
    if (npcQuestDialog) return npcQuestDialog;
    const overlay = document.createElement('div');
    overlay.id = 'npcQuestDialog';
    overlay.className = 'npc-quest-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    const card = document.createElement('div');
    card.className = 'npc-quest-card';
    const head = document.createElement('div');
    head.className = 'npc-quest-head';
    const title = document.createElement('h2');
    title.textContent = 'Задание';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'npc-quest-close';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Закрыть');
    close.addEventListener('click', closeNpcQuestDialog);
    head.append(title, close);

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
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'secondary';
    cancel.textContent = 'Закрыть';
    cancel.addEventListener('click', closeNpcQuestDialog);
    action.addEventListener('click', () => {
      if (!currentNpcObject) return;
      if (npcQuestActionMode === 'accept') acceptNpcQuest(currentNpcObject);
      if (npcQuestActionMode === 'turnin') turnInNpcQuest(currentNpcObject);
    });
    actions.append(action, cancel);
    card.append(head, npcName, description, requirement, reward, status, actions);
    overlay.appendChild(card);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) closeNpcQuestDialog();
    });
    document.body.appendChild(overlay);
    npcQuestDialog = { overlay, title, npcName, description, requirement, reward, status, action };
    return npcQuestDialog;
  }

  function isNpcQuestDialogOpen() {
    return !!npcQuestDialog?.overlay.classList.contains('open');
  }

  function isQuestJournalOpen() {
    return !!questJournal?.overlay.classList.contains('open');
  }

  function closeNpcQuestDialog() {
    npcQuestDialog?.overlay.classList.remove('open');
  }

  function renderNpcQuestDialog(npc) {
    const dialog = ensureNpcQuestDialog();
    const quest = npc?.quest || {};
    const questName = String(quest.name || '').trim();
    const questKey = normalizeQuestKey(questName);
    const active = questState.activeQuest;
    const completed = questName && isQuestCompleted(questKey);

    dialog.title.textContent = questName || 'Задание';
    dialog.npcName.textContent = `Персонаж: ${String(npc.name || 'НПС')}`;
    dialog.description.textContent = quest.description || 'Этот персонаж пока не рассказал, что нужно сделать.';
    dialog.requirement.textContent = `Цель: ${questRequirementText(quest)}`;
    dialog.reward.textContent = `Награда: ${questRewardText(quest)}`;
    dialog.action.hidden = true;
    npcQuestActionMode = '';

    if (!questName) {
      dialog.status.textContent = 'У этого НПС пока не настроено задание. Добавь его в редакторе уровней.';
    } else if (completed) {
      dialog.status.textContent = 'Ты уже выполнил это задание. Повторно получить его нельзя.';
    } else if (active) {
      if (active.questKey === questKey) {
        const progress = getQuestRequirementProgress(active);
        dialog.status.textContent = progress.complete
          ? `Цель выполнена: ${progress.current} / ${progress.required}. Можно сдать задание.`
          : `Прогресс: ${progress.current} / ${progress.required}. Нужно: ${progress.required} — ${progress.label}.`;
        if (progress.complete) {
          dialog.action.hidden = false;
          dialog.action.textContent = 'Сдать задание';
          npcQuestActionMode = 'turnin';
        }
      } else {
        dialog.status.textContent = `Сначала заверши активное задание «${active.name || 'Без названия'}», затем сможешь взять новое.`;
      }
    } else {
      dialog.status.textContent = 'Ты ещё не взял это задание. Прими поручение, чтобы начать выполнение.';
      dialog.action.hidden = false;
      dialog.action.textContent = 'Взять задание';
      npcQuestActionMode = 'accept';
    }
    dialog.overlay.classList.add('open');
  }

  function openNpcQuest(npc) {
    currentNpcObject = npc;
    renderNpcQuestDialog(npc);
  }

  function acceptNpcQuest(npc) {
    const quest = npc?.quest || {};
    const name = String(quest.name || '').trim();
    const questKey = normalizeQuestKey(name);
    if (!name) return;
    if (questState.activeQuest || isQuestCompleted(questKey)) {
      renderNpcQuestDialog(npc);
      return;
    }

    questState.activeQuest = {
      questKey,
      npcId: String(npc.id || ''),
      name,
      npcName: String(npc.name || 'НПС'),
      description: String(quest.description || ''),
      requirement: JSON.parse(JSON.stringify(quest.requirement || { type: 'kill', mobType: 'any', count: 1 })),
      reward: JSON.parse(JSON.stringify(quest.reward || { type: 'coins', coins: 10 })),
      killBaseline: getMobKillSnapshot(),
      acceptedAt: new Date().toISOString()
    };
    saveQuestState();
    if (message) message.textContent = `Взято задание: ${name}.`;
    renderNpcQuestDialog(npc);
    const progress = getQuestRequirementProgress(questState.activeQuest);
    npcQuestDialog.status.textContent = `Задание принято. ${questRequirementText(questState.activeQuest)}. Вернись к этому НПС после выполнения.`;
    if (!progress.required) renderQuestJournal();
  }

  function turnInNpcQuest(npc) {
    const active = questState.activeQuest;
    const quest = npc?.quest || {};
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

    if (active.requirement?.type === 'item') {
      const count = Math.max(1, Number(active.requirement.count) || 1);
      if (!removeQuestItem(active.requirement.itemId, count)) {
        npcQuestDialog.status.textContent = 'Предметов уже недостаточно для сдачи задания.';
        saveQuestState();
        return;
      }
    }

    const reward = active.reward || {};
    if (reward.type === 'item') {
      addQuestItem(reward.itemId, Math.max(1, Number(reward.count) || 1), false);
    } else {
      coins += Math.max(1, Number(reward.coins) || 1);
      updateCoins();
    }

    questState.completedQuests.push({
      questKey,
      name: active.name,
      npcName: active.npcName,
      description: active.description,
      requirement: active.requirement,
      reward: active.reward,
      completedAt: new Date().toISOString()
    });
    questState.activeQuest = null;
    saveQuestState();
    if (message) message.textContent = `Задание «${active.name}» выполнено. Награда получена.`;
    renderNpcQuestDialog(npc);
    npcQuestDialog.status.textContent = `Задание «${active.name}» выполнено! Награда получена.`;
  }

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

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (isNpcQuestDialogOpen()) closeNpcQuestDialog();
      if (isQuestJournalOpen()) closeQuestJournal();
    }
  });

  let myCharacterId = '';
  try {
    myCharacterId = localStorage.getItem('bal-rpg-character-id') || '';
    if (!myCharacterId) {
      myCharacterId = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `character-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('bal-rpg-character-id', myCharacterId);
    }
  } catch (_) {
    myCharacterId = `character-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  let globalSupabase = null;
  let globalChannel = null;
  let globalOnlineReady = false;
  const otherPlayers = new Map();
  const myPresenceKey = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `p-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        }
    }

    for (let i = 0; i < 520; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;
      if (inLake(x, y) || Math.hypot(x - player.x, y - player.y) < 180) continue;
      const tree = { x, y, size: 0.72 + rand() * 0.6, variant: Math.floor(rand() * 3), flip: rand() < 0.5 };
      trees.push(tree);
      blockCircleGrid(x, y, 22 * tree.size);
    }

    for (let i = 0; i < 240; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;
      if (inLake(x, y)) continue;
      const rock = { x, y, size: 5 + rand() * 12 };
      rocks.push(rock);
      blockCircleGrid(x, y, rock.size + 5);
    }

    for (let i = 0; i < 480; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;
      if (inLake(x, y)) continue;
      flowers.push({ x, y, color: ['#e9d46c', '#e7b5d4', '#d8e7a4', '#f4e6cf'][Math.floor(rand() * 4)] });
    }

    applyEditorSolidCollisions();

    const start = nearestWalkableCell(Math.floor(player.x / TILE), Math.floor(player.y / TILE));
    if (start) {
      player.x = (start.c + 0.5) * TILE;
      player.y = (start.r + 0.5) * TILE;
    }
  }

  function nearestWalkableCell(col, row) {
    for (let radius = 0; radius < 20; radius++) {
      for (let r = Math.max(0, row - radius); r <= Math.min(WORLD_ROWS - 1, row + radius); r++) {
        for (let c = Math.max(0, col - radius); c <= Math.min(WORLD_COLS - 1, col + radius); c++) {
          if (Math.max(Math.abs(c - col), Math.abs(r - row)) !== radius) continue;
          if (!blockedGrid[r * WORLD_COLS + c]) return { c, r };
        }
      }
    }
    return null;
  }

  function isWalkable(col, row) {
    return col >= 0 && row >= 0 && col < WORLD_COLS && row < WORLD_ROWS && !blockedGrid[row * WORLD_COLS + col];
  }

  function findPath(startX, startY, targetX, targetY) {
    const startCol = Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(startX / TILE)));
    const startRow = Math.max(0, Math.min(WORLD_ROWS - 1, Math.floor(startY / TILE)));
    let goalCol = Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(targetX / TILE)));
    let goalRow = Math.max(0, Math.min(WORLD_ROWS - 1, Math.floor(targetY / TILE)));

    if (!isWalkable(goalCol, goalRow)) {
      const nearest = nearestWalkableCell(goalCol, goalRow);
      if (!nearest) return [];
      goalCol = nearest.c;
      goalRow = nearest.r;
    }
    if (!isWalkable(startCol, startRow)) {
      const nearest = nearestWalkableCell(startCol, startRow);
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
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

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
    { kind: 'slime', name: 'Лесной слизень', emoji: '🟢', hp: 100 },
    { kind: 'wolf', name: 'Лесной волк', emoji: '🐺', hp: 100 },
    { kind: 'boar', name: 'Дикий кабан', emoji: '🐗', hp: 100 }
  ];
  let mobs = [];
  let nextMobId = 1;

  function randomFreePosition(minDistanceFromPlayer = 260) {
    const firstNatureCol = Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(natureStartX / TILE)));
    const availableCols = Math.max(1, WORLD_COLS - firstNatureCol);
    for (let attempt = 0; attempt < 1200; attempt++) {
      const col = firstNatureCol + Math.floor(rand() * availableCols);
      const row = Math.floor(rand() * WORLD_ROWS);
      if (!isWalkable(col, row)) continue;
      const x = (col + 0.5) * TILE;
      const y = (row + 0.5) * TILE;
      if (!isInNatureZone(x)) continue;
      if (Math.hypot(x - player.x, y - player.y) < minDistanceFromPlayer) continue;
      if (mobs.some(m => m.alive && Math.hypot(x - m.x, y - m.y) < 100)) continue;
      return { x, y };
    }
    const fallbackX = Math.min(WORLD_W - 30, Math.max(natureStartX + 60, player.x + 300));
    const fallbackY = Math.min(WORLD_H - 30, Math.max(30, player.y + 200));
    return { x: fallbackX, y: fallbackY };
  }

  function createMob() {
    const type = mobTypes[Math.floor(rand() * mobTypes.length)];
    const pos = randomFreePosition();
    return {
      id: nextMobId++, kind: type.kind, name: type.name, emoji: type.emoji,
      x: Math.max(30, Math.min(WORLD_W - 30, pos.x)),
      y: Math.max(30, Math.min(WORLD_H - 30, pos.y)),
      hp: type.hp, maxHp: type.hp, radius: 24, alive: true
    };
  }

  function spawnMobs() {
    mobs = [];
    for (let i = 0; i < 18; i++) mobs.push(createMob());
  }

  function drawMobs() {
    for (const mob of mobs) {
      if (!mob.alive || !visible(mob.x, mob.y, 55)) continue;

      const x = mob.x - camera.x;
      const y = mob.y - camera.y;

      ctx.save();
      ctx.globalAlpha = 1;

      ctx.fillStyle = 'rgba(25,35,20,.30)';
      ctx.beginPath();
      ctx.ellipse(x, y + 13, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.font = '34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mob.emoji, x, y);

      ctx.globalAlpha = 1;
      ctx.font = 'bold 11px Arial';
      ctx.fillStyle = '#fff5d5';
      ctx.strokeStyle = '#25351f';
      ctx.lineWidth = 3;
      ctx.strokeText(mob.name, x, y - 28);
      ctx.fillText(mob.name, x, y - 28);

      if (mob.hp < mob.maxHp) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#2c2925';
        ctx.fillRect(x - 18, y + 22, 36, 5);
        ctx.fillStyle = '#d34a3b';
        ctx.fillRect(x - 18, y + 22, 36 * Math.max(0, mob.hp / mob.maxHp), 5);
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
  try { coins = Math.max(0, Number(localStorage.getItem('bal-world-oge-coins')) || 0); }
  catch (_) {}

  function updateCoins() {
    if (coinsLabel) coinsLabel.textContent = String(coins);
    try { localStorage.setItem('bal-world-oge-coins', String(coins)); } catch (_) {}
    if (worldPanelOverlay?.classList.contains('open') && !mapPanelContent?.hidden) return;
    if (worldPanelOverlay?.classList.contains('open')) renderInventory();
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
    let choices = TASK_IDS.filter(id => id !== previousTaskId);
    if (!choices.length) choices = TASK_IDS;
    const id = choices[Math.floor(Math.random() * choices.length)];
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
        if (battleTaskImageFallback) battleTaskImageFallback.style.display = 'none';
      };
      battleTaskImage.onerror = () => {
        battleTaskImage.style.display = 'none';
        if (battleTaskImageFallback) {
          battleTaskImageFallback.style.display = 'block';
          battleTaskImageFallback.textContent = `Не удалось загрузить файл ${currentTaskId}.png. Проверь, что PNG лежит в корне репозитория рядом с world.html.`;
        }
      };
      battleTaskImage.src = `${currentTaskId}.png`;
    }
    if (battleAnswer) {
      battleAnswer.value = '';
      battleAnswer.disabled = false;
      battleAnswer.focus();
    }
    if (battleSubmit) battleSubmit.disabled = false;
  }

  function updateBattleBars() {
    if (battlePlayerHp) battlePlayerHp.style.width = `${Math.max(0, playerHp / PLAYER_MAX_HP) * 100}%`;
    if (battlePlayerHpText) battlePlayerHpText.textContent = `${playerHp}/${PLAYER_MAX_HP}`;
    if (currentBattleMob) {
      if (battleEnemyHp) battleEnemyHp.style.width = `${Math.max(0, currentBattleMob.hp / currentBattleMob.maxHp) * 100}%`;
      if (battleEnemyHpText) battleEnemyHpText.textContent = `${currentBattleMob.hp}/${currentBattleMob.maxHp}`;
    }
    if (battleHeroName) battleHeroName.textContent = playerNickname || 'Игрок';
    if (battleEnemyName && currentBattleMob) battleEnemyName.textContent = currentBattleMob.name;
    if (battleEnemyEmoji && currentBattleMob) battleEnemyEmoji.textContent = currentBattleMob.emoji;
  }

  function startBattle(mob) {
    if (!mob?.alive || !battleOverlay) return;
    currentBattleMob = mob;
    if (playerHp <= 0) playerHp = PLAYER_MAX_HP;
    mob.maxHp = mob.maxHp || MOB_MAX_HP;
    mob.hp = Math.max(1, mob.hp || mob.maxHp);
    battleLocked = false;
    if (battleFeedback) battleFeedback.textContent = `Ты встретил: ${mob.name}. Реши задание, чтобы атаковать!`;
    if (battleOverlay) battleOverlay.classList.add('open');
    if (battleAnswer) battleAnswer.disabled = false;
    if (battleSubmit) battleSubmit.disabled = false;
    updateBattleBars();
    setNextTask();
    if (message) message.textContent = `Начался бой с противником: ${mob.name}.`;
  }

  function closeBattle() {
    battleOverlay?.classList.remove('open');
    battleLocked = false;
    currentBattleMob = null;
    currentTaskId = '';
    if (playerHp <= 0) playerHp = PLAYER_MAX_HP;
    if (battleAnswer) battleAnswer.disabled = false;
    if (battleSubmit) battleSubmit.disabled = false;
    draw();
  }

  function finishVictory() {
    if (!currentBattleMob) return;
    const defeatedMob = currentBattleMob;
    defeatedMob.hp = 0;
    defeatedMob.alive = false;

    // Прогресс поручений: победа засчитывается по типу противника.
    const mobKind = ['slime', 'wolf', 'boar'].includes(defeatedMob.kind) ? defeatedMob.kind : 'slime';
    questState.mobKills[mobKind] = (Number(questState.mobKills[mobKind]) || 0) + 1;
    const mobDrops = { slime: 'slime_gel', wolf: 'wolf_pelt', boar: 'boar_tusk' };
    addQuestItem(mobDrops[mobKind], 1, false);
    saveQuestState();

    coins += 10;
    updateCoins();
    updateBattleBars();
    battleLocked = true;
    if (battleAnswer) battleAnswer.disabled = true;
    if (battleSubmit) battleSubmit.disabled = true;
    if (battleFeedback) battleFeedback.textContent = `Победа! ${defeatedMob.name} повержен. Ты получил 10 ОГЭшек.`;
    if (message) message.textContent = `Победа над противником! +10 ОГЭшек.`;
    window.setTimeout(() => {
      if (battleOverlay?.classList.contains('open') && currentBattleMob === defeatedMob) closeBattle();
      mobs.push(createMob());
    }, 1400);
  }

  function submitBattleAnswer() {
    if (!currentBattleMob || !currentBattleMob.alive || battleLocked || !currentTaskId) return;
    const typed = normalizeAnswer(battleAnswer?.value || '');
    if (!typed) {
      if (battleFeedback) battleFeedback.textContent = 'Сначала введи ответ.';
      battleAnswer?.focus();
      return;
    }

    battleLocked = true;
    const variants = BALLOMANIA_CONTENT[currentTaskId]?.answers || [];
    const correct = variants.some(answer => normalizeAnswer(answer) === typed);
        if (correct) {
      currentBattleMob.hp = Math.max(0, currentBattleMob.hp - MOB_DAMAGE);
      updateBattleBars();
      if (currentBattleMob.hp <= 0) {
        finishVictory();
        return;
      }
      if (battleFeedback) battleFeedback.textContent = `Верно! Противник получил ${MOB_DAMAGE} урона. Следующее задание...`;
      window.setTimeout(() => {
        if (!battleOverlay?.classList.contains('open') || !currentBattleMob) return;
        battleLocked = false;
        setNextTask();
        updateBattleBars();
      }, 750);
    } else {
      playerHp = Math.max(0, playerHp - PLAYER_DAMAGE);
      updateBattleBars();
      if (playerHp <= 0) {
        if (battleFeedback) battleFeedback.textContent = `Неверно. Ты получил ${PLAYER_DAMAGE} урона. Здоровье закончилось — бой окончен. Закрой окно, чтобы восстановить силы.`;
        if (battleAnswer) battleAnswer.disabled = true;
        if (battleSubmit) battleSubmit.disabled = true;
        battleLocked = true;
        if (message) message.textContent = 'Герой потерял все здоровье. Закрой окно боя, чтобы восстановиться.';
        return;
      }
      if (battleFeedback) battleFeedback.textContent = `Неверно. Ты получил ${PLAYER_DAMAGE} урона. Попробуй следующее задание.`;
      window.setTimeout(() => {
        if (!battleOverlay?.classList.contains('open') || !currentBattleMob) return;
        battleLocked = false;
        setNextTask();
        updateBattleBars();
      }, 750);
    }
  }

  battleSubmit?.addEventListener('click', submitBattleAnswer);
  battleAnswer?.addEventListener('keydown', e => {
    if (e.key === 'Enter') submitBattleAnswer();
  });
  battleClose?.addEventListener('click', closeBattle);
  battleOverlay?.addEventListener('click', e => {
    if (e.target === battleOverlay) closeBattle();
  });

  // =========================================================
  // ОТРИСОВКА МИРА
  // =========================================================
  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = rect.width;
    viewH = rect.height;
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateCamera();
    draw();
  }

  function updateCamera() {
    camera.x = Math.max(0, Math.min(WORLD_W - viewW, player.x - viewW / 2));
    camera.y = Math.max(0, Math.min(WORLD_H - viewH, player.y - viewH / 2));
  }

  function tileVariation(col, row) {
    const n = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
    return n - Math.floor(n);
  }

  function drawGround() {
    ctx.fillStyle = '#668d4e';
    ctx.fillRect(0, 0, viewW, viewH);
    const startCol = Math.floor(camera.x / TILE);
    const endCol = Math.ceil((camera.x + viewW) / TILE);
    const startRow = Math.floor(camera.y / TILE);
    const endRow = Math.ceil((camera.y + viewH) / TILE);
    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const x = col * TILE - camera.x;
        const y = row * TILE - camera.y;
        const v = tileVariation(col, row);
        ctx.fillStyle = v > 0.78 ? '#709754' : v < 0.18 ? '#5d8447' : '#668d4e';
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
      const x = WORLD_W * (0.12 + 0.76 * t) - camera.x;
      const y = WORLD_H * (0.56 + Math.sin(t * Math.PI * 2.15) * 0.19 + Math.sin(t * 9) * 0.035) - camera.y;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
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
      ctx.ellipse(x, y, lake.rx, lake.ry, -0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#477e9a';
      ctx.fill();
      ctx.strokeStyle = '#91c5c3';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, lake.rx * 0.82, lake.ry * 0.78, -0.12, 0, Math.PI * 2);
      ctx.strokeStyle = '#7eafc2';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (let i = 0; i < 18; i++) {
        const angle = i * 2.399;
        const radius = (i % 6) * 26;
        ctx.fillStyle = '#c2d9d466';
        ctx.fillRect(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 24 + (i % 4) * 8, 2);
      }
      ctx.restore();
    }
  }

  function visible(x, y, margin = 40) {
    return x >= camera.x - margin && x <= camera.x + viewW + margin &&
      y >= camera.y - margin && y <= camera.y + viewH + margin;
  }

  function drawDecorations() {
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
      ctx.ellipse(x, y + 2, rock.size, rock.size * 0.68, 0.1, 0, Math.PI * 2);

      ctx.fill();
      ctx.fillStyle = '#8c9890';
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2, rock.size * 0.65, rock.size * 0.42, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const tree of trees) drawTree(tree);
  }

  function drawTree(tree) {
    if (!visible(tree.x, tree.y, 180)) return;
    const x = tree.x - camera.x;
    const y = tree.y - camera.y;
    const s = tree.size;
    ctx.save();
    ctx.fillStyle = 'rgba(35,50,30,.30)';
    ctx.beginPath();
    ctx.ellipse(x + 5 * s, y + 7 * s, 43 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (treeSprite.complete && treeSprite.naturalWidth > 0) {
      const drawH = 178 * s;
      const drawW = drawH * (treeSprite.naturalWidth / treeSprite.naturalHeight);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (tree.flip) {
        ctx.translate(x, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(treeSprite, -drawW / 2, y - drawH + 4 * s, drawW, drawH);
      } else {
        ctx.drawImage(treeSprite, x - drawW / 2, y - drawH + 4 * s, drawW, drawH);
      }
    } else {
      ctx.fillStyle = '#725335';
      ctx.fillRect(x - 5 * s, y - 2 * s, 10 * s, 22 * s);
      ctx.fillStyle = '#477a3d';
      ctx.beginPath();
      ctx.arc(x, y - 12 * s, 29 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6a934c';
      ctx.beginPath();
      ctx.arc(x + 12 * s, y - 19 * s, 18 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNameLabel(name, x, y, subline = '') {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = Math.min(190, ctx.measureText(name).width + 18);
    ctx.fillStyle = 'rgba(24,39,28,.82)';
    ctx.strokeStyle = 'rgba(235,218,160,.9)';
    ctx.lineWidth = 1;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 10, width, 21, 7);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(x - width / 2, y - 10, width, 21);
      ctx.strokeRect(x - width / 2, y - 10, width, 21);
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

  // Игрок всегда рисуется с полной непрозрачностью.
  function drawPlayer() {
    const x = player.x - camera.x;
    const y = player.y - camera.y;

    ctx.save();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#1c301e66';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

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
  }

  // Другие игроки также всегда отображаются без прозрачности.
  function drawOtherPlayers() {
    for (const remote of otherPlayers.values()) {
      if (!visible(remote.x, remote.y, 55)) continue;

      const x = remote.x - camera.x;
      const y = remote.y - camera.y;

      ctx.save();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#1c301e66';
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 15, 7, 0, 0, Math.PI * 2);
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
    if (coordsLabel) coordsLabel.textContent = `X: ${Math.round(player.x)} · Y: ${Math.round(player.y)}`;
  }

  // =========================================================
  // ПОРТАЛЫ И СПИСОК ТОЧЕК ТЕЛЕПОРТАЦИИ
  // =========================================================
  function isPortalMenuOpen() {
    return !!portalMenuElement && portalMenuElement.style.display === 'flex';
  }

  function closePortalMenu() {
    if (portalMenuElement) portalMenuElement.style.display = 'none';
  }

  function ensurePortalMenu() {
    if (portalMenuElement) return portalMenuElement;

    const overlay = document.createElement('div');
    overlay.id = 'worldPortalMenu';
    overlay.style.cssText = `
      position:fixed;inset:0;z-index:10050;display:none;
      align-items:center;justify-content:center;padding:16px;
      background:rgba(3,8,15,.76);font-family:Arial,sans-serif;
    `;

    const panel = document.createElement('div');
    panel.style.cssText = `
      width:min(390px,94vw);max-height:80vh;overflow:auto;
      padding:20px;border:1px solid #5686a5;border-radius:12px;
      background:linear-gradient(#1a2c42,#101b2b);
          const scale = Math.min(width / WORLD_W, height / WORLD_H);
    const offsetX = (width - WORLD_W * scale) / 2;
    const offsetY = (height - WORLD_H * scale) / 2;

    target.save();
    target.translate(offsetX, offsetY);
    target.scale(scale, scale);

    if (editorMapObjects.length) {
      for (const obj of editorMapObjects) {
        if (!obj?.src || obj.visible === false) continue;
        const image = getEditorImage(obj.src);
        if (image?.complete && image.naturalWidth > 0) {
          target.drawImage(image, Number(obj.x) || 0, Number(obj.y) || 0,
            Math.max(1, Number(obj.width) || image.naturalWidth),
            Math.max(1, Number(obj.height) || image.naturalHeight));
        }
      }
    } else {
      target.fillStyle = '#668d4e';
      target.fillRect(0, 0, WORLD_W, WORLD_H);
      target.fillStyle = '#477e9a';
      for (const lake of lakes) {
        target.beginPath();
        target.ellipse(lake.x, lake.y, lake.rx, lake.ry, -0.12, 0, Math.PI * 2);
        target.fill();
      }
      target.fillStyle = '#315a32';
      for (const tree of trees) target.fillRect(tree.x - 20, tree.y - 20, 40, 40);
    }

    // НПС отмечаются золотыми точками, противники — красными.
    target.fillStyle = '#e6c46c';
    for (const npc of editorObjects) {
      if (npc.type !== 'npc' || npc.visible === false) continue;
      target.beginPath();
      target.arc((Number(npc.x) || 0) + (Number(npc.width) || 0) / 2,
        (Number(npc.y) || 0) + (Number(npc.height) || 0) / 2, 42, 0, Math.PI * 2);
      target.fill();
    }
    target.fillStyle = '#d34b3c';
    for (const mob of mobs) {
      if (!mob.alive) continue;
      target.beginPath();
      target.arc(mob.x, mob.y, 30, 0, Math.PI * 2);
      target.fill();
    }
    target.fillStyle = '#ffe27b';
    target.strokeStyle = '#44351a';
    target.lineWidth = 7;
    target.beginPath();
    target.arc(player.x, player.y, 62, 0, Math.PI * 2);
    target.fill();
    target.stroke();
    target.restore();
  }

  function openWorldPanel(mode) {
    if (!worldPanelOverlay || !inventoryPanelContent || !mapPanelContent) return;
    const showMap = mode === 'map';
    inventoryPanelContent.hidden = showMap;
    mapPanelContent.hidden = !showMap;
    worldPanel?.classList.toggle('inventory-mode', !showMap);
    if (worldPanelTitle) worldPanelTitle.textContent = showMap ? 'Карта мира' : 'Инвентарь';
    worldPanelOverlay.classList.add('open');
    if (showMap) drawLargeMap();
    else renderInventory();
  }

  function closeWorldPanel() {
    worldPanelOverlay?.classList.remove('open');
  }

  document.querySelectorAll('[data-world-panel]').forEach(button => {
    button.addEventListener('click', () => openWorldPanel(button.dataset.worldPanel));
  });
  worldPanelClose?.addEventListener('click', closeWorldPanel);
  worldPanelOverlay?.addEventListener('click', event => {
    if (event.target === worldPanelOverlay) closeWorldPanel();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && worldPanelOverlay?.classList.contains('open')) closeWorldPanel();
  });

  // =========================================================
  // ИГРОВОЙ ЦИКЛ
  // =========================================================
  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min(0.05, Math.max(0, (timestamp - lastTime) / 1000));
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
  async function startGame() {
    restoreAuthSession();
    await loadEditorLevel();
    makeWorld();
    spawnMobs();
    updateCoins();
    updateBattleBars();
    initGlobalWorld();

    window.addEventListener('pagehide', disconnectGlobalWorld);
    window.addEventListener('resize', resize);
    resize();
    drawMiniMap();
    requestAnimationFrame(loop);
  }

  startGame().catch(error => {
    console.error('Ошибка запуска игрового мира:', error);
    if (message) message.textContent = 'Не удалось загрузить мир. Проверь консоль браузера.';
  });
})();
