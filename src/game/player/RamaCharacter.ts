import * as THREE from 'three';
import type { LoadedCharacterModel } from '../core/AssetLoader';
import type { PlayerLocomotionState, WeaponId } from '../core/types';
import { ProceduralTextures } from '../world/ProceduralTextures';

export interface RamaRigJoints {
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  sashTail: THREE.Mesh;
}

/**
 * Creates smooth organic LatheGeometry limb profiles for sculpted human musculature
 * (Temporary anatomical placeholder awaiting final studio sculpted GLB character mesh)
 */
function createMuscleLimbGeo(
  length: number,
  topR: number,
  midBulgeR: number,
  botR: number,
  radialSegs = 14
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(Math.max(0.01, botR * 0.72), 0),
    new THREE.Vector2(botR, length * 0.08),
    new THREE.Vector2(THREE.MathUtils.lerp(botR, midBulgeR, 0.55), length * 0.34),
    new THREE.Vector2(midBulgeR, length * 0.62),
    new THREE.Vector2(topR, length * 0.88),
    new THREE.Vector2(Math.max(0.01, topR * 0.78), length),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.translate(0, -length, 0);
  geo.computeVertexNormals();
  return geo;
}

export class RamaCharacter {
  public root = new THREE.Group();
  public visualRoot = new THREE.Group();
  private joints!: RamaRigJoints;

  // Multi-Weapon Visual Attachments
  public bowInHandGroup = new THREE.Group();
  public bowOnBackGroup = new THREE.Group();
  public nockedArrowGroup = new THREE.Group();
  private nockedFlameAura!: THREE.Mesh;

  public swordInHandGroup = new THREE.Group();
  public swordScabbardGroup = new THREE.Group();
  public shieldOnArmGroup = new THREE.Group();
  public spearInHandGroup = new THREE.Group();
  public spearOnBackGroup = new THREE.Group();

  private bowStringTop!: THREE.Mesh;
  private bowStringBottom!: THREE.Mesh;
  private quiverArrows: THREE.Mesh[] = [];

  private textures = new ProceduralTextures();
  private customGlbRoot: THREE.Group | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private glbActions = new Map<string, THREE.AnimationAction>();
  public isCustomGlb = false;

  private walkPhase = 0;
  private shootRecoil = 0;
  private meleeSlashTimer = 0;
  private spearThrustTimer = 0;
  private hurtFlash = 0;
  private skinMat!: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene) {
    this.root.add(this.visualRoot);
    this.buildProceduralPlaceholder();
    scene.add(this.root);
  }

  private buildProceduralPlaceholder(): void {
    const skinTex = this.textures.createSkinTexture(256, '#6288b5');
    this.skinMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      roughness: 0.52,
      metalness: 0.04,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x16171c,
      roughness: 0.68,
      metalness: 0.09,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe0aa3e,
      roughness: 0.22,
      metalness: 0.88,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd9e0e8,
      roughness: 0.2,
      metalness: 0.92,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x7b5228,
      roughness: 0.36,
      metalness: 0.72,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0x8f2321,
      roughness: 0.72,
      metalness: 0.05,
    });
    const dhotiTex = this.textures.createSilkTexture(256, '#d99c2c', '#912520');
    const dhotiMat = new THREE.MeshStandardMaterial({
      map: dhotiTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x4b2f1b,
      roughness: 0.76,
      metalness: 0.08,
    });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.28 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.22 });

    // Grounded Hips pivot (0.95m above feet)
    const hips = new THREE.Group();
    hips.position.y = 0.95;
    this.visualRoot.add(hips);

    // Draped Dhoti Pelvis & Layered Pleats
    const pelvisGeo = createMuscleLimbGeo(0.27, 0.175, 0.195, 0.205, 16);
    pelvisGeo.translate(0, 0.14, 0);
    const pelvis = new THREE.Mesh(pelvisGeo, dhotiMat);
    pelvis.scale.set(1.12, 1, 0.84);
    pelvis.castShadow = true;
    hips.add(pelvis);

    const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.025, 10, 24), goldMat);
    waistBelt.rotation.x = Math.PI / 2;
    waistBelt.scale.set(1.08, 0.84, 1);
    waistBelt.position.y = 0.095;
    hips.add(waistBelt);

    const beltBuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 1), goldMat);
    beltBuckle.position.set(0, 0.095, 0.168);
    beltBuckle.scale.set(1.15, 1.25, 0.5);
    hips.add(beltBuckle);

    // Layered Front & Side Dhoti Silk Folds
    for (let p = -1; p <= 1; p++) {
      const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.48, 0.032), dhotiMat);
      pleat.position.set(p * 0.048, -0.22, 0.148 - Math.abs(p) * 0.015);
      pleat.rotation.z = p * -0.05;
      pleat.castShadow = true;
      hips.add(pleat);
    }

    const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.5, 0.026), crimsonMat);
    sashTail.position.set(-0.14, -0.22, 0.05);
    sashTail.rotation.z = 0.12;
    sashTail.castShadow = true;
    hips.add(sashTail);

    // Hip Scabbard (shown when Khanda Sword is holstered)
    this.swordScabbardGroup.position.set(-0.21, -0.04, -0.02);
    this.swordScabbardGroup.rotation.set(0.35, 0, 0.18);
    const scabbardBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.66, 0.024), leatherMat);
    scabbardBody.position.y = -0.24;
    const scabbardTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 6), goldMat);
    scabbardTip.rotation.x = Math.PI;
    scabbardTip.position.y = -0.61;
    const scabbardHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), goldMat);
    scabbardHilt.position.y = 0.14;
    this.swordScabbardGroup.add(scabbardBody, scabbardTip, scabbardHilt);
    hips.add(this.swordScabbardGroup);

    // Anatomical Spine & Chest
    const spine = new THREE.Group();
    spine.position.y = 0.11;
    hips.add(spine);

    const abdomenGeo = createMuscleLimbGeo(0.24, 0.175, 0.16, 0.155, 16);
    abdomenGeo.translate(0, 0.24, 0);
    const abdomen = new THREE.Mesh(abdomenGeo, this.skinMat);
    abdomen.scale.set(1.1, 1, 0.78);
    abdomen.castShadow = true;
    spine.add(abdomen);

    const chest = new THREE.Group();
    chest.position.y = 0.21;
    spine.add(chest);

    const torsoGeo = createMuscleLimbGeo(0.3, 0.215, 0.225, 0.172, 18);
    torsoGeo.translate(0, 0.29, 0);
    const ribcage = new THREE.Mesh(torsoGeo, this.skinMat);
    ribcage.scale.set(1.16, 1, 0.78);
    ribcage.castShadow = true;
    chest.add(ribcage);

    // Pectoral Muscle Sculpting
    [-1, 1].forEach((side) => {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), this.skinMat);
      pec.scale.set(1.15, 0.85, 0.52);
      pec.position.set(side * 0.088, 0.185, 0.135);
      chest.add(pec);
    });

    // Draped Angavastram Crimson Silk Sash & Golden Torc Collar
    const angavastram = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 10, 24), crimsonMat);
    angavastram.position.set(0.01, 0.13, 0.01);
    angavastram.rotation.set(0.45, 0.25, -0.68);
    angavastram.scale.set(1.1, 0.92, 1.0);
    chest.add(angavastram);

    const chestArmorCollar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.025, 10, 24), goldMat);
    chestArmorCollar.position.set(0, 0.255, 0.01);
    chestArmorCollar.rotation.x = Math.PI / 2 + 0.18;
    chest.add(chestArmorCollar);

    const chestMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.022, 10), goldMat);
    chestMedallion.rotation.x = Math.PI / 2;
    chestMedallion.position.set(0, 0.175, 0.178);
    chest.add(chestMedallion);

    // Sacred Janeu (Yajnopavita) Cord
    const janeu = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.006, 6, 28), new THREE.MeshStandardMaterial({ color: 0xf4ebd0, roughness: 0.5 }));
    janeu.position.set(0, 0.14, 0.005);
    janeu.rotation.set(0.4, -0.2, 0.72);
    janeu.scale.set(1.06, 0.96, 0.85);
    chest.add(janeu);

    // Back Quiver with Individual Arrows
    const quiverGroup = new THREE.Group();
    quiverGroup.position.set(-0.11, 0.14, -0.178);
    quiverGroup.rotation.set(-0.12, 0, -0.34);
    const quiverTube = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.042, 0.48, 12), leatherMat);
    quiverTube.castShadow = true;
    const quiverRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 6, 14), goldMat);
    quiverRim.rotation.x = Math.PI / 2;
    quiverRim.position.y = 0.24;
    quiverGroup.add(quiverTube, quiverRim);

    const arrowMat = new THREE.MeshStandardMaterial({ color: 0x9c7244, roughness: 0.7 });
    const fletchMat = new THREE.MeshStandardMaterial({ color: 0xede2c9, roughness: 0.65 });
    for (let i = 0; i < 6; i++) {
      const aMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.26, 6), arrowMat);
      aMesh.position.set((i - 2.5) * 0.014, 0.31, ((i % 2) - 0.5) * 0.018);
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.05, 4), fletchMat);
      fletch.position.y = 0.12;
      aMesh.add(fletch);
      quiverGroup.add(aMesh);
      this.quiverArrows.push(aMesh);
    }
    chest.add(quiverGroup);

    // Holstered Bow on Back
    this.buildBowMesh(this.bowOnBackGroup, goldMat, 0.92);
    this.bowOnBackGroup.position.set(0.05, 0.12, -0.18);
    this.bowOnBackGroup.rotation.set(0, Math.PI, 0.42);
    chest.add(this.bowOnBackGroup);

    // Holstered Shakti Spear on Back
    this.buildSpearMesh(this.spearOnBackGroup, goldMat, steelMat, 0.85);
    this.spearOnBackGroup.position.set(-0.04, 0.12, -0.195);
    this.spearOnBackGroup.rotation.set(0, 0, -0.45);
    chest.add(this.spearOnBackGroup);

    // Neck & Sculpted Realistic Head
    const neck = new THREE.Group();
    neck.position.y = 0.29;
    chest.add(neck);

    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.115, 14), this.skinMat);
    neckMesh.position.y = 0.048;
    neck.add(neckMesh);

    const head = new THREE.Group();
    head.position.y = 0.1;
    neck.add(head);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.112, 22, 18), this.skinMat);
    cranium.scale.set(0.88, 1.08, 0.98);
    cranium.position.y = 0.095;
    cranium.castShadow = true;
    head.add(cranium);

    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.058, 0.098, 14), this.skinMat);
    jaw.scale.set(0.88, 1, 0.92);
    jaw.position.set(0, 0.036, 0.012);
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), this.skinMat);
    chin.scale.set(1, 0.78, 0.92);
    chin.position.set(0, 0.008, 0.045);
    const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.052, 8), this.skinMat);
    noseBridge.rotation.x = 0.32;
    noseBridge.position.set(0, 0.088, 0.106);
    head.add(jaw, chin, noseBridge);

    [-1, 1].forEach((side) => {
      const cheekbone = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), this.skinMat);
      cheekbone.scale.set(1.1, 0.75, 0.8);
      cheekbone.position.set(side * 0.048, 0.078, 0.08);
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), eyeWhiteMat);
      sclera.scale.set(1.22, 0.72, 0.6);
      sclera.position.set(side * 0.036, 0.105, 0.093);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), irisMat);
      iris.position.set(side * 0.036, 0.105, 0.099);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.01), hairMat);
      brow.position.set(side * 0.036, 0.124, 0.097);
      brow.rotation.z = side * -0.08;
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), this.skinMat);
      ear.scale.set(0.45, 1.15, 0.7);
      ear.position.set(side * 0.098, 0.085, -0.005);
      const earring = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0045, 6, 14), goldMat);
      earring.position.set(side * 0.103, 0.054, -0.004);
      earring.rotation.y = Math.PI / 2;
      head.add(cheekbone, sclera, iris, brow, ear, earring);
    });

    const tilak = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 0.034, 0.006),
      new THREE.MeshStandardMaterial({ color: 0xf4e8c9, emissive: 0x3b2c10, roughness: 0.35 })
    );
    tilak.position.set(0, 0.136, 0.102);
    head.add(tilak);

    // Traditional Hair + Jatamukuta + Golden Mukut
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.116, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairCap.scale.set(0.9, 1.06, 1.01);
    hairCap.position.set(0, 0.102, -0.006);
    hairCap.rotation.x = -0.18;
    const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), hairMat);
    hairBun.scale.set(0.92, 1.15, 0.92);
    hairBun.position.set(0, 0.225, -0.028);
    const mukutBand = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.016, 8, 22), goldMat);
    mukutBand.rotation.x = Math.PI / 2 - 0.12;
    mukutBand.position.set(0, 0.165, 0.005);
    const mukutCrest = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.098, 8), goldMat);
    mukutCrest.position.set(0, 0.242, 0.045);
    mukutCrest.rotation.x = 0.22;
    head.add(hairCap, hairBun, mukutBand, mukutCrest);

    // Sculpted Anatomical Arms
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.258, 0.238, 0);
      chest.add(shoulder);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.069, 14, 12), this.skinMat);
      deltoid.scale.set(1.05, 1.1, 0.96);
      deltoid.castShadow = true;

      const upperArmGeo = createMuscleLimbGeo(0.28, 0.058, 0.059, 0.045, 14);
      const upperArm = new THREE.Mesh(upperArmGeo, this.skinMat);
      upperArm.castShadow = true;

      const armlet = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 6, 16), goldMat);
      armlet.rotation.x = Math.PI / 2;
      armlet.position.y = -0.11;
      shoulder.add(deltoid, upperArm, armlet);

      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      shoulder.add(elbow);

      const forearmGeo = createMuscleLimbGeo(0.26, 0.047, 0.049, 0.033, 12);
      const forearm = new THREE.Mesh(forearmGeo, this.skinMat);
      forearm.castShadow = true;
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.037, 0.085, 12), goldMat);
      bracer.position.y = -0.205;
      elbow.add(forearm, bracer);

      const hand = new THREE.Group();
      hand.position.y = -0.265;
      elbow.add(hand);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.08, 0.038), this.skinMat);
      palm.position.y = -0.035;
      hand.add(palm);

      return { shoulder, elbow, hand };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // 1. Bow in Left Hand
    this.buildBowMesh(this.bowInHandGroup, goldMat, 1.0);
    this.bowInHandGroup.position.set(0, -0.04, 0.02);
    leftArm.hand.add(this.bowInHandGroup);

    // Nocked Arrow (supports standard arrow + blazing Agneyastra glow)
    const nockedShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: 0xa67c46, roughness: 0.65 })
    );
    nockedShaft.rotation.x = Math.PI / 2;
    const nockedTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.075, 4),
      new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.85, roughness: 0.25 })
    );
    nockedTip.rotation.x = Math.PI / 2;
    nockedTip.position.z = 0.45;
    this.nockedFlameAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff8a1a, transparent: true, opacity: 0.65 })
    );
    this.nockedFlameAura.position.z = 0.44;
    this.nockedFlameAura.visible = false;
    this.nockedArrowGroup.add(nockedShaft, nockedTip, this.nockedFlameAura);
    this.nockedArrowGroup.position.set(0.02, -0.03, 0.35);
    this.nockedArrowGroup.visible = false;
    leftArm.hand.add(this.nockedArrowGroup);

    // 2. Royal Khanda Sword in Right Hand
    this.buildSwordMesh(this.swordInHandGroup, goldMat, steelMat);
    this.swordInHandGroup.position.set(0, -0.04, 0.05);
    this.swordInHandGroup.rotation.x = Math.PI / 2 - 0.1;
    rightArm.hand.add(this.swordInHandGroup);

    // 3. Round Bronze & Gold Shield strapped on Left Forearm
    this.buildShieldMesh(this.shieldOnArmGroup, goldMat, bronzeMat);
    this.shieldOnArmGroup.position.set(-0.075, -0.17, 0.02);
    this.shieldOnArmGroup.rotation.y = -Math.PI / 2;
    leftArm.elbow.add(this.shieldOnArmGroup);

    // 4. Shakti Spear in Right Hand
    this.buildSpearMesh(this.spearInHandGroup, goldMat, steelMat, 1.0);
    this.spearInHandGroup.position.set(0, -0.04, 0.03);
    this.spearInHandGroup.rotation.x = Math.PI / 2;
    rightArm.hand.add(this.spearInHandGroup);

    // Sculpted Anatomical Legs
    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.112, -0.06, 0);
      hips.add(hip);

      const thighGeo = createMuscleLimbGeo(0.43, 0.098, 0.095, 0.068, 14);
      const thigh = new THREE.Mesh(thighGeo, dhotiMat);
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.43;
      hip.add(knee);

      const calfGeo = createMuscleLimbGeo(0.41, 0.064, 0.072, 0.042, 12);
      const calf = new THREE.Mesh(calfGeo, this.skinMat);
      calf.castShadow = true;

      const anklet = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 6, 14), goldMat);
      anklet.rotation.x = Math.PI / 2;
      anklet.position.y = -0.37;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.21), this.skinMat);
      foot.position.set(0, -0.42, 0.05);
      foot.castShadow = true;
      const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.22), leatherMat);
      sandal.position.set(0, -0.445, 0.05);
      knee.add(calf, anklet, foot, sandal);

      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    this.joints = {
      hips,
      spine,
      chest,
      neck,
      head,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      leftHand: leftArm.hand,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      rightHand: rightArm.hand,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      sashTail,
    };
  }

  private buildBowMesh(targetGroup: THREE.Group, goldMat: THREE.Material, scale: number): void {
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x5d3519,
      roughness: 0.42,
      metalness: 0.24,
    });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.78 * scale, -0.14 * scale),
      new THREE.Vector3(0, -0.42 * scale, 0.08 * scale),
      new THREE.Vector3(0, 0, 0.16 * scale),
      new THREE.Vector3(0, 0.42 * scale, 0.08 * scale),
      new THREE.Vector3(0, 0.78 * scale, -0.14 * scale),
    ]);
    const stave = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.024 * scale, 8, false), woodMat);
    stave.castShadow = true;

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.22 * scale, 10), goldMat);
    grip.position.set(0, 0, 0.16 * scale);

    const tipTop = new THREE.Mesh(new THREE.ConeGeometry(0.022 * scale, 0.09 * scale, 6), goldMat);
    tipTop.position.set(0, 0.8 * scale, -0.15 * scale);
    tipTop.rotation.x = -0.3;

    const tipBot = new THREE.Mesh(new THREE.ConeGeometry(0.022 * scale, 0.09 * scale, 6), goldMat);
    tipBot.position.set(0, -0.8 * scale, -0.15 * scale);
    tipBot.rotation.x = Math.PI + 0.3;

    targetGroup.add(stave, grip, tipTop, tipBot);

    if (targetGroup === this.bowInHandGroup) {
      const strMat = new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.4 });
      this.bowStringTop = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.78, 5), strMat);
      this.bowStringBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.78, 5), strMat);
      this.bowStringTop.position.set(0, 0.39, -0.14);
      this.bowStringBottom.position.set(0, -0.39, -0.14);
      targetGroup.add(this.bowStringTop, this.bowStringBottom);
    }
  }

  private buildSwordMesh(targetGroup: THREE.Group, goldMat: THREE.Material, steelMat: THREE.Material): void {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.18, 8), goldMat);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), goldMat);
    pommel.position.y = -0.11;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.032), goldMat);
    guard.position.y = 0.09;
    // Traditional widening Indian Khanda blade
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.021, 0.68, 4), steelMat);
    blade.scale.set(1, 1, 0.25);
    blade.position.y = 0.44;
    blade.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 4), steelMat);
    tip.scale.set(1, 1, 0.25);
    tip.position.y = 0.83;
    targetGroup.add(grip, pommel, guard, blade, tip);
  }

  private buildShieldMesh(targetGroup: THREE.Group, goldMat: THREE.Material, bronzeMat: THREE.Material): void {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.032, 18), bronzeMat);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.015, 8, 22), goldMat);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), goldMat);
    boss.rotation.x = Math.PI / 2;
    boss.position.z = 0.015;
    targetGroup.add(disc, rim, boss);
  }

  private buildSpearMesh(
    targetGroup: THREE.Group,
    goldMat: THREE.Material,
    steelMat: THREE.Material,
    scale: number
  ): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d3519, roughness: 0.48 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017 * scale, 0.015 * scale, 1.72 * scale, 8), woodMat);
    shaft.position.y = 0.24 * scale;
    shaft.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.024 * scale, 0.022 * scale, 0.1 * scale, 8), goldMat);
    collar.position.y = 1.08 * scale;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.042 * scale, 0.28 * scale, 6), steelMat);
    blade.position.y = 1.27 * scale;
    blade.castShadow = true;
    targetGroup.add(shaft, collar, blade);
  }

  replaceWithGlbModel(loaded: LoadedCharacterModel): void {
    if (this.customGlbRoot) {
      this.visualRoot.remove(this.customGlbRoot);
    }
    this.customGlbRoot = loaded.scene;
    this.visualRoot.children.forEach((child) => {
      if (child !== this.customGlbRoot) {
        child.visible = false;
      }
    });
    this.visualRoot.add(this.customGlbRoot);
    this.isCustomGlb = true;

    if (loaded.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(this.customGlbRoot);
      for (const clip of loaded.animations) {
        this.glbActions.set(clip.name.toLowerCase(), this.mixer.clipAction(clip));
      }
      const first = loaded.animations[0];
      this.mixer.clipAction(first).play();
    }
  }

  triggerShootRecoil(): void {
    this.shootRecoil = 1.0;
  }

  triggerMeleeSlash(): void {
    this.meleeSlashTimer = 0.36;
  }

  triggerSpearThrust(): void {
    this.spearThrustTimer = 0.34;
  }

  triggerHurt(): void {
    this.hurtFlash = 0.32;
  }

  update(
    dt: number,
    elapsed: number,
    state: PlayerLocomotionState,
    horizSpeed: number,
    equippedWeapon: WeaponId,
    spearUnlocked: boolean,
    isAiming: boolean,
    isBlocking: boolean,
    drawCharge: number,
    arrowsRemaining: number,
    aimPitch: number
  ): void {
    if (this.hurtFlash > 0) {
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      this.skinMat.emissive.setHex(0x8a1c1c);
      this.skinMat.emissiveIntensity = this.hurtFlash * 2.2;
    } else {
      this.skinMat.emissiveIntensity = 0;
    }

    if (this.mixer) {
      this.mixer.update(dt);
      return;
    }

    const isBowActive = equippedWeapon === 'kodanda_bow' || equippedWeapon === 'agneyastra_bow';
    const isSwordActive = equippedWeapon === 'khanda_sword';
    const isSpearActive = equippedWeapon === 'shakti_spear';

    // Visible Weapon Attachment Synchronization (Always visible in-hand or holstered!)
    this.bowInHandGroup.visible = isBowActive;
    this.bowOnBackGroup.visible = !isBowActive;
    this.swordInHandGroup.visible = isSwordActive;
    this.swordScabbardGroup.visible = !isSwordActive;
    this.shieldOnArmGroup.visible = isSwordActive;
    this.spearInHandGroup.visible = isSpearActive;
    this.spearOnBackGroup.visible = spearUnlocked && !isSpearActive;
    this.nockedFlameAura.visible = equippedWeapon === 'agneyastra_bow';

    const visibleArrows = Math.ceil((arrowsRemaining / 28) * this.quiverArrows.length);
    this.quiverArrows.forEach((mesh, idx) => {
      mesh.visible = idx < visibleArrows;
    });

    if (this.shootRecoil > 0) this.shootRecoil = Math.max(0, this.shootRecoil - dt * 5.2);
    if (this.meleeSlashTimer > 0) this.meleeSlashTimer = Math.max(0, this.meleeSlashTimer - dt);
    if (this.spearThrustTimer > 0) this.spearThrustTimer = Math.max(0, this.spearThrustTimer - dt);

    const isMoving = horizSpeed > 0.35;
    const strideRate = state === 'sprint' ? 12.5 : state === 'run' ? 9.2 : 5.6;
    if (isMoving && state !== 'jump' && state !== 'fall') {
      this.walkPhase += dt * strideRate;
    } else {
      this.walkPhase += dt * 1.4;
    }

    const j = this.joints;
    const damp = (cur: number, target: number, lambda = 12) => THREE.MathUtils.damp(cur, target, lambda, dt);

    // Legs & Hips locomotion
    let hipBob = Math.sin(elapsed * 2.0) * 0.012;
    let torsoLean = 0.04;

    if (state === 'jump' || state === 'fall') {
      j.leftHip.rotation.x = damp(j.leftHip.rotation.x, -0.42, 10);
      j.leftKnee.rotation.x = damp(j.leftKnee.rotation.x, 0.72, 10);
      j.rightHip.rotation.x = damp(j.rightHip.rotation.x, 0.24, 10);
      j.rightKnee.rotation.x = damp(j.rightKnee.rotation.x, 0.35, 10);
      torsoLean = 0.14;
    } else if (isMoving) {
      const legAmp = state === 'sprint' ? 0.78 : state === 'run' ? 0.56 : 0.34;
      const kneeAmp = state === 'sprint' ? 0.88 : 0.55;
      hipBob = Math.abs(Math.sin(this.walkPhase)) * (state === 'sprint' ? 0.055 : 0.032);
      torsoLean = state === 'sprint' ? 0.22 : state === 'run' ? 0.11 : 0.05;

      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);
      j.leftHip.rotation.x = damp(j.leftHip.rotation.x, s * legAmp, 14);
      j.rightHip.rotation.x = damp(j.rightHip.rotation.x, -s * legAmp, 14);
      j.leftKnee.rotation.x = damp(j.leftKnee.rotation.x, Math.max(0, -c) * kneeAmp + 0.08, 14);
      j.rightKnee.rotation.x = damp(j.rightKnee.rotation.x, Math.max(0, c) * kneeAmp + 0.08, 14);
    } else {
      j.leftHip.rotation.x = damp(j.leftHip.rotation.x, 0, 10);
      j.rightHip.rotation.x = damp(j.rightHip.rotation.x, 0, 10);
      j.leftKnee.rotation.x = damp(j.leftKnee.rotation.x, 0.04, 10);
      j.rightKnee.rotation.x = damp(j.rightKnee.rotation.x, 0.04, 10);
    }

    j.hips.position.y = damp(j.hips.position.y, 0.95 + hipBob, 14);
    j.sashTail.rotation.x = damp(j.sashTail.rotation.x, (isMoving ? 0.32 : 0.08) + Math.sin(elapsed * 3.1) * 0.07, 8);

    // Upper body & Active Weapon Combat Poses
    if (isBowActive && (isAiming || drawCharge > 0.02)) {
      const pull = Math.min(1, drawCharge);
      j.spine.rotation.y = damp(j.spine.rotation.y, -0.58, 14);
      j.chest.rotation.x = damp(j.chest.rotation.x, aimPitch * 0.5, 14);
      j.head.rotation.y = damp(j.head.rotation.y, 0.52, 14);
      j.head.rotation.x = damp(j.head.rotation.x, aimPitch * 0.45, 14);

      j.leftShoulder.rotation.x = damp(j.leftShoulder.rotation.x, -1.48 + aimPitch * 0.5, 16);
      j.leftShoulder.rotation.y = damp(j.leftShoulder.rotation.y, 0.58, 16);
      j.leftShoulder.rotation.z = damp(j.leftShoulder.rotation.z, -0.05, 16);
      j.leftElbow.rotation.x = damp(j.leftElbow.rotation.x, -0.14, 16);
      j.leftHand.rotation.z = damp(j.leftHand.rotation.z, 0.12, 16);

      j.rightShoulder.rotation.x = damp(j.rightShoulder.rotation.x, -1.42 + aimPitch * 0.4, 16);
      j.rightShoulder.rotation.y = damp(j.rightShoulder.rotation.y, -0.25 - pull * 0.42 + this.shootRecoil * 0.35, 16);
      j.rightShoulder.rotation.z = damp(j.rightShoulder.rotation.z, 0.35, 16);
      j.rightElbow.rotation.x = damp(j.rightElbow.rotation.x, -1.35 - pull * 0.45, 16);

      this.nockedArrowGroup.visible = arrowsRemaining > 0 && (isAiming || pull > 0.04);
      const stringPullZ = -0.14 - pull * 0.36;
      this.nockedArrowGroup.position.z = 0.25 - pull * 0.36;
      const halfSpan = Math.hypot(0.78, pull * 0.36);
      const angle = Math.atan2(pull * 0.36, 0.78);
      this.bowStringTop.position.set(0, 0.39, (-0.14 + stringPullZ) * 0.5);
      this.bowStringTop.rotation.x = -angle;
      this.bowStringTop.scale.y = halfSpan / 0.78;
      this.bowStringBottom.position.set(0, -0.39, (-0.14 + stringPullZ) * 0.5);
      this.bowStringBottom.rotation.x = angle;
      this.bowStringBottom.scale.y = halfSpan / 0.78;
    } else if (isSwordActive && (this.meleeSlashTimer > 0 || isBlocking)) {
      this.nockedArrowGroup.visible = false;
      if (this.meleeSlashTimer > 0) {
        const swingProgress = 1 - this.meleeSlashTimer / 0.36;
        const sweep = THREE.MathUtils.lerp(-1.2, 1.1, swingProgress);
        j.spine.rotation.y = damp(j.spine.rotation.y, -sweep * 0.45, 20);
        j.rightShoulder.rotation.x = damp(j.rightShoulder.rotation.x, -1.35, 22);
        j.rightShoulder.rotation.y = damp(j.rightShoulder.rotation.y, sweep, 22);
        j.rightElbow.rotation.x = damp(j.rightElbow.rotation.x, -0.35, 20);
      } else {
        // Shield Guard stance
        j.spine.rotation.y = damp(j.spine.rotation.y, -0.25, 14);
        j.leftShoulder.rotation.x = damp(j.leftShoulder.rotation.x, -1.25, 16);
        j.leftShoulder.rotation.y = damp(j.leftShoulder.rotation.y, 0.65, 16);
        j.leftElbow.rotation.x = damp(j.leftElbow.rotation.x, -0.85, 16);
        j.rightShoulder.rotation.x = damp(j.rightShoulder.rotation.x, -0.55, 14);
        j.rightElbow.rotation.x = damp(j.rightElbow.rotation.x, -0.65, 14);
      }
    } else if (isSpearActive && (this.spearThrustTimer > 0 || isAiming)) {
      this.nockedArrowGroup.visible = false;
      const thrust = this.spearThrustTimer > 0 ? Math.sin((this.spearThrustTimer / 0.34) * Math.PI) : 0;
      j.spine.rotation.y = damp(j.spine.rotation.y, -0.35, 14);
      j.rightShoulder.rotation.x = damp(j.rightShoulder.rotation.x, -1.6 - thrust * 0.45 + aimPitch * 0.4, 18);
      j.rightShoulder.rotation.y = damp(j.rightShoulder.rotation.y, -0.15, 16);
      j.rightElbow.rotation.x = damp(j.rightElbow.rotation.x, -0.55 + thrust * 0.4, 18);
      j.leftShoulder.rotation.x = damp(j.leftShoulder.rotation.x, -0.75, 14);
    } else {
      // Relaxed / Locomotion Upper Body
      this.nockedArrowGroup.visible = false;
      this.bowStringTop.position.set(0, 0.39, -0.14);
      this.bowStringTop.rotation.x = 0;
      this.bowStringTop.scale.y = 1;
      this.bowStringBottom.position.set(0, -0.39, -0.14);
      this.bowStringBottom.rotation.x = 0;
      this.bowStringBottom.scale.y = 1;

      const armSwing = isMoving ? Math.sin(this.walkPhase) * (state === 'sprint' ? 0.65 : 0.42) : 0;
      j.spine.rotation.y = damp(j.spine.rotation.y, isMoving ? Math.sin(this.walkPhase) * 0.06 : 0, 10);
      j.chest.rotation.x = damp(j.chest.rotation.x, torsoLean, 10);
      j.head.rotation.y = damp(j.head.rotation.y, 0, 10);
      j.head.rotation.x = damp(j.head.rotation.x, -torsoLean * 0.4, 10);

      j.leftShoulder.rotation.x = damp(j.leftShoulder.rotation.x, isBowActive ? -0.18 - armSwing * 0.4 : -armSwing, 12);
      j.leftShoulder.rotation.y = damp(j.leftShoulder.rotation.y, 0, 12);
      j.leftShoulder.rotation.z = damp(j.leftShoulder.rotation.z, -0.1, 12);
      j.leftElbow.rotation.x = damp(j.leftElbow.rotation.x, isBowActive ? -0.38 : -0.25, 12);
      j.leftHand.rotation.z = damp(j.leftHand.rotation.z, 0, 12);

      j.rightShoulder.rotation.x = damp(j.rightShoulder.rotation.x, isSwordActive || isSpearActive ? -0.22 + armSwing * 0.45 : armSwing, 12);
      j.rightShoulder.rotation.y = damp(j.rightShoulder.rotation.y, 0, 12);
      j.rightShoulder.rotation.z = damp(j.rightShoulder.rotation.z, 0.1, 12);
      j.rightElbow.rotation.x = damp(j.rightElbow.rotation.x, isSwordActive ? -0.48 : -0.25 - Math.max(0, armSwing) * 0.3, 12);
    }
  }

  dispose(): void {
    this.textures.dispose();
    this.visualRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material.dispose();
        }
      }
    });
  }
}
