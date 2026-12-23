import React from 'react';
import { EffectComposer, Bloom } from '@react-three/postprocessing';

const SpherePostProcessing = ({ bloomIntensity }) => (
  <EffectComposer multisampling={4} enableNormalPass={false}>
    <Bloom
      mipmapBlur
      luminanceThreshold={0.58}
      luminanceSmoothing={0.42}
      intensity={bloomIntensity}
      radius={0.62}
    />
  </EffectComposer>
);

export default SpherePostProcessing;
