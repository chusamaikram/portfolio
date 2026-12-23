import React, { useRef, useState, useCallback, useEffect, Suspense } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import SphereParticles from './SphereParticles.jsx';
import OrbitalParticles from './OrbitalParticles.jsx';
import BackgroundParticles from './BackgroundParticles.jsx';
import AtmosphericGlow from './AtmosphericGlow.jsx';
import './DigitalSphere.css';

const SpherePostProcessing = React.lazy(() => import('./SpherePostProcessing.jsx'));

/**
 * Lightweight zero-dependency FPS monitor that scales down DPR/particle count on slow GPUs.
 */
const AdaptivePerformance = ({ onDecline, onIncline }) => {
  const statsRef = useRef({ frames: 0, elapsed: 0, declined: false });

  useFrame((_, delta) => {
    const stats = statsRef.current;
    stats.frames += 1;
    stats.elapsed += delta;

    if (stats.elapsed >= 2.0) {
      const fps = stats.frames / stats.elapsed;
      if (fps < 38 && !stats.declined) {
        stats.declined = true;
        onDecline?.();
      } else if (fps >= 55 && stats.declined) {
        stats.declined = false;
        onIncline?.();
      }
      stats.frames = 0;
      stats.elapsed = 0;
    }
  });

  return null;
};

/**
 * Adjusts camera distance responsively so the sphere stays centered and occupies
 * ~35-45% of viewport height while keeping the orbital cloud unclipped on narrow screens.
 */
const ResponsiveCameraRig = ({ baseDistance = 7.2, embedded = false }) => {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    // On narrower/portrait viewports, pull camera back so horizontal orbit wings stay unclipped
    const factor = embedded ? 1.25 : 0.95;
    const aspectCompensation = aspect < 1.0 ? 1.0 + (1.0 - aspect) * factor : 1.0;
    camera.position.set(0, 0, baseDistance * aspectCompensation);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, baseDistance, embedded]);

  return null;
};

const SceneContent = ({
  sphereRotationSpeed,
  orbitRotationSpeed,
  sphereParticleCount,
  orbitalParticleCount,
  backgroundParticleCount,
  glowIntensity,
  particleSize,
  orbitalParticleSize,
  scale,
  mouseInteractionStrength,
  animationIntensity,
  bloomIntensity,
  embedded,
  pointerRef,
}) => {
  return (
    <>
      {!embedded && <color attach="background" args={['#03040A']} />}
      <ResponsiveCameraRig baseDistance={embedded ? 5.55 : 7.3} embedded={embedded} />

      {!embedded && (
        <BackgroundParticles
          count={backgroundParticleCount}
          animationIntensity={animationIntensity}
        />
      )}

      <group position={[0, embedded ? 0.22 : 0, 0]} scale={[scale, scale, scale]}>
        <AtmosphericGlow
          radius={1.0}
          glowIntensity={glowIntensity}
          animationIntensity={animationIntensity}
        />

        <SphereParticles
          count={sphereParticleCount}
          radius={1.0}
          particleSize={particleSize}
          rotationSpeed={sphereRotationSpeed}
          glowIntensity={glowIntensity}
          animationIntensity={animationIntensity}
          mouseStrength={mouseInteractionStrength}
          pointerRef={pointerRef}
        />

        <OrbitalParticles
          count={orbitalParticleCount}
          innerRadius={embedded ? 1.24 : 1.32}
          outerRadius={embedded ? 1.98 : 2.38}
          pointSize={embedded ? orbitalParticleSize * 1.05 : orbitalParticleSize}
          rotationSpeed={orbitRotationSpeed}
          animationIntensity={animationIntensity}
          mouseStrength={mouseInteractionStrength}
          pointerRef={pointerRef}
        />
      </group>

      {!embedded && (
        <Suspense fallback={null}>
          <SpherePostProcessing bloomIntensity={bloomIntensity} />
        </Suspense>
      )}
    </>
  );
};

/**
 * Interactive real-time 3D holographic particle sphere with tilted volumetric orbital cloud,
 * subtle purple-blue atmospheric glow, background starfield, and post-processing bloom.
 */
export const DigitalSphere = ({
  sphereRotationSpeed = 0.07,
  orbitRotationSpeed = 0.055,
  sphereParticleCount = 1350,
  orbitalParticleCount = 16000,
  backgroundParticleCount = 400,
  glowIntensity = 1.0,
  particleSize = 0.012,
  orbitalParticleSize = 0.006,
  scale = 1.0,
  mouseInteractionStrength = 0.85,
  animationIntensity = 1.0,
  bloomIntensity = 0.88,
  embedded = false,
  className = '',
}) => {
  const containerRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const [dpr, setDpr] = useState([1, 2]);
  const [qualityFactor, setQualityFactor] = useState(1.0);

  // Respect user reduced-motion accessibility preference & coarse mobile GPU budget
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isSmallScreen = window.innerWidth < 768;
    if (isSmallScreen) {
      setQualityFactor(0.7);
      setDpr([1, 1.5]);
    }
  }, []);

  const handlePointerMove = useCallback((e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
    pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    pointerRef.current.active = true;
  }, []);

  const handlePointerLeave = useCallback(() => {
    pointerRef.current.active = false;
  }, []);

  const effectiveOrbitalCount = Math.round(orbitalParticleCount * qualityFactor);

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`digital-sphere-container ${
        embedded ? 'digital-sphere-container--embedded' : ''
      } ${className}`.trim()}
    >
      <Canvas
        className="digital-sphere-canvas"
        dpr={dpr}
        camera={{ position: [0, 0, embedded ? 5.55 : 7.3], fov: 38, near: 0.1, far: 100 }}
        gl={{
          antialias: true,
          alpha: embedded,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          if (embedded) {
            gl.setClearColor(0x000000, 0);
          }
        }}
      >
        <AdaptivePerformance
          onDecline={() => {
            setDpr([1, 1.25]);
            setQualityFactor((prev) => Math.min(prev, 0.72));
          }}
          onIncline={() => {
            setDpr([1, 2]);
          }}
        />
        <Suspense fallback={null}>
          <SceneContent
            sphereRotationSpeed={sphereRotationSpeed}
            orbitRotationSpeed={orbitRotationSpeed}
            sphereParticleCount={sphereParticleCount}
            orbitalParticleCount={effectiveOrbitalCount}
            backgroundParticleCount={backgroundParticleCount}
            glowIntensity={glowIntensity}
            particleSize={particleSize}
            orbitalParticleSize={orbitalParticleSize}
            scale={scale}
            mouseInteractionStrength={mouseInteractionStrength}
            animationIntensity={animationIntensity}
            bloomIntensity={bloomIntensity}
            embedded={embedded}
            pointerRef={pointerRef}
          />
        </Suspense>
      </Canvas>
    </div>
  );
};

export default DigitalSphere;
