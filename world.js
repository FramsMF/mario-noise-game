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
          if (!payload || !payload.characterId || payload.characterId === myCharacterId) {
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

    globalChannel
      .track(multiplayerPayload())
      .catch(err => console.warn('Presence track failed:', err));
  }

  function sendMovement(force = false) {
    if (!globalChannel || !globalOnlineReady || !playerNickname) return;

    const now = Date.now();

    if (!force && now - movementLastSent < 100) return;

    movementLastSent = now;

    globalChannel
      .send({
        type: 'broadcast',
        event: 'player-move',
        payload: multiplayerPayload()
      })
      .catch(err => console.warn('Movement broadcast failed:', err));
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
        const px = Number(info.x) || 0;
        const py = Number(info.y) || 0;

        seen.add(id);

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
      if (!seen.has(id) && Date.now() - (remote.lastUpdate || 0) > 12000) {
        otherPlayers.delete(id);
      }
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
    target: null
  };

  let camera = { x: 0, y: 0 };
  let viewW = 0;
  let viewH = 0;
  let dpr = 1;
  let lastTime = 0;

  let trees = [];
  let rocks = [];
  let flowers = [];
  let lakes = [];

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

  function isBlocked(x, y) {
    const col = Math.floor(x / TILE);
    const row = Math.floor(y / TILE);

    if (col < 0 || row < 0 || col >= WORLD_COLS || row >= WORLD_ROWS) {
      return true;
    }

    return blockedGrid[row * WORLD_COLS + col] === 1;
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

  // =========================================================
  // МОБЫ И ОКНО БОЯ С ЗАДАНИЯМИ ОГЭ
  // =========================================================

  const mobs = [];

  const MOB_EMOJI = ['👹', '👺', '🧟', '🦇', '🕷️'];

  function spawnMobs() {
    mobs.length = 0;

    for (let i = 0; i < 12; i++) {
      let x = 0;
      let y = 0;
      let attempts = 0;

      do {
        x = 80 + rand() * (WORLD_W - 160);
        y = 80 + rand() * (WORLD_H - 160);
        attempts++;
      } while (
        (inLake(x, y) || Math.hypot(x - player.x, y - player.y) < 220) &&
        attempts < 100
      );

      mobs.push({
        x,
        y,
        emoji: MOB_EMOJI[Math.floor(rand() * MOB_EMOJI.length)],
        taskId: '100.1',
        defeated: false
      });
    }
  }

  function drawMobs() {
    for (const mob of mobs) {
      if (mob.defeated || !visible(mob.x, mob.y, 60)) continue;

      const x = mob.x - camera.x;
      const y = mob.y - camera.y;

      ctx.save();

      ctx.fillStyle = 'rgba(30, 20, 20, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y + 14, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mob.emoji, x, y);

      ctx.font = 'bold 12px Arial';
      ctx.fillStyle = '#ffd7d7';
      ctx.fillText('ОГЭ-моб', x, y - 30);

      ctx.restore();
    }
  }

  function getMobAt(worldX, worldY) {
    for (const mob of mobs) {
      if (mob.defeated) continue;

      if (Math.hypot(worldX - mob.x, worldY - mob.y) <= 30) {
        return mob;
      }
    }

    return null;
  }

  const battleOverlay = document.createElement('div');

  battleOverlay.className = 'battle-overlay';

  battleOverlay.innerHTML = `
    <div class="battle-card">
      <div class="battle-title">Бой с ОГЭ-мобом</div>

      <img
        id="battleTaskImage"
        class="battle-image"
        src="100.1.png"
        alt="Задание ОГЭ"
      >

      <input
        id="battleAnswer"
        class="battle-input"
        placeholder="Введи ответ"
        autocomplete="off"
      >

      <div class="battle-buttons">
        <button id="battleCheck" type="button">Ответить</button>
        <button id="battleClose" type="button">Закрыть</button>
      </div>

      <div id="battleResult" class="battle-result"></div>
    </div>
  `;

  document.body.appendChild(battleOverlay);

  const battleImage = battleOverlay.querySelector('#battleTaskImage');
  const battleAnswer = battleOverlay.querySelector('#battleAnswer');
  const battleCheck = battleOverlay.querySelector('#battleCheck');
  const battleClose = battleOverlay.querySelector('#battleClose');
  const battleResult = battleOverlay.querySelector('#battleResult');

  let activeBattleMob = null;

  function openBattle(mob) {
    activeBattleMob = mob;

    battleImage.src = `${mob.taskId}.png`;
    battleAnswer.value = '';
    battleResult.textContent = '';
    battleResult.className = 'battle-result';

    battleOverlay.classList.add('open');
    battleAnswer.focus();
  }

  function closeBattle() {
    battleOverlay.classList.remove('open');
    activeBattleMob = null;
  }

  function normalizeAnswer(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function checkBattleAnswer() {
    if (!activeBattleMob) return;

    const task = window.BALLOMANIA_CONTENT?.[activeBattleMob.taskId];
    const userAnswer = normalizeAnswer(battleAnswer.value);

    if (!task || !Array.isArray(task.answers)) {
      battleResult.textContent = 'Задание не найдено.';
      battleResult.className = 'battle-result error';
      return;
    }

    const isCorrect = task.answers.some(
      answer => normalizeAnswer(answer) === userAnswer
    );

    if (isCorrect) {
      activeBattleMob.defeated = true;

      battleResult.textContent = 'Верно! Моб побеждён.';
      battleResult.className = 'battle-result success';

      setTimeout(closeBattle, 900);
      draw();
    } else {
      battleResult.textContent = 'Неправильно. Попробуй ещё раз.';
      battleResult.className = 'battle-result error';
    }
  }

  battleCheck.addEventListener('click', checkBattleAnswer);

  battleAnswer.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      checkBattleAnswer();
    }
  });

  battleClose.addEventListener('click', closeBattle);

  battleOverlay.addEventListener('click', event => {
    if (event.target === battleOverlay) closeBattle();
  });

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

    const nickWidth = Math.min(
      190,
      ctx.measureText(playerNickname).width + 18
    );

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

    ctx.fillText(player.emoji, x, y);

    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, viewW, viewH);

    drawGround();
    drawDecorations();
    drawMobs();
    drawPlayer();
    drawOtherPlayers();

    if (player.target) {
      const x = player.target.x - camera.x;
      const y = player.target.y - camera.y;

      ctx.save();
      ctx.strokeStyle = '#fff2cf';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function updatePlayer(dt) {
    if (!player.target) return;

    const dx = player.target.x - player.x;
    const dy = player.target.y - player.y;
    const distance = Math.hypot(dx, dy);

    if (distance < 3) {
      player.target = null;
      return;
    }

    const step = PLAYER_SPEED * dt;
    const moveX = (dx / distance) * step;
    const moveY = (dy / distance) * step;

    const nextX = player.x + moveX;
    const nextY = player.y + moveY;

    if (!isBlocked(nextX, player.y)) {
      player.x = nextX;
    }

    if (!isBlocked(player.x, nextY)) {
      player.y = nextY;
    }

    player.x = Math.max(20, Math.min(WORLD_W - 20, player.x));
    player.y = Math.max(20, Math.min(WORLD_H - 20, player.y));

    sendMovement();
  }

  function loop(time) {
    const dt = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    updatePlayer(dt);
    updateOtherPlayers(dt);

    updateCamera();
    draw();

    requestAnimationFrame(loop);
  }

  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();

    const screenX = (event.clientX - rect.left) / dpr;
    const screenY = (event.clientY - rect.top) / dpr;

    const worldX = screenX + camera.x;
    const worldY = screenY + camera.y;

    const mob = getMobAt(worldX, worldY);

    if (mob) {
      openBattle(mob);
      return;
    }

    player.target = {
      x: Math.max(20, Math.min(WORLD_W - 20, worldX)),
      y: Math.max(20, Math.min(WORLD_H - 20, worldY))
    };
  });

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
