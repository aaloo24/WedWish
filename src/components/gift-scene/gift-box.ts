import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTexture, goldMaterial, surface, withShadow, type RandomSource } from "./helpers";

export type BowLoop = { holder: THREE.Group; ribbon: THREE.Mesh; restAngle: number; phase: number };

function block(width: number, height: number, depth: number, material: THREE.Material, y: number, corner: number) {
  const radius = Math.min(corner, width / 2.01, height / 2.01, depth / 2.01);
  const mesh = withShadow(new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 4, radius), material));
  mesh.position.y = y;
  return mesh;
}

function satinMaterial() {
  const stripes = canvasTexture(128, 4, (context) => {
    const gradient = context.createLinearGradient(0, 0, 128, 0);
    const stops: [number, string][] = [
      [0, "#c98a34"],
      [0.18, "#f3c56b"],
      [0.42, "#fff0bd"],
      [0.62, "#eeb756"],
      [0.85, "#d99a3e"],
      [1, "#b97a2a"],
    ];
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 4);
  });
  return new THREE.MeshPhysicalMaterial({ map: stripes, metalness: 0.45, roughness: 0.32, clearcoat: 0.4 });
}

const bowLoopGeometry = (length: number, height: number, width: number) =>
  surface(60, 10, (u, v) => {
    const angle = u * Math.PI * 2;
    const swell = Math.sin(Math.PI * u);
    const across = v - 0.5;
    const taper = width * (0.28 + 0.72 * Math.pow(swell, 0.7));
    const bulge = 0.09 * Math.cos(across * Math.PI) * swell;
    return [
      (length * (1 - Math.cos(angle))) / 2 + bulge * 0.8,
      height * Math.sin(angle) * (0.55 + 0.45 * swell) + height * 0.45 * swell + bulge * (angle < Math.PI ? 1 : -1),
      across * taper + 0.03 * Math.sin(u * 14) * swell,
    ];
  });

const bowTailGeometry = (length: number, drop: number, width: number) =>
  surface(50, 8, (u, v) => {
    const across = v - 0.5;
    const notch = Math.max(0, u - 0.86) / 0.14;
    return [
      length * u - notch * 0.22 * (1 - Math.abs(across) * 2),
      0.1 + 0.16 * Math.sin(u * 4.2) - drop * u * u,
      across * width * (0.4 + 0.6 * Math.min(1, u * 3)) + 0.12 * Math.sin(u * 5),
    ];
  });

function createBow(gold: THREE.Material, random: RandomSource) {
  const bow = new THREE.Group();
  bow.position.y = 1;

  // Length, height, width, turn, lift, twist
  const shapes: [number, number, number, number, number, number][] = [
    [1.62, 0.42, 0.74, 0.12, 0.42, 0.6],
    [1.62, 0.42, 0.74, Math.PI - 0.12, 0.42, -0.6],
    [1.3, 0.38, 0.64, 0.75, 0.8, 0.45],
    [1.3, 0.38, 0.64, Math.PI - 0.75, 0.8, -0.45],
    [1.25, 0.36, 0.6, -0.8, 0.7, -0.3],
    [1.25, 0.36, 0.6, Math.PI + 0.8, 0.7, 0.3],
    [0.8, 0.3, 0.5, 0.25, 1.25, 0.5],
    [0.8, 0.3, 0.5, Math.PI - 0.25, 1.25, -0.5],
  ];
  const loops = shapes.map(([length, height, width, turn, lift, twist]): BowLoop => {
    const holder = new THREE.Group();
    const ribbon = withShadow(new THREE.Mesh(bowLoopGeometry(length, height, width), gold));
    holder.rotation.y = turn;
    ribbon.rotation.set(twist, 0, lift, "ZXY");
    holder.add(ribbon);
    bow.add(holder);
    return { holder, ribbon, restAngle: lift, phase: random() * 6 };
  });

  for (const turn of [-0.72, Math.PI + 0.72]) {
    const tail = withShadow(new THREE.Mesh(bowTailGeometry(1.2, 0.1, 0.42), gold));
    tail.rotation.y = turn;
    bow.add(tail);
  }

  const knot = withShadow(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), gold));
  knot.scale.set(1.05, 0.8, 1.2);
  knot.position.y = 0.13;
  bow.add(knot);
  return { bow, loops };
}

function createTag() {
  const halfWidth = 0.4;
  const height = 1;
  const outline = new THREE.Shape();
  outline.moveTo(-halfWidth + 0.14, 0);
  outline.lineTo(halfWidth - 0.14, 0);
  outline.lineTo(halfWidth, -0.2);
  outline.lineTo(halfWidth, -height + 0.06);
  outline.quadraticCurveTo(halfWidth, -height, halfWidth - 0.06, -height);
  outline.lineTo(-halfWidth + 0.06, -height);
  outline.quadraticCurveTo(-halfWidth, -height, -halfWidth, -height + 0.06);
  outline.lineTo(-halfWidth, -0.2);
  outline.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, -0.13, 0.05, 0, Math.PI * 2);
  outline.holes.push(hole);

  const card = withShadow(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(outline, {
        depth: 0.035,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 2,
      }),
      new THREE.MeshStandardMaterial({ color: "#a3254d", roughness: 0.45 }),
    ),
  );
  card.position.y = -0.42;

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5 }),
  );
  face.position.set(0, -1.02, 0.052);

  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.12, -0.12),
    new THREE.Vector3(0.03, -0.1, 0.03),
    new THREE.Vector3(-0.02, -0.35, 0.03),
    new THREE.Vector3(0, -0.55, 0.04),
  ]);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.012, 8), goldMaterial());

  const tag = new THREE.Group();
  tag.add(card, face, cord);
  tag.position.set(0.12, 0.88, 1.3);
  return { tag, face };
}

export function createGiftBox(random: RandomSource) {
  const paper = new THREE.MeshPhysicalMaterial({
    color: "#fff1e8",
    roughness: 0.42,
    sheen: 0.6,
    sheenColor: new THREE.Color("#ffd3c4"),
    sheenRoughness: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
  });
  const satin = satinMaterial();
  const gold = goldMaterial();

  const body = new THREE.Group();
  body.add(
    block(2.3, 1.75, 2.3, paper, -0.35, 0.05),
    block(0.44, 1.77, 2.33, satin, -0.35, 0.02),
    block(2.33, 1.77, 0.44, satin, -0.35, 0.02),
  );

  const lid = new THREE.Group();
  lid.add(
    block(2.5, 0.52, 2.5, paper, 0.72, 0.06),
    block(0.44, 0.54, 2.53, satin, 0.72, 0.02),
    block(2.53, 0.54, 0.44, satin, 0.72, 0.02),
  );

  const { bow, loops } = createBow(gold, random);
  const { tag, face } = createTag();
  lid.add(bow, tag);

  const box = new THREE.Group();
  box.add(body, lid);
  return { box, lid, bow, loops, tag, face, gold };
}
