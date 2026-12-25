import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { blend, goldMaterial, surface, withShadow, type RandomSource } from "./helpers";

const petalMaterial = () =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
    side: THREE.DoubleSide,
    envMapIntensity: 0.55,
  });

function roseGeometry(inner: string, outer: string, random: RandomSource, petals = 30) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < petals; i++) {
    const age = i / (petals - 1); // 0 is the closed centre, 1 is the outermost petal
    const radius = 0.03 + 0.27 * age;
    const height = 0.4 - 0.07 * age;
    const span = i < 5 ? 1.5 : 1 - 0.25 * age;
    const turn = i * 2.4 + random() * 0.3;
    const open = 0.015 + 0.14 * age ** 3;
    const wave = random() * 6;
    const tint = 0.9 + 0.16 * random();
    const lean = 0.03 * random();
    parts.push(
      surface(
        12,
        10,
        (u, v) => {
          const side = u * 2 - 1;
          const angle = turn + side * span * (0.5 + 0.5 * Math.sin(Math.PI * (0.1 + 0.55 * v)));
          const lip = Math.max(0, v - 0.65) / 0.35;
          const distance =
            radius * (0.45 + 0.55 * Math.sqrt(v)) +
            open * v * v +
            (0.03 + 0.06 * age) * lip * lip +
            lean +
            0.014 * Math.sin(side * 4 + wave) * v * age;
          const y =
            height * v * (1 - 0.3 * side * side * v) - (0.02 + 0.045 * age) * lip * lip - 0.1 * age * age;
          return [Math.sin(angle) * distance, y, Math.cos(angle) * distance];
        },
        (_, v) =>
          blend(inner, outer, Math.min(1, 0.15 + age * 0.45 + v * v * 0.5)).multiplyScalar(
            (0.42 + 0.58 * Math.pow(v, 0.8)) * tint,
          ),
      ),
    );
  }
  return mergeGeometries(parts);
}

function blossomGeometry(inner: string, outer: string) {
  const petals = Array.from({ length: 5 }, (_, i) =>
    surface(
      8,
      6,
      (u, v) => {
        const side = u * 2 - 1;
        const width = 0.62 * Math.sin(Math.PI * (0.1 + 0.72 * v));
        const angle = i * Math.PI * 0.4 + side * width * 0.75;
        const distance = 0.02 + 0.24 * v * (1 - 0.12 * side * side);
        return [
          Math.sin(angle) * distance,
          0.07 * v * v + 0.03 * side * side * v + 0.01,
          Math.cos(angle) * distance,
        ];
      },
      (_, v) => blend(inner, outer, Math.min(1, v * 2)),
    ).toNonIndexed(),
  );

  const centre = new THREE.SphereGeometry(0.045, 10, 8).toNonIndexed();
  const yellow = new THREE.Color("#e39a2d");
  const colors = Array.from({ length: centre.attributes.position.count }, () => [yellow.r, yellow.g, yellow.b]).flat();
  centre.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  centre.deleteAttribute("uv");
  centre.translate(0, 0.04, 0);
  return mergeGeometries([...petals, centre]);
}

const leafGeometry = (length = 0.6, width = 0.17, base = "#3f5f3c", tip = "#8aa468") =>
  surface(
    6,
    12,
    (u, v) => {
      const side = u * 2 - 1;
      const half = width * Math.sin(Math.PI * Math.pow(v, 0.8));
      return [side * half, 0.18 * Math.sin(v * 2.2) * length + 0.05 * side * side, v * length];
    },
    (u, v) => blend(base, tip, v * 0.8 + Math.abs(u - 0.5) * 0.3),
  );

type Placement = [
  kind: "rose" | "blossom" | "leaf",
  variant: number,
  x: number,
  y: number,
  z: number,
  scale: number,
  tilt: number,
  turn: number,
];

const PLACEMENTS: Placement[] = [
  // Left side
  ["leaf", 0, -1.75, 0.1, 1.1, 1.5, -0.35, -1.1],
  ["leaf", 1, -1.45, 0.05, 1.6, 1.5, -0.2, -0.4],
  ["leaf", 0, -2.2, 0.1, 0.6, 1.4, -0.5, -1.9],
  ["leaf", 1, -1.9, 0.25, 0.4, 1.6, -1, -1.5],
  ["leaf", 0, -1, 0, 1.8, 1.2, -0.15, 0.4],
  ["rose", 0, -1.75, 0.3, 0.9, 1.75, 0.75, -0.25],
  ["rose", 1, -2.4, 0.2, 0.65, 1.35, 0.7, -0.75],
  ["rose", 2, -1.2, 0.16, 1.6, 1.3, 0.95, 0.1],
  ["rose", 2, -2.05, 0.75, 0.3, 1.15, 0.6, -0.6],
  ["rose", 1, -0.62, 0.1, 1.95, 0.95, 1, 0.2],
  ["rose", 0, -1.85, 0.12, 1.75, 1.05, 1, -0.3],
  ["blossom", 0, -2.35, 0.2, 1.35, 1.2, 1, -0.4],
  ["blossom", 1, -1.3, 0.6, 1.25, 1, 0.9, 0.1],
  ["blossom", 2, -2.85, 0.2, 0.9, 1.1, 0.9, -0.8],
  ["blossom", 2, -0.95, 0.12, 2.25, 1, 1.1, 0],
  // Right side
  ["leaf", 0, 1.95, 0.1, 0.9, 1.5, -0.35, 1.1],
  ["leaf", 1, 1.7, 0.05, 1.4, 1.4, -0.2, 0.5],
  ["leaf", 0, 2.4, 0.1, 0.3, 1.4, -0.6, 1.9],
  ["rose", 1, 1.95, 0.28, 0.9, 1.6, 0.75, 0.3],
  ["rose", 0, 2.55, 0.2, 0.45, 1.3, 0.7, 0.75],
  ["rose", 2, 1.5, 0.12, 1.6, 1.05, 1, 0],
  ["rose", 2, 2.2, 0.68, 0.3, 1, 0.6, 0.5],
  ["blossom", 1, 2.45, 0.2, 1.2, 1.1, 1, 0.4],
  ["blossom", 2, 1.95, 0.2, 1.7, 1.1, 1.05, 0.2],
  ["blossom", 0, 2.95, 0.2, 0.75, 1.1, 0.9, 0.8],
  ["blossom", 0, 1.5, 0.55, 1.2, 0.9, 0.9, -0.1],
];

export type SwayingFlower = { mesh: THREE.Mesh; tilt: number; phase: number; speed: number };

export function createBouquet(random: RandomSource) {
  const material = petalMaterial();
  const shapes = {
    rose: [
      roseGeometry("#9c1f45", "#ee8f98", random),
      roseGeometry("#c4502f", "#f7b48f", random),
      roseGeometry("#d98a66", "#fbdcc4", random),
    ],
    blossom: [
      blossomGeometry("#d9713a", "#f9c9a4"),
      blossomGeometry("#c23f63", "#f3a9b0"),
      blossomGeometry("#d98a17", "#f8cf72"),
    ],
    leaf: [leafGeometry(), leafGeometry(0.7, 0.13, "#5d7848", "#b3bd84")],
  };

  const group = new THREE.Group();
  const flowers = PLACEMENTS.map(([kind, variant, x, y, z, scale, tilt, turn]): SwayingFlower => {
    const mesh = withShadow(new THREE.Mesh(shapes[kind][variant], material));
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    mesh.rotation.set(tilt, turn, 0, "YXZ");
    group.add(mesh);
    return { mesh, tilt, phase: random() * 6, speed: 0.8 + random() * 0.45 };
  });
  return { group, flowers };
}

/** Thin golden branches with buds, standing behind the roses. */
export function createSprigs(random: RandomSource) {
  const stem = new THREE.MeshStandardMaterial({ color: "#b08d4e", roughness: 0.6 });
  const bud = new THREE.MeshStandardMaterial({ color: "#f7c873", roughness: 0.5 });
  const petals = petalMaterial();
  const blossom = blossomGeometry("#e9a93c", "#fff0c4");
  const places: [x: number, z: number, height: number, lean: number][] = [
    [-2.5, -0.1, 1.5, -0.25],
    [-1.9, -0.7, 1.8, -0.075],
    [2.3, -0.5, 1.7, -0.15],
    [2.75, 0.1, 1.4, -0.35],
  ];

  return places.map(([x, z, height, lean]) => {
    const sprig = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 9 }, (_, i) => {
        const v = i / 8;
        return new THREE.Vector3(0.35 * v * v, height * v, 0.05 * Math.sin(v * 5));
      }),
    );
    sprig.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.012, 6), stem));
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const isBlossom = i % 3 === 0;
      const item = isBlossom
        ? new THREE.Mesh(blossom, petals)
        : new THREE.Mesh(new THREE.SphereGeometry(0.035 + 0.02 * random(), 10, 8), bud);
      item.position
        .copy(curve.getPoint(0.3 + (0.7 * i) / 9))
        .add(new THREE.Vector3(side * (0.08 + 0.12 * random()), 0.05, 0.08 * (random() - 0.5)));
      if (isBlossom) {
        item.rotation.set(1 + random(), random(), side);
        item.scale.setScalar(0.7);
      }
      sprig.add(item);
    }
    sprig.position.set(x, 0.1, z);
    sprig.rotation.set(-0.1, x < 0 ? Math.PI : 0, lean);
    return { sprig, lean };
  });
}

export function createRings() {
  const gold = goldMaterial({ roughness: 0.14, metalness: 1 });
  const group = new THREE.Group();
  const ring = () => {
    const mesh = withShadow(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 20, 64), gold));
    mesh.scale.z = 1.7;
    group.add(mesh);
    return mesh;
  };
  const flat = ring();
  flat.position.set(0, 0.07, 0);
  flat.rotation.set(Math.PI / 2 + 0.06, 0.1, 0);
  const leaning = ring();
  leaning.position.set(0.42, 0.2, 0.12);
  leaning.rotation.set(1.05, 0.3, 0);
  group.position.set(-0.15, 0, 2.35);
  group.scale.setScalar(0.95);
  return group;
}

export const ribbonCurlGeometry = () =>
  surface(70, 3, (u, v) => {
    const angle = u * 9;
    const radius = 0.16 * (1 - 0.35 * u);
    return [
      Math.cos(angle) * radius + (v - 0.5) * 0.05,
      u * 0.9 - 0.45 + (v - 0.5) * 0.1,
      Math.sin(angle) * radius,
    ];
  });

export const loosePetalGeometry = () =>
  surface(
    6,
    6,
    (u, v) => {
      const side = u * 2 - 1;
      const half = 0.11 * Math.sin(Math.PI * (0.1 + 0.75 * v));
      return [side * half, 0.05 * side * side + 0.05 * v * v, v * 0.24 - 0.12];
    },
    (_, v) => blend("#f08f8f", "#ffe0d2", v),
  );
