import * as THREE from "three";

/** Warm soft-box reflections. These are what make the gold ribbon look like metal. */
export function createReflections(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const glow = (color: string, strength: number) =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide });

  room.add(new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), glow("#e9bfae", 0.75)));

  const panels: [x: number, y: number, z: number, width: number, height: number, color: string, strength: number][] = [
    [0, 9, 1, 9, 6, "#fff4e6", 5],
    [-8, 3, 5, 3, 8, "#ffe9dc", 5],
    [8, 2, 4, 2, 7, "#ffd9b0", 4],
    [0, 3, -9, 8, 4, "#ffc9c4", 2],
    [3, -7, 5, 9, 3, "#8a4a35", 0.6],
    [-3, 1, 9, 2, 3, "#5c2a22", 0.7],
    [5, 5, 7, 1, 5, "#5c2a22", 0.5],
  ];
  for (const [x, y, z, width, height, color, strength] of panels) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), glow(color, strength));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }

  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.03);
  generator.dispose();
  room.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
      node.material.dispose();
    }
  });
  return target;
}

export function addLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight("#fff3ea", "#f3b9a8", 0.7));

  const key = new THREE.DirectionalLight("#fff0dc", 2.1);
  key.position.set(-2.6, 8, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  scene.add(key);

  const rim = new THREE.DirectionalLight("#ffb8a8", 1.1);
  rim.position.set(5, 3, -4);
  scene.add(rim);
  return key;
}
