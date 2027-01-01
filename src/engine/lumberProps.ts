import * as THREE from 'three';
import { CHARACTER_MAP } from '../data/gameData';
import { CharacterId, ToolId } from '../types/game';
import { buildTimberToolRig } from './toolModels';
import { RIVER_HALF_WIDTH, SAWMILL_INTERACT_RADIUS, SAWMILL_POS } from './forestField';
import {
  createCobbleTexture,
  createFlannelTexture,
  createPineBarkTexture,
  createSawmillPlankTexture,
  createSkinPixelTexture,
  SawmillDisplayBoard,
} from './proceduralTextures';

export interface RiverRock {
  x: number;
  z: number;
  radius: number;
}

export class LumberjackRig {
  public readonly root = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private chestPivot = new THREE.Group();
  private armLeftPivot = new THREE.Group();
  private armRightPivot = new THREE.Group();
  private armLeftElbow = new THREE.Group();
  private armRightElbow = new THREE.Group();
  private legLeftPivot = new THREE.Group();
  private legRightPivot = new THREE.Group();
  private legLeftKnee = new THREE.Group();
  private legRightKnee = new THREE.Group();
  private scarfSegs: THREE.Group[] = [];
  private headGroup = new THREE.Group();
  private carriedLogGroup = new THREE.Group();
  private stunStarsGroup = new THREE.Group();
  private hatGroup = new THREE.Group();
  private chopRing!: THREE.Mesh;
  private aimArrow!: THREE.Mesh;
  private toolGroup = new THREE.Group();
  private sawChain: THREE.Group | null = null;
  private sawRotor: THREE.Group | null = null;
  private swingPhase = 0;
  private walkPhase = 0;
  private flannelTex: THREE.CanvasTexture;
  private skinTex!: THREE.CanvasTexture;
  private shadowDisc!: THREE.Mesh;
  private flannelMat!: THREE.MeshStandardMaterial;
  private denimMat!: THREE.MeshStandardMaterial;
  private denimDarkMat!: THREE.MeshStandardMaterial;
  private beardMat!: THREE.MeshStandardMaterial;
  private skinMat!: THREE.MeshStandardMaterial;
  private skinShadeMat!: THREE.MeshStandardMaterial;
  private packMat!: THREE.MeshStandardMaterial;

  constructor(initialCharacter: CharacterId = 'classic_logger') {
    const def = CHARACTER_MAP[initialCharacter] || CHARACTER_MAP.classic_logger;
    this.flannelTex = createFlannelTexture(def.flannelBase, def.flannelDark, def.flannelAccent);
    this.buildCharacter();
    this.setCharacter(initialCharacter);
    this.setTool('hatchet');
  }

  public setCharacter(characterId: CharacterId) {
    const def = CHARACTER_MAP[characterId] || CHARACTER_MAP.classic_logger;
    this.flannelTex.dispose();
    this.flannelTex = createFlannelTexture(def.flannelBase, def.flannelDark, def.flannelAccent);
    this.flannelMat.map = this.flannelTex;
    this.flannelMat.needsUpdate = true;

    this.denimMat.color.setHex(def.denimColor);
    this.denimDarkMat.color.setHex(def.denimColor).multiplyScalar(0.76);
    this.beardMat.color.setHex(def.beardColor);
    this.skinTex?.dispose();
    this.skinTex = createSkinPixelTexture(def.skinColor);
    this.skinMat.map = this.skinTex;
    this.skinMat.color.setHex(0xffffff);
    this.skinMat.needsUpdate = true;
    this.skinShadeMat.color.setHex(def.skinColor).multiplyScalar(0.9);
    this.packMat.color.setHex(def.packColor);

    this.rebuildHat(def);
  }

  private rebuildHat(def: (typeof CHARACTER_MAP)[CharacterId]) {
    this.disposeGroup(this.hatGroup);
    while (this.hatGroup.children.length > 0) this.hatGroup.remove(this.hatGroup.children[0]);

    const hatMat = new THREE.MeshLambertMaterial({ color: def.hatColor });
    const hatTrimMat = new THREE.MeshLambertMaterial({ color: def.hatTrimColor });
    const lampHousingMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    if (def.hatStyle === 'hardhat') {
      const helmetCrown = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), hatMat);
      helmetCrown.position.set(0, 0.48, 0);
      helmetCrown.castShadow = true;
      const helmetTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.4), hatTrimMat);
      helmetTop.position.set(0, 0.58, 0.02);
      const helmetBrim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.16), hatMat);
      helmetBrim.position.set(0, 0.42, -0.28);
      const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.09), lampHousingMat);
      lampHousing.position.set(0, 0.5, -0.27);
      const lampLens = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.03), lampGlowMat);
      lampLens.position.set(0, 0.5, -0.32);
      this.hatGroup.add(helmetCrown, helmetTop, helmetBrim, lampHousing, lampLens);
    } else if (def.hatStyle === 'forester' || def.hatStyle === 'cowboy') {
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.76), hatMat);
      brim.position.set(0, 0.46, 0);
      brim.castShadow = true;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.46), hatMat);
      crown.position.set(0, 0.56, 0);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.48), hatTrimMat);
      band.position.set(0, 0.5, 0);
      this.hatGroup.add(brim, crown, band);
    } else {
      // Nightshift beanie + glowing headlamp strap
      const beanie = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.48), hatMat);
      beanie.position.set(0, 0.48, 0);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), hatTrimMat);
      cuff.position.set(0, 0.42, 0);
      const lampLens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.04), lampGlowMat);
      lampLens.position.set(0, 0.43, -0.26);
      this.hatGroup.add(beanie, cuff, lampLens);
    }
  }

  public restoreTextures() {
    this.flannelTex.needsUpdate = true;
    this.skinTex.needsUpdate = true;
  }

  private buildCharacter() {
    // Ground reach ring & directional aim indicator
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 40);
    ringGeo.rotateX(-Math.PI / 2);
    this.chopRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.chopRing.position.y = 0.06;
    this.root.add(this.chopRing);

    const arrowGeo = new THREE.ConeGeometry(0.28, 0.72, 4);
    arrowGeo.rotateY(Math.PI / 4);
    arrowGeo.rotateX(-Math.PI / 2);
    this.aimArrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 }),
    );
    this.aimArrow.position.set(0, 0.14, -1.65);
    this.root.add(this.aimArrow);

    const shadowGeo = new THREE.CircleGeometry(0.58, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowDisc = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        color: 0x090d0b,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.shadowDisc.position.y = 0.03;
    this.root.add(this.shadowDisc);

    const applyRim = (mat: THREE.MeshStandardMaterial, rimHex: number, strength = 0.65) => {
      const col = new THREE.Color(rimHex);
      mat.customProgramCacheKey = () => `tf-rim-${rimHex}-${strength.toFixed(2)}`;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uRimColor = { value: col };
        shader.uniforms.uRimStrength = { value: strength };
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;`,
          )
          .replace(
            '#include <dithering_fragment>',
            `float f = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.7);\ngl_FragColor.rgb += uRimColor * f * uRimStrength;\n#include <dithering_fragment>`,
          );
      };
    };

    this.skinTex = createSkinPixelTexture(0xf2c2a2);
    this.skinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.skinTex, roughness: 0.72 });
    this.skinShadeMat = new THREE.MeshStandardMaterial({ color: 0xdfa382, roughness: 0.75 });
    this.flannelMat = new THREE.MeshStandardMaterial({ map: this.flannelTex, roughness: 0.68, metalness: 0.06 });
    applyRim(this.flannelMat, 0xfef3c7, 0.58);
    this.denimMat = new THREE.MeshStandardMaterial({ color: 0x25476e, roughness: 0.76, metalness: 0.05 });
    applyRim(this.denimMat, 0x93c5fd, 0.4);
    this.denimDarkMat = new THREE.MeshStandardMaterial({ color: 0x1a3454, roughness: 0.78 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.55, metalness: 0.16 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
    this.beardMat = new THREE.MeshStandardMaterial({ color: 0x4a2915, roughness: 0.75 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.6, metalness: 0.22 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.22 });
    this.packMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.65, metalness: 0.1 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
    applyRim(scarfMat, 0xfca5a5, 0.62);
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const pupilMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });

    const skinMat = this.skinMat;
    const skinShadeMat = this.skinShadeMat;
    const flannelMat = this.flannelMat;
    const denimMat = this.denimMat;
    const denimDarkMat = this.denimDarkMat;
    const beardMat = this.beardMat;
    const packMat = this.packMat;

    // Articulated 2-Bone Legs + Laced Logger Boots
    const buildLeg = (pivot: THREE.Group, knee: THREE.Group, xPos: number) => {
      pivot.position.set(xPos, 0.76, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.2, 4, 8), denimMat);
      thigh.position.set(0, -0.18, 0);
      thigh.castShadow = true;
      knee.position.set(0, -0.36, 0);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.18, 4, 8), denimDarkMat);
      shin.position.set(0, -0.16, 0);
      shin.castShadow = true;
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.14, 4, 8), bootMat);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(0, -0.34, -0.04);
      boot.castShadow = true;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.34), soleMat);
      sole.position.set(0, -0.4, -0.04);
      knee.add(shin, boot, sole);
      pivot.add(thigh, knee);
    };
    buildLeg(this.legLeftPivot, this.legLeftKnee, -0.16);
    buildLeg(this.legRightPivot, this.legRightKnee, 0.16);

    // Chest Pivot for full-body waist coil & anticipation lean
    this.chestPivot.position.set(0, 0.76, 0);
    this.bodyGroup.add(this.chestPivot);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.24, 0.24, 10), denimMat);
    waist.scale.set(1.06, 1, 0.68);
    waist.position.set(0, 0.12, 0);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.26, 6, 10), flannelMat);
    torso.scale.set(1.12, 1.0, 0.68);
    torso.position.set(0, 0.38, 0);
    torso.castShadow = true;

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.11, 10), beltMat);
    belt.scale.set(1.08, 1, 0.72);
    belt.position.set(0, 0.03, 0);
    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), brassMat);
    buckle.position.set(0, 0.03, -0.22);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 6, 14), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.62, 0);
    this.chestPivot.add(waist, torso, belt, buckle, collar);

    // Flowing Logger Scarf (3 articulated cloth segments)
    let sParent: THREE.Object3D = this.chestPivot;
    this.scarfSegs = [];
    for (let s = 0; s < 3; s++) {
      const seg = new THREE.Group();
      seg.position.set(-0.08, s === 0 ? 0.58 : -0.24, s === 0 ? 0.22 : 0);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.18 - s * 0.02, 0.26, 0.03), scarfMat);
      cloth.position.y = -0.13;
      seg.add(cloth);
      sParent.add(seg);
      this.scarfSegs.push(seg);
      sParent = seg;
    }

    for (const sx of [-0.17, 0.17]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.32, 0.36), denimMat);
      strap.position.set(sx, 0.44, 0);
      const button = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), brassMat);
      button.rotation.x = Math.PI / 2;
      button.position.set(sx, 0.36, -0.19);
      this.chestPivot.add(strap, button);
    }

    // Timber Backpack / Log Harness on Back
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.26, 4, 8), packMat);
    pack.scale.set(1.1, 1, 0.62);
    pack.position.set(0, 0.34, 0.24);
    pack.castShadow = true;
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.48, 8), beltMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.6, 0.24);
    this.chestPivot.add(pack, bedroll);

    // Sculpted Ovoid Head + Layered Beard + Helmet/Beanie Mount
    this.headGroup.position.set(0, 0.66, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), skinMat);
    head.scale.set(0.95, 1.08, 0.98);
    head.position.set(0, 0.23, 0);
    head.castShadow = true;

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skinShadeMat);
    nose.position.set(0, 0.21, -0.22);

    for (const ex of [-0.1, 0.1]) {
      const eyeWhite = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 0.03), whiteMat);
      eyeWhite.position.set(ex, 0.27, -0.2);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.04), pupilMat);
      pupil.position.set(ex, 0.27, -0.21);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.04), beardMat);
      brow.position.set(ex, 0.33, -0.21);
      this.headGroup.add(eyeWhite, pupil, brow);
    }

    const jawBeard = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), beardMat);
    jawBeard.scale.set(1.0, 0.65, 0.85);
    jawBeard.position.set(0, 0.12, -0.09);
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.06), beardMat);
    mustache.position.set(0, 0.16, -0.22);
    const beardTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 6), beardMat);
    beardTip.rotation.x = Math.PI;
    beardTip.position.set(0, -0.01, -0.17);

    this.headGroup.add(
      head,
      nose,
      jawBeard,
      mustache,
      beardTip,
      this.hatGroup,
    );
    this.chestPivot.add(this.headGroup);

    // Dizzy Stun Stars Ring above head
    this.stunStarsGroup.position.set(0, 0.72, 0);
    this.stunStarsGroup.visible = false;
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), starMat);
      star.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      this.stunStarsGroup.add(star);
    }
    this.headGroup.add(this.stunStarsGroup);

    // Articulated 2-Bone Left & Right Arms + Pauldron Shoulders
    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, xPos: number, isRight: boolean) => {
      shoulder.position.set(xPos, 0.56, 0);
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), flannelMat);
      pauldron.scale.set(1.15, 0.85, 1.05);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.18, 4, 8), flannelMat);
      upper.position.set(0, -0.15, 0);
      upper.castShadow = true;

      elbow.position.set(0, -0.28, 0);
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.16, 4, 8), flannelMat);
      forearm.position.set(0, -0.12, 0);
      forearm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.08, 4, 8), skinMat);
      hand.position.set(0, -0.25, -0.02);
      elbow.add(forearm, hand);
      if (isRight) {
        this.toolGroup.position.set(0, -0.26, -0.04);
        elbow.add(this.toolGroup);
      }
      shoulder.add(pauldron, upper, elbow);
      this.chestPivot.add(shoulder);
    };
    buildArm(this.armLeftPivot, this.armLeftElbow, -0.39, false);
    buildArm(this.armRightPivot, this.armRightElbow, 0.39, true);

    // Stacked Carried Logs on Shoulder/Harness
    this.carriedLogGroup.position.set(0, 0.62, 0.42);
    this.carriedLogGroup.visible = false;
    const carriedBarkMat = new THREE.MeshLambertMaterial({ color: 0x7c3e1d });
    const carriedEndMat = new THREE.MeshLambertMaterial({ color: 0xfde68a });
    const logOffsets = [
      [0, 0, 0],
      [0, 0.24, 0.04],
      [0.2, 0.12, 0.02],
      [-0.2, 0.12, 0.02],
    ];
    for (const [ox, oy, oz] of logOffsets) {
      const logPart = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.2, 0.2),
        [carriedEndMat, carriedEndMat, carriedBarkMat, carriedBarkMat, carriedBarkMat, carriedBarkMat],
      );
      logPart.position.set(ox * 0.2, oy, oz);
      logPart.castShadow = true;
      this.carriedLogGroup.add(logPart);
    }

    this.bodyGroup.add(
      this.legLeftPivot,
      this.legRightPivot,
      this.chestPivot,
    );
    this.root.add(this.bodyGroup);
  }

  public setTool(toolId: ToolId) {
    this.disposeGroup(this.toolGroup);
    while (this.toolGroup.children.length > 0) {
      this.toolGroup.remove(this.toolGroup.children[0]);
    }
    this.sawChain = null;
    this.sawRotor = null;

    const rig = buildTimberToolRig(toolId, 'third');
    this.sawChain = rig.sawChain;
    this.sawRotor = rig.sawRotor;
    this.toolGroup.add(rig.group);
  }

  public update(
    dt: number,
    elapsed: number,
    opts: {
      speedNorm: number;
      isChopping: boolean;
      carriedLogs: number;
      reachRadius: number;
      surgeActive: boolean;
      firstPerson: boolean;
      stunned?: boolean;
    },
  ) {
    this.bodyGroup.visible = !opts.firstPerson;
    const isStunned = Boolean(opts.stunned);

    if (isStunned) {
      this.headGroup.rotation.z = Math.sin(elapsed * 14) * 0.22;
      this.bodyGroup.rotation.z = Math.sin(elapsed * 9) * 0.09;
      this.stunStarsGroup.visible = true;
      this.stunStarsGroup.rotation.y = elapsed * 5.2;
    } else {
      this.headGroup.rotation.z *= Math.exp(-10 * dt);
      this.bodyGroup.rotation.z *= Math.exp(-10 * dt);
      this.stunStarsGroup.visible = false;
    }

    if (opts.speedNorm > 0.05 && !isStunned) {
      this.walkPhase += dt * (opts.speedNorm > 1.1 ? 14 : 9.8);
      const walk = Math.sin(this.walkPhase) * (opts.speedNorm > 1.1 ? 0.72 : 0.54);
      const cosW = Math.cos(this.walkPhase);
      this.legLeftPivot.rotation.x = walk;
      this.legRightPivot.rotation.x = -walk;
      this.legLeftKnee.rotation.x = Math.max(0, -cosW) * 1.05;
      this.legRightKnee.rotation.x = Math.max(0, cosW) * 1.05;
      this.armLeftPivot.rotation.x = -walk * 0.72;
      this.armLeftElbow.rotation.x = -0.35 - Math.max(0, cosW) * 0.35;
      this.chestPivot.rotation.x = opts.speedNorm > 1.1 ? 0.18 : 0.08;
      if (!opts.isChopping) this.chestPivot.rotation.y = -walk * 0.14;
    } else {
      const dec = Math.exp(-10 * dt);
      this.legLeftPivot.rotation.x *= dec;
      this.legRightPivot.rotation.x *= dec;
      this.legLeftKnee.rotation.x *= dec;
      this.legRightKnee.rotation.x *= dec;
      this.armLeftPivot.rotation.x *= dec;
      this.armLeftElbow.rotation.x += (-0.2 - this.armLeftElbow.rotation.x) * (1 - dec);
      this.chestPivot.rotation.x *= dec;
      if (!opts.isChopping) this.chestPivot.rotation.y *= dec;
    }

    if (opts.isChopping && !isStunned) {
      this.swingPhase += dt * 13.5;
      const raw = Math.sin(this.swingPhase);
      const snap = Math.sign(raw) * Math.pow(Math.abs(raw), 0.52);
      this.armRightPivot.rotation.x = -0.78 + snap * 0.88;
      this.armRightPivot.rotation.y = Math.cos(this.swingPhase) * 0.36;
      this.armRightElbow.rotation.x = -0.45 - Math.max(0, -snap) * 0.65;
      this.armLeftPivot.rotation.x = -0.45 + Math.cos(this.swingPhase) * 0.28;
      this.chestPivot.rotation.y = -snap * 0.32;
    } else {
      const a = 1 - Math.exp(-10 * dt);
      this.armRightPivot.rotation.x += (-0.15 - this.armRightPivot.rotation.x) * a;
      this.armRightPivot.rotation.y *= Math.exp(-10 * dt);
      this.armRightElbow.rotation.x += (-0.24 - this.armRightElbow.rotation.x) * a;
    }

    for (let i = 0; i < this.scarfSegs.length; i++) {
      const freq = opts.speedNorm > 0.05 ? 9.5 : 3.2;
      const lift = opts.speedNorm > 0.05 ? 0.36 : 0.14;
      this.scarfSegs[i].rotation.x = lift + i * 0.08 + Math.sin(elapsed * freq - i * 0.85) * 0.18;
    }

    if (this.sawChain && opts.isChopping && !isStunned) {
      this.sawChain.position.z = Math.sin(elapsed * 48) * 0.024;
    } else if (this.sawChain) {
      this.sawChain.position.z = 0;
    }
    if (this.sawRotor) {
      this.sawRotor.rotation.z += dt * (opts.isChopping && !isStunned ? 34 : 3.5);
    }

    // Show progressive stacked log meshes up to 4 visual layers
    this.carriedLogGroup.visible = opts.carriedLogs > 0;
    const count = opts.carriedLogs;
    for (let i = 0; i < this.carriedLogGroup.children.length; i++) {
      this.carriedLogGroup.children[i].visible = count >= i * 3 + 1;
    }

    this.chopRing.scale.set(opts.reachRadius, 1, opts.reachRadius);
    const mat = this.chopRing.material as THREE.MeshBasicMaterial;
    mat.color.setHex(
      isStunned ? 0xef4444 : opts.surgeActive ? 0x22d3ee : opts.isChopping ? 0xf97316 : 0xfbbf24,
    );
    mat.opacity = isStunned ? 0.85 : opts.isChopping ? 0.78 : 0.42 + Math.sin(elapsed * 3) * 0.08;
    this.aimArrow.position.z = -(opts.reachRadius * 0.75 + 0.5);
  }

  private disposeGroup(root: THREE.Object3D) {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else if (obj.material) mats.add(obj.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public dispose() {
    this.disposeGroup(this.root);
    this.flannelTex.dispose();
    this.skinTex?.dispose();
  }
}

export interface ForestEnvironmentProps {
  sawBlade: THREE.Mesh;
  sawBlade2: THREE.Mesh;
  millRing: THREE.Mesh;
  clouds: THREE.Group;
  riverRocks: RiverRock[];
  millBoard: SawmillDisplayBoard;
  updateYardTier: (sorterLevel: number, kilnLevel: number, wagonLevel: number) => void;
  restoreTextures: () => void;
  dispose: () => void;
}

export function buildForestEnvironment(scene: THREE.Scene): ForestEnvironmentProps {
  const created: THREE.Object3D[] = [];
  const dummy = new THREE.Object3D();
  const plankTex = createSawmillPlankTexture();
  const cobbleTex = createCobbleTexture();
  const barkTex = createPineBarkTexture();

  // 1. Hytale / Minecraft Sawmill Lodge & River Bridge at (0, 14)
  const mill = new THREE.Group();
  mill.position.set(SAWMILL_POS.x, 0, SAWMILL_POS.z);
  created.push(mill);

  const plankMat = new THREE.MeshLambertMaterial({ map: plankTex });
  const cobbleMat = new THREE.MeshLambertMaterial({ map: cobbleTex });
  const pillarMat = new THREE.MeshLambertMaterial({ map: barkTex });
  const shingleMat = new THREE.MeshLambertMaterial({ color: 0x7f1d1d });
  const shingleTrimMat = new THREE.MeshLambertMaterial({ color: 0x450a0a });
  const steelMat = new THREE.MeshPhongMaterial({ color: 0x94a3b8, shininess: 95, specular: 0xf8fafc });
  const darkIronMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  // Cobblestone foundation piers on East & West riverbanks
  for (const bx of [-4.6, 4.6]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 6.2), cobbleMat);
    pier.position.set(bx, 0.42, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    mill.add(pier);
  }

  // Timber plank bridge deck spanning the river
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 5.4), plankMat);
  deck.position.set(0, 0.62, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  mill.add(deck);

  // Bridge guardrails along North and South deck edges (clear over chute)
  for (const rz of [-2.45, 2.45]) {
    for (const rx of [-4.2, -2.0, 2.0, 4.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 0.28), pillarMat);
      post.position.set(rx, 1.32, rz);
      post.castShadow = true;
      mill.add(post);
    }
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.18), plankMat);
    leftRail.position.set(-3.1, 1.68, rz);
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.18), plankMat);
    rightRail.position.set(3.1, 1.68, rz);
    mill.add(leftRail, rightRail);
  }

  // Sawmill Lodge Structure on East bank (x = +4.4)
  const lodge = new THREE.Group();
  lodge.position.set(4.5, 0.84, 0);
  mill.add(lodge);

  // Main timber cabin body + log corner pillars
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.6, 4.8), plankMat);
  cabin.position.set(0, 1.8, 0);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  lodge.add(cabin);

  for (const cx of [-2.42, 2.42]) {
    for (const cz of [-2.42, 2.42]) {
      const cornerLog = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.8, 0.46), pillarMat);
      cornerLog.position.set(cx, 1.9, cz);
      cornerLog.castShadow = true;
      lodge.add(cornerLog);
    }
  }

  // Warm Glowing Lodge Windows (front North + West porch faces)
  const makeWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const winGrp = new THREE.Group();
    winGrp.position.set(wx, wy, wz);
    winGrp.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 0.16), pillarMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.78, 0.18), windowGlowMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.2), pillarMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.2), pillarMat);
    winGrp.add(frame, pane, crossH, crossV);
    lodge.add(winGrp);
  };
  makeWindow(0, 2.0, -2.42, 0);
  makeWindow(-2.42, 2.0, 0.6, Math.PI / 2);

  // Voxel Gable Shingle Roof (stepped voxel layers for crisp silhouette)
  const roofLayers = [
    { y: 3.72, w: 6.0, d: 5.8, h: 0.44 },
    { y: 4.14, w: 4.9, d: 5.6, h: 0.44 },
    { y: 4.56, w: 3.7, d: 5.4, h: 0.44 },
    { y: 4.98, w: 2.3, d: 5.3, h: 0.42 },
  ];
  for (let i = 0; i < roofLayers.length; i++) {
    const rl = roofLayers[i];
    const layerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rl.w, rl.h, rl.d),
      i === 0 ? shingleTrimMat : shingleMat,
    );
    layerMesh.position.set(0, rl.y, 0);
    layerMesh.castShadow = true;
    lodge.add(layerMesh);
  }
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.4, 5.7), pillarMat);
  ridgeBeam.position.set(0, 5.3, 0);
  lodge.add(ridgeBeam);

  // Cobblestone Chimney rising past roof
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.4, 0.95), cobbleMat);
  chimney.position.set(1.5, 4.9, 1.3);
  chimney.castShadow = true;
  lodge.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.15), darkIronMat);
  chimneyCap.position.set(1.5, 6.18, 1.3);
  lodge.add(chimneyCap);

  // Hanging Porch Lanterns under Lodge Eaves
  for (const lz of [-1.7, 1.7]) {
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), darkIronMat);
    chain.position.set(-2.72, 3.3, lz);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), lanternGlowMat);
    lantern.position.set(-2.72, 2.98, lz);
    lodge.add(chain, lantern);
  }

  // Twin Log Chute & Spinning Giant Circular Sawblade over river channel
  const chute = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 5.2), darkIronMat);
  chute.position.set(0, 0.94, 0);
  mill.add(chute);

  for (const sx of [-1.35, 1.35]) {
    const gantryPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.4, 0.32), pillarMat);
    gantryPost.position.set(sx, 1.9, -1.4);
    gantryPost.castShadow = true;
    mill.add(gantryPost);
  }
  const gantryCross = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 0.38), pillarMat);
  gantryCross.position.set(0, 3.05, -1.4);
  mill.add(gantryCross);

  const sawBlade = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.1, 16), steelMat);
  sawBlade.rotation.z = Math.PI / 2;
  sawBlade.position.set(-0.35, 1.72, -1.4);
  mill.add(sawBlade);

  const sawBlade2 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.1, 16), steelMat);
  sawBlade2.rotation.z = Math.PI / 2;
  sawBlade2.position.set(0.42, 1.72, -1.4);
  sawBlade2.visible = false;
  mill.add(sawBlade2);

  // Brick Drying Kiln beside the lodge (unlocked via Sawmill Upgrade)
  const kilnGroup = new THREE.Group();
  kilnGroup.position.set(5.4, 0.84, 3.3);
  kilnGroup.visible = false;
  const brickMat = new THREE.MeshLambertMaterial({ color: 0x9a3412 });
  const hearthMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
  const kilnBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.4), brickMat);
  kilnBody.position.set(0, 1.1, 0);
  kilnBody.castShadow = true;
  const kilnArch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.22), hearthMat);
  kilnArch.position.set(0, 0.55, -1.16);
  const kilnStack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.7, 0.68), cobbleMat);
  kilnStack.position.set(0.6, 2.8, 0.4);
  kilnGroup.add(kilnBody, kilnArch, kilnStack);
  mill.add(kilnGroup);

  // Timber Freight Wagon on West apron (unlocked via Sawmill Upgrade)
  const wagonGroup = new THREE.Group();
  wagonGroup.position.set(-5.8, 0.84, -0.5);
  wagonGroup.visible = false;
  const wagonBed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 2.8), plankMat);
  wagonBed.position.set(0, 0.48, 0);
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.18, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-0.95, 0.95]) {
      const wheel = new THREE.Mesh(wheelGeo, darkIronMat);
      wheel.position.set(wx, 0.42, wz);
      wagonGroup.add(wheel);
    }
  }
  const cargoLog = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 2.3), pillarMat);
  cargoLog.position.set(0, 0.92, 0);
  cargoLog.castShadow = true;
  wagonGroup.add(wagonBed, cargoLog);
  mill.add(wagonGroup);

  // Stacked Lumber Pile on West apron for environmental storytelling
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      const lum = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 2.1), pillarMat);
      lum.position.set(-5.2 + col * 0.48 + row * 0.24, 1.04 + row * 0.38, 1.1);
      lum.castShadow = true;
      mill.add(lum);
    }
  }

  // Sawmill LED Tally Board on West Apron facing North (toward forest)
  const millBoard = new SawmillDisplayBoard();
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.55, 1.85, 0.18), darkIronMat);
  boardFrame.position.set(-3.9, 2.55, -1.65);
  boardFrame.rotation.y = Math.PI * 0.12;
  mill.add(boardFrame);

  for (const px of [-1.25, 1.25]) {
    const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 0.24), pillarMat);
    signPost.position.set(-3.9 + px * Math.cos(Math.PI * 0.12), 1.4, -1.65 - px * Math.sin(Math.PI * 0.12));
    mill.add(signPost);
  }

  const boardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.25, 1.56),
    new THREE.MeshBasicMaterial({ map: millBoard.texture }),
  );
  boardScreen.position.set(
    -3.9 - Math.sin(Math.PI * 0.12) * 0.11,
    2.55,
    -1.65 - Math.cos(Math.PI * 0.12) * 0.11,
  );
  boardScreen.rotation.y = Math.PI + Math.PI * 0.12;
  mill.add(boardScreen);

  const millRingGeo = new THREE.RingGeometry(
    SAWMILL_INTERACT_RADIUS - 0.24,
    SAWMILL_INTERACT_RADIUS,
    48,
  );
  millRingGeo.rotateX(-Math.PI / 2);
  const millRing = new THREE.Mesh(
    millRingGeo,
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  millRing.position.y = 0.08;
  mill.add(millRing);
  scene.add(mill);

  // 2. River Boulders (voxel/faceted cobble hazards along rapids)
  const riverRocks: RiverRock[] = [];
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockCount = 26;
  const rockMesh = new THREE.InstancedMesh(rockGeo, cobbleMat, rockCount);
  rockMesh.frustumCulled = false;
  for (let i = 0; i < rockCount; i++) {
    const rz = -165 + i * 6.4 + ((i % 3) - 1) * 1.4;
    if (Math.abs(rz - SAWMILL_POS.z) < 8) {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const rx = (i % 2 === 0 ? 1 : -1) * (1.2 + ((i * 7) % 10) * 0.18);
    const rad = 0.72 + (i % 3) * 0.2;
    if (Math.abs(rx) < RIVER_HALF_WIDTH - 0.5) {
      riverRocks.push({ x: rx, z: rz, radius: rad });
    }
    dummy.position.set(rx, 0.25, rz);
    dummy.rotation.set(i * 0.6, i * 1.1, 0);
    dummy.scale.set(rad * 1.15, rad * 0.85, rad);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
  scene.add(rockMesh);
  created.push(rockMesh);

  // 3. Distant Mountain Pine Ridges around horizon
  const ridgeCount = 18;
  const ridgeGeo = new THREE.ConeGeometry(28, 42, 6);
  const ridgeMat = new THREE.MeshLambertMaterial({ color: 0x163127 });
  const ridgeMesh = new THREE.InstancedMesh(ridgeGeo, ridgeMat, ridgeCount);
  ridgeMesh.frustumCulled = false;
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2;
    const dist = 250 + (i % 3) * 28;
    const sc = 0.95 + (i % 4) * 0.35;
    dummy.position.set(Math.cos(a) * dist, 17 * sc, Math.sin(a) * dist);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(sc * 1.45, sc, sc * 1.25);
    dummy.updateMatrix();
    ridgeMesh.setMatrixAt(i, dummy.matrix);
  }
  ridgeMesh.instanceMatrix.needsUpdate = true;
  scene.add(ridgeMesh);
  created.push(ridgeMesh);

  // 4. Drifting Volumetric Voxel Cloud Clusters
  const clouds = new THREE.Group();
  created.push(clouds);
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const puffGeo = new THREE.BoxGeometry(1, 1, 1);
  const puffMesh = new THREE.InstancedMesh(puffGeo, cloudMat, 14 * 3);
  puffMesh.frustumCulled = false;
  let pIdx = 0;
  for (let c = 0; c < 14; c++) {
    const cx = -125 + ((c * 47) % 250);
    const cy = 48 + (c % 4) * 4.0;
    const cz = -125 + ((c * 61) % 250);
    for (let p = 0; p < 3; p++) {
      const w = 9 + (p % 2) * 5;
      const d = 6 + ((p + c) % 2) * 4;
      dummy.position.set(cx + (p - 1) * 5.4, cy + (p === 1 ? 1.6 : 0), cz + (p - 1) * 2.1);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, 2.4, d);
      dummy.updateMatrix();
      puffMesh.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  puffMesh.instanceMatrix.needsUpdate = true;
  clouds.add(puffMesh);
  scene.add(clouds);

  const updateYardTier = (sorterLevel: number, kilnLevel: number, wagonLevel: number) => {
    sawBlade2.visible = sorterLevel >= 1;
    sawBlade.position.x = sorterLevel >= 1 ? -0.35 : 0;
    kilnGroup.visible = kilnLevel >= 1;
    wagonGroup.visible = wagonLevel >= 1;
  };

  const restoreTextures = () => {
    plankTex.needsUpdate = true;
    cobbleTex.needsUpdate = true;
    barkTex.needsUpdate = true;
    millBoard.texture.needsUpdate = true;
  };

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    for (const root of created) {
      root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry) geos.add(obj.geometry);
          if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
          else if (obj.material) mats.add(obj.material);
        }
      });
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    plankTex.dispose();
    cobbleTex.dispose();
    barkTex.dispose();
    millBoard.texture.dispose();
  };

  return {
    sawBlade,
    sawBlade2,
    millRing,
    clouds,
    riverRocks,
    millBoard,
    updateYardTier,
    restoreTextures,
    dispose,
  };
}
