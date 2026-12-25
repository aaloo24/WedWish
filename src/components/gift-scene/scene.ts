import * as THREE from "three";
import { createBouquet, createRings, createSprigs, loosePetalGeometry, ribbonCurlGeometry } from "./flowers";
import { createGiftBox } from "./gift-box";
import { canvasTexture, disposeTree, goldMaterial, seededRandom } from "./helpers";
import { addLights, createReflections } from "./studio";

export type GiftScene = {
  /** Lifts the lid, lets the light out, then closes again. */
  open(): void;
  /** Shows a photo on the gift tag, or the heart when there is no photo. */
  setPhoto(url: string | null): void;
  dispose(): void;
};

const OPEN_SECONDS = 3.2;

function softCircle(context: CanvasRenderingContext2D, stops: [number, string][]) {
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
}

const shadowTexture = () =>
  canvasTexture(128, 128, (context) =>
    softCircle(context, [
      [0, "rgba(140,50,55,.75)"],
      [0.55, "rgba(160,70,65,.3)"],
      [1, "rgba(170,80,70,0)"],
    ]),
  );

const sparkleTexture = () =>
  canvasTexture(128, 128, (context) => {
    softCircle(context, [
      [0, "rgba(255,255,255,1)"],
      [0.12, "rgba(255,238,185,.95)"],
      [0.35, "rgba(255,200,95,.35)"],
      [0.94, "rgba(255,190,90,0)"],
      [1, "rgba(255,190,90,0)"],
    ]);
    context.fillStyle = "rgba(255,247,220,.95)";
    context.translate(64, 64);
    for (let i = 0; i < 2; i++) {
      context.beginPath();
      context.moveTo(-58, 0);
      context.quadraticCurveTo(0, 3, 58, 0);
      context.quadraticCurveTo(0, -3, -58, 0);
      context.fill();
      context.rotate(Math.PI / 2);
    }
  });

function tagTexture(photo: HTMLImageElement | null) {
  return canvasTexture(512, 512, (context) => {
    if (photo) {
      context.beginPath();
      context.roundRect(8, 8, 496, 496, 40);
      context.fillStyle = "#ffe3ae";
      context.fill();
      context.beginPath();
      context.roundRect(24, 24, 464, 464, 30);
      context.clip();
      const scale = Math.max(464 / photo.naturalWidth, 464 / photo.naturalHeight);
      const width = photo.naturalWidth * scale;
      const height = photo.naturalHeight * scale;
      context.drawImage(photo, 24 + (464 - width) / 2, 24 + (464 - height) * 0.3, width, height);
      return;
    }
    context.lineWidth = 22;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#ffdf9c";
    context.beginPath();
    context.moveTo(256, 410);
    context.bezierCurveTo(60, 290, 50, 130, 165, 112);
    context.bezierCurveTo(225, 104, 256, 160, 256, 190);
    context.bezierCurveTo(256, 160, 290, 104, 350, 112);
    context.bezierCurveTo(462, 130, 450, 290, 256, 410);
    context.stroke();
  });
}

/** Builds the whole scene inside `container`. Throws when the browser has no WebGL. */
export function createGiftScene(container: HTMLElement, { still }: { still: boolean }): GiftScene {
  const compact = window.innerWidth < 720;
  const random = seededRandom(11);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const reflections = createReflections(renderer);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.75;
  const keyLight = addLights(scene);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);

  const stage = new THREE.Group();
  scene.add(stage);

  // Gift box: `resting` holds the viewing angle, `tilt` follows the pointer, `box` floats.
  const { box, lid, bow, loops, tag, face, gold } = createGiftBox(random);
  const resting = new THREE.Group();
  const tilt = new THREE.Group();
  resting.position.y = 1.62;
  resting.rotation.y = -0.42;
  tilt.add(box);
  resting.add(tilt);
  stage.add(resting);

  // Flowers, branches and rings around the base
  const { group: bouquet, flowers } = createBouquet(random);
  const sprigs = createSprigs(random);
  stage.add(bouquet, createRings(), ...sprigs.map(({ sprig }) => sprig));

  // Shadows on the floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ color: "#a8504a", opacity: 0.2 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const boxShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.2),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  boxShadow.rotation.x = -Math.PI / 2;
  boxShadow.position.y = 0.012;
  stage.add(floor, boxShadow);

  // Sparkles, petals and ribbon curls in the air
  const sparkle = sparkleTexture();
  const sparkles = Array.from({ length: compact ? 16 : 30 }, () => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: sparkle, transparent: true, depthWrite: false }),
    );
    stage.add(sprite);
    return {
      sprite,
      x: (random() - 0.5) * 6.6,
      z: (random() - 0.5) * 3 + 0.3,
      start: random(),
      speed: 0.045 + 0.05 * random(),
      size: 0.12 + 0.2 * random(),
      phase: random() * 6,
      twinkle: 1.4 + random() * 2,
    };
  });

  const petalShape = loosePetalGeometry();
  const petalMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  const petals = Array.from({ length: compact ? 6 : 13 }, () => {
    const mesh = new THREE.Mesh(petalShape, petalMaterial);
    mesh.scale.setScalar(0.8 + random() * 0.7);
    stage.add(mesh);
    return {
      mesh,
      x: (random() - 0.5) * 7.5,
      z: (random() - 0.5) * 3,
      start: random(),
      speed: 0.028 + 0.025 * random(),
      phase: random() * 6,
    };
  });

  const curlShape = ribbonCurlGeometry();
  const curlMaterial = goldMaterial();
  const curls = [
    { x: -2.5, y: 3.7, z: -0.3, size: 0.75 },
    { x: 2.55, y: 4.2, z: -0.5, size: 0.65 },
    { x: 2.9, y: 2.5, z: 0.4, size: 0.5 },
    { x: -2.9, y: 2.35, z: 0.3, size: 0.5 },
  ].map((place, i) => {
    const mesh = new THREE.Mesh(curlShape, curlMaterial);
    mesh.scale.setScalar(place.size);
    stage.add(mesh);
    return { ...place, mesh, phase: i * 1.7 };
  });

  // Light that escapes when the lid lifts
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: sparkle, transparent: true, depthWrite: false, opacity: 0, color: "#ffd27a" }),
  );
  glow.scale.set(5, 3.4, 1);
  const glowLight = new THREE.PointLight("#ffc45e", 0, 6);
  glowLight.position.y = 0.6;
  tilt.add(glow, glowLight);

  const pointer = { x: 0, y: 0, inside: false };
  const eased = { x: 0, y: 0, hover: 0 };
  let openedAt = -Infinity;

  function draw(t: number) {
    const { sin, abs, PI, max } = Math;
    eased.x += (pointer.x - eased.x) * 0.055;
    eased.y += (pointer.y - eased.y) * 0.055;
    eased.hover += (Number(pointer.inside) - eased.hover) * 0.06;

    // Floating, drifting and turning. Each has its own speed so the movement never looks mechanical.
    box.position.set(
      sin(t * 0.967 + 0.8) * 0.12,
      sin(t * 1.309) * 0.22 * (1 + 0.25 * eased.hover) + 0.12 * eased.hover,
      sin(t * 0.873 + 1.5) * 0.08,
    );
    box.rotation.set(sin(t * 0.785) * 0.035, sin(t * 0.785 + 0.7) * 0.087, sin(t * 0.785 + 1.4) * 0.026);
    tilt.rotation.set(eased.y * 0.087, eased.x * 0.122, 0);
    stage.position.x = -eased.x * 0.06;

    // The tag swings like a pendulum, a little behind the box
    tag.rotation.set(0.03 + sin(t * 1.309 - 0.6) * 0.03, 0, sin(t * 2.244) * 0.105 - box.rotation.z * 1.6);

    bow.rotation.z = sin(t * 1.55 - 0.5) * 0.03;
    loops.forEach(({ holder, ribbon, restAngle, phase }, i) => {
      ribbon.rotation.z = restAngle + sin(t * (1.35 + i * 0.09) + phase) * 0.05 - eased.y * 0.04;
      holder.scale.y = 1 + sin(t * 1.6 + phase) * 0.03;
    });
    gold.envMapIntensity = 1 + 0.35 * eased.hover;

    // Lid: up for 0.8 s, held, then down
    const since = t - openedAt;
    const progress =
      since < 0 || since > OPEN_SECONDS ? 0 : since < 0.8 ? since / 0.8 : since < 2 ? 1 : 1 - (since - 2) / 1.2;
    const lift = progress * progress * (3 - 2 * progress);
    lid.position.set(-lift * 0.1, lift * 0.55, 0);
    lid.rotation.z = lift * 0.09;
    box.position.y += lift * 0.18;
    glow.material.opacity = lift * 0.95;
    glow.position.set(0, box.position.y + 0.55 + lift * 0.25, 0.2);
    glowLight.intensity = lift * 26;

    // Higher box: larger, fainter shadow
    boxShadow.scale.setScalar(1 + box.position.y * 0.45);
    boxShadow.material.opacity = max(0.2, 0.72 - box.position.y * 1.1);

    for (const { mesh, tilt: rest, phase, speed } of flowers) {
      mesh.rotation.z = sin(t * speed + phase) * 0.035;
      mesh.rotation.x = rest + sin(t * speed * 0.8 + phase) * 0.022;
    }
    sprigs.forEach(({ sprig, lean }, i) => {
      sprig.rotation.z = lean + sin(t * 0.9 + i * 1.7) * 0.045;
    });

    for (const s of sparkles) {
      const life = (s.start + t * s.speed * (1 + eased.hover + lift * 2)) % 1;
      s.sprite.position.set(
        s.x * (1 - lift * 0.4) + sin(t * 0.5 + s.phase) * 0.25 + eased.x * 0.15,
        0.3 + life * 4.8,
        s.z,
      );
      s.sprite.material.opacity = sin(life * PI) * (0.45 + 0.55 * abs(sin(t * s.twinkle + s.phase)));
      s.sprite.scale.setScalar(s.size * (1 + 0.5 * lift + 0.25 * eased.hover));
    }
    for (const p of petals) {
      const life = (p.start + t * p.speed) % 1;
      p.mesh.position.set(p.x + sin(t * 0.6 + p.phase) * 0.5 + life * 0.8, 5.4 - life * 5.4, p.z);
      p.mesh.rotation.set(t * 0.5 + p.phase, t * 0.35 + p.phase * 2, t * 0.4);
    }
    for (const c of curls) {
      c.mesh.position.set(c.x + sin(t * 0.45 + c.phase) * 0.18, c.y + sin(t * 0.6 + c.phase) * 0.16, c.z);
      c.mesh.rotation.set(
        0.5 + sin(t * 0.4 + c.phase) * 0.4,
        t * 0.35 + c.phase,
        0.7 + sin(t * 0.5 + c.phase) * 0.3,
      );
    }

    renderer.render(scene, camera);
  }

  // The clock only runs while the scene is on screen, so nothing jumps when it comes back.
  let elapsed = 0;
  let previous = 0;
  let frame = 0;
  let onScreen = true;

  function tick(now: number) {
    elapsed += Math.min((now - previous) / 1000, 0.1);
    previous = now;
    draw(elapsed);
    frame = requestAnimationFrame(tick);
  }
  function restart() {
    cancelAnimationFrame(frame);
    if (still) draw(0);
    else if (onScreen && !document.hidden) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.6 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(0, 3.1, Math.max(12.3, (12.3 * 1.12) / camera.aspect));
    camera.lookAt(0, 1.95, 0);
    camera.updateProjectionMatrix();
    draw(elapsed);
  }

  const cleanup = new AbortController();
  const { signal } = cleanup;
  if (!still) {
    const limit = (value: number) => Math.max(-1, Math.min(1, value));
    window.addEventListener(
      "pointermove",
      (event) => {
        const area = container.getBoundingClientRect();
        if (!area.width) return;
        pointer.x = limit((event.clientX - area.left - area.width / 2) / (area.width * 0.8));
        pointer.y = limit((event.clientY - area.top - area.height / 2) / (area.height * 0.8));
      },
      { passive: true, signal },
    );
    container.addEventListener("pointerenter", () => (pointer.inside = true), { signal });
    container.addEventListener("pointerleave", () => (pointer.inside = false), { signal });
  }
  document.addEventListener("visibilitychange", restart, { signal });
  const sizeWatcher = new ResizeObserver(resize);
  sizeWatcher.observe(container);
  const screenWatcher = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    restart();
  });
  screenWatcher.observe(container);

  let photoRequest = 0;
  function showOnTag(photo: HTMLImageElement | null) {
    const texture = tagTexture(photo);
    texture.anisotropy = 4;
    face.material.map?.dispose();
    face.material.map = texture;
    face.material.needsUpdate = true;
    if (still) draw(0);
  }

  showOnTag(null);
  resize();
  restart();

  return {
    open() {
      if (!still && elapsed - openedAt > OPEN_SECONDS) openedAt = elapsed;
    },
    setPhoto(url) {
      const request = ++photoRequest;
      if (!url) return showOnTag(null);
      const image = new Image();
      image.onload = () => {
        if (request === photoRequest) showOnTag(image);
      };
      image.src = url;
    },
    dispose() {
      photoRequest++;
      cancelAnimationFrame(frame);
      cleanup.abort();
      sizeWatcher.disconnect();
      screenWatcher.disconnect();
      disposeTree(scene);
      keyLight.dispose();
      reflections.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
