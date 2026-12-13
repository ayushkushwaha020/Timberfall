import * as THREE from 'three';
import { TOOL_MAP } from '../data/gameData';
import { ToolId } from '../types/game';

export interface TimberToolRig {
  group: THREE.Group;
  sawChain: THREE.Group | null;
  sawRotor: THREE.Group | null;
}

interface PbrSurfaceMaps {
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodRough: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  steelRough: THREE.CanvasTexture;
  gripBump: THREE.CanvasTexture;
  gripRough: THREE.CanvasTexture;
}

let cachedMaps: PbrSurfaceMaps | null = null;

function makeTexCanvas(size = 128): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat = 2,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getPbrMaps(): PbrSurfaceMaps {
  if (cachedMaps) return cachedMaps;
  const N = 128;

  // Oiled Hickory & Ash Wood Grain
  const [wc, wCtx] = makeTexCanvas(N);
  const [wbc, wbCtx] = makeTexCanvas(N);
  const [wrc, wrCtx] = makeTexCanvas(N);
  wCtx.fillStyle = '#cfab88';
  wCtx.fillRect(0, 0, N, N);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, N, N);
  wrCtx.fillStyle = '#909090';
  wrCtx.fillRect(0, 0, N, N);

  for (let i = 0; i < 64; i++) {
    const x = (i * 2.15) % N;
    const tone = i % 3 === 0 ? 0.62 : i % 2 === 0 ? 0.85 : 1.06;
    wCtx.fillStyle = `rgba(${Math.round(115 * tone)}, ${Math.round(70 * tone)}, ${Math.round(42 * tone)}, 0.42)`;
    wCtx.fillRect(x, 0, 1 + (i % 2), N);
    const bv = i % 3 === 0 ? 94 : 158;
    wbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    wbCtx.fillRect(x, 0, 1.5, N);
    const rv = i % 3 === 0 ? 185 : 128;
    wrCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    wrCtx.fillRect(x, 0, 2, N);
  }

  // Hammered & Brushed Forged Steel
  const [sbc, sbCtx] = makeTexCanvas(N);
  const [src, srCtx] = makeTexCanvas(N);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, N, N);
  srCtx.fillStyle = '#4a4a4a';
  srCtx.fillRect(0, 0, N, N);

  for (let i = 0; i < 160; i++) {
    const y = (i * 19.3) % N;
    const x = (i * 47.7) % N;
    const len = 14 + (i % 28);
    const bright = i % 4 === 0 ? 195 : 72;
    sbCtx.fillStyle = `rgba(${bright},${bright},${bright},0.35)`;
    sbCtx.fillRect(x, y, len, 1);
    const rough = i % 5 === 0 ? 132 : 48;
    srCtx.fillStyle = `rgba(${rough},${rough},${rough},0.45)`;
    srCtx.fillRect(x, y, len, 1.2);
  }
  for (let i = 0; i < 42; i++) {
    const px = (i * 37) % N;
    const py = (i * 61) % N;
    const pr = 2 + (i % 4);
    sbCtx.fillStyle = 'rgba(55,55,55,0.25)';
    sbCtx.beginPath();
    sbCtx.arc(px, py, pr, 0, Math.PI * 2);
    sbCtx.fill();
  }

  // Knurled Diamond Rubber Grip
  const [gbc, gbCtx] = makeTexCanvas(N);
  const [grc, grCtx] = makeTexCanvas(N);
  gbCtx.fillStyle = '#5e5e5e';
  gbCtx.fillRect(0, 0, N, N);
  grCtx.fillStyle = '#dfdfdf';
  grCtx.fillRect(0, 0, N, N);
  const step = 8;
  for (let y = 0; y < N; y += step) {
    for (let x = 0; x < N; x += step) {
      const off = (y / step) % 2 === 0 ? 0 : step / 2;
      gbCtx.fillStyle = '#cccccc';
      gbCtx.beginPath();
      gbCtx.moveTo(x + off, y + 1);
      gbCtx.lineTo(x + off + step / 2 - 1, y + step / 2);
      gbCtx.lineTo(x + off, y + step - 1);
      gbCtx.lineTo(x + off - step / 2 + 1, y + step / 2);
      gbCtx.closePath();
      gbCtx.fill();
      grCtx.fillStyle = '#b4b4b4';
      grCtx.fillRect(x + off - 1, y + 2, 3, 3);
    }
  }

  cachedMaps = {
    woodMap: finalizeTex(wc, true, 2),
    woodBump: finalizeTex(wbc, false, 2),
    woodRough: finalizeTex(wrc, false, 2),
    steelBump: finalizeTex(sbc, false, 3),
    steelRough: finalizeTex(src, false, 3),
    gripBump: finalizeTex(gbc, false, 4),
    gripRough: finalizeTex(grc, false, 4),
  };
  return cachedMaps;
}

interface Palette {
  hickory: THREE.MeshStandardMaterial;
  ash: THREE.MeshStandardMaterial;
  grip: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  forgedSteel: THREE.MeshStandardMaterial;
  razorEdge: THREE.MeshStandardMaterial;
  accentMetal: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  visor: THREE.MeshStandardMaterial;
}

function createPalette(accentColor: string): Palette {
  const m = getPbrMaps();
  return {
    hickory: new THREE.MeshStandardMaterial({
      color: 0x8f4d22,
      map: m.woodMap,
      bumpMap: m.woodBump,
      bumpScale: 0.015,
      roughnessMap: m.woodRough,
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.78,
    }),
    ash: new THREE.MeshStandardMaterial({
      color: 0xb9834d,
      map: m.woodMap,
      bumpMap: m.woodBump,
      bumpScale: 0.012,
      roughnessMap: m.woodRough,
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.82,
    }),
    grip: new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      bumpMap: m.gripBump,
      bumpScale: 0.02,
      roughnessMap: m.gripRough,
      roughness: 0.88,
      metalness: 0.12,
      envMapIntensity: 0.55,
    }),
    leather: new THREE.MeshStandardMaterial({
      color: 0x5c2b14,
      bumpMap: m.gripBump,
      bumpScale: 0.009,
      roughness: 0.78,
      metalness: 0.05,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      bumpMap: m.steelBump,
      bumpScale: 0.008,
      roughnessMap: m.steelRough,
      metalness: 0.88,
      roughness: 0.22,
      envMapIntensity: 1.38,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x263244,
      bumpMap: m.steelBump,
      bumpScale: 0.012,
      roughnessMap: m.steelRough,
      metalness: 0.82,
      roughness: 0.34,
      envMapIntensity: 1.15,
    }),
    forgedSteel: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      bumpMap: m.steelBump,
      bumpScale: 0.011,
      roughnessMap: m.steelRough,
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 1.48,
    }),
    razorEdge: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.96,
      roughness: 0.07,
      envMapIntensity: 1.7,
    }),
    accentMetal: new THREE.MeshStandardMaterial({
      color: accentColor,
      bumpMap: m.steelBump,
      bumpScale: 0.009,
      metalness: 0.78,
      roughness: 0.22,
      emissive: new THREE.Color(accentColor),
      emissiveIntensity: 0.14,
      envMapIntensity: 1.32,
    }),
    glow: new THREE.MeshBasicMaterial({ color: accentColor }),
    visor: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.5,
      roughness: 0.18,
      transparent: true,
      opacity: 0.8,
    }),
  };
}

function buildAxeSideExtrude(
  shape: THREE.Shape,
  thickness: number,
  bevel: number,
  mat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 14,
  });
  // Rotate so 2D +X points forward (-Z) and 2D +Y points up (+Y)
  geo.rotateY(Math.PI / 2);
  geo.translate(-thickness * 0.5, 0, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function buildCampHatchet(pal: Palette): THREE.Group {
  const g = new THREE.Group();

  // Contoured S-curve hickory haft along -Z with fawn-foot pommel
  const haftShape = new THREE.Shape();
  haftShape.moveTo(-0.04, -0.028);
  haftShape.lineTo(0.28, -0.02);
  haftShape.lineTo(0.56, -0.026);
  haftShape.lineTo(0.56, 0.028);
  haftShape.lineTo(0.28, 0.024);
  haftShape.lineTo(-0.04, 0.036);
  haftShape.quadraticCurveTo(-0.08, 0.022, -0.07, -0.02);
  haftShape.closePath();

  const haft = buildAxeSideExtrude(haftShape, 0.028, 0.008, pal.hickory);
  haft.castShadow = true;
  g.add(haft);

  // Leather overstrike collar wrap + rubber butt cap
  const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.095), pal.leather);
  wrap.position.set(0, 0, -0.44);
  g.add(wrap);

  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.084, 0.13), pal.grip);
  gripCap.position.set(0, 0.004, -0.04);
  g.add(gripCap);

  // Forged steel wedge & brass pins at top of eye
  const eyeSocket = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.072, 0.085), pal.darkSteel);
  eyeSocket.position.set(0, 0.002, -0.54);
  eyeSocket.castShadow = true;
  g.add(eyeSocket);

  // Swept bearded hatchet bit pointing forward (-Z) & slightly downward (-Y)
  const bitShape = new THREE.Shape();
  bitShape.moveTo(0.51, 0.035);
  bitShape.lineTo(0.58, 0.042);
  bitShape.quadraticCurveTo(0.68, 0.06, 0.72, 0.03);
  bitShape.quadraticCurveTo(0.75, -0.07, 0.69, -0.175);
  bitShape.quadraticCurveTo(0.61, -0.145, 0.56, -0.065);
  bitShape.lineTo(0.51, -0.03);
  bitShape.closePath();

  const bit = buildAxeSideExtrude(bitShape, 0.024, 0.007, pal.accentMetal);
  g.add(bit);

  // Razor honed bright steel crescent front bevel
  const edgeShape = new THREE.Shape();
  edgeShape.moveTo(0.695, 0.036);
  edgeShape.quadraticCurveTo(0.745, 0.022, 0.758, -0.065);
  edgeShape.quadraticCurveTo(0.735, -0.155, 0.695, -0.182);
  edgeShape.lineTo(0.665, -0.165);
  edgeShape.quadraticCurveTo(0.708, -0.06, 0.675, 0.025);
  edgeShape.closePath();

  const razor = buildAxeSideExtrude(edgeShape, 0.009, 0.004, pal.razorEdge);
  g.add(razor);

  return g;
}

function buildDoubleBitAxe(pal: Palette): THREE.Group {
  const g = new THREE.Group();

  // Long balanced ashwood handle
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.96, 12), pal.ash);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0, -0.44);
  shaft.castShadow = true;
  g.add(shaft);

  // Knurled dual grip zones + brass pommel ring
  for (const gz of [-0.1, -0.42]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.14, 12), pal.grip);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0, gz);
    g.add(band);
  }
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.055, 12), pal.brass);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, 0.05);
  g.add(pommel);

  // Heavy forged steel center eye collar + brass bolster rivets
  const eyeCollar = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.09, 0.11), pal.darkSteel);
  eyeCollar.position.set(0, 0, -0.84);
  eyeCollar.castShadow = true;
  g.add(eyeCollar);

  // Twin symmetrical beveled blades (up/down & forward flare like Roblox Felling Axe)
  const doubleHead = new THREE.Shape();
  doubleHead.moveTo(0.79, 0.035);
  doubleHead.quadraticCurveTo(0.84, 0.18, 0.91, 0.235);
  doubleHead.quadraticCurveTo(0.98, 0.1, 0.96, 0.0);
  doubleHead.quadraticCurveTo(0.98, -0.1, 0.91, -0.235);
  doubleHead.quadraticCurveTo(0.84, -0.18, 0.79, -0.035);
  doubleHead.closePath();

  const headMesh = buildAxeSideExtrude(doubleHead, 0.026, 0.008, pal.accentMetal);
  g.add(headMesh);

  // Razor edge inlays on both upper & lower twin bits
  for (const sign of [-1, 1] as const) {
    const edge = new THREE.Shape();
    edge.moveTo(0.895, sign * 0.228);
    edge.quadraticCurveTo(0.96, sign * 0.18, 0.968, sign * 0.035);
    edge.lineTo(0.935, sign * 0.032);
    edge.quadraticCurveTo(0.925, sign * 0.15, 0.875, sign * 0.205);
    edge.closePath();
    const razor = buildAxeSideExtrude(edge, 0.01, 0.004, pal.razorEdge);
    g.add(razor);
  }

  return g;
}

function buildChainsaw(pal: Palette, isTwin: boolean): TimberToolRig {
  const g = new THREE.Group();

  // Die-cast engine chassis with chamfered cowling
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(isTwin ? 0.28 : 0.22, 0.21, 0.36),
    pal.accentMetal,
  );
  chassis.position.set(0, 0.02, -0.16);
  chassis.castShadow = true;
  g.add(chassis);

  const shroudTop = new THREE.Mesh(
    new THREE.BoxGeometry(isTwin ? 0.24 : 0.18, 0.06, 0.28),
    pal.darkSteel,
  );
  shroudTop.position.set(0, 0.145, -0.15);
  g.add(shroudTop);

  // Side cooling louvers + recoil pull-starter handle nub
  for (const lz of [-0.08, -0.15, -0.22]) {
    const vent = new THREE.Mesh(
      new THREE.BoxGeometry(isTwin ? 0.29 : 0.235, 0.022, 0.025),
      pal.grip,
    );
    vent.position.set(0, 0.03, lz);
    g.add(vent);
  }

  const starterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.075), pal.brass);
  starterKnob.position.set(-(isTwin ? 0.16 : 0.13), 0.08, -0.12);
  g.add(starterKnob);

  // Rear D-handle throttle grip + tubular wrap-around aluminum front bar
  const rearGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 8), pal.grip);
  rearGrip.rotation.x = Math.PI / 2;
  rearGrip.position.set(0, 0.01, 0.08);
  g.add(rearGrip);

  const wrapArch = new THREE.Mesh(
    new THREE.TorusGeometry(isTwin ? 0.165 : 0.135, 0.016, 8, 16, Math.PI * 1.15),
    pal.forgedSteel,
  );
  wrapArch.position.set(0, 0.07, -0.22);
  wrapArch.rotation.z = -Math.PI * 0.08;
  g.add(wrapArch);

  const handGuard = new THREE.Mesh(
    new THREE.BoxGeometry(isTwin ? 0.26 : 0.2, 0.11, 0.022),
    pal.visor,
  );
  handGuard.position.set(0, 0.165, -0.29);
  handGuard.rotation.x = -0.28;
  g.add(handGuard);

  // Front steel bucking dog spikes
  for (const sx of isTwin ? [-0.1, 0.1] : [0.055]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 4), pal.razorEdge);
    spike.rotation.x = -Math.PI / 2;
    spike.position.set(sx, -0.02, -0.36);
    g.add(spike);
  }

  // Sight-glass fuel/oil indicator gauge on Twin Ripper
  if (isTwin) {
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.05, 0.09), pal.glow);
    gauge.position.set(0, 0.09, -0.21);
    g.add(gauge);
  }

  // Laminated rounded guide bar(s) + serrated animated saw-chain runners
  const sawChain = new THREE.Group();
  g.add(sawChain);

  const barLen = isTwin ? 0.82 : 0.68;
  const xOffsets = isTwin ? [-0.075, 0.075] : [0];

  const barShape = new THREE.Shape();
  barShape.moveTo(0.32, -0.048);
  barShape.lineTo(0.32 + barLen - 0.06, -0.052);
  barShape.absarc(0.32 + barLen - 0.06, 0, 0.052, -Math.PI / 2, Math.PI / 2, false);
  barShape.lineTo(0.32, 0.048);
  barShape.closePath();

  for (const bx of xOffsets) {
    const barMesh = buildAxeSideExtrude(barShape, 0.016, 0.004, pal.forgedSteel);
    barMesh.position.set(bx, 0, 0);
    g.add(barMesh);

    const railStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.026, barLen * 0.78),
      pal.darkSteel,
    );
    railStripe.position.set(bx, 0, -0.32 - barLen * 0.42);
    g.add(railStripe);

    // Individual carbide saw teeth around top & bottom chain rails
    const toothGeo = new THREE.BoxGeometry(0.024, 0.024, 0.028);
    const toothCount = 7;
    for (let t = 0; t < toothCount; t++) {
      const tz = -0.36 - (t / (toothCount - 1)) * (barLen - 0.12);
      const topT = new THREE.Mesh(toothGeo, t % 2 === 0 ? pal.razorEdge : pal.brass);
      topT.position.set(bx, 0.06, tz);
      topT.rotation.x = 0.25;
      const botT = new THREE.Mesh(toothGeo, t % 2 === 1 ? pal.razorEdge : pal.brass);
      botT.position.set(bx, -0.06, tz);
      botT.rotation.x = -0.25;
      sawChain.add(topT, botT);
    }
  }

  return { group: g, sawChain, sawRotor: null };
}

function buildHarvesterRig(pal: Palette): TimberToolRig {
  const g = new THREE.Group();

  // Industrial emerald-titanium chassis + dual hydraulic manifold cells
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.36), pal.darkSteel);
  core.position.set(0, 0.02, -0.18);
  core.castShadow = true;
  g.add(core);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.32), pal.accentMetal);
  hood.position.set(0, 0.145, -0.18);
  g.add(hood);

  for (const sx of [-0.185, 0.185]) {
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), pal.glow);
    cell.rotation.x = Math.PI / 2;
    cell.position.set(sx, 0.03, -0.18);
    g.add(cell);

    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 10), pal.brass);
    clamp.rotation.x = Math.PI / 2;
    clamp.position.set(sx, 0.03, -0.26);
    g.add(clamp);

    // Hydraulic grabber claw arms projecting cleanly ahead
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.065, 0.38), pal.brass);
    claw.position.set(sx * 1.1, -0.04, -0.5);
    claw.rotation.y = sx < 0 ? -0.18 : 0.18;
    g.add(claw);
  }

  // Forward heavy steel boom + spinning high-RPM circular slasher disc
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.56), pal.forgedSteel);
  boom.position.set(0, 0, -0.6);
  boom.castShadow = true;
  g.add(boom);

  const rotorMount = new THREE.Group();
  rotorMount.position.set(0, 0.02, -0.9);
  rotorMount.rotation.x = Math.PI / 2;
  g.add(rotorMount);

  const sawRotor = new THREE.Group();
  rotorMount.add(sawRotor);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.022, 24), pal.darkSteel);
  disc.rotation.x = Math.PI / 2;
  sawRotor.add(disc);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 6, 20), pal.glow);
  sawRotor.add(ring);

  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.045, 6), pal.brass);
  nut.rotation.x = Math.PI / 2;
  sawRotor.add(nut);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.02), pal.razorEdge);
    tooth.position.set(Math.cos(a) * 0.275, Math.sin(a) * 0.275, 0);
    tooth.rotation.z = a + 0.32;
    sawRotor.add(tooth);
  }

  // Protective top shroud semicircle
  const guard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.31, 0.06, 18, 1, true, Math.PI * 0.5, Math.PI),
    pal.accentMetal,
  );
  guard.position.set(0, 0.04, -0.9);
  g.add(guard);

  return { group: g, sawChain: null, sawRotor };
}

/**
 * Shared Roblox SurfaceAppearance-style PBR tool builder for Timberfall 1st and 3rd person.
 */
export function buildTimberToolRig(
  toolId: ToolId,
  variant: 'first' | 'third',
): TimberToolRig {
  const def = TOOL_MAP[toolId];
  const pal = createPalette(def.color);

  let rig: TimberToolRig;
  switch (toolId) {
    case 'hatchet':
      rig = { group: buildCampHatchet(pal), sawChain: null, sawRotor: null };
      break;
    case 'felling_axe':
      rig = { group: buildDoubleBitAxe(pal), sawChain: null, sawRotor: null };
      break;
    case 'chainsaw':
      rig = buildChainsaw(pal, false);
      break;
    case 'twin_saw':
      rig = buildChainsaw(pal, true);
      break;
    case 'harvester_rig':
      rig = buildHarvesterRig(pal);
      break;
  }

  rig.group.scale.setScalar(variant === 'first' ? 0.72 : 1.15);
  return rig;
}
