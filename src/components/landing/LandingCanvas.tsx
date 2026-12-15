"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface LandingCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onSlowPerformance: () => void;
}

const GIFT_PARTICLE_COUNT = 28;
const STAR_PARTICLE_COUNT = 48;

function createQrPlateTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  const grid = 14;
  const pad = 8;
  ctx.fillStyle = "#121016";

  const drawFinder = (gx: number, gy: number) => {
    ctx.fillStyle = "#121016";
    ctx.fillRect(pad + gx * cell, pad + gy * cell, 4 * cell, 4 * cell);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(pad + (gx + 0.6) * cell, pad + (gy + 0.6) * cell, 2.8 * cell, 2.8 * cell);
    ctx.fillStyle = "#121016";
    ctx.fillRect(pad + (gx + 1.2) * cell, pad + (gy + 1.2) * cell, 1.6 * cell, 1.6 * cell);
  };

  drawFinder(0, 0);
  drawFinder(grid - 4, 0);
  drawFinder(0, grid - 4);

  // Deterministic pseudo-QR modules for visual clarity
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const inTopLeft = x < 5 && y < 5;
      const inTopRight = x >= grid - 5 && y < 5;
      const inBottomLeft = x < 5 && y >= grid - 5;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      if (((x * 7 + y * 13 + x * y) % 11) < 5) {
        ctx.fillRect(pad + x * cell, pad + y * cell, cell - 1, cell - 1);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function sceneWeight(progress: number, index: number) {
  return clamp01(1 - Math.abs(progress - index));
}

function StoryRig({
  scrollProgressRef,
  pointerRef,
  onSlowPerformance,
}: LandingCanvasProps) {
  const rootRef = useRef<THREE.Group>(null);
  const ringGroupRef = useRef<THREE.Group>(null);
  const cardsGroupRef = useRef<THREE.Group>(null);
  const stampsGroupRef = useRef<THREE.Group>(null);
  const phoneGroupRef = useRef<THREE.Group>(null);
  const closingGroupRef = useRef<THREE.Group>(null);

  const cardRefs = useRef<(THREE.Group | null)[]>([]);
  const discRefs = useRef<(THREE.Mesh | null)[]>([]);
  const giftLidRef = useRef<THREE.Group>(null);
  const scanBeamRef = useRef<THREE.Mesh>(null);
  const giftParticlesRef = useRef<THREE.Points>(null);
  const starParticlesRef = useRef<THREE.Points>(null);

  const smoothProgressRef = useRef(0);
  const fpsAccumulator = useRef({ time: 0, frames: 0, slowStreak: 0, reported: false });

  const qrTexture = useMemo(() => createQrPlateTexture(), []);

  useEffect(() => {
    return () => {
      qrTexture?.dispose();
    };
  }, [qrTexture]);

  const { giftPositions, giftSeeds } = useMemo(() => {
    const positions = new Float32Array(GIFT_PARTICLE_COUNT * 3);
    const seeds = new Float32Array(GIFT_PARTICLE_COUNT);
    for (let i = 0; i < GIFT_PARTICLE_COUNT; i++) {
      const angle = (i / GIFT_PARTICLE_COUNT) * Math.PI * 2;
      const radius = 0.25 + (i % 4) * 0.14;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.1 + (i % 5) * 0.15;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      seeds[i] = angle;
    }
    return { giftPositions: positions, giftSeeds: seeds };
  }, []);

  const starPositions = useMemo(() => {
    const arr = new Float32Array(STAR_PARTICLE_COUNT * 3);
    for (let i = 0; i < STAR_PARTICLE_COUNT; i++) {
      const theta = i * 2.39996;
      const r = 1.4 + (i % 7) * 0.45;
      arr[i * 3] = Math.cos(theta) * r;
      arr[i * 3 + 1] = ((i % 9) - 4) * 0.55;
      arr[i * 3 + 2] = Math.sin(theta) * r - 1.2;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const acc = fpsAccumulator.current;
    acc.time += delta;
    acc.frames += 1;
    if (acc.time >= 1.5 && !acc.reported) {
      const fps = acc.frames / acc.time;
      if (fps < 22) {
        acc.slowStreak += 1;
        if (acc.slowStreak >= 2) {
          acc.reported = true;
          onSlowPerformance();
        }
      } else {
        acc.slowStreak = 0;
      }
      acc.time = 0;
      acc.frames = 0;
    }

    const t = state.clock.elapsedTime;
    smoothProgressRef.current = THREE.MathUtils.lerp(
      smoothProgressRef.current,
      scrollProgressRef.current,
      1 - Math.exp(-6 * dt)
    );
    const p = smoothProgressRef.current;

    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    // Shift hero composition slightly right on wider viewports
    if (rootRef.current) {
      const wideOffset = state.viewport.width > 7.5 ? 1.55 : 0;
      const mobileY = state.viewport.width <= 7.5 ? 0.65 : 0;
      rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, wideOffset, 0.08);
      rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, mobileY, 0.08);
    }

    // Scene 1 (0): Glowing torus ring reacting smoothly to pointer
    if (ringGroupRef.current) {
      const w0 = sceneWeight(p, 0);
      const w4 = sceneWeight(p, 4) * 0.82;
      const scale = Math.max(0.001, Math.max(w0, w4));
      ringGroupRef.current.visible = scale > 0.02;
      ringGroupRef.current.scale.setScalar(scale * (1 + Math.sin(t * 0.8) * 0.02));
      ringGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        ringGroupRef.current.rotation.x,
        0.38 + py * 0.35 + Math.sin(t * 0.45) * 0.08,
        0.08
      );
      ringGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        ringGroupRef.current.rotation.y,
        t * 0.28 + px * 0.48,
        0.08
      );
    }

    // Scene 2 (1): Card stack fanning out & flipping with scroll
    if (cardsGroupRef.current) {
      const w1 = sceneWeight(p, 1);
      cardsGroupRef.current.visible = w1 > 0.02;
      cardsGroupRef.current.scale.setScalar(Math.max(0.001, w1));
      const fanProgress = clamp01(1 - Math.abs(p - 1));
      cardsGroupRef.current.rotation.y = (px * 0.25) - 0.18 + (p - 1) * 0.45;
      cardsGroupRef.current.rotation.x = -0.1 + py * 0.2;

      cardRefs.current.forEach((card, idx) => {
        if (!card) return;
        const spread = (idx - 1) * 0.88 * fanProgress;
        card.position.x = spread;
        card.position.y = Math.sin(t * 1.1 + idx) * 0.06 - Math.abs(idx - 1) * 0.14;
        card.position.z = (idx - 1) * 0.22;
        card.rotation.z = -(idx - 1) * 0.2 * fanProgress;
        card.rotation.y = (idx - 1) * 0.28 * fanProgress + Math.sin(t * 0.7 + idx) * 0.05;
      });
    }

    // Scene 3 (2): Five connected 3D stamp discs + golden gift box opening
    if (stampsGroupRef.current) {
      const w2 = sceneWeight(p, 2);
      stampsGroupRef.current.visible = w2 > 0.02;
      stampsGroupRef.current.scale.setScalar(Math.max(0.001, w2));
      stampsGroupRef.current.rotation.y = px * 0.22 + Math.sin(t * 0.5) * 0.08;
      stampsGroupRef.current.rotation.x = 0.25 + py * 0.16;

      const fillProgress = clamp01((p - 1.35) / 0.85);
      discRefs.current.forEach((disc, idx) => {
        if (!disc) return;
        const threshold = idx / 4;
        const active = fillProgress >= threshold * 0.85;
        const targetZ = active ? 0.16 : 0.04;
        disc.position.z = THREE.MathUtils.lerp(disc.position.z, targetZ, 0.14);
        disc.rotation.z = active ? t * 0.6 : 0;
      });

      if (giftLidRef.current) {
        const lidOpen = clamp01((fillProgress - 0.65) * 2.8);
        giftLidRef.current.position.y = 0.22 + lidOpen * 0.26;
        giftLidRef.current.rotation.x = -lidOpen * 0.62;
        giftLidRef.current.position.z = -lidOpen * 0.14;
      }

      if (giftParticlesRef.current) {
        const pos = giftParticlesRef.current.geometry.attributes
          .position as THREE.BufferAttribute;
        for (let i = 0; i < GIFT_PARTICLE_COUNT; i++) {
          const seed = giftSeeds[i];
          const cycle = (t * 0.55 + i * 0.17) % 1;
          const spread = 0.18 + cycle * 0.65;
          pos.setXYZ(
            i,
            Math.cos(seed + t * 0.5) * spread,
            0.15 + cycle * 1.1,
            Math.sin(seed + t * 0.5) * spread
          );
        }
        pos.needsUpdate = true;
      }
    }

    // Scene 4 (3): 3D phone showing flat QR plate + animated scan-beam plane
    if (phoneGroupRef.current) {
      const w3 = sceneWeight(p, 3);
      phoneGroupRef.current.visible = w3 > 0.02;
      phoneGroupRef.current.scale.setScalar(Math.max(0.001, w3));
      phoneGroupRef.current.rotation.y = px * 0.35 + Math.sin(t * 0.6) * 0.14;
      phoneGroupRef.current.rotation.x = py * 0.2 + 0.06;

      if (scanBeamRef.current) {
        scanBeamRef.current.position.y = Math.sin(t * 2.4) * 0.62;
      }
    }

    // Scene 5 (4): Ambient golden embers gently rising
    if (closingGroupRef.current && starParticlesRef.current) {
      const w4 = sceneWeight(p, 4);
      closingGroupRef.current.visible = w4 > 0.02 || p < 0.8;
      starParticlesRef.current.rotation.y = t * 0.05 + px * 0.12;
      starParticlesRef.current.rotation.x = py * 0.08;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Scene 1 + 5 backdrop ring */}
      <group ref={ringGroupRef}>
        <mesh>
          <torusGeometry args={[1.42, 0.045, 20, 72]} />
          <meshStandardMaterial
            color="#FFB255"
            emissive="#FF9632"
            emissiveIntensity={1.65}
            metalness={0.5}
            roughness={0.22}
          />
        </mesh>
        <mesh rotation={[0.42, -0.35, 0]}>
          <torusGeometry args={[1.68, 0.014, 12, 64]} />
          <meshBasicMaterial color="#FFB255" transparent opacity={0.42} />
        </mesh>
        <mesh rotation={[-0.35, 0.45, 0.2]}>
          <torusGeometry args={[1.15, 0.01, 12, 64]} />
          <meshBasicMaterial color="#F5F2EC" transparent opacity={0.22} />
        </mesh>
      </group>

      {/* Scene 2: Fanning stack of loyalty cards */}
      <group ref={cardsGroupRef} visible={false}>
        {[0, 1, 2].map((idx) => (
          <group
            key={idx}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
          >
            <mesh>
              <boxGeometry args={[1.55, 2.15, 0.045]} />
              <meshStandardMaterial
                color={idx === 1 ? "#1E1A22" : "#151218"}
                metalness={0.35}
                roughness={0.38}
              />
            </mesh>
            {/* Gold hairline frame */}
            <mesh position={[0, 0, 0.025]}>
              <boxGeometry args={[1.46, 2.06, 0.004]} />
              <meshBasicMaterial color="#FFB255" wireframe transparent opacity={0.38} />
            </mesh>
            {/* Header gold bar */}
            <mesh position={[0, 0.68, 0.03]}>
              <boxGeometry args={[0.92, 0.08, 0.01]} />
              <meshStandardMaterial
                color="#FFB255"
                emissive="#FFB255"
                emissiveIntensity={0.7}
              />
            </mesh>
            {/* Five mini stamp discs */}
            {[-0.44, -0.22, 0, 0.22, 0.44].map((sx, sIdx) => (
              <mesh
                key={sIdx}
                position={[sx, -0.05, 0.032]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.08, 0.08, 0.02, 18]} />
                <meshStandardMaterial
                  color={sIdx <= idx + 1 ? "#FFB255" : "#342F39"}
                  emissive={sIdx <= idx + 1 ? "#FFB255" : "#000000"}
                  emissiveIntensity={sIdx <= idx + 1 ? 0.65 : 0}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Scene 3: Connected 5 stamps + golden opening gift box */}
      <group ref={stampsGroupRef} visible={false}>
        {/* Glowing spine connecting 5 stamps */}
        <mesh position={[-0.25, 0, -0.02]}>
          <boxGeometry args={[2.3, 0.03, 0.02]} />
          <meshBasicMaterial color="#FFB255" transparent opacity={0.45} />
        </mesh>

        {[-1.35, -0.68, 0, 0.68].map((xPos, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              discRefs.current[idx] = el;
            }}
            position={[xPos, 0, 0.06]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.24, 0.24, 0.08, 24]} />
            <meshStandardMaterial
              color="#FFB255"
              emissive="#D97A24"
              emissiveIntensity={0.75}
              metalness={0.55}
              roughness={0.25}
            />
          </mesh>
        ))}

        {/* 5th element: 3D golden gift box + particle burst */}
        <group position={[1.38, -0.04, 0.1]}>
          <mesh>
            <boxGeometry args={[0.52, 0.42, 0.52]} />
            <meshStandardMaterial
              color="#FFB255"
              emissive="#FF9632"
              emissiveIntensity={0.8}
              metalness={0.6}
              roughness={0.22}
            />
          </mesh>
          <group ref={giftLidRef} position={[0, 0.24, 0]}>
            <mesh>
              <boxGeometry args={[0.58, 0.11, 0.58]} />
              <meshStandardMaterial
                color="#FFD08A"
                emissive="#FFB255"
                emissiveIntensity={0.65}
                metalness={0.55}
                roughness={0.2}
              />
            </mesh>
          </group>
          <points ref={giftParticlesRef}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[giftPositions, 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              color="#FFD28E"
              size={0.07}
              transparent
              opacity={0.9}
              sizeAttenuation
            />
          </points>
        </group>
      </group>

      {/* Scene 4: 3D smartphone displaying QR + laser scan-beam */}
      <group ref={phoneGroupRef} visible={false}>
        <mesh>
          <boxGeometry args={[1.45, 2.75, 0.12]} />
          <meshStandardMaterial color="#18161D" metalness={0.65} roughness={0.25} />
        </mesh>
        {/* Crisp white QR card inside phone screen */}
        <mesh position={[0, 0.06, 0.065]}>
          <planeGeometry args={[1.18, 1.18]} />
          <meshBasicMaterial map={qrTexture ?? undefined} color="#FFFFFF" />
        </mesh>
        {/* Animated golden scan beam */}
        <mesh ref={scanBeamRef} position={[0, 0, 0.08]}>
          <planeGeometry args={[1.28, 0.045]} />
          <meshBasicMaterial color="#FFB255" transparent opacity={0.92} />
        </mesh>
      </group>

      {/* Ambient dust */}
      <group ref={closingGroupRef}>
        <points ref={starParticlesRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[starPositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            color="#FFB255"
            size={0.04}
            transparent
            opacity={0.45}
            sizeAttenuation
          />
        </points>
      </group>
    </group>
  );
}

export default function LandingCanvas({
  scrollProgressRef,
  pointerRef,
  onSlowPerformance,
}: LandingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const onVisibility = () => {
      setTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { threshold: 0.01 }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  const active = inView && tabVisible;

  return (
    <div ref={containerRef} className="h-full w-full" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={active ? "always" : "never"}
        camera={{ position: [0, 0, 5.4], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.6} />
        <pointLight position={[3, 4, 4]} intensity={1.8} color="#FFB255" />
        <pointLight position={[-3, -2, 3]} intensity={0.7} color="#F5F2EC" />
        <StoryRig
          scrollProgressRef={scrollProgressRef}
          pointerRef={pointerRef}
          onSlowPerformance={onSlowPerformance}
        />
      </Canvas>
    </div>
  );
}
