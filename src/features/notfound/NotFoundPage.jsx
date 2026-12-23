import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Home, ArrowLeft, Terminal, AlertTriangle } from 'lucide-react';
import GlassCard from '../../components/ui/GlassCard.jsx';
import NeonButton from '../../components/ui/NeonButton.jsx';

export const NotFoundPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="relative min-h-screen bg-[#050814] text-slate-100 flex items-center justify-center px-4 py-16 overflow-hidden selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Ambient background glows matching portfolio theme */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/3 w-[520px] h-[520px] bg-[radial-gradient(circle,rgba(34,211,238,0.12)_0%,transparent_70%)]" />
        <div className="absolute bottom-1/4 right-1/4 w-[480px] h-[480px] bg-[radial-gradient(circle,rgba(59,130,246,0.10)_0%,transparent_70%)]" />
      </div>

      {/* Subtle cyber grid overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_65%_55%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="relative z-10 w-full max-w-xl">
        <GlassCard cyberCorners glowColor="cyan" hoverEffect={false} className="p-8 sm:p-10 text-center">
          {/* Status badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-500/10 border border-rose-400/30 text-rose-300 text-xs font-mono tracking-wider uppercase mb-6">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            <span>ERR_404 // ROUTE_NOT_FOUND</span>
          </div>

          {/* 404 Display */}
          <h1 className="text-7xl sm:text-8xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-500 leading-none select-none">
            404
          </h1>

          <h2 className="mt-4 text-xl sm:text-2xl font-bold text-white tracking-tight">
            Signal Lost in Cyberspace
          </h2>

          <p className="mt-3 text-sm sm:text-base text-slate-300/90 font-light leading-relaxed max-w-md mx-auto">
            The requested endpoint does not exist or has been relocated within the architecture.
          </p>

          {/* Terminal path diagnostic */}
          <div className="mt-6 mx-auto max-w-md rounded-xl bg-slate-950/90 border border-white/10 px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-mono text-slate-400 overflow-hidden">
            <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">
              GET <span className="text-cyan-300">{location.pathname}</span> → 404 Not Found
            </span>
          </div>

          {/* Actions */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <NeonButton
              size="md"
              variant="primary"
              icon={Home}
              onClick={() => navigate('/', { replace: true })}
            >
              Return Home
            </NeonButton>

            <NeonButton
              size="md"
              variant="outline"
              icon={ArrowLeft}
              onClick={() => navigate(-1)}
            >
              Go Back
            </NeonButton>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};

export default NotFoundPage;
