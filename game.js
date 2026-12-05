/**
 * Catalog metadata for all 5 selectable arcade games.
 */
window.GAME_CATALOG = {
  jam: {
    id: 'jam',
    label: '🎵 Jam Drop',
    title: 'JAM DROP',
    tag: '30-SECOND BEAT CATCHER',
    subtitle: 'Catch glowing <span class="hl-cyan">Jam Notes</span>, chain combos, and dodge <span class="hl-pink">Static Glitches</span>.',
    controls: ['🖱️ Move Mouse', '👆 Drag / Touch', '⌨️ ← → or A / D'],
    extraLabel: 'Notes Caught',
  },
  circuit: {
    id: 'circuit',
    label: '⚡ Circuit',
    title: 'CIRCUIT',
    tag: '30-SECOND WIRE PUZZLE',
    subtitle: 'Click or tap tiles to rotate wires and link <span class="hl-cyan">⚡ Source</span> to <span class="hl-pink">◉ Core</span>!',
    controls: ['🖱️ Click Tile', '👆 Tap Tile', '⚡ Chain Solves'],
    extraLabel: 'Circuits Solved',
  },
  blocks: {
    id: 'blocks',
    label: '🧱 Blocks',
    title: 'BLOCKS',
    tag: '30-SECOND BRICK BREAKER',
    subtitle: 'Bounce the neon orb to smash <span class="hl-cyan">Neon Blocks</span> and clear waves before time runs out!',
    controls: ['🖱️ Move Paddle', '👆 Drag / Touch', '⌨️ ← → or A / D'],
    extraLabel: 'Blocks Smashed',
  },
  ladder: {
    id: 'ladder',
    label: '🪜 Ladder',
    title: 'LADDER',
    tag: '30-SECOND TOWER CLIMB',
    subtitle: 'Climb ladders across 4 floors, collect <span class="hl-cyan">Stars &amp; Notes</span>, and dodge <span class="hl-pink">Sparks</span>!',
    controls: ['⌨️ Arrows / WASD', '👆 Tap / Drag to Move', '★ Higher = More Pts'],
    extraLabel: 'Items Grabbed',
  },
  target: {
    id: 'target',
    label: '🎯 Target',
    title: 'TARGET',
    tag: '30-SECOND AIM BLITZ',
    subtitle: 'Hit shrinking <span class="hl-cyan">Targets</span> fast for bullseyes — avoid clicking red <span class="hl-pink">✕ Decoys</span>!',
    controls: ['🖱️ Click Targets', '👆 Tap Targets', '🎯 Center = Bullseye'],
    extraLabel: 'Targets Hit',
  },
};

/**
 * Web Audio API synthesizer shared across all 5 games.
 */
class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
  }

  playTone(combo = 1, boost = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const idx = Math.max(0, combo - 1) % this.scale.length;
    const freq = this.scale[idx] * (boost ? 1.5 : 1);

    osc.type = boost ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.05, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(boost ? 0.16 : 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (boost ? 0.25 : 0.15));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (boost ? 0.27 : 0.17));
  }

  playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playHitBad() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(65, now + 0.18);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playChord() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const chord = [392.0, 493.88, 587.33, 783.99];
    chord.forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }
}

/* ============================================================================
 * 1. JAM DROP — Catch musical notes, dodge glitches
 * ========================================================================== */
class JamDropMode {
  constructor(host) {
    this.host = host;
    this.paddle = { x: 420, targetX: 420, width: 112, height: 16 };
    this.items = [];
    this.spawnTimer = 0;
  }

  onStart() {
    this.items = [];
    this.spawnTimer = 0.12;
    this.paddle.x = this.host.width / 2;
    this.paddle.targetX = this.host.width / 2;
  }

  onResize() {
    this.paddle.width = Math.min(124, Math.max(82, this.host.width * 0.16));
    this.paddle.x = this.clampPaddle(this.paddle.x);
    this.paddle.targetX = this.clampPaddle(this.paddle.targetX);
  }

  clampPaddle(x) {
    const half = this.paddle.width / 2 + 10;
    return Math.max(half, Math.min(this.host.width - half, x));
  }

  onPointerMove(x) {
    this.paddle.targetX = this.clampPaddle(x);
  }

  onPointerDown(x) {
    this.paddle.targetX = this.clampPaddle(x);
  }

  spawnItem() {
    const progress = this.host.getProgress();
    const roll = Math.random();
    let type = 'cyan';
    if (roll < 0.2 + progress * 0.12) type = 'glitch';
    else if (roll > 0.9) type = 'gold';
    else if (roll > 0.56) type = 'violet';

    const margin = 30;
    const x = margin + Math.random() * Math.max(40, this.host.width - margin * 2);
    const baseSpeed = 185 + progress * 165;
    const speed = type === 'gold' ? baseSpeed * 1.22 : baseSpeed * (0.92 + Math.random() * 0.25);

    this.items.push({
      type,
      x,
      y: -20,
      r: type === 'gold' ? 16 : 14,
      speed,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleAmp: type === 'gold' ? 28 : 0,
    });
  }

  onUpdate(dt) {
    const h = this.host;
    if (h.keys.left) this.paddle.targetX -= 640 * dt;
    if (h.keys.right) this.paddle.targetX += 640 * dt;
    this.paddle.targetX = this.clampPaddle(this.paddle.targetX);
    this.paddle.x += (this.paddle.targetX - this.paddle.x) * Math.min(1, dt * 20);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnItem();
      const interval = 0.54 - h.getProgress() * 0.26;
      this.spawnTimer = Math.max(0.23, interval * (0.82 + Math.random() * 0.35));
    }

    const padOffset = Math.min(34, Math.max(22, Math.round(h.height * 0.08)));
    const paddleTop = h.height - padOffset - this.paddle.height / 2;
    const paddleBottom = paddleTop + this.paddle.height + 10;
    const halfPad = this.paddle.width / 2;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.y += item.speed * dt;
      if (item.wobbleAmp > 0) {
        item.wobblePhase += dt * 4.5;
        item.x = Math.max(24, Math.min(h.width - 24, item.x + Math.cos(item.wobblePhase) * item.wobbleAmp * dt));
      }

      const hitY = item.y + item.r >= paddleTop && item.y - item.r <= paddleBottom;
      const hitX = Math.abs(item.x - this.paddle.x) <= halfPad + item.r * 0.7;
      if (hitY && hitX) {
        this.items.splice(i, 1);
        if (item.type === 'glitch') {
          h.takeDamage(item.x, paddleTop, 'GLITCH! -1 ♥');
          if (h.state !== 'playing') return;
        } else {
          const base = item.type === 'gold' ? 250 : item.type === 'violet' ? 130 : 100;
          const color = item.type === 'gold' ? '#fbbf24' : item.type === 'violet' ? '#a78bfa' : '#22d3ee';
          h.addScore(base, item.x, paddleTop - 12, color, item.type === 'gold');
        }
        continue;
      }

      if (item.y - item.r > h.height + 16) {
        if (item.type !== 'glitch') h.combo = 0;
        this.items.splice(i, 1);
      }
    }
  }

  onDraw(ctx) {
    const h = this.host;
    for (const item of this.items) {
      ctx.save();
      ctx.translate(item.x, item.y);
      if (item.type === 'glitch') {
        ctx.shadowColor = '#ff4d8d';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ff3b7f';
        ctx.beginPath();
        ctx.moveTo(0, -item.r);
        ctx.lineTo(item.r, 0);
        ctx.lineTo(0, item.r);
        ctx.lineTo(-item.r, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd1e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-5, -5);
        ctx.lineTo(5, 5);
        ctx.moveTo(5, -5);
        ctx.lineTo(-5, 5);
        ctx.stroke();
      } else {
        const isGold = item.type === 'gold';
        const color = isGold ? '#fbbf24' : item.type === 'violet' ? '#a78bfa' : '#22d3ee';
        ctx.shadowColor = color;
        ctx.shadowBlur = isGold ? 18 : 14;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, item.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isGold ? '#fffbeb' : '#ffffff';
        ctx.font = '700 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isGold ? '★' : '♪', 0, 1);
      }
      ctx.restore();
    }

    h.drawNeonPaddle(ctx, this.paddle.x, this.paddle.width, this.paddle.height, h.combo >= 8);
  }
}

/* ============================================================================
 * 2. CIRCUIT — Rotate glowing wire tiles to connect Source (⚡) to Core (◉)
 * ========================================================================== */
class CircuitMode {
  constructor(host) {
    this.host = host;
    this.rows = 4;
    this.cols = 5;
    this.grid = [];
    this.sourceRow = 1;
    this.targetRow = 2;
    this.solveDelay = 0;
  }

  onStart() {
    this.solveDelay = 0;
    this.generateBoard();
  }

  onResize() {}

  getBaseDirs(shape) {
    if (shape === 'I') return [0, 2];
    if (shape === 'L') return [0, 1];
    return [0, 1, 2]; // 'T'
  }

  getOpenDirs(tile) {
    return this.getBaseDirs(tile.shape).map((d) => (d + tile.rot) % 4);
  }

  generateBoard() {
    this.sourceRow = Math.floor(Math.random() * this.rows);
    this.targetRow = Math.floor(Math.random() * this.rows);

    // Random self-avoiding path from (sourceRow, 0) to (targetRow, cols - 1)
    const path = this.findRandomPath();
    const grid = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => ({
        shape: ['I', 'L', 'T'][Math.floor(Math.random() * 3)],
        rot: Math.floor(Math.random() * 4),
        powered: false,
      }))
    );

    for (let i = 0; i < path.length; i++) {
      const [r, c] = path[i];
      const prevDir = i === 0 ? 3 : this.dirBetween(path[i], path[i - 1]);
      const nextDir = i === path.length - 1 ? 1 : this.dirBetween(path[i], path[i + 1]);
      const needed = [prevDir, nextDir];

      const isStraight = (prevDir + 2) % 4 === nextDir;
      const shape = isStraight ? 'I' : 'L';
      let solvedRot = 0;
      for (let rot = 0; rot < 4; rot++) {
        const dirs = this.getBaseDirs(shape).map((d) => (d + rot) % 4);
        if (needed.every((d) => dirs.includes(d))) {
          solvedRot = rot;
          break;
        }
      }

      grid[r][c] = {
        shape,
        rot: (solvedRot + 1 + Math.floor(Math.random() * 3)) % 4,
        powered: false,
      };
    }

    this.grid = grid;
    // Guarantee board isn't already solved by an alternate path
    if (this.recomputePower()) {
      const [r, c] = path[Math.floor(path.length / 2)];
      this.grid[r][c].rot = (this.grid[r][c].rot + 1) % 4;
      this.recomputePower();
    }
  }

  dirBetween([r1, c1], [r2, c2]) {
    if (r2 < r1) return 0; // N
    if (c2 > c1) return 1; // E
    if (r2 > r1) return 2; // S
    return 3; // W
  }

  findRandomPath() {
    const visited = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    const path = [];
    const dr = [-1, 0, 1, 0];
    const dc = [0, 1, 0, -1];

    const dfs = (r, c) => {
      visited[r][c] = true;
      path.push([r, c]);
      if (r === this.targetRow && c === this.cols - 1) return true;

      const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      // Slight bias toward moving right so paths stay fun & medium length
      order.sort((a, b) => (a === 1 ? -0.4 : 0) - (b === 1 ? -0.4 : 0));

      for (const d of order) {
        const nr = r + dr[d];
        const nc = c + dc[d];
        if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && !visited[nr][nc]) {
          if (dfs(nr, nc)) return true;
        }
      }
      path.pop();
      visited[r][c] = false;
      return false;
    };

    dfs(this.sourceRow, 0);
    return path;
  }

  recomputePower() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.grid[r][c].powered = false;
      }
    }

    const startDirs = this.getOpenDirs(this.grid[this.sourceRow][0]);
    if (!startDirs.includes(3)) return false; // Must connect West to Source

    const queue = [[this.sourceRow, 0]];
    this.grid[this.sourceRow][0].powered = true;

    const dr = [-1, 0, 1, 0];
    const dc = [0, 1, 0, -1];

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const dirs = this.getOpenDirs(this.grid[r][c]);

      for (const d of dirs) {
        const nr = r + dr[d];
        const nc = c + dc[d];
        if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
        if (this.grid[nr][nc].powered) continue;

        const opp = (d + 2) % 4;
        if (this.getOpenDirs(this.grid[nr][nc]).includes(opp)) {
          this.grid[nr][nc].powered = true;
          queue.push([nr, nc]);
        }
      }
    }

    const endTile = this.grid[this.targetRow][this.cols - 1];
    return endTile.powered && this.getOpenDirs(endTile).includes(1);
  }

  getLayout() {
    const h = this.host;
    const padX = 72;
    const padY = 30;
    const cell = Math.floor(Math.min((h.width - padX * 2) / this.cols, (h.height - padY * 2) / this.rows));
    const boardW = cell * this.cols;
    const boardH = cell * this.rows;
    const originX = Math.round((h.width - boardW) / 2);
    const originY = Math.round((h.height - boardH) / 2);
    return { cell, originX, originY, boardW, boardH };
  }

  onPointerDown(x, y) {
    if (this.solveDelay > 0) return;
    const { cell, originX, originY } = this.getLayout();
    const col = Math.floor((x - originX) / cell);
    const row = Math.floor((y - originY) / cell);
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return;

    this.grid[row][col].rot = (this.grid[row][col].rot + 1) % 4;
    this.host.sound.playClick();

    if (this.recomputePower()) {
      const cx = originX + col * cell + cell / 2;
      const cy = originY + row * cell + cell / 2;
      this.host.addScore(450, cx, cy - 12, '#fbbf24', true);
      this.host.sound.playChord();
      this.solveDelay = 0.42;
    }
  }

  onUpdate(dt) {
    if (this.solveDelay > 0) {
      this.solveDelay -= dt;
      if (this.solveDelay <= 0) {
        this.generateBoard();
      }
    }
  }

  onDraw(ctx) {
    const { cell, originX, originY, boardW } = this.getLayout();
    const solved = this.solveDelay > 0;

    // Source (⚡) on the left of (sourceRow, 0)
    const sx = originX - 28;
    const sy = originY + this.sourceRow * cell + cell / 2;
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 5;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(sx + 12, sy);
    ctx.lineTo(originX, sy);
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(sx, sy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#080810';
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', sx, sy + 1);
    ctx.restore();

    // Target Core (◉) on the right of (targetRow, cols - 1)
    const tx = originX + boardW + 28;
    const ty = originY + this.targetRow * cell + cell / 2;
    ctx.save();
    ctx.strokeStyle = solved ? '#34d399' : '#ff4d8d';
    ctx.lineWidth = 5;
    ctx.shadowColor = solved ? '#34d399' : '#ff4d8d';
    ctx.shadowBlur = solved ? 18 : 10;
    ctx.beginPath();
    ctx.moveTo(originX + boardW, ty);
    ctx.lineTo(tx - 12, ty);
    ctx.stroke();

    ctx.fillStyle = solved ? '#34d399' : '#ff4d8d';
    ctx.beginPath();
    ctx.arc(tx, ty, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('◉', tx, ty + 1);
    ctx.restore();

    // Grid Tiles
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const tile = this.grid[r][c];
        const x = originX + c * cell;
        const y = originY + r * cell;
        const cx = x + cell / 2;
        const cy = y + cell / 2;
        const pad = 4;

        ctx.save();
        ctx.fillStyle = tile.powered ? 'rgba(34, 211, 238, 0.13)' : 'rgba(255, 255, 255, 0.04)';
        ctx.strokeStyle = solved && tile.powered
          ? '#34d399'
          : tile.powered
            ? 'rgba(34, 211, 238, 0.55)'
            : 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2, 10);
        ctx.fill();
        ctx.stroke();

        // Draw wires from center to open ports
        const dirs = this.getOpenDirs(tile);
        const wireColor = solved && tile.powered ? '#34d399' : tile.powered ? '#22d3ee' : '#8b5cf6';
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = Math.max(5, Math.round(cell * 0.13));
        ctx.lineCap = 'round';
        ctx.shadowColor = wireColor;
        ctx.shadowBlur = tile.powered ? 14 : 4;

        const arm = cell / 2 - pad;
        ctx.beginPath();
        for (const d of dirs) {
          ctx.moveTo(cx, cy);
          if (d === 0) ctx.lineTo(cx, cy - arm);
          if (d === 1) ctx.lineTo(cx + arm, cy);
          if (d === 2) ctx.lineTo(cx, cy + arm);
          if (d === 3) ctx.lineTo(cx - arm, cy);
        }
        ctx.stroke();

        // Center node dot
        ctx.fillStyle = wireColor;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, cell * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

/* ============================================================================
 * 3. BLOCKS — Neon Breakout Brick Smasher
 * ========================================================================== */
class BlocksMode {
  constructor(host) {
    this.host = host;
    this.paddle = { x: 420, targetX: 420, width: 116, height: 15 };
    this.ball = { x: 420, y: 300, vx: 210, vy: -290, r: 8, speed: 360 };
    this.blocks = [];
    this.respawnPause = 0;
  }

  onStart() {
    this.paddle.x = this.host.width / 2;
    this.paddle.targetX = this.host.width / 2;
    this.spawnWave();
    this.resetBall();
  }

  onResize() {
    this.paddle.width = Math.min(130, Math.max(84, this.host.width * 0.17));
    this.paddle.x = this.clampPaddle(this.paddle.x);
    this.paddle.targetX = this.clampPaddle(this.paddle.targetX);
  }

  clampPaddle(x) {
    const half = this.paddle.width / 2 + 8;
    return Math.max(half, Math.min(this.host.width - half, x));
  }

  spawnWave() {
    const rows = 4;
    const cols = 7;
    const colors = ['#fbbf24', '#ff4d8d', '#a78bfa', '#22d3ee'];
    const pts = [200, 150, 120, 100];
    this.blocks = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        this.blocks.push({
          row: r,
          col: c,
          cols,
          hp: r === 0 ? 2 : 1,
          color: colors[r % colors.length],
          pts: pts[r % pts.length],
        });
      }
    }
  }

  resetBall() {
    const h = this.host;
    const padY = this.getPaddleY();
    const angle = (Math.random() * 0.7 - 0.35); // slight random launch angle
    const speed = 350 + h.getProgress() * 90;
    this.ball = {
      x: this.paddle.x,
      y: padY - 12,
      vx: Math.sin(angle) * speed,
      vy: -Math.cos(angle) * speed,
      r: 8,
      speed,
    };
    this.respawnPause = 0.25;
  }

  getPaddleY() {
    const h = this.host;
    const padOffset = Math.min(34, Math.max(22, Math.round(h.height * 0.08)));
    return h.height - padOffset - this.paddle.height / 2;
  }

  onPointerMove(x) {
    this.paddle.targetX = this.clampPaddle(x);
  }

  onPointerDown(x) {
    this.paddle.targetX = this.clampPaddle(x);
  }

  getBlockRect(b) {
    const h = this.host;
    const sidePad = Math.max(18, Math.round(h.width * 0.04));
    const gap = 7;
    const totalW = h.width - sidePad * 2;
    const bw = (totalW - gap * (b.cols - 1)) / b.cols;
    const bh = Math.min(26, Math.max(16, Math.round(h.height * 0.06)));
    const topMargin = 22;
    return {
      x: sidePad + b.col * (bw + gap),
      y: topMargin + b.row * (bh + gap),
      w: bw,
      h: bh,
    };
  }

  onUpdate(dt) {
    const h = this.host;
    if (h.keys.left) this.paddle.targetX -= 640 * dt;
    if (h.keys.right) this.paddle.targetX += 640 * dt;
    this.paddle.targetX = this.clampPaddle(this.paddle.targetX);
    this.paddle.x += (this.paddle.targetX - this.paddle.x) * Math.min(1, dt * 22);

    if (this.respawnPause > 0) {
      this.respawnPause -= dt;
      this.ball.x = this.paddle.x;
      return;
    }

    const ball = this.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Wall bounces
    if (ball.x - ball.r <= 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
      h.sound.playClick();
    } else if (ball.x + ball.r >= h.width) {
      ball.x = h.width - ball.r;
      ball.vx = -Math.abs(ball.vx);
      h.sound.playClick();
    }
    if (ball.y - ball.r <= 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
      h.sound.playClick();
    }

    // Paddle bounce
    const padY = this.getPaddleY();
    const halfPad = this.paddle.width / 2;
    if (
      ball.vy > 0 &&
      ball.y + ball.r >= padY &&
      ball.y - ball.r <= padY + this.paddle.height &&
      Math.abs(ball.x - this.paddle.x) <= halfPad + ball.r
    ) {
      const hitOffset = Math.max(-1, Math.min(1, (ball.x - this.paddle.x) / halfPad));
      const angle = hitOffset * (Math.PI / 3); // up to 60 deg
      const speed = Math.min(540, ball.speed * 1.02);
      ball.speed = speed;
      ball.vx = Math.sin(angle) * speed;
      ball.vy = -Math.cos(angle) * speed;
      ball.y = padY - ball.r - 1;
      h.sound.playClick();
    }

    // Bottom miss
    if (ball.y - ball.r > h.height + 10) {
      h.takeDamage(ball.x, h.height - 30, 'DROPPED! -1 ♥');
      if (h.state === 'playing') {
        this.resetBall();
      }
      return;
    }

    // Block collisions
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i];
      const rect = this.getBlockRect(b);
      const closestX = Math.max(rect.x, Math.min(ball.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(ball.y, rect.y + rect.h));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;

      if (dx * dx + dy * dy <= ball.r * ball.r) {
        const overlapX = (rect.w / 2 + ball.r) - Math.abs(ball.x - (rect.x + rect.w / 2));
        const overlapY = (rect.h / 2 + ball.r) - Math.abs(ball.y - (rect.y + rect.h / 2));
        if (overlapX < overlapY) {
          ball.vx = -ball.vx;
        } else {
          ball.vy = -ball.vy;
        }

        b.hp -= 1;
        if (b.hp <= 0) {
          this.blocks.splice(i, 1);
          h.addScore(b.pts, rect.x + rect.w / 2, rect.y + rect.h / 2, b.color, b.row === 0);
        } else {
          h.sound.playClick();
          h.spawnBurst(rect.x + rect.w / 2, rect.y + rect.h / 2, b.color, 6);
        }
        break;
      }
    }

    // Wave cleared!
    if (this.blocks.length === 0) {
      h.addScore(400, h.width / 2, h.height / 2, '#34d399', true);
      h.sound.playChord();
      this.spawnWave();
    }
  }

  onDraw(ctx) {
    const h = this.host;
    for (const b of this.blocks) {
      const rect = this.getBlockRect(b);
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.globalAlpha = b.hp > 1 ? 0.96 : 0.82;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
      ctx.fill();
      if (b.hp > 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Energy Ball
    ctx.save();
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    h.drawNeonPaddle(ctx, this.paddle.x, this.paddle.width, this.paddle.height, h.combo >= 8);
  }
}

/* ============================================================================
 * 4. LADDER — 4-Floor Neon Tower Climb
 * ========================================================================== */
class LadderMode {
  constructor(host) {
    this.host = host;
    this.floors = 4;
    this.player = { x: 100, floor: 0, climbProgress: 0, climbing: false, targetFloor: 0, invuln: 0 };
    this.ladders = [
      { floor: 0, xFrac: 0.75 },
      { floor: 0, xFrac: 0.25 },
      { floor: 1, xFrac: 0.5 },
      { floor: 1, xFrac: 0.84 },
      { floor: 2, xFrac: 0.22 },
      { floor: 2, xFrac: 0.68 },
    ];
    this.collectibles = [];
    this.sparks = [];
    this.pointerGoal = null;
  }

  onStart() {
    this.player = {
      x: this.host.width * 0.14,
      floor: 0,
      climbProgress: 0,
      climbing: false,
      targetFloor: 0,
      invuln: 0.8,
    };
    this.pointerGoal = null;
    this.collectibles = [];
    for (let i = 0; i < 6; i++) this.spawnCollectible();

    this.sparks = [
      { floor: 1, x: this.host.width * 0.72, dir: -1, speed: 125 },
      { floor: 2, x: this.host.width * 0.3, dir: 1, speed: 145 },
      { floor: 3, x: this.host.width * 0.6, dir: -1, speed: 165 },
    ];
  }

  onResize() {
    this.player.x = Math.max(24, Math.min(this.host.width - 24, this.player.x));
  }

  getFloorY(floorFloat) {
    const topY = Math.max(46, Math.round(this.host.height * 0.16));
    const botY = this.host.height - Math.max(30, Math.round(this.host.height * 0.09));
    const step = (botY - topY) / (this.floors - 1);
    return botY - floorFloat * step;
  }

  spawnCollectible() {
    const floor = Math.floor(Math.random() * this.floors);
    const x = 36 + Math.random() * Math.max(40, this.host.width - 72);
    this.collectibles.push({
      floor,
      x,
      isStar: floor === this.floors - 1,
    });
  }

  onPointerDown(x, y) {
    this.pointerGoal = { x, y };
  }

  onPointerMove(x, y, isDown) {
    if (isDown) this.pointerGoal = { x, y };
  }

  onPointerUp() {
    this.pointerGoal = null;
  }

  findNearLadder(x, floor, direction) {
    // direction: +1 up (ladder on `floor`), -1 down (ladder on `floor - 1`)
    const targetLadderFloor = direction > 0 ? floor : floor - 1;
    if (targetLadderFloor < 0 || targetLadderFloor >= this.floors - 1) return null;

    let best = null;
    let bestDist = 34;
    for (const lad of this.ladders) {
      if (lad.floor !== targetLadderFloor) continue;
      const lx = lad.xFrac * this.host.width;
      const d = Math.abs(x - lx);
      if (d < bestDist) {
        bestDist = d;
        best = lx;
      }
    }
    return best;
  }

  onUpdate(dt) {
    const h = this.host;
    const p = this.player;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    const moveSpeed = 270;
    const climbSpeed = 2.6; // floors per second

    if (p.climbing) {
      const dir = p.targetFloor > p.floor ? 1 : -1;
      p.climbProgress += dir * climbSpeed * dt;
      if ((dir > 0 && p.climbProgress >= p.targetFloor) || (dir < 0 && p.climbProgress <= p.targetFloor)) {
        p.floor = p.targetFloor;
        p.climbProgress = p.targetFloor;
        p.climbing = false;
      }
    } else {
      let vx = 0;
      let wantClimb = 0;

      if (h.keys.left) vx -= 1;
      if (h.keys.right) vx += 1;
      if (h.keys.up) wantClimb = 1;
      if (h.keys.down) wantClimb = -1;

      if (this.pointerGoal) {
        const py = this.getFloorY(p.floor);
        if (this.pointerGoal.y < py - 24 && p.floor < this.floors - 1) {
          wantClimb = 1;
          const near = this.findNearLadder(p.x, p.floor, 1);
          if (near === null) {
            // Walk toward closest up-ladder on current floor
            const cands = this.ladders.filter((l) => l.floor === p.floor).map((l) => l.xFrac * h.width);
            if (cands.length) {
              cands.sort((a, b) => Math.abs(a - this.pointerGoal.x) - Math.abs(b - this.pointerGoal.x));
              vx = cands[0] > p.x ? 1 : -1;
            }
          }
        } else if (this.pointerGoal.y > py + 24 && p.floor > 0) {
          wantClimb = -1;
          const near = this.findNearLadder(p.x, p.floor, -1);
          if (near === null) {
            const cands = this.ladders.filter((l) => l.floor === p.floor - 1).map((l) => l.xFrac * h.width);
            if (cands.length) {
              cands.sort((a, b) => Math.abs(a - this.pointerGoal.x) - Math.abs(b - this.pointerGoal.x));
              vx = cands[0] > p.x ? 1 : -1;
            }
          }
        } else if (Math.abs(this.pointerGoal.x - p.x) > 10) {
          vx = this.pointerGoal.x > p.x ? 1 : -1;
        }
      }

      if (wantClimb !== 0) {
        const ladX = this.findNearLadder(p.x, p.floor, wantClimb);
        if (ladX !== null) {
          p.x = ladX;
          p.climbing = true;
          p.targetFloor = p.floor + wantClimb;
          p.climbProgress = p.floor;
        }
      }

      if (!p.climbing && vx !== 0) {
        p.x = Math.max(22, Math.min(h.width - 22, p.x + vx * moveSpeed * dt));
      }
    }

    const playerFloorFloat = p.climbing ? p.climbProgress : p.floor;
    const playerY = this.getFloorY(playerFloorFloat);

    // Collectibles
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const item = this.collectibles[i];
      const iy = this.getFloorY(item.floor) - 14;
      if (Math.hypot(p.x - item.x, playerY - 12 - iy) < 26) {
        this.collectibles.splice(i, 1);
        const pts = (item.isStar ? 240 : 110) * (item.floor + 1);
        h.addScore(pts, item.x, iy - 10, item.isStar ? '#fbbf24' : '#22d3ee', item.isStar);
        this.spawnCollectible();
      }
    }

    // Sparks patrol
    for (const s of this.sparks) {
      s.x += s.dir * s.speed * dt;
      if (s.x < 24) {
        s.x = 24;
        s.dir = 1;
      } else if (s.x > h.width - 24) {
        s.x = h.width - 24;
        s.dir = -1;
      }

      if (p.invuln <= 0) {
        const sy = this.getFloorY(s.floor) - 10;
        if (Math.hypot(p.x - s.x, playerY - 12 - sy) < 22) {
          p.invuln = 1.25;
          h.takeDamage(p.x, playerY - 16, 'ZAPPED! -1 ♥');
          if (h.state !== 'playing') return;
        }
      }
    }
  }

  onDraw(ctx) {
    const h = this.host;

    // Platforms
    for (let f = 0; f < this.floors; f++) {
      const y = this.getFloorY(f);
      ctx.save();
      ctx.strokeStyle = f === this.floors - 1 ? '#fbbf24' : 'rgba(139, 92, 246, 0.7)';
      ctx.lineWidth = 4;
      ctx.shadowColor = f === this.floors - 1 ? '#fbbf24' : '#8b5cf6';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(h.width - 16, y);
      ctx.stroke();
      ctx.restore();
    }

    // Ladders
    for (const lad of this.ladders) {
      const lx = lad.xFrac * h.width;
      const yBot = this.getFloorY(lad.floor);
      const yTop = this.getFloorY(lad.floor + 1);
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(lx - 11, yBot);
      ctx.lineTo(lx - 11, yTop);
      ctx.moveTo(lx + 11, yBot);
      ctx.lineTo(lx + 11, yTop);
      for (let ry = yTop + 10; ry < yBot - 4; ry += 14) {
        ctx.moveTo(lx - 11, ry);
        ctx.lineTo(lx + 11, ry);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Collectibles
    for (const item of this.collectibles) {
      const iy = this.getFloorY(item.floor) - 15;
      ctx.save();
      ctx.fillStyle = item.isStar ? '#fbbf24' : '#22d3ee';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(item.x, iy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = item.isStar ? '#1f1600' : '#ffffff';
      ctx.font = '700 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.isStar ? '★' : '♪', item.x, iy + 1);
      ctx.restore();
    }

    // Sparks
    for (const s of this.sparks) {
      const sy = this.getFloorY(s.floor) - 10;
      ctx.save();
      ctx.fillStyle = '#ff4d8d';
      ctx.shadowColor = '#ff4d8d';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(s.x, sy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✕', s.x, sy + 1);
      ctx.restore();
    }

    // Runner
    const p = this.player;
    const py = this.getFloorY(p.climbing ? p.climbProgress : p.floor) - 13;
    if (p.invuln <= 0 || Math.floor(p.invuln * 14) % 2 === 0) {
      ctx.save();
      ctx.fillStyle = '#34d399';
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(p.x, py, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#08120e';
      ctx.font = '700 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲', p.x, py);
      ctx.restore();
    }
  }
}

/* ============================================================================
 * 5. TARGET — Shrinking Bullseye Aim Trainer
 * ========================================================================== */
class TargetMode {
  constructor(host) {
    this.host = host;
    this.targets = [];
    this.spawnTimer = 0;
  }

  onStart() {
    this.targets = [];
    this.spawnTimer = 0.05;
  }

  onResize() {}

  spawnTarget() {
    const h = this.host;
    const margin = 48;
    const x = margin + Math.random() * Math.max(60, h.width - margin * 2);
    const y = margin + Math.random() * Math.max(60, h.height - margin * 2);
    const roll = Math.random();
    const isDecoy = roll < 0.17;
    const isGold = !isDecoy && roll > 0.85;
    const maxLife = isGold ? 1.55 : isDecoy ? 1.85 : 2.2 - h.getProgress() * 0.6;

    this.targets.push({
      x,
      y,
      r: isGold ? 24 : 30,
      life: maxLife,
      maxLife,
      isDecoy,
      isGold,
    });
  }

  onPointerDown(x, y) {
    const h = this.host;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      const dist = Math.hypot(x - t.x, y - t.y);
      if (dist <= t.r + 6) {
        this.targets.splice(i, 1);
        if (t.isDecoy) {
          h.takeDamage(t.x, t.y, 'DECOY! -1 ♥');
          return;
        }
        const bullseye = dist <= t.r * 0.42;
        const pts = (t.isGold ? 260 : 120) + (bullseye ? 110 : 0);
        const color = bullseye || t.isGold ? '#fbbf24' : '#22d3ee';
        h.addScore(pts, t.x, t.y - 10, color, bullseye || t.isGold, bullseye ? `BULLSEYE +` : '+');
        return;
      }
    }

    // Clicked empty background
    h.combo = 0;
    h.sound.playClick();
    h.addPopup(x, y - 8, 'MISS', '#a1a6c2');
  }

  onUpdate(dt) {
    const h = this.host;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.targets.length < 4) {
      this.spawnTarget();
      this.spawnTimer = Math.max(0.32, 0.72 - h.getProgress() * 0.3);
    }

    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      t.life -= dt;
      if (t.life <= 0) {
        if (!t.isDecoy) h.combo = 0;
        this.targets.splice(i, 1);
      }
    }
  }

  onDraw(ctx) {
    for (const t of this.targets) {
      const ratio = Math.max(0.15, t.life / t.maxLife);
      const color = t.isDecoy ? '#ff4d8d' : t.isGold ? '#fbbf24' : '#22d3ee';

      ctx.save();
      ctx.translate(t.x, t.y);

      // Outer shrinking timer ring
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, t.r * (0.65 + 0.55 * ratio), 0, Math.PI * 2);
      ctx.stroke();

      // Main ring
      ctx.fillStyle = t.isDecoy ? 'rgba(255, 77, 141, 0.22)' : 'rgba(34, 211, 238, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Center bullseye or X
      if (t.isDecoy) {
        ctx.fillStyle = '#ff4d8d';
        ctx.font = '700 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✕', 0, 1);
      } else {
        ctx.fillStyle = t.isGold ? '#fbbf24' : '#ff4d8d';
        ctx.beginPath();
        ctx.arc(0, 0, t.r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/* ============================================================================
 * ArcadeHost — Shared loop, HUD, particles, input & active game switcher
 * ========================================================================== */
class ArcadeHost {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks || {};
    this.sound = new SoundEngine();

    this.width = 840;
    this.height = 480;
    this.dpr = 1;

    this.state = 'idle'; // 'idle' | 'playing' | 'ended'
    this.roundDuration = 30;
    this.timeLeft = this.roundDuration;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 1;
    this.extraCount = 0;
    this.lives = 3;

    this.keys = { left: false, right: false, up: false, down: false };
    this.pointerDown = false;
    this.particles = [];
    this.popups = [];
    this.shakeTime = 0;
    this.lastTime = 0;

    this.ambientDots = Array.from({ length: 16 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 3 + Math.random() * 5,
      speed: 0.03 + Math.random() * 0.05,
      color: ['#22d3ee', '#8b5cf6', '#ff4d8d'][Math.floor(Math.random() * 3)],
      alpha: 0.14 + Math.random() * 0.18,
    }));

    this.modes = {
      jam: new JamDropMode(this),
      circuit: new CircuitMode(this),
      blocks: new BlocksMode(this),
      ladder: new LadderMode(this),
      target: new TargetMode(this),
    };
    this.activeGameId = 'jam';

    this.bindEvents();
    this.resize();
    this.startLoop();
  }

  get activeMode() {
    return this.modes[this.activeGameId];
  }

  getProgress() {
    return Math.min(1, (this.roundDuration - this.timeLeft) / this.roundDuration);
  }

  setGame(gameId) {
    if (!this.modes[gameId]) return;
    this.activeGameId = gameId;
    this.state = 'idle';
    this.timeLeft = this.roundDuration;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 1;
    this.extraCount = 0;
    this.lives = 3;
    this.particles = [];
    this.popups = [];
    this.shakeTime = 0;
    this.emitHud();
  }

  bindEvents() {
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement);

    const toCanvasCoords = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.width,
        y: ((e.clientY - rect.top) / rect.height) * this.height,
      };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      this.pointerDown = true;
      this.sound.ensureContext();
      const pt = toCanvasCoords(e);
      if (this.activeMode.onPointerDown) this.activeMode.onPointerDown(pt.x, pt.y);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.state !== 'playing') return;
      const pt = toCanvasCoords(e);
      if (this.activeMode.onPointerMove) this.activeMode.onPointerMove(pt.x, pt.y, this.pointerDown);
    });

    window.addEventListener('pointerup', () => {
      this.pointerDown = false;
      if (this.state === 'playing' && this.activeMode.onPointerUp) {
        this.activeMode.onPointerUp();
      }
    });

    const setKey = (key, val) => {
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') this.keys.left = val;
      if (key === 'ArrowRight' || key === 'd' || key === 'D') this.keys.right = val;
      if (key === 'ArrowUp' || key === 'w' || key === 'W') this.keys.up = val;
      if (key === 'ArrowDown' || key === 's' || key === 'S') this.keys.down = val;
    };

    window.addEventListener('keydown', (e) => {
      if (this.state === 'playing' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      setKey(e.key, true);
    });
    window.addEventListener('keyup', (e) => setKey(e.key, false));
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, Math.round(rect.width));
    this.height = Math.max(220, Math.round(rect.height));

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    Object.values(this.modes).forEach((m) => m.onResize && m.onResize());
  }

  startGame() {
    this.sound.ensureContext();
    this.state = 'playing';
    this.timeLeft = this.roundDuration;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 1;
    this.extraCount = 0;
    this.lives = 3;
    this.particles = [];
    this.popups = [];
    this.shakeTime = 0;
    this.activeMode.onStart();
    this.emitHud();
  }

  addScore(basePoints, x, y, color = '#22d3ee', boost = false, prefix = '+') {
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.extraCount += 1;
    const mult = Math.min(6, 1 + Math.floor(this.combo / 4));
    const pts = basePoints * mult;
    this.score += pts;
    this.sound.playTone(this.combo, boost);
    this.spawnBurst(x, y, color, boost ? 18 : 11);
    this.addPopup(x, y, `${prefix}${pts}`, color);
  }

  takeDamage(x, y, label) {
    this.combo = 0;
    this.lives -= 1;
    this.shakeTime = 0.24;
    this.sound.playHitBad();
    this.spawnBurst(x, y, '#ff4d8d', 16);
    this.addPopup(x, y - 14, label, '#ff4d8d');
    if (this.lives <= 0) {
      this.endGame('lives');
    }
  }

  spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 70 + Math.random() * 170;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.42 + Math.random() * 0.24,
        maxLife: 0.66,
        r: 2.5 + Math.random() * 3,
        color,
      });
    }
  }

  addPopup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 0.72, maxLife: 0.72 });
  }

  drawNeonPaddle(ctx, centerX, width, height, fever) {
    const padOffset = Math.min(34, Math.max(22, Math.round(this.height * 0.08)));
    const px = centerX - width / 2;
    const py = this.height - padOffset - height / 2;

    ctx.save();
    ctx.shadowColor = fever ? '#fbbf24' : '#22d3ee';
    ctx.shadowBlur = fever ? 22 : 14;
    const grad = ctx.createLinearGradient(px, py, px + width, py);
    if (fever) {
      grad.addColorStop(0, '#fbbf24');
      grad.addColorStop(0.5, '#ff4d8d');
      grad.addColorStop(1, '#22d3ee');
    } else {
      grad.addColorStop(0, '#8b5cf6');
      grad.addColorStop(0.5, '#22d3ee');
      grad.addColorStop(1, '#ff4d8d');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(px, py, width, height, 999);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.roundRect(px + 10, py + 3, width - 20, 4, 999);
    ctx.fill();
    ctx.restore();
  }

  emitHud() {
    if (this.callbacks.onHudUpdate) {
      this.callbacks.onHudUpdate({
        score: this.score,
        combo: Math.max(1, this.combo),
        timeLeft: Math.ceil(this.timeLeft),
        lives: this.lives,
      });
    }
  }

  endGame(reason) {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    this.sound.playChord();
    this.emitHud();
    if (this.callbacks.onGameEnd) {
      this.callbacks.onGameEnd({
        gameId: this.activeGameId,
        score: this.score,
        bestCombo: this.bestCombo,
        extraCount: this.extraCount,
        livesLeft: this.lives,
        reason,
      });
    }
  }

  update(dt) {
    for (const dot of this.ambientDots) {
      dot.y += dot.speed * dt;
      if (dot.y > 1.05) {
        dot.y = -0.05;
        dot.x = Math.random();
      }
    }

    if (this.state === 'playing') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.endGame('time');
        return;
      }
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.activeMode.onUpdate(dt);
      this.emitHud();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 210 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 42 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    ctx.save();
    if (this.shakeTime > 0) {
      const mag = 7 * (this.shakeTime / 0.24);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Subtle synth background grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let c = 1; c < 8; c++) {
      const gx = (this.width / 8) * c;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, this.height);
      ctx.stroke();
    }

    for (const dot of this.ambientDots) {
      ctx.globalAlpha = dot.alpha;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x * this.width, dot.y * this.height, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (this.state === 'playing' || this.state === 'ended') {
      this.activeMode.onDraw(ctx);
    }

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  startLoop() {
    const tick = (now) => {
      if (!this.lastTime) this.lastTime = now;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

window.ArcadeHost = ArcadeHost;
