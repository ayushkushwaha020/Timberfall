import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

let cachedStudTex: THREE.CanvasTexture | null = null;

export function getRobloxStudTexture(): THREE.Texture {
  if (cachedStudTex) return cachedStudTex;
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    fallback.needsUpdate = true;
    return fallback;
  }
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const n = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;
      const g = Math.floor(122 + n * 12);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.fillStyle = '#424242';
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 3, size * 0.31, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createLinearGradient(cx - size * 0.25, cy - size * 0.25, cx + size * 0.25, cy + size * 0.25);
  grad.addColorStop(0, '#c6c6c6');
  grad.addColorStop(0.55, '#969696');
  grad.addColorStop(1, '#686868');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.275, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#929292';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  cachedStudTex = tex;
  return tex;
}

export function createRobloxFaceTexture(
  variant: 'smile' | 'determined' = 'smile',
  eyeHex = '#0f172a',
): THREE.Texture {
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    fallback.needsUpdate = true;
    return fallback;
  }
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = eyeHex;
  for (const ex of [44, 84]) {
    ctx.beginPath();
    ctx.ellipse(ex, 48, 8.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2.5, 42, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eyeHex;
  }

  if (variant === 'determined') {
    ctx.strokeStyle = eyeHex;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(31, 29);
    ctx.lineTo(54, 35);
    ctx.moveTo(97, 29);
    ctx.lineTo(74, 35);
    ctx.stroke();
  }

  ctx.strokeStyle = eyeHex;
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(64, 68, 25, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createRobloxHeadGeometry(radius = 0.22, height = 0.4): THREE.BufferGeometry {
  const r = radius;
  const hh = height * 0.5;
  const bev = Math.min(r, hh) * 0.36;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, -hh),
    new THREE.Vector2(r - bev, -hh),
    new THREE.Vector2(r - bev * 0.35, -hh + bev * 0.24),
    new THREE.Vector2(r, -hh + bev),
    new THREE.Vector2(r, hh - bev),
    new THREE.Vector2(r - bev * 0.35, hh - bev * 0.24),
    new THREE.Vector2(r - bev, hh),
    new THREE.Vector2(0, hh),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

export function createRobloxPartGeometry(
  w: number,
  h: number,
  d: number,
  bevel = 0.03,
): THREE.BufferGeometry {
  const safeBevel = Math.min(bevel, Math.min(w, h, d) * 0.32);
  return new RoundedBoxGeometry(w, h, d, 2, safeBevel);
}

export function applyRobloxPlasticShader(
  mat: THREE.MeshStandardMaterial,
  opts: {
    rimHex?: number;
    rimStrength?: number;
    studsStrength?: number;
    studScale?: number;
  } = {},
): void {
  const rimHex = opts.rimHex ?? 0xbae6fd;
  const rimStrength = opts.rimStrength ?? 0.28;
  const studsStrength = opts.studsStrength ?? 0.36;
  const studScale = opts.studScale ?? 1.45;
  const studTex = getRobloxStudTexture();
  const rimCol = new THREE.Color(rimHex);

  mat.customProgramCacheKey = () =>
    `rbx-plastic-${rimHex}-${rimStrength.toFixed(2)}-${studsStrength.toFixed(2)}-${studScale.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStudMap = { value: studTex };
    shader.uniforms.uStudStrength = { value: studsStrength };
    shader.uniforms.uStudScale = { value: studScale };
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimStrength = { value: rimStrength };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRbxWorldPos;
        varying vec3 vRbxWorldNorm;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vRbxWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vRbxWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uStudMap;
        uniform float uStudStrength;
        uniform float uStudScale;
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        varying vec3 vRbxWorldPos;
        varying vec3 vRbxWorldNorm;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float rbxTopMask = smoothstep(0.65, 0.92, vRbxWorldNorm.y);
        float rbxStud = texture2D(uStudMap, vRbxWorldPos.xz * uStudScale).r * 2.0;
        diffuseColor.rgb *= mix(1.0, rbxStud, rbxTopMask * uStudStrength);`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 rbxView = normalize(vViewPosition);
        float rbxF = pow(1.0 - clamp(dot(normalize(normal), rbxView), 0.0, 1.0), 3.0);
        gl_FragColor.rgb += uRimColor * rbxF * uRimStrength;
        #include <dithering_fragment>`,
      );
  };
}
