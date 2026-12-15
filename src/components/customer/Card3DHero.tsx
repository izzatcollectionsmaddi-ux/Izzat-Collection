"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface Card3DHeroProps {
  stampCount: number;
  stampsRequired: number;
  isUnlocked: boolean;
  tiltRef: React.MutableRefObject<{ x: number; y: number }>;
  onSlowPerformance: () => void;
}

const CONFETTI_COUNT = 32;

function CardStage({
  stampCount,
  stampsRequired,
  isUnlocked,
  tiltRef,
  onSlowPerformance,
}: Card3DHeroProps) {
  const cardGroupRef = useRef<THREE.Group>(null);
  const discRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lidRef = useRef<THREE.Group>(null);
  const confettiRef = useRef<THREE.Points>(null);

  const pressClock = useRef(0);
  const fpsAcc = useRef({ time: 0, frames: 0, slow: 0, reported: false });

  const { confettiPositions, confettiColors, confettiSeeds } = useMemo(() => {
    const positions = new Float32Array(CONFETTI_COUNT * 3);
    const colors = new Float32Array(CONFETTI_COUNT * 3);
    const seeds = new Float32Array(CONFETTI_COUNT);
    const palette = [
      new THREE.Color("#FFB255"),
      new THREE.Color("#FFE09A"),
      new THREE.Color("#F5F2EC"),
      new THREE.Color("#FF8C3A"),
    ];
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const a = (i / CONFETTI_COUNT) * Math.PI * 2;
      seeds[i] = a;
      positions[i * 3] = Math.cos(a) * 0.2;
      positions[i * 3 + 1] = 0.05;
      positions[i * 3 + 2] = Math.sin(a) * 0.2;
      const col = palette[i % palette.length];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    return {
      confettiPositions: positions,
      confettiColors: colors,
      confettiSeeds: seeds,
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const fps = fpsAcc.current;
    fps.time += delta;
    fps.frames += 1;
    if (fps.time >= 1.5 && !fps.reported) {
      if (fps.frames / fps.time < 22) {
        fps.slow += 1;
        if (fps.slow >= 2) {
          fps.reported = true;
          onSlowPerformance();
        }
      } else {
        fps.slow = 0;
      }
      fps.time = 0;
      fps.frames = 0;
    }

    pressClock.current += dt;
    const t = state.clock.elapsedTime;

    // Gentle gyro + drag 3D card tilt
    if (cardGroupRef.current) {
      const targetRotY = tiltRef.current.x * 0.36 + Math.sin(t * 0.7) * 0.04;
      const targetRotX = -tiltRef.current.y * 0.26 + Math.cos(t * 0.6) * 0.03;
      cardGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        cardGroupRef.current.rotation.y,
        targetRotY,
        0.1
      );
      cardGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        cardGroupRef.current.rotation.x,
        targetRotX,
        0.1
      );
    }

    // Physical stamp press-in animation for the newest filled stamp
    const newestIdx = stampCount - 1;
    discRefs.current.forEach((disc, idx) => {
      if (!disc) return;
      const filled = idx < stampCount;
      if (filled && idx === newestIdx) {
        // Press down smoothly over first ~0.7s, then settle
        const p = Math.min(1, pressClock.current / 0.65);
        const overshoot = Math.sin(p * Math.PI) * 0.14;
        const zOffset = THREE.MathUtils.lerp(0.32, 0.075, p) - overshoot * 0.25;
        const sc = 1 + overshoot * 0.45;
        disc.position.z = zOffset;
        disc.scale.setScalar(sc);
      } else {
        disc.position.z = filled ? 0.075 : 0.045;
        disc.scale.setScalar(1);
      }
    });

    // Opening golden gift box when complete
    if (isUnlocked && lidRef.current) {
      const openWave = 0.85 + Math.sin(t * 2.1) * 0.12;
      lidRef.current.position.y = 0.28 + openWave * 0.16;
      lidRef.current.rotation.x = -0.58 * openWave;
      lidRef.current.position.z = -0.11;
    }

    // Confetti & golden light burst particles when unlocked
    if (isUnlocked && confettiRef.current) {
      const pos = confettiRef.current.geometry.attributes
        .position as THREE.BufferAttribute;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const seed = confettiSeeds[i];
        const cycle = (t * 0.55 + (i % 7) * 0.14) % 1;
        const rad = 0.22 + cycle * 0.95;
        pos.setXYZ(
          i,
          Math.cos(seed + t * 0.6) * rad,
          -0.05 + Math.sin(cycle * Math.PI) * 0.95,
          Math.sin(seed + t * 0.6) * rad * 0.6 + 0.12
        );
      }
      pos.needsUpdate = true;
    }
  });

  const safeCount = Math.max(2, Math.min(10, stampsRequired));
  const spacing = safeCount <= 5 ? 0.48 : 2.1 / (safeCount - 1);
  const startX = -((safeCount - 1) * spacing) / 2;

  return (
    <group ref={cardGroupRef}>
      {/* Brushed obsidian plaque */}
      <mesh>
        <boxGeometry args={[3.35, 1.35, 0.06]} />
        <meshStandardMaterial
          color="#17141C"
          metalness={0.55}
          roughness={0.32}
        />
      </mesh>
      {/* Warm gold outer outline */}
      <mesh position={[0, 0, 0.032]}>
        <boxGeometry args={[3.22, 1.22, 0.004]} />
        <meshBasicMaterial color="#FFB255" wireframe transparent opacity={0.34} />
      </mesh>

      {/* Connected track rail */}
      <mesh position={[0, -0.06, 0.036]}>
        <boxGeometry args={[(safeCount - 1) * spacing, 0.025, 0.01]} />
        <meshBasicMaterial color="#FFB255" transparent opacity={0.45} />
      </mesh>

      {/* 3D Stamp Discs or Opening Golden Gift Box on completion */}
      {!isUnlocked ? (
        Array.from({ length: safeCount }).map((_, idx) => {
          const filled = idx < stampCount;
          const isGoal = idx === safeCount - 1;
          return (
            <mesh
              key={idx}
              ref={(el) => {
                discRefs.current[idx] = el;
              }}
              position={[startX + idx * spacing, -0.06, filled ? 0.075 : 0.045]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[isGoal ? 0.19 : 0.16, isGoal ? 0.19 : 0.16, 0.055, 24]} />
              <meshStandardMaterial
                color={filled ? "#FFB255" : isGoal ? "#4B3A24" : "#2D2933"}
                emissive={filled ? "#D97A24" : "#000000"}
                emissiveIntensity={filled ? 0.72 : 0}
                metalness={0.62}
                roughness={0.22}
              />
            </mesh>
          );
        })
      ) : (
        <group position={[0, -0.1, 0.18]}>
          {/* Gift box base */}
          <mesh>
            <boxGeometry args={[0.56, 0.44, 0.56]} />
            <meshStandardMaterial
              color="#FFB255"
              emissive="#D97A24"
              emissiveIntensity={0.78}
              metalness={0.65}
              roughness={0.22}
            />
          </mesh>
          {/* Hinged gold lid */}
          <group ref={lidRef} position={[0, 0.26, 0]}>
            <mesh>
              <boxGeometry args={[0.62, 0.1, 0.62]} />
              <meshStandardMaterial
                color="#FFD59A"
                emissive="#FFB255"
                emissiveIntensity={0.68}
                metalness={0.55}
                roughness={0.2}
              />
            </mesh>
          </group>
          {/* Confetti particles */}
          <points ref={confettiRef}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[confettiPositions, 3]}
              />
              <bufferAttribute
                attach="attributes-color"
                args={[confettiColors, 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              vertexColors
              size={0.07}
              transparent
              opacity={0.95}
              sizeAttenuation
            />
          </points>
        </group>
      )}
    </group>
  );
}

export default function Card3DHero(props: Card3DHeroProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [visibleTab, setVisibleTab] = useState(true);

  useEffect(() => {
    const onVis = () => setVisibleTab(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className="h-36 w-full sm:h-44" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={inView && visibleTab ? "always" : "never"}
        camera={{ position: [0, 0.1, 3.1], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.75} />
        <pointLight position={[2.5, 3, 4]} intensity={1.75} color="#FFB255" />
        <pointLight position={[-2.5, -1, 3]} intensity={0.7} color="#F5F2EC" />
        <CardStage {...props} />
      </Canvas>
    </div>
  );
}
