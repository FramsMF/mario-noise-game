(() => {
  'use strict';

  const canvas = document.getElementById('worldCanvas');
  const ctx = canvas.getContext('2d');
  const coordsLabel = document.getElementById('coords');
  const message = document.getElementById('worldMessage');

  // =========================================================
  // НАСТРОЙКИ МИРА
  // =========================================================

  const TILE = 48;
  const WORLD_COLS = 100;
  const WORLD_ROWS = 80;
  const WORLD_W = WORLD_COLS * TILE;
  const WORLD_H = WORLD_ROWS * TILE;

  // Скорость передвижения персонажа
  const PLAYER_SPEED = 185;

  // =========================================================
  // ПЕРСОНАЖ
  // =========================================================

  const player = {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    radius: 13,
    emoji: '🧙',
    path: [],
    target: null
  };

  // Камера
  let camera = { x: 0, y: 0 };

  let viewW = 0;
  let viewH = 0;
  let dpr = 1;
  let lastTime = 0;

  // Объекты мира
  let trees = [];
  let rocks = [];
  let flowers = [];
  let lakes = [];

  let blockedGrid = new Uint8Array(
    WORLD_COLS * WORLD_ROWS
  );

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
  // СОЗДАНИЕ МИРА
  // =========================================================

  function makeWorld() {

    // Озеро
    lakes = [
      {
        x: WORLD_W * 0.72,
        y: WORLD_H * 0.25,
        rx: 310,
        ry: 220
      }
    ];

    trees = [];
    rocks = [];
    flowers = [];

    // ДЕРЕВЬЯ
    for (let i = 0; i < 520; i++) {

      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;

      if (inLake(x, y)) continue;

      // Центральная поляна
      const dx = x - player.x;
      const dy = y - player.y;

      if (Math.hypot(dx, dy) < 180) continue;

      trees.push({
        x,
        y,
        size: 0.72 + rand() * 0.6,
        variant: Math.floor(rand() * 3)
      });
    }

    // КАМНИ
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

    // ЦВЕТЫ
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

    // СЕТКА ПРЕПЯТСТВИЙ
    blockedGrid = new Uint8Array(
      WORLD_COLS * WORLD_ROWS
    );

    for (let r = 0; r < WORLD_ROWS; r++) {

      for (let c = 0; c < WORLD_COLS; c++) {

        const cx = (c + 0.5) * TILE;
        const cy = (r + 0.5) * TILE;

        let blocked = inLake(cx, cy);

        if (!blocked) {

          for (const t of trees) {

            if (
              Math.hypot(cx - t.x, cy - t.y)
              < 36 * t.size
            ) {
              blocked = true;
              break;
            }
          }
        }

        if (!blocked) {

          for (const rock of rocks) {

            if (
              Math.hypot(cx - rock.x, cy - rock.y)
              < rock.size + 8
            ) {
              blocked = true;
              break;
            }
          }
        }

        blockedGrid[r * WORLD_COLS + c] =
          blocked ? 1 : 0;
      }
    }
  }

  // =========================================================
  // ПРОВЕРКА ОЗЕРА
  // =========================================================

  function inLake(x, y) {

    return lakes.some(l => {

      return (
        ((x - l.x) / l.rx) ** 2 +
        ((y - l.y) / l.ry) ** 2
      ) < 1;

    });
  }

  // =========================================================
  // РАЗМЕР CANVAS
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
  // ВАРИАЦИЯ ТРАВЫ
  // =========================================================

  function tileVariation(col, row) {

    const n = Math.sin(
      col * 12.9898 + row * 78.233
    ) * 43758.5453;

    return n - Math.floor(n);
  }

  // =========================================================
  // ОТРИСОВКА ЗЕМЛИ
  // =========================================================

  function drawGround() {

    ctx.fillStyle = '#668d4e';

    ctx.fillRect(
      0,
      0,
      viewW,
      viewH
    );

    const startCol = Math.floor(camera.x / TILE);
    const endCol = Math.ceil(
      (camera.x + viewW) / TILE
    );

    const startRow = Math.floor(camera.y / TILE);
    const endRow = Math.ceil(
      (camera.y + viewH) / TILE
    );

    for (
      let row = startRow;
      row <= endRow;
      row++
    ) {

      for (
        let col = startCol;
        col <= endCol;
        col++
      ) {

        const x = col * TILE - camera.x;
        const y = row * TILE - camera.y;

        const v = tileVariation(col, row);

        ctx.fillStyle =
          v > 0.78
            ? '#709754'
            : v < 0.18
              ? '#5d8447'
              : '#668d4e';

        ctx.fillRect(
          x,
          y,
          TILE + 1,
          TILE + 1
        );

        if (v > 0.7) {

          ctx.fillStyle = '#a0b86c55';

          ctx.fillRect(
            x + 8,
            y + 12,
            3,
            3
          );

          ctx.fillRect(
            x + 30,
            y + 32,
            2,
            2
          );
        }
      }
    }

    drawPath();
    drawLakes();
  }

  // =========================================================
  // ДОРОГА
  // =========================================================

  function drawPath() {

    ctx.save();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const points = [];

    for (let i = 0; i <= 12; i++) {

      const t = i / 12;

      points.push({
        x: WORLD_W * (0.12 + 0.76 * t),

        y: WORLD_H * (
          0.56 +
          Math.sin(t * Math.PI * 2.15) * 0.19 +
          Math.sin(t * 9) * 0.035
        )
      });
    }

    ctx.beginPath();

    points.forEach((p, i) => {

      const x = p.x - camera.x;
      const y = p.y - camera.y;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    // Внешний слой дороги
    ctx.strokeStyle = '#8d774d';
    ctx.lineWidth = 74;
    ctx.stroke();

    // Основная дорога
    ctx.strokeStyle = '#b9a06b';
    ctx.lineWidth = 62;
    ctx.stroke();

    // Детали
    ctx.strokeStyle = '#c5ad79';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 20]);
    ctx.stroke();

    ctx.restore();
  }

  // =========================================================
  // ОЗЕРА
  // =========================================================

  function drawLakes() {

    for (const l of lakes) {

      const x = l.x - camera.x;
      const y = l.y - camera.y;

      ctx.save();

      ctx.beginPath();

      ctx.ellipse(
        x,
        y,
        l.rx,
        l.ry,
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
        l.rx * 0.82,
        l.ry * 0.78,
        -0.12,
        0,
        Math.PI * 2
      );

      ctx.strokeStyle = '#7eafc2';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Блики на воде
      for (let i = 0; i < 18; i++) {

        const angle = i * 2.399;
        const radius = (i % 6) * 26;

        const xx = x + Math.cos(angle) * radius;
        const yy = y + Math.sin(angle) * radius;

        ctx.fillStyle = '#c2d9d466';

        ctx.fillRect(
          xx,
          yy,
          24 + (i % 4) * 8,
          2
        );
      }

      ctx.restore();
    }
  }

  // =========================================================
  // ДЕКОРАЦИИ
  // =========================================================

  function drawDecorations() {

    // ЦВЕТЫ
    for (const f of flowers) {

      if (!visible(f.x, f.y, 12)) continue;

      const x = f.x - camera.x;
      const y = f.y - camera.y;

      ctx.fillStyle = '#426e3b';

      ctx.fillRect(
        x,
        y,
        2,
        4
      );

      ctx.fillStyle = f.color;

      ctx.fillRect(
        x - 2,
        y - 2,
        4,
        4
      );
    }

    // КАМНИ
    for (const r of rocks) {

      if (!visible(r.x, r.y, r.size)) continue;

      const x = r.x - camera.x;
      const y = r.y - camera.y;

      ctx.fillStyle = '#53615a';

      ctx.beginPath();

      ctx.ellipse(
        x,
        y + 2,
        r.size,
        r.size * 0.68,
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
        r.size * 0.65,
        r.size * 0.42,
        -0.25,
        0,
        Math.PI * 2
      );

      ctx.fill();
    }

    // ДЕРЕВЬЯ
    for (const t of trees) {
      drawTree(t);
    }
  }

  // =========================================================
  // ПРОВЕРКА ВИДИМОСТИ
  // =========================================================

  function visible(
    x,
    y,
    margin = 40
  ) {

    return (
      x >= camera.x - margin &&
      x <= camera.x + viewW + margin &&
      y >= camera.y - margin &&
      y <= camera.y + viewH + margin
    );
  }

  // =========================================================
  // ОТРИСОВКА ДЕРЕВА
  // =========================================================

  function drawTree(t) {

    if (!visible(t.x, t.y, 55)) return;

    const x = t.x - camera.x;
    const y = t.y - camera.y;
    const s = t.size;

    // Тень
    ctx.fillStyle = '#334a2c';

    ctx.beginPath();

    ctx.ellipse(
      x + 8 * s,
      y + 16 * s,
      27 * s,
      14 * s,
      0,
      0,
      Math.PI * 2
    );

    ctx.fill();

    // Ствол
    ctx.fillStyle = '#725335';

    ctx.fillRect(
      x - 5 * s,
      y - 2 * s,
      10 * s,
      22 * s
    );

    const colors = [
      [
        '#345f35',
        '#477a3d',
        '#6a934c'
      ],
      [
        '#2d5535',
        '#3d6d3c',
        '#578346'
      ],
      [
        '#3a6233',
        '#4e7c3d',
        '#70934b'
      ]
    ][t.variant];

    // Основная крона
    ctx.fillStyle = colors[0];

    ctx.beginPath();

    ctx.arc(
      x,
      y - 12 * s,
      29 * s,
      0,
      Math.PI * 2
    );

    ctx.fill();

    // Левая часть кроны
    ctx.fillStyle = colors[1];

    ctx.beginPath();

    ctx.arc(
      x - 13 * s,
      y - 20 * s,
      20 * s,
      0,
      Math.PI * 2
    );

    ctx.fill();

    // Правая часть
    ctx.fillStyle = colors[2];

    ctx.beginPath();

    ctx.arc(
      x + 12 * s,
      y - 19 * s,
      18 * s,
      0,
      Math.PI * 2
    );

    ctx.fill();

    // Свет
    ctx.fillStyle = '#8bb26a66';

    ctx.beginPath();

    ctx.arc(
      x - 7 * s,
      y - 29 * s,
      7 * s,
      0,
      Math.PI * 2
    );

    ctx.fill();
  }

  // =========================================================
  // ПЕРСОНАЖ
  // =========================================================

  function drawPlayer() {

    const x = player.x - camera.x;
    const y = player.y - camera.y;

    // Тень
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

    // Символ персонажа
    ctx.font = '32px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillText(
      player.emoji,
      x,
      y
    );

    // Маркер цели
    if (player.target) {

      const tx = player.target.x - camera.x;
      const ty = player.target.y - camera.y;

      ctx.strokeStyle = '#f4df92';
      ctx.lineWidth = 2;

      ctx.beginPath();

      ctx.arc(
        tx,
        ty,
        11,
        0,
        Math.PI * 2
      );

      ctx.stroke();

      ctx.beginPath();

      ctx.arc(
        tx,
        ty,
        4,
        0,
        Math.PI * 2
      );

      ctx.fillStyle = '#f4df92';
      ctx.fill();
    }
  }

  // =========================================================
  // ОБЩАЯ ОТРИСОВКА
  // =========================================================

  function draw() {

    if (!viewW || !viewH) return;

    drawGround();
    drawDecorations();
    drawPlayer();

    coordsLabel.textContent =
      `X: ${Math.floor(player.x / TILE)} · ` +
      `Y: ${Math.floor(player.y / TILE)}`;
  }

  // =========================================================
  // НАВИГАЦИЯ
  // =========================================================

  function blockedCell(c, r) {

    if (
      c < 0 ||
      r < 0 ||
      c >= WORLD_COLS ||
      r >= WORLD_ROWS
    ) {
      return true;
    }

    return (
      blockedGrid[r * WORLD_COLS + c] === 1
    );
  }

  // =========================================================
  // ПОИСК ПУТИ
  // =========================================================

  function findPath(start, goal) {

    const startKey =
      start.r * WORLD_COLS + start.c;

    const goalKey =
      goal.r * WORLD_COLS + goal.c;

    // Если цель в препятствии,
    // ищем ближайшую свободную клетку.
    if (blockedCell(goal.c, goal.r)) {

      let best = null;
      let bestD = Infinity;

      for (
        let radius = 1;
        radius <= 5 && !best;
        radius++
      ) {

        for (
          let rr = goal.r - radius;
          rr <= goal.r + radius;
          rr++
        ) {

          for (
            let cc = goal.c - radius;
            cc <= goal.c + radius;
            cc++
          ) {

              if (
                Math.max(
                  Math.abs(cc - goal.c),
                  Math.abs(rr - goal.r)
                ) !== radius
              ) {
                continue;
              }

              if (blockedCell(cc, rr)) continue;

              const d =
                (cc - goal.c) ** 2 +
                (rr - goal.r) ** 2;

              if (d < bestD) {

                bestD = d;

                best = {
                  c: cc,
                  r: rr
                };
              }
            }
          }
        }

      if (!best) return [];

      goal = best;
    }

    const actualGoalKey =
      goal.r * WORLD_COLS + goal.c;

    const queue = [startKey];

    const came = new Map([
      [startKey, -1]
    ]);

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1]
    ];

    let found = false;

    while (
      queue.length &&
      queue.length < 10000
    ) {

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

        const nk =
          nr * WORLD_COLS + nc;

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

        // Не срезаем углы через препятствия
        if (
          dc &&
          dr &&
          (
            blockedCell(c + dc, r) ||
            blockedCell(c, r + dr)
          )
        ) {
          continue;
        }

        came.set(nk, key);
        queue.push(nk);
      }
    }

    if (!found) return [];

    // Восстанавливаем путь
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

    // Сокращаем путь до точек поворота
    const waypoints = [];

    for (let i = 1; i < cells.length; i++) {

      const prev = cells[i - 1];
      const next = cells[i];

      const direction = [
        Math.sign(next.c - prev.c),
        Math.sign(next.r - prev.r)
      ];

      const prior =
        i > 1
          ? [
              Math.sign(
                prev.c - cells[i - 2].c
              ),
              Math.sign(
                prev.r - cells[i - 2].r
              )
            ]
          : null;

      if (
        !prior ||
        direction[0] !== prior[0] ||
        direction[1] !== prior[1] ||
        i === cells.length - 1
      ) {

        waypoints.push({
          x: (next.c + 0.5) * TILE,
          y: (next.r + 0.5) * TILE
        });
      }
    }

    return waypoints;
  }

  // =========================================================
  // КЛИК ПО ПОЛЮ
  // =========================================================

  canvas.addEventListener(
    'click',
    (event) => {

      const rect =
        canvas.getBoundingClientRect();

      const worldX =
        event.clientX -
        rect.left +
        camera.x;

      const worldY =
        event.clientY -
        rect.top +
        camera.y;

      const c = Math.floor(worldX / TILE);
      const r = Math.floor(worldY / TILE);

      const start = {
        c: Math.floor(player.x / TILE),
        r: Math.floor(player.y / TILE)
      };

      const path = findPath(
        start,
        { c, r }
      );

      if (!path.length) {

        message.textContent =
          'Не получилось найти путь. ' +
          'Попробуй нажать на другое место.';

        return;
      }

      player.path = path;

      player.target = {
        x: worldX,
        y: worldY
      };

      message.textContent =
        'Персонаж движется к выбранной точке…';
    }
  );

  // =========================================================
  // ДВИЖЕНИЕ ПЕРСОНАЖА
  // =========================================================

  function update(dt) {

    if (!player.path.length) return;

    let remaining =
      PLAYER_SPEED * dt;

    while (
      remaining > 0 &&
      player.path.length
    ) {

      const waypoint =
        player.path[0];

      const dx =
        waypoint.x - player.x;

      const dy =
        waypoint.y - player.y;

      const dist =
        Math.hypot(dx, dy);

      if (dist <= remaining) {

        player.x = waypoint.x;
        player.y = waypoint.y;

        remaining -= dist;

        player.path.shift();

      } else {

        player.x +=
          (dx / dist) * remaining;

        player.y +=
          (dy / dist) * remaining;

        remaining = 0;
      }
    }

    // Достигли цели
    if (!player.path.length) {

      player.target = null;

      message.textContent =
        'Ты на месте. Нажми на другую точку, ' +
        'чтобы продолжить исследование.';
    }

    updateCamera();
  }

  // =========================================================
  // ИГРОВОЙ ЦИКЛ
  // =========================================================

  function loop(timestamp) {

    if (!lastTime) {
      lastTime = timestamp;
    }

    const dt = Math.min(
      (timestamp - lastTime) / 1000,
      0.05
    );

    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
  }

  // =========================================================
  // ЗАПУСК
  // =========================================================

  makeWorld();

  window.addEventListener(
    'resize',
    resize
  );

  resize();

  requestAnimationFrame(loop);

})();