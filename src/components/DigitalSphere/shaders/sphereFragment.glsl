uniform float uTime;
uniform float uGlowIntensity;
uniform float uAnimationIntensity;
uniform vec3 uKeyLightDir;
uniform vec3 uHighlightColor;
uniform vec3 uMidColor;
uniform vec3 uShadowColor;
uniform vec3 uRimColor;

varying vec3 vFaceNormal;
varying vec3 vSphereNormal;
varying vec3 vWorldPos;
varying float vSeed;
varying float vLocalY;

void main() {
  vec3 N_face = normalize(vFaceNormal);
  vec3 N_sphere = normalize(vSphereNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uKeyLightDir);

  // Macro spherical illumination (upper-left bright highlight -> lower-right shadow falloff)
  float macroDot = dot(N_sphere, L);
  float macroLight = smoothstep(-0.35, 0.88, macroDot);

  // Micro 3D prism facet shading so hexagonal cap vs extruded side walls read with crisp 3D depth
  float facetDot = max(dot(N_face, L), 0.0);
  float facetContrast = mix(macroLight, pow(facetDot, 0.85), 0.28);

  // Secondary soft fill from front-bottom-left so lower-left remains readable without flattening shadow
  vec3 fillDir = normalize(vec3(-0.35, -0.45, 0.82));
  float fillLight = max(dot(N_sphere, fillDir), 0.0) * 0.16;

  // View-space Fresnel rim glow concentrated toward the lit side
  float ndotv = clamp(dot(N_sphere, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.4) * (0.18 + 0.82 * macroLight);

  // Subtle organic brightness shimmer per particle
  float shimmer = 1.0 + sin(uTime * 0.85 + vSeed * 6.2831853) * 0.06 * uAnimationIntensity;
  float staticVariation = 0.90 + 0.14 * vSeed;

  // Portfolio native cyan -> sky -> electric blue spatial gradient across the sphere
  float spatialGrad = clamp(0.5 + N_sphere.y * 0.35 - N_sphere.x * 0.30, 0.0, 1.0);
  vec3 litGradient = mix(uMidColor, uHighlightColor, smoothstep(0.15, 0.90, spatialGrad));

  // Color ramp: deep midnight navy shadow -> electric blue midtone -> cyan-to-blue gradient highlight
  vec3 baseCol = mix(uShadowColor, uMidColor * 0.85, smoothstep(0.0, 0.52, facetContrast));
  baseCol = mix(baseCol, litGradient, smoothstep(0.42, 0.96, facetContrast));

  // Add gentle sky-cyan rim illumination and subtle fill
  vec3 finalCol = baseCol + uMidColor * fillLight + uRimColor * fresnel * 0.34;

  // Subdued emissive boost on upper-left highlights so sphere remains refined and un-oversaturated
  float emissiveBoost = 1.0 + smoothstep(0.62, 1.0, macroLight) * (0.14 * uGlowIntensity);
  finalCol *= emissiveBoost * shimmer * staticVariation;

  // Fade outer shadow side softly so silhouette dissolves smoothly into dark core
  float shadowAlpha = smoothstep(-0.62, 0.15, macroDot);
  float alpha = mix(0.16, 0.94, shadowAlpha);

  gl_FragColor = vec4(finalCol, alpha);
}
