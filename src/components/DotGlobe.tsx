import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Points,
  ShaderMaterial,
} from "three";
import dotsRaw from "../data/dots.json";
import { latLonToVec3 } from "../lib/sphere";

const GLOBE_RADIUS = 2;
const DOTS = dotsRaw as [number, number][];

// Render dots as soft round splats with a subtle highlight on hover/selection.
// We hand a per-vertex "state" (0 = idle, 1 = hover, 2 = selected) and the
// shader picks colour/size accordingly. Updating one attribute beats
// re-uploading colours for every state change.
const VERTEX_SHADER = /* glsl */ `
  attribute float aState;
  uniform float uPixelRatio;
  uniform float uHoverIndex;
  uniform float uSelectedIndex;
  uniform float uTime;
  varying float vState;
  varying float vDepth;

  void main() {
    vState = aState;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mvPosition.z;
    float size = 3.0;
    if (gl_VertexID == int(uSelectedIndex)) {
      size = 8.0 + sin(uTime * 6.0) * 1.0;
    } else if (gl_VertexID == int(uHoverIndex)) {
      size = 6.0;
    }
    gl_PointSize = size * uPixelRatio;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uHoverColor;
  uniform vec3 uSelectedColor;
  varying float vState;
  varying float vDepth;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.20, d);

    vec3 color = uColor;
    if (vState > 1.5) color = uSelectedColor;
    else if (vState > 0.5) color = uHoverColor;

    // Fade dots on the far hemisphere so the front face is clearer.
    // vDepth ranges roughly between (camZ - radius) and (camZ + radius).
    float frontFade = smoothstep(7.5, 5.0, vDepth);
    alpha *= mix(0.15, 1.0, frontFade);
    if (vState > 0.5) alpha = max(alpha, 0.95);

    gl_FragColor = vec4(color, alpha);
  }
`;

type Props = {
  onSelectIndex: (i: number | null) => void;
  selectedIndex: number | null;
};

export function DotGlobe({ onSelectIndex, selectedIndex }: Props) {
  const groupRef = useRef<Group>(null);
  const pointsRef = useRef<Points>(null);
  const { gl, size } = useThree();

  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const dragRef = useRef({
    active: false,
    lastX: 0,
    lastY: 0,
    velX: 0,
    velY: 0,
    movedSincePress: false,
    pressTimestamp: 0,
  });
  const idleTimeoutRef = useRef<number | null>(null);
  const autoRotateRef = useRef(true);

  // Build positions + state attribute once.
  const { geometry, stateAttr } = useMemo(() => {
    const positions = new Float32Array(DOTS.length * 3);
    const state = new Float32Array(DOTS.length);
    for (let i = 0; i < DOTS.length; i++) {
      const [lon, lat] = DOTS[i];
      const v = latLonToVec3(lon, lat, GLOBE_RADIUS);
      positions[i * 3] = v.x;
      positions[i * 3 + 1] = v.y;
      positions[i * 3 + 2] = v.z;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(positions, 3));
    const s = new BufferAttribute(state, 1);
    g.setAttribute("aState", s);
    return { geometry: g, stateAttr: s };
  }, []);

  const material = useMemo(() => {
    return new ShaderMaterial({
      uniforms: {
        uColor: { value: new Color("#e8eaef") },
        uHoverColor: { value: new Color("#ffffff") },
        uSelectedColor: { value: new Color("#7dd3fc") },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uHoverIndex: { value: -1 },
        uSelectedIndex: { value: -1 },
        uTime: { value: 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  // Update aState attribute whenever hover/selection changes.
  useEffect(() => {
    const arr = stateAttr.array as Float32Array;
    arr.fill(0);
    if (hoverIndex !== null && hoverIndex >= 0) arr[hoverIndex] = 1;
    if (selectedIndex !== null && selectedIndex >= 0) arr[selectedIndex] = 2;
    stateAttr.needsUpdate = true;
    material.uniforms.uHoverIndex.value = hoverIndex ?? -1;
    material.uniforms.uSelectedIndex.value = selectedIndex ?? -1;
  }, [hoverIndex, selectedIndex, stateAttr, material]);

  useEffect(() => {
    material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  }, [size, material]);

  // Idle auto-rotation + drag inertia.
  useFrame((state, delta) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    if (!groupRef.current) return;
    const g = groupRef.current;
    const drag = dragRef.current;

    if (drag.active) {
      // Drag delta is applied in the pointermove handler directly; nothing
      // to do here while actively dragging.
      return;
    }

    // Apply inertial velocity, decay each frame.
    if (Math.abs(drag.velX) > 0.0001 || Math.abs(drag.velY) > 0.0001) {
      g.rotation.y += drag.velX;
      g.rotation.x = Math.max(
        -Math.PI / 2 + 0.05,
        Math.min(Math.PI / 2 - 0.05, g.rotation.x + drag.velY),
      );
      drag.velX *= 0.94;
      drag.velY *= 0.94;
    } else if (autoRotateRef.current) {
      g.rotation.y += delta * 0.07;
    }
  });

  // Pointer / drag handling on the canvas.
  useEffect(() => {
    const el = gl.domElement;

    function onDown(e: PointerEvent) {
      dragRef.current = {
        active: true,
        lastX: e.clientX,
        lastY: e.clientY,
        velX: 0,
        velY: 0,
        movedSincePress: false,
        pressTimestamp: performance.now(),
      };
      autoRotateRef.current = false;
      if (idleTimeoutRef.current) {
        window.clearTimeout(idleTimeoutRef.current);
        idleTimeoutRef.current = null;
      }
      el.setPointerCapture(e.pointerId);
    }

    function onMove(e: PointerEvent) {
      const drag = dragRef.current;
      if (!drag.active) return;
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.movedSincePress = true;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.velX = dx * 0.0045;
      drag.velY = dy * 0.0045;
      const g = groupRef.current;
      if (!g) return;
      g.rotation.y += drag.velX;
      g.rotation.x = Math.max(
        -Math.PI / 2 + 0.05,
        Math.min(Math.PI / 2 - 0.05, g.rotation.x + drag.velY),
      );
    }

    function onUp(e: PointerEvent) {
      const drag = dragRef.current;
      if (!drag.active) return;
      drag.active = false;
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      // Re-enable idle rotation after 2s.
      idleTimeoutRef.current = window.setTimeout(() => {
        autoRotateRef.current = true;
      }, 2000);
    }

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [gl]);

  function handleClick(e: ThreeEvent<MouseEvent>) {
    // Suppress click if we actually dragged.
    if (dragRef.current.movedSincePress) return;
    const idx = e.index;
    if (typeof idx === "number") {
      onSelectIndex(idx);
    }
  }

  function handlePointerOver(e: ThreeEvent<PointerEvent>) {
    if (dragRef.current.active) return;
    const idx = e.index;
    if (typeof idx === "number") {
      setHoverIndex(idx);
      gl.domElement.style.cursor = "pointer";
    }
  }

  function handlePointerOut() {
    setHoverIndex(null);
    if (!dragRef.current.active) gl.domElement.style.cursor = "grab";
  }

  return (
    <group ref={groupRef}>
      {/* Solid sphere a hair smaller than the dot radius hides back-face
          dots so the globe reads as a true 3D body. */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 0.97, 64, 64]} />
        <meshBasicMaterial color="#0a0a0f" />
      </mesh>
      <points
        ref={pointsRef}
        geometry={geometry}
        material={material}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        raycast={(raycaster, intersects) => {
          // Use a tighter threshold so we don't pick a neighbour when the
          // user clicks near a dot.
          const prev = raycaster.params.Points.threshold;
          raycaster.params.Points.threshold = 0.03;
          // @ts-expect-error - Points has internal raycast we want to call
          Points.prototype.raycast.call(pointsRef.current, raycaster, intersects);
          raycaster.params.Points.threshold = prev;
        }}
      />
    </group>
  );
}

