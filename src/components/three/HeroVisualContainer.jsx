import React, { useState, useEffect, Suspense } from 'react';
import HologramLoader from './HologramLoader.jsx';
import portfolioService from '../../services/portfolio.service.js';

// Lazy-load the 3D visual variants for zero-lag code splitting
const TechGadgetHologram = React.lazy(() => import('./TechGadgetHologram.jsx'));
const TechGlobeHologram = React.lazy(() => import('./TechGlobeHologram.jsx'));
const DigitalSphere = React.lazy(() => import('../DigitalSphere/DigitalSphere.jsx'));

export const HeroVisualContainer = ({ initialVisualType }) => {
  const [activeVisual, setActiveVisual] = useState(initialVisualType || 'globe');

  // Dynamically load active 3D showcase setting managed exclusively from dashboard
  useEffect(() => {
    let isMounted = true;
    const loadVisualSetting = async () => {
      try {
        const profile = await portfolioService.getProfileInfo();
        if (profile?.hero_visual_type && isMounted) {
          setActiveVisual(profile.hero_visual_type);
        }
      } catch (err) {
        // Fallback to local state
      }
    };

    loadVisualSetting();

    // Listen to local storage or profile updates from dashboard in same session
    const handleProfileSync = (e) => {
      const detailProfile = e?.detail;
      if (detailProfile?.hero_visual_type) {
        setActiveVisual(detailProfile.hero_visual_type);
        return;
      }
      const syncProfile = portfolioService.getProfileInfoSync();
      if (syncProfile?.hero_visual_type) {
        setActiveVisual(syncProfile.hero_visual_type);
      }
    };

    window.addEventListener('storage', handleProfileSync);
    window.addEventListener('portfolio_profile_updated', handleProfileSync);
    return () => {
      isMounted = false;
      window.removeEventListener('storage', handleProfileSync);
      window.removeEventListener('portfolio_profile_updated', handleProfileSync);
    };
  }, []);

  return (
    <div className="relative w-full flex items-center justify-center">
      <Suspense fallback={<HologramLoader />}>
        {activeVisual === 'laptop' && <TechGadgetHologram />}
        {(activeVisual === 'brain' || activeVisual === 'sphere') && (
          <DigitalSphere
            embedded
            className="w-full h-[500px] sm:h-[560px] md:h-[620px] lg:h-[660px] -translate-y-6 sm:-translate-y-10 lg:-translate-y-14"
          />
        )}
        {(activeVisual === 'globe' || activeVisual === 'mobile') && <TechGlobeHologram />}
      </Suspense>
    </div>
  );
};

export default HeroVisualContainer;
