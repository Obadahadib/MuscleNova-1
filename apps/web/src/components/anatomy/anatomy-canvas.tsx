"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ARM_ANGLE, BODY, MUSCLES, SHOULDER, type Ellipsoid, type Part } from "@/lib/anatomy-model";

export type ViewCommand = { kind: "front" | "back" | "reset" | "zoom-in" | "zoom-out"; nonce: number };

type Props = {
  /** Muscles drawn in the selection colour. */
  selected: string[];
  /** Muscles drawn in a lighter tint, for a whole muscle group. */
  tinted: string[];
  names: Record<string, string>;
  command: ViewCommand | null;
  /** Changes whenever a muscle is chosen outside the model, so the camera can turn to face it. */
  focusNonce: number;
  onSelect: (slug: string) => void;
  onUnavailable: () => void;
};

const COLORS = { body: 0xdfe5ee, muscle: 0xd99a90, muscleAlt: 0xcf8c82, hover: 0xf2bdb2, tinted: 0x86a6ff, selected: 0x1f5bff };
const TARGET = new THREE.Vector3(0, 0.9, 0);
const HOME_DISTANCE = 3.95;
const MIN_DISTANCE = 1.1;
const MAX_DISTANCE = 7;

type Handle = {
  meshes: Map<string, THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[]>;
  render: () => void;
  moveTo: (position: THREE.Vector3, target: THREE.Vector3) => void;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
};

export default function AnatomyCanvas({ selected, tinted, names, command, focusNonce, onSelect, onUnavailable }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const handle = useRef<Handle | null>(null);
  const hovered = useRef<string | null>(null);
  const [hoverName, setHoverName] = useState("");
  // The latest props, for event handlers created once.
  const latest = useRef({ selected, tinted, names, onSelect, onUnavailable });
  useEffect(() => {
    latest.current = { selected, tinted, names, onSelect, onUnavailable };
  });

  function paint() {
    const h = handle.current;
    if (!h) return;
    const { selected: sel, tinted: tint } = latest.current;
    for (const [slug, list] of h.meshes) {
      for (const mesh of list) {
        const chosen = sel.includes(slug);
        const color = chosen ? COLORS.selected : hovered.current === slug ? COLORS.hover : tint.includes(slug) ? COLORS.tinted : (mesh.userData.base as number);
        mesh.material.color.setHex(color);
        mesh.material.emissive.setHex(chosen ? 0x0a2a8c : 0x000000);
      }
    }
    h.render();
  }

  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      latest.current.onUnavailable();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0.95, HOME_DISTANCE);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb4bfd2, 1.25));
    const front = new THREE.DirectionalLight(0xffffff, 1.5);
    front.position.set(2, 3, 4);
    const rear = new THREE.DirectionalLight(0xffffff, 1.1);
    rear.position.set(-2, 2.5, -4);
    scene.add(front, rear);

    const sphere = new THREE.SphereGeometry(1, 32, 22);
    const materials: THREE.Material[] = [];
    const pickable: THREE.Object3D[] = [];
    const meshes: Handle["meshes"] = new Map();

    const arms = [1, -1].map((side) => {
      const group = new THREE.Group();
      group.position.set(SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]);
      group.rotation.z = ARM_ANGLE * side;
      scene.add(group);
      return group;
    });

    function addShape(shape: Ellipsoid, part: Part, side: number, material: THREE.MeshStandardMaterial) {
      const mesh = new THREE.Mesh(sphere, material);
      mesh.position.set(shape.at[0] * side, shape.at[1], shape.at[2]);
      mesh.scale.set(...shape.radii);
      mesh.rotation.z = (shape.tilt ?? 0) * side;
      (part.frame === "arm" ? arms[side === 1 ? 0 : 1] : scene).add(mesh);
      pickable.push(mesh);
      return mesh;
    }

    const bodyMaterial = new THREE.MeshStandardMaterial({ color: COLORS.body, roughness: 0.85, metalness: 0 });
    materials.push(bodyMaterial);
    for (const part of BODY) for (const side of part.mirror || part.frame === "arm" ? [1, -1] : [1]) for (const shape of part.shapes) addShape(shape, part, side, bodyMaterial);

    MUSCLES.forEach((part, index) => {
      const base = index % 2 ? COLORS.muscleAlt : COLORS.muscle;
      const list: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[] = [];
      for (const side of part.mirror ? [1, -1] : [1]) {
        for (const shape of part.shapes) {
          const material = new THREE.MeshStandardMaterial({ color: base, roughness: 0.6, metalness: 0 });
          materials.push(material);
          const mesh = addShape(shape, part, side, material);
          mesh.userData = { slug: part.slug, base };
          list.push(mesh);
        }
      }
      meshes.set(part.slug, list);
    });

    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), new THREE.MeshBasicMaterial({ color: 0xc9d2e0, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.001;
    scene.add(floor);

    // Plain scrolling must keep scrolling the page, so the wheel only zooms with Ctrl (or a trackpad pinch,
    // which browsers report the same way). Registered before the controls so it runs first.
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) event.stopImmediatePropagation();
    };
    renderer.domElement.addEventListener("wheel", onWheel);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(TARGET);
    controls.minDistance = MIN_DISTANCE;
    controls.maxDistance = MAX_DISTANCE;
    controls.enablePan = true;
    // Keep the camera above the floor.
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    const render = () => renderer.render(scene, camera);
    controls.addEventListener("change", render);

    let animation = 0;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function moveTo(position: THREE.Vector3, target: THREE.Vector3) {
      cancelAnimationFrame(animation);
      if (reduceMotion) {
        camera.position.copy(position);
        controls.target.copy(target);
        controls.update();
        return;
      }
      // Swing around the figure rather than cutting through it.
      const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      const to = new THREE.Spherical().setFromVector3(position.clone().sub(target));
      let turn = to.theta - from.theta;
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      const startTarget = controls.target.clone();
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 450);
        const e = t * t * (3 - 2 * t);
        const s = new THREE.Spherical(from.radius + (to.radius - from.radius) * e, from.phi + (to.phi - from.phi) * e, from.theta + turn * e);
        controls.target.lerpVectors(startTarget, target, e);
        camera.position.setFromSpherical(s).add(controls.target);
        controls.update();
        if (t < 1) animation = requestAnimationFrame(step);
      };
      animation = requestAnimationFrame(step);
    }

    function resize() {
      const { clientWidth: w, clientHeight: h } = host!;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    function slugAt(event: PointerEvent): string | null {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(pickable, false)[0];
      return (hit?.object.userData.slug as string | undefined) ?? null;
    }

    let down: { x: number; y: number } | null = null;
    function onMove(event: PointerEvent) {
      if (event.pointerType === "touch" || event.buttons) return;
      const slug = slugAt(event);
      const tip = tooltip.current;
      if (tip) {
        const rect = host!.getBoundingClientRect();
        tip.style.transform = `translate(${Math.round(event.clientX - rect.left + 14)}px, ${Math.round(event.clientY - rect.top + 14)}px)`;
      }
      if (slug === hovered.current) return;
      hovered.current = slug;
      renderer.domElement.style.cursor = slug ? "pointer" : "grab";
      setHoverName(slug ? (latest.current.names[slug] ?? "") : "");
      paint();
    }
    function onLeave() {
      if (!hovered.current) return;
      hovered.current = null;
      setHoverName("");
      paint();
    }
    function onDown(event: PointerEvent) {
      down = { x: event.clientX, y: event.clientY };
    }
    function onUp(event: PointerEvent) {
      if (!down) return;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      down = null;
      if (moved > 6) return; // a drag, not a click
      const slug = slugAt(event);
      if (slug) latest.current.onSelect(slug);
    }
    function onLost(event: Event) {
      // The browser can take the graphics context away for a moment (a backgrounded tab, a driver reset).
      // Allow it to come back and draw again, rather than telling the member 3D is unsupported.
      event.preventDefault();
    }
    function onRestored() {
      render();
    }
    const el = renderer.domElement;
    el.style.cursor = "grab";
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("webglcontextlost", onLost);
    el.addEventListener("webglcontextrestored", onRestored);

    handle.current = { meshes, render, moveTo, camera, controls };
    resize();
    paint();

    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("webglcontextlost", onLost);
      el.removeEventListener("webglcontextrestored", onRestored);
      el.removeEventListener("wheel", onWheel);
      controls.dispose();
      sphere.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      for (const m of materials) m.dispose();
      renderer.dispose();
      el.remove();
      handle.current = null;
    };
    // The scene is built once; later prop changes are applied by the effects below.
  }, []);

  // Repaint when the selection changes.
  useEffect(() => {
    latest.current = { ...latest.current, selected, tinted };
    paint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.join(","), tinted.join(",")]);

  // Turn to face a muscle or muscle group that was chosen from the list and is on the far side.
  useEffect(() => {
    const h = handle.current;
    const shown = selected.length ? selected : tinted;
    if (!h || focusNonce === 0 || shown.length === 0) return;
    const centre = new THREE.Vector3();
    const point = new THREE.Vector3();
    let count = 0;
    for (const slug of shown) {
      for (const mesh of h.meshes.get(slug) ?? []) {
        centre.add(mesh.getWorldPosition(point));
        count++;
      }
    }
    if (!count) return;
    centre.divideScalar(count);
    const offset = h.camera.position.clone().sub(h.controls.target);
    const facing = offset.z * centre.z;
    if (Math.abs(centre.z) > 0.015 && facing < 0) {
      const distance = offset.length();
      h.moveTo(new THREE.Vector3(0, 0.95, Math.sign(centre.z) * distance), h.controls.target.clone());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce]);

  // Toolbar commands.
  useEffect(() => {
    const h = handle.current;
    if (!h || !command) return;
    const offset = h.camera.position.clone().sub(h.controls.target);
    if (command.kind === "zoom-in" || command.kind === "zoom-out") {
      const length = THREE.MathUtils.clamp(offset.length() * (command.kind === "zoom-in" ? 0.8 : 1.25), MIN_DISTANCE, MAX_DISTANCE);
      h.camera.position.copy(h.controls.target).add(offset.setLength(length));
      h.controls.update();
      h.render();
      return;
    }
    const distance = command.kind === "reset" ? HOME_DISTANCE : THREE.MathUtils.clamp(offset.length(), 2.2, MAX_DISTANCE);
    h.moveTo(new THREE.Vector3(0, 0.95, command.kind === "back" ? -distance : distance), TARGET.clone());
  }, [command]);

  return (
    <div ref={mount} className="relative h-full w-full overflow-hidden" role="img" aria-label="Rotatable stylised 3D model of the human body with selectable muscles. The same muscles can be chosen from the list below the model.">
      <div
        ref={tooltip}
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 top-0 z-10 max-w-48 rounded-lg bg-navy px-2.5 py-1 text-xs font-semibold text-white shadow-card ${hoverName ? "" : "hidden"}`}
      >
        {hoverName}
      </div>
    </div>
  );
}
