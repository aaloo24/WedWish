import * as THREE from "three";

export type RandomSource = () => number;

/** Repeatable random numbers, so the scene looks the same on every visit. */
export function seededRandom(seed: number): RandomSource {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export const blend = (from: string, to: string, amount: number) =>
  new THREE.Color(from).lerp(new THREE.Color(to), amount);

export function withShadow<T extends THREE.Mesh>(mesh: T): T {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

type Point = [x: number, y: number, z: number];

/** Builds a curved surface by calling `position(u, v)` over a grid, with u and v from 0 to 1. */
export function surface(
  columns: number,
  rows: number,
  position: (u: number, v: number) => Point,
  color?: (u: number, v: number) => THREE.Color,
): THREE.BufferGeometry {
  const points: number[] = [];
  const colors: number[] = [];
  const faces: number[] = [];

  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const u = column / columns;
      const v = row / rows;
      points.push(...position(u, v));
      if (color) {
        const c = color(u, v);
        colors.push(c.r, c.g, c.b);
      }
      if (column < columns && row < rows) {
        const a = row * (columns + 1) + column;
        const b = a + 1;
        const c = a + columns + 1;
        faces.push(a, b, c, b, c + 1, c);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  if (colors.length) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function canvasTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export const goldMaterial = (options: THREE.MeshPhysicalMaterialParameters = {}) =>
  new THREE.MeshPhysicalMaterial({
    color: "#eeb552",
    metalness: 0.88,
    roughness: 0.27,
    side: THREE.DoubleSide,
    clearcoat: 0.3,
    ...options,
  });

/** Frees graphics memory for everything inside an object. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((node) => {
    const { geometry, material } = node as Partial<THREE.Mesh>;
    geometry?.dispose();
    for (const item of Array.isArray(material) ? material : material ? [material] : []) {
      (item as THREE.MeshStandardMaterial).map?.dispose();
      item.dispose();
    }
  });
}
