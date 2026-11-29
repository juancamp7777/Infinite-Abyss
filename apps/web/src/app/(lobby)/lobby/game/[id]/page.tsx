'use client';
import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { Heart, Maximize2 } from 'lucide-react';
import { useFavorites } from '@/lib/lobby/storage';
import { useT } from '@/lib/i18n';
import { Game } from '@/lib/lobby/types';

const VOL: Record<string, string> = { low: 'Baja', medium: 'Media', high: 'Alta', very_high: 'Muy alta' };

function Player({ game }: { game: Game }) {
  const { t } = useT();
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const fav = useFavorites();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!playing && (
          <button type="button" onClick={() => setPlaying(true)} className="px-6 py-2 rounded-lg nf-btn-primary font-bold text-base">
            ▶ JUGAR
          </button>
        )}
        <button type="button" className="nf-btn flex items-center gap-1" onClick={() => fav.toggle(game.id)} aria-pressed={fav.has(game.id)}><Heart aria-hidden className="h-4 w-4" fill={fav.has(game.id) ? 'currentColor' : 'none'} />{t("Favorito")}</button>
        <button type="button" className="nf-btn ml-auto flex items-center gap-1" onClick={() => box.current?.requestFullscreen?.().catch(() => {})}><Maximize2 aria-hidden className="h-4 w-4" />{t("Pantalla completa")}</button>
      </div>
      <div ref={box} className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black sm:aspect-video">
        {!playing && (
          <div className="absolute inset-0 grid place-items-center" style={{ background: 'radial-gradient(ellipse at center,#1a1006 0%,#000 70%)' }}>
            <button onClick={() => setPlaying(true)} className="group">
              <div className="rounded-2xl border-4 border-amber-400 shadow-2xl transition-transform group-hover:scale-105">
                {game.images?.thumb
                  ? <img src={game.images.thumb} alt={game.title} className="w-64 h-36 object-cover rounded-xl" onError={(e)=>{(e.target as HTMLElement).style.display='none'}} />
                  : <div className="w-64 h-36 grid place-items-center text-6xl">🎰</div>}
              </div>
              <p className="mt-3 font-bold text-lg text-amber-300 group-hover:text-amber-200">▶ {t("Jugar ahora")}</p>
            </button>
          </div>
        )}
        {playing && error && <div className="absolute inset-0 grid place-items-center p-4"><p className="text-amber-300">{error}</p></div>}
      </div>
    </div>
  );

}
