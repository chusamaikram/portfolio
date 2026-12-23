attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
attribute float aPhase;
attribute float aOrbitRadius;

uniform float uTime;
uniform float uPixelRatio;
uniform float uPointSize;
uniform float uAnimationIntensity;
uniform float uOrbitDirection;
uniform vec2 uMouse;
uniform float uMouseStrength;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vColor = aColor;

  // Subtle differential Keplerian drift aligned with the orbital ring's rotation direction
  float angleShift = uOrbitDirection * (uTime * 0.025 * uAnimationIntensity) / pow(max(aOrbitRadius, 0.6), 0.7);
  float c = cos(angleShift);
  float s = sin(angleShift);

  vec3 pos = position;
  pos.x = position.x * c + position.z * s;
  pos.z = -position.x * s + position.z * c;

  // Gentle vertical & radial micro-oscillation
  float bob = sin(uTime * 0.65 + aPhase) * 0.022 * uAnimationIntensity;
  float radialBreath = cos(uTime * 0.45 + aPhase * 1.37) * 0.015 * uAnimationIntensity;
  vec2 radialDir = normalize(pos.xz + vec2(0.0001));
  pos.y += bob;
  pos.xz += radialDir * radialBreath;

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);

  // Subtle cursor proximity ripple/drift in world XY
  vec2 cursorWorld = uMouse * 2.2;
  float cursorDist = length(worldPos.xy - cursorWorld);
  float cursorInfluence = smoothstep(1.6, 0.0, cursorDist) * uMouseStrength;
  vec2 pushDir = normalize(worldPos.xy - cursorWorld + vec2(0.0001));
  worldPos.xy += pushDir * cursorInfluence * 0.075;
  worldPos.z += cursorInfluence * 0.04;

  vec4 mvPosition = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPosition;

  // Subtle opacity twinkle
  float twinkle = 0.86 + 0.14 * sin(uTime * 1.15 + aPhase * 2.1) * uAnimationIntensity;
  vAlpha = aAlpha * twinkle;

  float depthScale = clamp(7.5 / max(-mvPosition.z, 1.0), 0.4, 2.5);
  gl_PointSize = clamp(aSize * uPointSize * uPixelRatio * depthScale, 1.0, 26.0);
}
