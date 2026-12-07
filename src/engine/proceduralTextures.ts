import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makePixelTex(
  canvas: HTMLCanvasElement,
  repX = 1,
  repY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRiverWaterTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, size, size);

  // Crisp blocky Hytale/Minecraft current pixels
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const h = Math.sin(x * 0.4 + y * 0.25) * 43758.54;
      const r = h - Math.floor(h);
      if (r > 0.78) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
        ctx.fillRect(x, y, 4, 16);
      } else if (r < 0.24) {
        ctx.fillStyle = 'rgba(3, 105, 161, 0.35)';
        ctx.fillRect(x, y, 8, 8);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 32);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPineBarkTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#5c3317';
  ctx.fillRect(0, 0, 64, 64);

  const barkColors = ['#4a2710', '#6e3d1e', '#3b1e0b', '#7c4726'];
  for (let x = 0; x < 64; x += 4) {
    ctx.fillStyle = barkColors[(x / 4) % barkColors.length];
    ctx.fillRect(x, 0, 4, 64);
    for (let y = 0; y < 64; y += 8) {
      if ((x + y) % 16 === 0) {
        ctx.fillStyle = '#2d1607';
        ctx.fillRect(x + 1, y, 2, 5);
      } else if ((x + y * 3) % 20 === 0) {
        ctx.fillStyle = '#8b532e';
        ctx.fillRect(x, y + 2, 3, 4);
      }
    }
  }
  return makePixelTex(canvas, 1, 3);
}

export function createPineNeedleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 64, 64);

  const greens = ['#166534', '#15803d', '#1e7f43', '#0f3d21', '#22c55e'];
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      const idx = Math.floor(Math.abs(Math.sin(x * 1.7 + y * 3.1) * 100)) % greens.length;
      ctx.fillStyle = greens[idx];
      ctx.fillRect(x, y, 4, 4);
    }
  }
  return makePixelTex(canvas, 2, 2);
}

export function createSawmillPlankTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#8f5930';
  ctx.fillRect(0, 0, 64, 64);

  const colors = ['#a86b3a', '#8c552b', '#b57845', '#784520'];
  for (let row = 0; row < 4; row++) {
    const y = row * 16;
    ctx.fillStyle = colors[row % colors.length];
    ctx.fillRect(0, y, 64, 15);
    for (let px = 0; px < 64; px += 4) {
      if ((px + row * 7) % 12 === 0) {
        ctx.fillStyle = '#5c3314';
        ctx.fillRect(px, y + 4 + ((px * 3) % 8), 4, 2);
      }
    }
    ctx.fillStyle = '#3d200a';
    ctx.fillRect(0, y + 15, 64, 1);
  }
  ctx.fillStyle = '#3d200a';
  ctx.fillRect(31, 0, 1, 16);
  ctx.fillRect(15, 16, 1, 16);
  ctx.fillRect(47, 32, 1, 16);
  ctx.fillRect(23, 48, 1, 16);
  return makePixelTex(canvas, 2, 2);
}

export function createCobbleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 64, 64);

  const stones = ['#64748b', '#475569', '#94a3b8', '#52525b'];
  for (let y = 0; y < 64; y += 16) {
    const off = (y / 16) % 2 === 0 ? 0 : 8;
    for (let x = -8; x < 64; x += 16) {
      ctx.fillStyle = stones[((x + y) / 16 + 4) % stones.length];
      ctx.fillRect(x + off + 1, y + 1, 14, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + off + 2, y + 2, 10, 2);
    }
  }
  return makePixelTex(canvas, 2, 2);
}

export function createFlannelTexture(
  baseHex = '#991b1b',
  darkHex = '#450a0a',
  accentHex = '#dc2626',
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(32, 32);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 32, 32);

  // Buffalo plaid voxel squares
  ctx.fillStyle = darkHex;
  for (let i = 0; i < 32; i += 8) {
    ctx.fillRect(i, 0, 4, 32);
    ctx.fillRect(0, i, 32, 4);
  }
  ctx.fillStyle = accentHex;
  for (let y = 4; y < 32; y += 8) {
    for (let x = 4; x < 32; x += 8) {
      ctx.fillRect(x, y, 4, 4);
    }
  }
  return makePixelTex(canvas, 1, 1);
}

export function createForestGrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#2d5a34';
  ctx.fillRect(0, 0, 64, 64);

  const tones = ['#366b3d', '#28522e', '#3f7846', '#224727'];
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      const idx = Math.floor(Math.abs(Math.sin(x * 0.9 + y * 2.3) * 50)) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(x, y, 4, 4);
    }
  }
  return makePixelTex(canvas, 96, 96);
}

export class SawmillDisplayBoard {
  public readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastLogs = -1;
  private lastValueCents = -1;
  private lastPct = -1;
  private lastCombo = -1;

  constructor() {
    [this.canvas, this.ctx] = makeCanvas(512, 256);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.update(0, 12, 0, 0);
  }

  public update(totalLogs: number, logValue: number, zonePct: number, bestChain: number) {
    const valCents = Math.round(logValue * 100);
    const pctInt = Math.round(zonePct);
    if (
      totalLogs === this.lastLogs &&
      valCents === this.lastValueCents &&
      pctInt === this.lastPct &&
      bestChain === this.lastCombo
    ) {
      return;
    }
    this.lastLogs = totalLogs;
    this.lastValueCents = valCents;
    this.lastPct = pctInt;
    this.lastCombo = bestChain;

    const { ctx, canvas } = this;
    ctx.fillStyle = '#111a12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('RIVER TIMBER SAWMILL', 26, 46);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 52px monospace';
    ctx.fillText(`${totalLogs} LOGS`, 26, 118);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`RATE: $${logValue.toFixed(2)}/log`, 26, 170);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`RIDGE: ${pctInt}%  •  DOMINO MAX: x${Math.max(1, bestChain)}`, 26, 218);

    this.texture.needsUpdate = true;
  }
}

export function createSkinPixelTexture(skinHex: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(16, 16);
  const base = new THREE.Color(skinHex);
  const hi = base.clone().offsetHSL(0, -0.02, 0.055);
  const lo = base.clone().multiplyScalar(0.92);
  const blush = base.clone().lerp(new THREE.Color(0xe87a70), 0.18);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const h = (x * 73 + y * 151) % 13;
      let col = base;
      if (x === 0 || x === 15 || y === 15) col = lo;
      else if (h < 3) col = hi;
      else if (h === 12) col = lo;
      if ((y === 9 || y === 10) && (x === 3 || x === 4 || x === 11 || x === 12)) {
        col = blush;
      }
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return makePixelTex(canvas, 1, 1);
}
