attribute float aSeed;
attribute vec3 aSphereNormal;

uniform float uTime;
uniform float uAnimationIntensity;

varying vec3 vFaceNormal;
varying vec3 vSphereNormal;
varying vec3 vWorldPos;
varying float vSeed;
varying float vLocalY;

void main() {
  vSeed = aSeed;
  vLocalY = position.y;

  // Subtle organic micro-wave along surface normal (negligible radius change to keep silhouette steady)
  float microWave = sin(uTime * 0.9 + aSeed * 6.2831853) * 0.0025 * uAnimationIntensity;
  vec3 displacedPos = position + vec3(0.0, microWave, 0.0);

  vec4 instancePos = instanceMatrix * vec4(displacedPos, 1.0);
  vec4 worldPos = modelMatrix * instancePos;
  vWorldPos = worldPos.xyz;

  mat3 instMat3 = mat3(instanceMatrix);
  mat3 modelMat3 = mat3(modelMatrix);

  vFaceNormal = normalize(modelMat3 * instMat3 * normal);
  vSphereNormal = normalize(modelMat3 * aSphereNormal);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
