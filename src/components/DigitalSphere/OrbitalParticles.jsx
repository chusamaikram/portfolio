import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import particleVertexShader from './shaders/particleVertex.glsl?raw';
import particleFragmentShader from './shaders/particleFragment.glsl?raw';

// Box-Muller Gaussian random helper using deterministic seed
function seededRandom(seed) {
  const x = Math.sin(seed * 91.3458 + 14.1234) * 47453.5453;
  return x - Math.floor(x);
}

function seededGaussian(seedA, seedB) {
  const u1 = Math.max(1e-5, seededRandom(seedA));
  const u2 = seededRandom(seedB);
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Volumetric tilted orbital particle cloud surrounding the central sphere.
 * Combines a dense primary orbital plane, secondary above/below cloud layers,
 * fine peripheral dust, and subtle azimuthal density variations.
 */
export const OrbitalParticles = ({
  count = 16000,
  innerRadius = 1.32,
  outerRadius = 2.38,
  pointSize = 0.006,
  rotationSpeed = 0.042,
  animationIntensity = 1.0,
  mouseStrength = 0.85,
  pointerRef,
}) => {
  const tiltGroupRef = useRef(null);
  const pointsRef = useRef(null);
  const smoothedMouseRef = useRef({ x: 0, y: 0 });
  const { gl } = useThree();

  const geometry = useMemo(() => {
    const safeCount = Math.max(1000, Math.floor(count));
    const positions = new Float32Array(safeCount * 3);
    const colors = new Float32Array(safeCount * 3);
    const sizes = new Float32Array(safeCount);
    const alphas = new Float32Array(safeCount);
    const phases = new Float32Array(safeCount);
    const orbitRadii = new Float32Array(safeCount);

    const colIceSky = new THREE.Color('#f0f9ff');
    const colSkyLight = new THREE.Color('#67e8f9');
    const colSkyMid = new THREE.Color('#38bdf8');
    const colElectricBlue = new THREE.Color('#7dd3fc');
    const tempCol = new THREE.Color();

    const midRadius = (innerRadius + outerRadius) * 0.5;
    const bandHalfWidth = (outerRadius - innerRadius) * 0.5;

    for (let i = 0; i < safeCount; i++) {
      const i3 = i * 3;
      const s0 = i * 7.13 + 1.0;
      const layerRoll = seededRandom(s0);
      const baseTheta = seededRandom(s0 + 0.17) * Math.PI * 2;

      // Subtle density clumping along azimuth so ring looks organic rather than uniform noise
      const clumpShift = Math.sin(baseTheta * 3.0 + 0.8) * 0.16 + Math.cos(baseTheta * 5.0) * 0.08;
      const theta = baseTheta + clumpShift;

      let r = midRadius;
      let y = 0;
      let alpha = 0.5;
      let size = 1.0;

      if (layerRoll < 0.62) {
        // Layer 1: Primary concentrated elliptical orbital band
        const gRad = seededGaussian(s0 + 0.31, s0 + 0.43);
        const uRad = (seededRandom(s0 + 0.51) - 0.5) * 2.0;
        r = midRadius + gRad * bandHalfWidth * 0.42 + uRad * bandHalfWidth * 0.38;
        r = THREE.MathUtils.clamp(r, innerRadius * 0.96, outerRadius * 1.04);

        const gVert = seededGaussian(s0 + 0.61, s0 + 0.73);
        y = gVert * 0.042;

        // Taper alpha gently near inner and outer edges
        const edgeDist = Math.abs(r - midRadius) / bandHalfWidth;
        const edgeFade = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 0.65, 1.2);
        alpha = (0.48 + seededRandom(s0 + 0.83) * 0.50) * (0.55 + 0.45 * edgeFade);
        size = 0.85 + Math.pow(seededRandom(s0 + 0.91), 2.2) * 1.75;
      } else if (layerRoll < 0.87) {
        // Layer 2: Secondary volumetric cloud scattered above and below orbital plane
        const uRad = seededRandom(s0 + 1.13);
        r = THREE.MathUtils.lerp(innerRadius * 0.9, outerRadius * 1.08, uRad);
        const gVert = seededGaussian(s0 + 1.29, s0 + 1.41);
        y = gVert * 0.125;

        const vertFade = Math.exp(-Math.abs(y) * 4.5);
        alpha = (0.28 + seededRandom(s0 + 1.53) * 0.46) * vertFade;
        size = 0.72 + Math.pow(seededRandom(s0 + 1.67), 2.0) * 1.45;
      } else if (layerRoll < 0.96) {
        // Layer 3: Fine peripheral halo particles staying crisp toward outer rim
        const uRad = Math.pow(seededRandom(s0 + 2.11), 0.7);
        r = THREE.MathUtils.lerp(outerRadius * 0.88, outerRadius * 1.18, uRad);
        y = seededGaussian(s0 + 2.23, s0 + 2.37) * 0.15;
        const outerFade = 1.0 - THREE.MathUtils.smoothstep(r, outerRadius * 0.96, outerRadius * 1.22);
        alpha = (0.22 + seededRandom(s0 + 2.49) * 0.36) * outerFade;
        size = 0.65 + seededRandom(s0 + 2.61) * 1.15;
      } else {
        // Layer 4: Delicate inner gap wisps bridging toward the central sphere
        r = THREE.MathUtils.lerp(innerRadius * 0.82, innerRadius * 1.08, seededRandom(s0 + 3.07));
        y = seededGaussian(s0 + 3.19, s0 + 3.31) * 0.08;
        alpha = 0.10 + seededRandom(s0 + 3.43) * 0.24;
        size = 0.55 + seededRandom(s0 + 3.59) * 0.85;
      }

      // Subtle elliptical eccentricity for a natural orbital cloud silhouette
      const x = Math.cos(theta) * r * 1.04;
      const z = Math.sin(theta) * r * 0.96;

      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;

      orbitRadii[i] = r;
      phases[i] = seededRandom(s0 + 4.01) * Math.PI * 2;
      alphas[i] = alpha;
      sizes[i] = size;

      // Color gradient: lighter icy sky-cyan pinpoints mixed with soft sky & blue dust for contrast against the deeper sphere
      const colorRoll = seededRandom(s0 + 4.27);
      if (colorRoll > 0.80) {
        tempCol.copy(colIceSky);
      } else if (colorRoll > 0.42) {
        tempCol.copy(colSkyLight);
      } else if (colorRoll > 0.14) {
        tempCol.copy(colSkyMid);
      } else {
        tempCol.copy(colElectricBlue);
      }

      colors[i3] = tempCol.r;
      colors[i3 + 1] = tempCol.g;
      colors[i3 + 2] = tempCol.b;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aOrbitRadius', new THREE.BufferAttribute(orbitRadii, 1));
    geom.computeBoundingSphere();
    return geom;
  }, [count, innerRadius, outerRadius]);

  const material = useMemo(() => {
    const pixelRatio = Math.min(gl.getPixelRatio(), 2);
    // Normalize point size relative to 0.006 default
    const normalizedPointSize = (pointSize / 0.006) * 2.15;

    return new THREE.ShaderMaterial({
      vertexShader: particleVertexShader,
      fragmentShader: particleFragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uPointSize: { value: normalizedPointSize },
        uAnimationIntensity: { value: animationIntensity },
        uOrbitDirection: { value: Math.sign(rotationSpeed) || 1 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uMouseStrength: { value: mouseStrength },
      },
    });
  }, [gl]);

  useEffect(() => {
    material.uniforms.uPointSize.value = (pointSize / 0.006) * 2.15;
    material.uniforms.uAnimationIntensity.value = animationIntensity;
    material.uniforms.uOrbitDirection.value = Math.sign(rotationSpeed) || 1;
    material.uniforms.uMouseStrength.value = mouseStrength;
  }, [material, pointSize, animationIntensity, rotationSpeed, mouseStrength]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.getElapsedTime();

    material.uniforms.uTime.value = elapsed;
    material.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);

    const targetX = pointerRef?.current?.active ? pointerRef.current.x : 0;
    const targetY = pointerRef?.current?.active ? pointerRef.current.y : 0;
    const damp = 1 - Math.exp(-3.0 * dt);
    smoothedMouseRef.current.x = THREE.MathUtils.lerp(smoothedMouseRef.current.x, targetX, damp);
    smoothedMouseRef.current.y = THREE.MathUtils.lerp(smoothedMouseRef.current.y, targetY, damp);

    material.uniforms.uMouse.value.set(
      smoothedMouseRef.current.x,
      smoothedMouseRef.current.y
    );

    // Independent continuous anti-clockwise orbital rotation (opposite to the central sphere)
    if (pointsRef.current) {
      pointsRef.current.rotation.y += dt * rotationSpeed;
    }

    // Tilted diagonal orientation matching reference video (+X pitch toward viewer, +Z roll up-right)
    if (tiltGroupRef.current) {
      const baseTiltX = 0.36;
      const baseTiltZ = 0.33;
      const subtlePrecession = Math.sin(elapsed * 0.14) * 0.025 * animationIntensity;

      tiltGroupRef.current.rotation.x =
        baseTiltX + subtlePrecession - smoothedMouseRef.current.y * 0.09 * mouseStrength;
      tiltGroupRef.current.rotation.z =
        baseTiltZ + smoothedMouseRef.current.x * 0.07 * mouseStrength;
    }
  });

  return (
    <group ref={tiltGroupRef} rotation={[0.36, 0, 0.33]}>
      <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
};

export default OrbitalParticles;
