import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const BG_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uAnimationIntensity;

  varying float vAlpha;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.78 + 0.22 * sin(uTime * 0.7 + aPhase) * uAnimationIntensity;
    vAlpha = aAlpha * twinkle;

    gl_PointSize = clamp(aSize * uPixelRatio * (12.0 / max(-mvPosition.z, 1.0)), 0.8, 5.5);
  }
`;

const BG_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    float falloff = exp(-dist * dist * 16.0);
    gl_FragColor = vec4(vec3(0.72, 0.90, 1.0), falloff * vAlpha);
  }
`;

function seededVal(seed) {
  const x = Math.sin(seed * 73.156 + 19.31) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Subtle deep-space background starfield of sparse, tiny, dim particles.
 */
export const BackgroundParticles = ({
  count = 400,
  animationIntensity = 1.0,
}) => {
  const pointsRef = useRef(null);

  const geometry = useMemo(() => {
    const safeCount = Math.max(50, Math.floor(count));
    const positions = new Float32Array(safeCount * 3);
    const sizes = new Float32Array(safeCount);
    const alphas = new Float32Array(safeCount);
    const phases = new Float32Array(safeCount);

    for (let i = 0; i < safeCount; i++) {
      const i3 = i * 3;
      const s = i * 4.71 + 2.0;

      // Distribute on a distant background shell behind and around the scene
      const r = 10.0 + seededVal(s) * 14.0;
      const theta = seededVal(s + 0.21) * Math.PI * 2;
      const cosPhi = seededVal(s + 0.43) * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));

      positions[i3] = r * sinPhi * Math.cos(theta);
      positions[i3 + 1] = r * cosPhi;
      positions[i3 + 2] = -Math.abs(r * sinPhi * Math.sin(theta)) - 2.0;

      // Mostly very tiny dim stars, with a tiny fraction slightly softer
      const isSoft = seededVal(s + 0.67) > 0.96;
      sizes[i] = isSoft ? 2.6 + seededVal(s + 0.79) * 1.4 : 0.8 + seededVal(s + 0.79) * 1.1;
      alphas[i] = isSoft ? 0.22 : 0.10 + seededVal(s + 0.91) * 0.24;
      phases[i] = seededVal(s + 1.03) * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.computeBoundingSphere();
    return geom;
  }, [count]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: BG_VERTEX_SHADER,
      fragmentShader: BG_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uAnimationIntensity: { value: animationIntensity },
      },
    });
  }, []);

  useEffect(() => {
    material.uniforms.uAnimationIntensity.value = animationIntensity;
  }, [material, animationIntensity]);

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
    material.uniforms.uTime.value = state.clock.getElapsedTime();
    material.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);

    if (pointsRef.current) {
      pointsRef.current.rotation.y += dt * 0.005 * animationIntensity;
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
};

export default BackgroundParticles;
