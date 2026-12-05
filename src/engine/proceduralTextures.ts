import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createRiverWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, size, size);

  // Seamless current streaks & whitewater foam flecks
  for (let i = 0; i < 110; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 3 + Math.random() * 5;
    const h = 18 + Math.random() * 34;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.34)' : 'rgba(186, 230, 253, 0.2)';
    for (let ox = -size; ox <= size; ox += size) {
      if (x + ox + w < 0 || x + ox > size) continue;
      for (let oy = -size; oy <= size; oy += size) {
        if (y + oy + h < 0 || y + oy > size) continue;
        ctx.fillRect(x + ox, y + oy, w, h);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 26);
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
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSawmillPlankTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#7c4a24';
  ctx.fillRect(0, 0, 128, 128);

  const rows = 8;
  const rh = 128 / rows;
  for (let i = 0; i < rows; i++) {
    const shade = (i % 3) * 10 - 10;
    ctx.fillStyle = `rgb(${140 + shade}, ${84 + Math.floor(shade * 0.6)}, ${42 + Math.floor(shade * 0.4)})`;
    ctx.fillRect(0, i * rh + 1, 128, rh - 2);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, i * rh, 128, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
    ctx.fillText(`RIDGE: ${pctInt}%  •  MAX DOMINO: x${Math.max(1, bestChain)}`, 26, 218);

    this.texture.needsUpdate = true;
  }
}
