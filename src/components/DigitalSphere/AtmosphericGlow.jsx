import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const CORE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

// Dark translucent inner core that occludes back-side hexagons & lends deep indigo body shadow
const CORE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uKeyLightDir;
  uniform float uGlowIntensity;
  uniform float uBreathing;

  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);

    float lightDot = smoothstep(-0.5, 0.9, dot(N, L));
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);

    vec3 deepShadow = vec3(0.018, 0.035, 0.085);
    vec3 innerCobalt = vec3(0.06, 0.22, 0.48);
    vec3 rimGlow = vec3(0.14, 0.72, 0.92);

    vec3 col = mix(deepShadow, innerCobalt, lightDot * 0.65);
    col += rimGlow * fresnel * (0.28 + 0.55 * lightDot) * uGlowIntensity * uBreathing;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Soft outer translucent atmospheric shell just beyond the hexagonal surface tiles
const SHELL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uKeyLightDir;
  uniform float uGlowIntensity;
  uniform float uBreathing;

  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 2.2) * smoothstep(0.0, 0.35, ndotv);
    float lightBias = 0.42 + 0.58 * smoothstep(-0.4, 0.85, dot(N, L));

    vec3 shellCol = vec3(0.18, 0.76, 0.95);
    float alpha = rim * 0.30 * lightBias * uGlowIntensity * uBreathing;

    gl_FragColor = vec4(shellCol, alpha);
  }
`;

const HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Wide soft radial atmospheric glow halo extending smoothly into the dark background
const HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform float uGlowIntensity;
  uniform float uBreathing;

  varying vec2 vUv;

  void main() {
    // Offset slightly toward upper-left key highlight for natural volumetric lighting
    vec2 centered = (vUv - vec2(0.48, 0.52)) * 2.0;
    float dist = length(centered);
    if (dist > 1.0) discard;

    float radial = exp(-dist * dist * 5.2) * smoothstep(1.0, 0.25, dist);
    vec3 innerCol = vec3(0.13, 0.74, 0.92);
    vec3 outerCol = vec3(0.15, 0.38, 0.88);
    vec3 col = mix(innerCol, outerCol, smoothstep(0.15, 0.85, dist));

    float alpha = radial * 0.34 * uGlowIntensity * uBreathing;
    gl_FragColor = vec4(col, alpha);
  }
`;

const KEY_LIGHT_DIR = new THREE.Vector3(-0.62, 0.54, 0.57).normalize();

/**
 * Multi-layered atmospheric glow system:
 * 1. Dark indigo inner core (occludes back-hemisphere tiles cleanly)
 * 2. Translucent outer atmospheric shell just outside the surface particles
 * 3. Soft radial halo plane with ultra-subtle breathing modulation
 */
export const AtmosphericGlow = ({
  radius = 1.0,
  glowIntensity = 1.0,
  animationIntensity = 1.0,
}) => {
  const haloRef = useRef(null);

  const { coreGeom, shellGeom, haloGeom, coreMat, shellMat, haloMat } = useMemo(() => {
    const cGeom = new THREE.SphereGeometry(radius * 0.962, 64, 64);
    const sGeom = new THREE.SphereGeometry(radius * 1.135, 64, 64);
    const hGeom = new THREE.PlaneGeometry(radius * 5.2, radius * 5.2);

    const cMat = new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: CORE_FRAGMENT_SHADER,
      depthWrite: true,
      depthTest: true,
      uniforms: {
        uKeyLightDir: { value: KEY_LIGHT_DIR.clone() },
        uGlowIntensity: { value: glowIntensity },
        uBreathing: { value: 1.0 },
      },
    });

    const sMat = new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: SHELL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uKeyLightDir: { value: KEY_LIGHT_DIR.clone() },
        uGlowIntensity: { value: glowIntensity },
        uBreathing: { value: 1.0 },
      },
    });

    const hMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX_SHADER,
      fragmentShader: HALO_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uGlowIntensity: { value: glowIntensity },
        uBreathing: { value: 1.0 },
      },
    });

    return {
      coreGeom: cGeom,
      shellGeom: sGeom,
      haloGeom: hGeom,
      coreMat: cMat,
      shellMat: sMat,
      haloMat: hMat,
    };
  }, [radius]);

  useEffect(() => {
    coreMat.uniforms.uGlowIntensity.value = glowIntensity;
    shellMat.uniforms.uGlowIntensity.value = glowIntensity;
    haloMat.uniforms.uGlowIntensity.value = glowIntensity;
  }, [coreMat, shellMat, haloMat, glowIntensity]);

  useEffect(() => {
    return () => {
      coreGeom.dispose();
      shellGeom.dispose();
      haloGeom.dispose();
      coreMat.dispose();
      shellMat.dispose();
      haloMat.dispose();
    };
  }, [coreGeom, shellGeom, haloGeom, coreMat, shellMat, haloMat]);

  useFrame(({ clock, camera }) => {
    const t = clock.getElapsedTime();
    // Extremely subtle breathing effect on glow intensity only (never pulses sphere size)
    const breathing = 1.0 + Math.sin(t * 0.72) * 0.08 * animationIntensity;

    coreMat.uniforms.uBreathing.value = breathing;
    shellMat.uniforms.uBreathing.value = breathing;
    haloMat.uniforms.uBreathing.value = breathing;

    if (haloRef.current) {
      haloRef.current.quaternion.copy(camera.quaternion);
    }
  });

  return (
    <group>
      {/* 1. Inner dark-indigo core sphere */}
      <mesh geometry={coreGeom} material={coreMat} />

      {/* 2. Soft outer translucent atmospheric shell */}
      <mesh geometry={shellGeom} material={shellMat} />

      {/* 3. Wide radial atmospheric halo behind core */}
      <mesh ref={haloRef} position={[0, 0, -0.35]} geometry={haloGeom} material={haloMat} />
    </group>
  );
};

export default AtmosphericGlow;
