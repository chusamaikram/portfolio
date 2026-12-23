import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import sphereVertexShader from './shaders/sphereVertex.glsl?raw';
import sphereFragmentShader from './shaders/sphereFragment.glsl?raw';

const UP_VECTOR = new THREE.Vector3(0, 1, 0);
const KEY_LIGHT_DIR = new THREE.Vector3(-0.62, 0.54, 0.57).normalize();
const HIGHLIGHT_COLOR = new THREE.Color('#66b8d9');
const MID_COLOR = new THREE.Color('#2d5494');
const SHADOW_COLOR = new THREE.Color('#070d1f');
const RIM_COLOR = new THREE.Color('#549ec9');

/**
 * Renders the central holographic sphere constructed from thousands of
 * uniformly distributed 3D circular disc elements along a Fibonacci lattice.
 */
export const SphereParticles = ({
  count = 1350,
  radius = 1.0,
  particleSize = 0.012,
  rotationSpeed = 0.075,
  glowIntensity = 1.0,
  animationIntensity = 1.0,
  mouseStrength = 0.85,
  pointerRef,
}) => {
  const groupRef = useRef(null);
  const meshRef = useRef(null);
  const smoothedMouseRef = useRef({ x: 0, y: 0 });

  // Deterministic pseudo-random generator for stable visual distribution
  const { geometry, matrices, seeds, sphereNormals } = useMemo(() => {
    const safeCount = Math.max(200, Math.floor(count));
    const pitch = Math.sqrt((4 * Math.PI * radius * radius) / safeCount);
    const sizeMultiplier = particleSize / 0.012;
    const discRadius = pitch * 0.375 * sizeMultiplier;
    const discHeight = discRadius * 1.28;

    // 28-segment cylinder forms crisp circular 3D discs with smooth rounded rims
    const geom = new THREE.CylinderGeometry(discRadius, discRadius * 0.94, discHeight, 28, 1);

    const matArray = new Float32Array(safeCount * 16);
    const seedArray = new Float32Array(safeCount);
    const normalArray = new Float32Array(safeCount * 3);

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const dummy = new THREE.Object3D();
    const normal = new THREE.Vector3();
    const quat = new THREE.Quaternion();

    for (let i = 0; i < safeCount; i++) {
      const y = 1 - (i / (safeCount - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;

      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      normal.set(x, y, z).normalize();

      // Orient prism +Y axis along outward spherical normal
      quat.setFromUnitVectors(UP_VECTOR, normal);
      dummy.position.copy(normal).multiplyScalar(radius);
      dummy.quaternion.copy(quat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dummy.matrix.toArray(matArray, i * 16);

      normalArray[i * 3] = normal.x;
      normalArray[i * 3 + 1] = normal.y;
      normalArray[i * 3 + 2] = normal.z;

      // Deterministic hash seed in [0, 1]
      const hash = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      seedArray[i] = hash - Math.floor(hash);
    }

    geom.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedArray, 1));
    geom.setAttribute('aSphereNormal', new THREE.InstancedBufferAttribute(normalArray, 3));

    return {
      geometry: geom,
      matrices: matArray,
      seeds: seedArray,
      sphereNormals: normalArray,
    };
  }, [count, radius, particleSize]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: sphereVertexShader,
      fragmentShader: sphereFragmentShader,
      transparent: true,
      depthWrite: true,
      depthTest: true,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uGlowIntensity: { value: glowIntensity },
        uAnimationIntensity: { value: animationIntensity },
        uKeyLightDir: { value: KEY_LIGHT_DIR.clone() },
        uHighlightColor: { value: HIGHLIGHT_COLOR.clone() },
        uMidColor: { value: MID_COLOR.clone() },
        uShadowColor: { value: SHADOW_COLOR.clone() },
        uRimColor: { value: RIM_COLOR.clone() },
      },
    });
  }, []);

  // Populate instance matrices on mount / count change
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const tempMat = new THREE.Matrix4();
    const safeCount = Math.max(200, Math.floor(count));
    for (let i = 0; i < safeCount; i++) {
      tempMat.fromArray(matrices, i * 16);
      mesh.setMatrixAt(i, tempMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices, count]);

  // Sync dynamic uniform props without recreating shader material
  useEffect(() => {
    material.uniforms.uGlowIntensity.value = glowIntensity;
    material.uniforms.uAnimationIntensity.value = animationIntensity;
  }, [material, glowIntensity, animationIntensity]);

  // Clean up GPU resources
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

    if (meshRef.current) {
      // Smooth continuous clockwise rotation around vertical axis
      meshRef.current.rotation.y -= dt * rotationSpeed;
    }

    if (groupRef.current) {
      // Smoothly interpolate cursor influence, returning to 0 when cursor leaves
      const targetX = pointerRef?.current?.active ? pointerRef.current.x : 0;
      const targetY = pointerRef?.current?.active ? pointerRef.current.y : 0;

      const damp = 1 - Math.exp(-3.5 * dt);
      smoothedMouseRef.current.x = THREE.MathUtils.lerp(smoothedMouseRef.current.x, targetX, damp);
      smoothedMouseRef.current.y = THREE.MathUtils.lerp(smoothedMouseRef.current.y, targetY, damp);

      // Subtle organic secondary motion + damped cursor rotational influence
      const organicTiltX = Math.sin(elapsed * 0.22) * 0.045 * animationIntensity;
      const organicTiltZ = Math.cos(elapsed * 0.17) * 0.035 * animationIntensity;

      groupRef.current.rotation.x =
        organicTiltX - smoothedMouseRef.current.y * 0.16 * mouseStrength;
      groupRef.current.rotation.z =
        organicTiltZ + smoothedMouseRef.current.x * 0.08 * mouseStrength;
      groupRef.current.rotation.y = smoothedMouseRef.current.x * 0.22 * mouseStrength;
    }
  });

  // Unused variables check-safe: seeds & sphereNormals are attached to geometry attributes
  void seeds;
  void sphereNormals;

  return (
    <group ref={groupRef}>
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, Math.max(200, Math.floor(count))]}
        frustumCulled={false}
      />
    </group>
  );
};

export default SphereParticles;
