(() => {
  'use strict';

  const canvas = document.getElementById('worldCanvas');
  const ctx = canvas.getContext('2d');
  const coordsLabel = document.getElementById('coords');
  const message = document.getElementById('worldMessage');

  // =========================================================
  // ГЛОБАЛЬНЫЙ ОНЛАЙН — SUPABASE PRESENCE
  // =========================================================
  const SUPABASE_URL = 'https://juchryyubxkuapnaqelj.supabase.co';
  const SUPABASE_PUBLIC_KEY = 'sb_publishable_l75mr1kAzXwX6aPUEvruEA_GfmLKIE-';
  const GLOBAL_CHANNEL_NAME = 'bal-open-world-global-v1';

  // Уникальный ID персонажа сохраняется между обновлениями страницы.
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

  let presenceLastSent = 0;
  let movementLastSent = 0;

  function initGlobalWorld() {
    if (!window.supabase || !window.supabase.createClient) {
      message.textContent = 'Онлайн не загрузился: библиотека Supabase недоступна.';
      return;
    }

    try {
      globalSupabase = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLIC_KEY
      );

      globalChannel = globalSupabase.channel(GLOBAL_CHANNEL_NAME, {
        config: {
          presence: {
            key: myPresenceKey
          }
        }
      });

      globalChannel
        .on('presence', { event: 'sync' }, syncOtherPlayers)
        .on('presence', { event: 'join' }, syncOtherPlayers)
        .on('presence', { event: 'leave' }, syncOtherPlayers)
        .on('broadcast', { event: 'player-move' }, ({ payload }) => {
          if (!payload || !payload.characterId || payload.characterId === myCharacterId) return;
          const id = payload.characterId;
          let remote = otherPlayers.get(id);
          const px = Number(payload.x) || 0;
          const py = Number(payload.y) || 0;
          if (!remote) {
            remote = { key: id, characterId: id, nickname: payload.nickname || 'Игрок', race: payload.race || 'human', class: payload.class || 'mage', emoji: payload.emoji || '🧙', x: px, y: py, targetX: px, targetY: py, lastUpdate: Date.now() };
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
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            globalOnlineReady = true;
            sendPresence(true);
            sendMovement(true);

            message.textContent =
              'Ты в глобальном открытом мире. Другие игроки появятся на карте.';
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT'
          ) {
            message.textContent =
              'Не удалось подключиться к глобальному онлайну. Проверь интернет и обнови страницу.';
          }
        });

    } catch (err) {
      console.error('Global world connection error:', err);
      message.textContent = 'Ошибка подключения к глобальному онлайну.';
    }
  }

  function multiplayerPayload() {
    return {
      characterId: myCharacterId,
      nickname: playerNickname || 'Игрок',
      race: playerRace || 'human',
      class: playerClass || 'mage',
      emoji: player?.emoji || '🧙',
      x: Number(player?.x) || 0,
      y: Number(player?.y) || 0,
      updatedAt: Date.now()
    };
  }

  function sendPresence(force = false) {
    if (!globalChannel || !globalOnlineReady || !playerNickname) return;
    const now = Date.now();
    if (!force && now - presenceLastSent < 1500) return;
    presenceLastSent = now;
    globalChannel.track(multiplayerPayload()).catch(err => console.warn('Presence track failed:', err));
  }

  function sendMovement(force = false) {
    if (!globalChannel || !globalOnlineReady || !playerNickname) return;
    const now = Date.now();
    if (!force && now - movementLastSent < 100) return;
    movementLastSent = now;
    globalChannel.send({ type: 'broadcast', event: 'player-move', payload: multiplayerPayload() })
      .catch(err => console.warn('Movement broadcast failed:', err));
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
          remote = { key: id, characterId: id, nickname: info.nickname, race: info.race || 'human', class: info.class || 'mage', emoji: info.emoji || '🧙', x: px, y: py, targetX: px, targetY: py, lastUpdate: Date.now() };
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

  function updateOtherPlayers(dt) {
    const blend = 1 - Math.exp(-Math.max(0, dt) * 12);

    for (const remote of otherPlayers.values()) {
      remote.x += (remote.targetX - remote.x) * blend;
      remote.y += (remote.targetY - remote.y) * blend;
    }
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
      ctx.ellipse(x, y + 12, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '32px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(remote.emoji, x, y);

      const race = raceNames[remote.race] || 'Человек';
      const cls = classNames[remote.class] || 'Волшебник';

      const label = remote.nickname;

      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const width = Math.min(190, ctx.measureText(label).width + 18);
      const labelY = y - 31;

      ctx.fillStyle = 'rgba(24,39,28,0.82)';
      ctx.strokeStyle = 'rgba(235,218,160,0.9)';
      ctx.lineWidth = 1;

      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(x - width / 2, labelY - 10, width, 21, 7);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(x - width / 2, labelY - 10, width, 21);
        ctx.strokeRect(x - width / 2, labelY - 10, width, 21);
      }

      ctx.fillStyle = '#fff2cf';
      ctx.fillText(label, x, labelY);

      ctx.font = '11px Arial';
      ctx.fillStyle = '#f5e7c8';
      ctx.fillText(`${race} · ${cls}`, x, labelY + 14);

      ctx.restore();
    }
  }

  function disconnectGlobalWorld() {
    globalOnlineReady = false;

    if (globalChannel) {
      try {
        globalChannel.untrack();
      } catch (_) {}

      try {
        globalSupabase.removeChannel(globalChannel);
      } catch (_) {}

      globalChannel = null;
    }
  }

  // =========================================================
  // КОНЕЦ ГЛОБАЛЬНОГО ОНЛАЙНА
  // =========================================================

  // Имя входа ученика НЕ используется как игровой ник.
  // Персонаж создаётся отдельно.
  let worldAccess = null;

  try {
    worldAccess = JSON.parse(
      sessionStorage.getItem('bal-world-access') || 'null'
    );
  } catch (_) {}

  const savedCharacter = (() => {
    try {
      return JSON.parse(
        localStorage.getItem('bal-rpg-character') || 'null'
      );
    } catch (_) {
      return null;
    }
  })();

  let playerNickname = String(savedCharacter?.nickname || '').trim().slice(0, 30);
  let playerRace = String(savedCharacter?.race || 'human');
  let playerClass = String(savedCharacter?.class || 'mage');

  const nicknameOverlay = document.getElementById('nicknameOverlay');
  const nicknameInput = document.getElementById('characterNickname');
  const nicknameStart = document.getElementById('nicknameStart');
  const nicknameError = document.getElementById('nicknameError');
  const raceSelect = document.getElementById('characterRace');
  const classSelect = document.getElementById('characterClass');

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

  function acceptCharacterCreation() {
    const value = String(nicknameInput?.value || '').trim().slice(0, 30);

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

    const characterData = {
      nickname: playerNickname,
      race: playerRace,
      class: playerClass
    };

    try {
      localStorage.setItem(
        'bal-rpg-character',
        JSON.stringify(characterData)
      );
    } catch (_) {}

    // Совместимость со старой версией сохранения.
    // Теперь здесь сохраняется только игровой ник.
    try {
      localStorage.setItem('bal-character-nickname', playerNickname);
    } catch (_) {}

    if (nicknameOverlay) {
      nicknameOverlay.classList.remove('open');
    }

    sendPresence(true);
    sendMovement(true);
    draw();
  }

  nicknameStart?.addEventListener('click', acceptCharacterCreation);

  nicknameInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') acceptCharacterCreation();
  });

  const TILE = 48;
  const WORLD_COLS = 100;
  const WORLD_ROWS = 80;
  const WORLD_W = WORLD_COLS * TILE;
  const WORLD_H = WORLD_ROWS * TILE;
  const PLAYER_SPEED = 185;

  const player = {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    radius: 13,
    emoji: ({
      warrior: '🛡️',
      mage: '🧙',
      ranger: '🏹',
      cleric: '✨',
      rogue: '🗡️'
    }[playerClass] || '🧙'),
    path: [],
    target: null
  };

  let camera = { x: 0, y: 0 };
  let viewW = 0, viewH = 0, dpr = 1;
  let lastTime = 0;

  let trees = [], rocks = [], flowers = [], lakes = [];

  // Спрайт дерева загружается из tree1.png в корне репозитория.
  const treeSprite = new Image();
  treeSprite.src = 'tree1.png';
  treeSprite.onload = () => draw();

  let blockedGrid = new Uint8Array(WORLD_COLS * WORLD_ROWS);

  function randomFactory(seed) {
    let state = seed >>> 0;

    return () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  const rand = randomFactory(347829);

  function makeWorld() {
    lakes = [{
      x: WORLD_W * .72,
      y: WORLD_H * .25,
      rx: 310,
      ry: 220
    }];

    trees = [];
    rocks = [];
    flowers = [];

    for (let i = 0; i < 520; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;

      if (inLake(x, y)) continue;

      const dx = x - player.x;
      const dy = y - player.y;

      if (Math.hypot(dx, dy) < 180) continue;

      trees.push({
        x,
        y,
        size: 0.72 + rand() * 0.6,
        variant: Math.floor(rand() * 3),
        flip: rand() < 0.5
      });
    }

    for (let i = 0; i < 240; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;

      if (inLake(x, y)) continue;

      rocks.push({
        x,
        y,
        size: 5 + rand() * 12
      });
    }

    for (let i = 0; i < 480; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;

      if (inLake(x, y)) continue;

      flowers.push({
        x,
        y,
        color: ['#e9d46c', '#e7b5d4', '#d8e7a4', '#f4e6cf'][Math.floor(rand() * 4)]
      });
    }

    blockedGrid = new Uint8Array(WORLD_COLS * WORLD_ROWS);

    for (let r = 0; r < WORLD_ROWS; r++) {
      for (let c = 0; c < WORLD_COLS; c++) {
        const cx = (c + .5) * TILE;
        const cy = (r + .5) * TILE;

        let blocked = inLake(cx, cy);

        if (!blocked) {
          for (const t of trees) {
            if (Math.hypot(cx - t.x, cy - t.y) < 36 * t.size) {
              blocked = true;
              break;
            }
          }
        }

        if (!blocked) {
          for (const rock of rocks) {
            if (Math.hypot(cx - rock.x, cy - rock.y) < rock.size + 8) {
              blocked = true;
              break;
            }
          }
        }

        blockedGrid[r * WORLD_COLS + c] = blocked ? 1 : 0;
      }
    }
  }

  function inLake(x, y) {
    return lakes.some(l =>
      ((x - l.x) / l.rx) ** 2 +
      ((y - l.y) / l.ry) ** 2 < 1
    );
  }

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
    camera.x = Math.max(
      0,
      Math.min(WORLD_W - viewW, player.x - viewW / 2)
    );

    camera.y = Math.max(
      0,
      Math.min(WORLD_H - viewH, player.y - viewH / 2)
    );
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

        ctx.fillStyle = v > .78
          ? '#709754'
          : v < .18
            ? '#5d8447'
            : '#668d4e';

        ctx.fillRect(x, y, TILE + 1, TILE + 1);

        if (v > .7) {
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

    const points = [];

    for (let i = 0; i <= 12; i++) {
      const t = i / 12;

      points.push({
        x: WORLD_W * (.12 + .76 * t),
        y: WORLD_H * (
          .56 +
          Math.sin(t * Math.PI * 2.15) * .19 +
          Math.sin(t * 9) * .035
        )
      });
    }

    ctx.beginPath();

    points.forEach((p, i) => {
      const x = p.x - camera.x;
      const y = p.y - camera.y;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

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
    for (const l of lakes) {
      const x = l.x - camera.x;
      const y = l.y - camera.y;

      ctx.save();

      ctx.beginPath();
      ctx.ellipse(x, y, l.rx, l.ry, -.12, 0, Math.PI * 2);

      ctx.fillStyle = '#477e9a';
      ctx.fill();

      ctx.strokeStyle = '#91c5c3';
      ctx.lineWidth = 8;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        l.rx * .82,
        l.ry * .78,
        -.12,
        0,
        Math.PI * 2
      );

      ctx.strokeStyle = '#7eafc2';
      ctx.lineWidth = 3;
      ctx.stroke();

      for (let i = 0; i < 18; i++) {
        const angle = i * 2.399;
        const radius = (i % 6) * 26;

        const xx = x + Math.cos(angle) * radius;
        const yy = y + Math.sin(angle) * radius;

        ctx.fillStyle = '#c2d9d466';
        ctx.fillRect(xx, yy, 24 + (i % 4) * 8, 2);
      }

      ctx.restore();
    }
  }

  function drawDecorations() {
    for (const f of flowers) {
      if (!visible(f.x, f.y, 12)) continue;

      const x = f.x - camera.x;
      const y = f.y - camera.y;

      ctx.fillStyle = '#426e3b';
      ctx.fillRect(x, y, 2, 4);

      ctx.fillStyle = f.color;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    for (const r of rocks) {
      if (!visible(r.x, r.y, r.size)) continue;

      const x = r.x - camera.x;
      const y = r.y - camera.y;

      ctx.fillStyle = '#53615a';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, r.size, r.size * .68, .1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8c9890';
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2, r.size * .65, r.size * .42, -.25, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const t of trees) drawTree(t);
  }

  function visible(x, y, margin = 40) {
    return (
      x >= camera.x - margin &&
      x <= camera.x + viewW + margin &&
      y >= camera.y - margin &&
      y <= camera.y + viewH + margin
    );
  }

  function drawTree(t) {
    if (!visible(t.x, t.y, 180)) return;

    const x = t.x - camera.x;
    const y = t.y - camera.y;
    const s = t.size;

    ctx.save();

    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(35, 50, 30, 0.30)';

    ctx.beginPath();
    ctx.ellipse(x + 5 * s, y + 7 * s, 43 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    if (treeSprite.complete && treeSprite.naturalWidth > 0) {
      const drawH = 178 * s;
      const aspect = treeSprite.naturalWidth / treeSprite.naturalHeight;
      const drawW = drawH * aspect;

      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.save();

      if (t.flip) {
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

      ctx.restore();
    } else {
      ctx.globalAlpha = 1;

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

  function drawPlayer() {
    const x = player.x - camera.x;
    const y = player.y - camera.y;

    ctx.fillStyle = '#1c301e66';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();

    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const nickWidth = Math.min(190, ctx.measureText(playerNickname).width + 18);
    const nickY = y - 31;
    const nickX = x - nickWidth / 2;

    ctx.fillStyle = 'rgba(24, 39, 28, 0.82)';
    ctx.strokeStyle = 'rgba(235, 218, 160, 0.9)';
    ctx.lineWidth = 1;

    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(nickX, nickY - 10, nickWidth, 21, 7);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(nickX, nickY - 10, nickWidth, 21);
      ctx.strokeRect(nickX, nickY - 10, nickWidth, 21);
    }

    ctx.fillStyle = '#fff2cf';
    ctx.fillText(playerNickname, x, nickY);

    ctx.font = '11px Arial';
    ctx.fillStyle = '#f5e7c8';

    ctx.fillText(
      `${raceNames[playerRace] || 'Человек'} · ${classNames[playerClass] || 'Волшебник'}`,
      x,
      nickY + 14
    );

    ctx.restore();

    ctx.save();

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    ctx.font = '32px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';

    ctx.fillText(player.emoji, x, y);

    ctx.restore();

    if (player.target) {
      const tx = player.target.x - camera.x;
      const ty = player.target.y - camera.y;

      ctx.strokeStyle = '#f4df92';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.arc(tx, ty, 11, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tx, ty, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#f4df92';
      ctx.fill();
    }
  }

  function draw() {
    if (!viewW || !viewH) return;

    drawGround();
    drawDecorations();
    drawMobs();
    drawOtherPlayers();
    drawPlayer();
    drawMiniMap();

    coordsLabel.textContent =
      `X: ${Math.floor(player.x / TILE)} · Y: ${Math.floor(player.y / TILE)}`;
  }

  // =========================================================
  // ПОИСК ПУТИ
  // =========================================================

  function blockedCell(c, r) {
    if (c < 0 || r < 0 || c >= WORLD_COLS || r >= WORLD_ROWS) {
      return true;
    }

    return blockedGrid[r * WORLD_COLS + c] === 1;
  }

  function findPath(start, goal) {
    const startKey = start.r * WORLD_COLS + start.c;
    const goalKey = goal.r * WORLD_COLS + goal.c;

    if (blockedCell(goal.c, goal.r)) {
      let best = null;
      let bestD = Infinity;

      for (let radius = 1; radius <= 5 && !best; radius++) {
        for (let rr = goal.r - radius; rr <= goal.r + radius; rr++) {
          for (let cc = goal.c - radius; cc <= goal.c + radius; cc++) {
            if (
              Math.max(Math.abs(cc - goal.c), Math.abs(rr - goal.r)) !== radius ||
              blockedCell(cc, rr)
            ) {
              continue;
            }

            const d = (cc - goal.c) ** 2 + (rr - goal.r) ** 2;

            if (d < bestD) {
              bestD = d;
              best = { c: cc, r: rr };
            }
          }
        }
      }

      if (!best) return [];

      goal = best;
    }

    const actualGoalKey = goal.r * WORLD_COLS + goal.c;
    const queue = [startKey];
    const came = new Map([[startKey, -1]]);

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1]
    ];

    let found = false;

    while (queue.length && queue.length < 10000) {
      const key = queue.shift();

      if (key === actualGoalKey) {
        found = true;
        break;
      }

      const c = key % WORLD_COLS;
      const r = Math.floor(key / WORLD_COLS);

      for (const [dc, dr] of dirs) {
        const nc = c + dc;
        const nr = r + dr;
        const nk = nr * WORLD_COLS + nc;

        if (
          nc < 0 ||
          nr < 0 ||
          nc >= WORLD_COLS ||
          nr >= WORLD_ROWS ||
          came.has(nk) ||
          blockedCell(nc, nr)
        ) {
          continue;
        }

        if (dc && dr && (blockedCell(c + dc, r) || blockedCell(c, r + dr))) {
          continue;
        }

        came.set(nk, key);
        queue.push(nk);
      }
    }

    if (!found) return [];

    const cells = [];
    let cur = actualGoalKey;

    while (cur !== -1) {
      cells.push({
        c: cur % WORLD_COLS,
        r: Math.floor(cur / WORLD_COLS)
      });

      cur = came.get(cur);
    }

    cells.reverse();

    const waypoints = [];

    for (let i = 1; i < cells.length; i++) {
      const prev = cells[i - 1];
      const next = cells[i];

      const direction = [
        Math.sign(next.c - prev.c),
        Math.sign(next.r - prev.r)
      ];

      const prior = i > 1
        ? [
            Math.sign(prev.c - cells[i - 2].c),
            Math.sign(prev.r - cells[i - 2].r)
          ]
        : null;

      if (
        !prior ||
        direction[0] !== prior[0] ||
        direction[1] !== prior[1] ||
        i === cells.length - 1
      ) {
        waypoints.push({
          x: (next.c + .5) * TILE,
          y: (next.r + .5) * TILE
        });
      }
    }

    return waypoints;
  }

  // =========================================================
  // МИНИ-КАРТА, МОБЫ, БОЙ И ОГЭШКИ
  // =========================================================

  const miniCanvas = document.getElementById('miniMapCanvas');
  const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
  const miniZoomLabel = document.getElementById('miniZoomLabel');

  let miniZoom = 1;
  let mobs = [];
  let battle = null;
  let ogeCoins = 0;

  const MOB_RESPAWN_MS = 18000;

  const TASK_IMAGE_BASE =
    'https://raw.githubusercontent.com/USERNAME/REPOSITORY/main/tasks';

  const taskFiles = [
    '100.1.png', '100.2.png', '100.3.png', '100.4.png', '100.7.png', '100.9.png',
    '150.1.png', '150.2.png', '150.3.png', '150.4.png', '150.7.png', '150.9.png',
    '200.1.png', '200.2.png', '200.3.png', '200.4.png', '200.7.png', '200.9.png',
    '250.1.png', '250.2.png', '250.3.png', '250.4.png'
  ];

  const taskAnswers = {
    '100.1.png': '', '100.2.png': '', '100.3.png': '', '100.4.png': '', '100.7.png': '', '100.9.png': '',
    '150.1.png': '', '150.2.png': '', '150.3.png': '', '150.4.png': '', '150.7.png': '', '150.9.png': '',
    '200.1.png': '', '200.2.png': '', '200.3.png': '', '200.4.png': '', '200.7.png': '', '200.9.png': '',
    '250.1.png': '', '250.2.png': '', '250.3.png': '', '250.4.png': ''
  };

  const mobKinds = [
    { name: 'Слайм', emoji: '🟢', hp: 60, reward: 8 },
    { name: 'Лесной волк', emoji: '🐺', hp: 90, reward: 15 },
    { name: 'Маленький слайм', emoji: '🟩', hp: 45, reward: 6 }
  ];

  const coinLabel = document.getElementById('ogeCoins');
  const battleOverlay = document.getElementById('battleOverlay');
  const battlePlayerHp = document.getElementById('battlePlayerHp');
  const battleEnemyHp = document.getElementById('battleEnemyHp');
  const battlePlayerHpText = document.getElementById('battlePlayerHpText');
  const battleEnemyHpText = document.getElementById('battleEnemyHpText');
  const battleEnemyName = document.getElementById('battleEnemyName');
  const battleEnemyEmoji = document.getElementById('battleEnemyEmoji');
  const battleTaskImage = document.getElementById('battleTaskImage');
  const battleTaskImageFallback = document.getElementById('battleTaskImageFallback');
  const battleAnswer = document.getElementById('battleAnswer');
  const battleFeedback = document.getElementById('battleFeedback');

  function updateCoinDisplay() {
    if (coinLabel) coinLabel.textContent = String(ogeCoins);
  }

  function spawnMobs() {
    mobs = [];

    const mobRand = randomFactory(90121);

    for (let i = 0; i < 26; i++) {
      let x, y, tries = 0;

      do {
        x = 100 + mobRand() * (WORLD_W - 200);
        y = 100 + mobRand() * (WORLD_H - 200);
        tries++;
      } while (
        (
          inLake(x, y) ||
          blockedGrid[Math.floor(y / TILE) * WORLD_COLS + Math.floor(x / TILE)] ||
          Math.hypot(x - player.x, y - player.y) < 260
        ) &&
        tries < 100
      );

      const kind = mobKinds[Math.floor(mobRand() * mobKinds.length)];

      mobs.push({
        x,
        y,
        ...kind,
        maxHp: kind.hp,
        alive: true,
        respawnAt: 0,
        radius: 24,
        wanderTarget: null,
        wanderTimer: 0,
        speed: 24 + mobRand() * 20
      });
    }
  }

  function updateMobs(dt) {
    if (battle) return;

    for (const m of mobs) {
      if (!m.alive) continue;

      m.wanderTimer -= dt;

      if (!m.wanderTarget || m.wanderTimer <= 0) {
        m.wanderTarget = null;

        for (let attempt = 0; attempt < 12; attempt++) {
          const angle = Math.random() * Math.PI * 2;
          const distance = 55 + Math.random() * 125;

          const tx = Math.max(
            40,
            Math.min(WORLD_W - 40, m.x + Math.cos(angle) * distance)
          );

          const ty = Math.max(
            40,
            Math.min(WORLD_H - 40, m.y + Math.sin(angle) * distance)
          );

          const col = Math.floor(tx / TILE);
          const row = Math.floor(ty / TILE);

          if (
            !blockedCell(col, row) &&
            !inLake(tx, ty) &&
            Math.hypot(tx - player.x, ty - player.y) > 100
          ) {
            m.wanderTarget = { x: tx, y: ty };
            m.wanderTimer = 1.8 + Math.random() * 3.2;
            break;
          }
        }
      }

      if (!m.wanderTarget) continue;

      const dx = m.wanderTarget.x - m.x;
      const dy = m.wanderTarget.y - m.y;
      const distance = Math.hypot(dx, dy);
      const step = m.speed * dt;

      if (distance <= step || distance < 2) {
        m.x = m.wanderTarget.x;
        m.y = m.wanderTarget.y;
        m.wanderTarget = null;
      } else {
        const nx = m.x + dx / distance * step;
        const ny = m.y + dy / distance * step;

        const col = Math.floor(nx / TILE);
        const row = Math.floor(ny / TILE);

        if (!blockedCell(col, row) && !inLake(nx, ny)) {
          m.x = nx;
          m.y = ny;
        } else {
          m.wanderTarget = null;
        }
      }
    }
  }

  function drawMobs() {
    for (const m of mobs) {
      if (!m.alive || !visible(m.x, m.y, 40)) continue;

      const x = m.x - camera.x;
      const y = m.y - camera.y;

      ctx.fillStyle = '#23321e77';
      ctx.beginPath();
      ctx.ellipse(x, y + 13, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.emoji, x, y);

      ctx.fillStyle = '#2a2118';
      ctx.fillRect(x - 23, y - 30, 46, 6);

      ctx.fillStyle = '#d94d4d';
      ctx.fillRect(x - 22, y - 29, 44 * (m.hp / m.maxHp), 4);

      ctx.fillStyle = '#f3e7c8';
      ctx.font = '11px Arial';
      ctx.fillText(m.name, x, y - 39);
    }
  }

  function drawMiniMap() {
    if (!miniCtx || !miniCanvas) return;

    const w = miniCanvas.width;
    const h = miniCanvas.height;

    miniCtx.clearRect(0, 0, w, h);

    miniCtx.fillStyle = '#668d4e';
    miniCtx.fillRect(0, 0, w, h);

    const spanW = WORLD_W / miniZoom;
    const spanH = WORLD_H / miniZoom;

    const left = Math.max(
      0,
      Math.min(WORLD_W - spanW, player.x - spanW / 2)
    );

    const top = Math.max(
      0,
      Math.min(WORLD_H - spanH, player.y - spanH / 2)
    );

    const sx = w / spanW;
    const sy = h / spanH;

    miniCtx.fillStyle = '#477e9a';

    for (const l of lakes) {
      miniCtx.beginPath();
      miniCtx.ellipse(
        (l.x - left) * sx,
        (l.y - top) * sy,
        l.rx * sx,
        l.ry * sy,
        -.12,
        0,
        Math.PI * 2
      );
      miniCtx.fill();
    }

    miniCtx.fillStyle = '#284b2d';

    for (const t of trees) {
      if (
        t.x >= left &&
        t.x <= left + spanW &&
        t.y >= top &&
        t.y <= top + spanH
      ) {
        miniCtx.fillRect(
          (t.x - left) * sx - 1,
          (t.y - top) * sy - 1,
          3,
          3
        );
      }
    }

    miniCtx.fillStyle = '#d7c08a';

    for (const m of mobs) {
      if (
        m.alive &&
        m.x >= left &&
        m.x <= left + spanW &&
        m.y >= top &&
        m.y <= top + spanH
      ) {
        miniCtx.fillRect(
          (m.x - left) * sx - 2,
          (m.y - top) * sy - 2,
          4,
          4
        );
      }
    }

    miniCtx.fillStyle = '#fff2a3';
    miniCtx.beginPath();
    miniCtx.arc(
      (player.x - left) * sx,
      (player.y - top) * sy,
      4,
      0,
      Math.PI * 2
    );
    miniCtx.fill();

    miniCtx.strokeStyle = '#fff5c8';
    miniCtx.lineWidth = 1.5;

    miniCtx.strokeRect(
      (camera.x - left) * sx,
      (camera.y - top) * sy,
      viewW * sx,
      viewH * sy
    );

    if (miniZoomLabel) {
      miniZoomLabel.textContent = `×${miniZoom.toFixed(1)}`;
    }
  }

  function mobAt(worldX, worldY) {
    return mobs.find(
      m => m.alive && Math.hypot(worldX - m.x, worldY - m.y) < m.radius + 14
    );
  }

  function startBattle(mob) {
    player.path = [];
    player.target = null;

    const file = taskFiles[Math.floor(Math.random() * taskFiles.length)];

    battle = {
      mob,
      playerHp: 100,
      enemyHp: mob.maxHp,
      taskFile: file,
      answer: taskAnswers[file] ?? '',
      correctHits: 0
    };

    if (battleOverlay) battleOverlay.classList.add('open');
    if (battleEnemyName) battleEnemyName.textContent = mob.name;

    const battleHeroName = document.getElementById('battleHeroName');

    if (battleHeroName) {
      battleHeroName.textContent = playerNickname || 'Игрок';
    }

    if (battleEnemyEmoji) {
      battleEnemyEmoji.textContent = mob.emoji;
    }

    if (battleTaskImage && battleTaskImageFallback) {
      battleTaskImageFallback.style.display = 'none';
      battleTaskImageFallback.textContent = '';
      battleTaskImage.style.display = 'block';
      battleTaskImage.alt = `Задание ОГЭ ${file}`;

      battleTaskImage.onload = () => {
        battleTaskImage.style.display = 'block';
        battleTaskImageFallback.style.display = 'none';
      };

      battleTaskImage.onerror = () => {
        battleTaskImage.style.display = 'none';

        battleTaskImageFallback.textContent =
          `Не удалось загрузить ${file}. В world.js необходимо указать TASK_IMAGE_BASE — ссылку на папку с изображениями в GitHub. Сейчас указан тестовый адрес-заглушка.`;

        battleTaskImageFallback.style.display = 'block';
      };

      battleTaskImage.src = `${TASK_IMAGE_BASE}/${file}`;
    }

    if (battleAnswer) {
      battleAnswer.value = '';
      battleAnswer.focus();
    }

    if (battleFeedback) {
      battleFeedback.textContent =
        'Реши задание и введи ответ. Правильный ответ наносит удар мобу.';
    }

    updateBattleUI();
  }

  function updateBattleUI() {
    if (!battle) return;

    const p = battle.playerHp;
    const e = battle.enemyHp;

    if (battlePlayerHp) battlePlayerHp.style.width = `${p}%`;
    if (battleEnemyHp) battleEnemyHp.style.width = `${Math.max(0, e / battle.mob.maxHp * 100)}%`;

    if (battlePlayerHpText) battlePlayerHpText.textContent = `${p}/100`;
    if (battleEnemyHpText) battleEnemyHpText.textContent = `${e}/${battle.mob.maxHp}`;
  }

  function closeBattle() {
    battle = null;

    if (battleOverlay) {
      battleOverlay.classList.remove('open');
    }
  }

  function submitBattleAnswer() {
    if (!battle || !battleAnswer) return;

    const entered = battleAnswer.value.trim().replace(/\s+/g, '').replace(',', '.');
    const correct = String(battle.answer).trim().replace(/\s+/g, '').replace(',', '.');

    if (!correct) {
      if (battleFeedback) {
        battleFeedback.textContent =
          'Ответ пока не задан в world.js. Заполни taskAnswers для этого файла.';
      }
      return;
    }

    if (entered === correct) {
      battle.correctHits++;
      battle.enemyHp = Math.max(0, battle.enemyHp - 30);

      if (battleFeedback) {
        battleFeedback.textContent = 'Верно! Ты наносишь мобу удар.';
      }

      if (battle.enemyHp <= 0) {
        const defeated = battle.mob;

        defeated.alive = false;
        defeated.respawnAt = Date.now() + MOB_RESPAWN_MS;

        ogeCoins += defeated.reward;
        updateCoinDisplay();

        if (battleFeedback) {
          battleFeedback.textContent =
            `Победа! Получено ${defeated.reward} ОГЭшек!`;
        }

        updateBattleUI();
        setTimeout(closeBattle, 1100);
        return;
      }
    } else {
      battle.playerHp = Math.max(0, battle.playerHp - 20);

      if (battleFeedback) {
        battleFeedback.textContent =
          'Ответ неверный. Моб атакует! Попробуй ещё раз.';
      }

      if (battle.playerHp <= 0) {
        if (battleFeedback) {
          battleFeedback.textContent =
            'Ты проиграл бой. Можно попробовать снова.';
        }

        setTimeout(closeBattle, 1300);
      }
    }

    updateBattleUI();
    battleAnswer.value = '';
    battleAnswer.focus();
  }

  const battleSubmit = document.getElementById('battleSubmit');

  if (battleSubmit) {
    battleSubmit.addEventListener('click', submitBattleAnswer);
  }

  if (battleAnswer) {
    battleAnswer.addEventListener('keydown', e => {
      if (e.key === 'Enter') submitBattleAnswer();
    });
  }

  const battleClose = document.getElementById('battleClose');

  if (battleClose) {
    battleClose.addEventListener('click', closeBattle);
  }

  document.querySelectorAll('[data-mini-zoom]').forEach(btn => {
    btn.addEventListener('click', () => {
      miniZoom = Math.max(
        1,
        Math.min(
          5,
          miniZoom + (btn.dataset.miniZoom === 'in' ? 0.5 : -0.5)
        )
      );

      drawMiniMap();
    });
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();

    const worldX = event.clientX - rect.left + camera.x;
    const worldY = event.clientY - rect.top + camera.y;

    const clickedMob = mobAt(worldX, worldY);

    if (clickedMob) {
      startBattle(clickedMob);
      return;
    }

    const c = Math.floor(worldX / TILE);
    const r = Math.floor(worldY / TILE);

    const start = {
      c: Math.floor(player.x / TILE),
      r: Math.floor(player.y / TILE)
    };

    const path = findPath(start, { c, r });

    if (!path.length) {
      message.textContent =
        'Не получилось найти путь. Попробуй нажать на другое место.';
      return;
    }

    player.path = path;
    player.target = { x: worldX, y: worldY };

    message.textContent = 'Персонаж движется к выбранной точке…';
  });

  function update(dt) {
    if (!player.path.length) return;

    let remaining = PLAYER_SPEED * dt;

    while (remaining > 0 && player.path.length) {
      const waypoint = player.path[0];

      const dx = waypoint.x - player.x;
      const dy = waypoint.y - player.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= remaining) {
        player.x = waypoint.x;
        player.y = waypoint.y;
        remaining -= dist;
        player.path.shift();
      } else {
        player.x += dx / dist * remaining;
        player.y += dy / dist * remaining;
        remaining = 0;
      }
    }

    if (!player.path.length) {
      player.target = null;

      message.textContent =
        'Ты на месте. Нажми на другую точку, чтобы продолжить исследование.';
    }

    updateCamera();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;

    const dt = Math.min((timestamp - lastTime) / 1000, .05);
    lastTime = timestamp;

    for (const m of mobs) {
      if (!m.alive && m.respawnAt && Date.now() >= m.respawnAt) {
        m.alive = true;
        m.hp = m.maxHp;
        m.respawnAt = 0;
        m.wanderTarget = null;
        m.wanderTimer = 0;
      }
    }

    updateMobs(dt);
    update(dt);
    updateOtherPlayers(dt);
    sendPresence();
    sendMovement();
    draw();

    requestAnimationFrame(loop);
  }

  // =========================================================
  // ЗАПУСК
  // =========================================================

  makeWorld();
  spawnMobs();
  initGlobalWorld();

  window.addEventListener('pagehide', disconnectGlobalWorld);
  window.addEventListener('resize', resize);

  resize();
  requestAnimationFrame(loop);
})();
