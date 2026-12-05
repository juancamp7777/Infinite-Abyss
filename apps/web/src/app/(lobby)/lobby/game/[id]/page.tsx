'use client';
import { useT } from "@/lib/i18n";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Heart, Maximize2, Play } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useLobby } from '@/components/lobby/LobbyProvider';
import { GameRow } from '@/components/lobby/GameRow';
import { ErrorState, Skeleton } from '@/components/lobby/States';
import { api, errorMessage } from '@/lib/lobby/api';
import { useAsync, useGames } from '@/lib/lobby/hooks';
import { pushRecent, useFavorites } from '@/lib/lobby/storage';
import type { Game } from '@/lib/lobby/types';

const VOL: Record<string, string> = { low: 'Baja', medium: 'Media', high: 'Alta', very_high: 'Muy alta' };

/** Modos de apertura: el jugador con sesión apuesta real; el invitado (o si el real falla) entra al juego igual,
 *  con la cadena propia del casino (frame nuestro → juego adentro) y saldo simulado del runner. */
function Player({ game }: { game: Game }) {
  const { t } = useT();
  const { status } = useAuth();
  const [playing, setPlaying] = useState(false);
  const [launch, setLaunch] = useState<{ url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const fav = useFavorites();

  async function abrir(modoPreferido: 'real' | 'demo') {
    setPlaying(true); setErr(null);
    const modos = modoPreferido === 'demo' ? (['demo'] as const) : status === 'authenticated' ? (['real', 'demo'] as const) : (['demo', 'real'] as const);
    let ultimo = '';
    for (const modo of modos) {
      try {
        const r = await api.launch(game.id, modo, undefined);
        // Runner propio (estilo ruso) o sesión real: el juego vive SIEMPRE en nuestro origen.
        if (r.url.includes('/jugar') || r.url.includes('/ticket') || r.url.includes('/real')) {
          location.href = r.url + (r.url.includes('?') ? '&' : '?') + 'auto=1';
          return;
        }
        setLaunch({ url: r.url });
        return;
      } catch (e) {
        ultimo = errorMessage(e);
      }
    }
    setErr(ultimo);
    setPlaying(false);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!playing && (
          <button type="button" onClick={() => abrir('real')} className="px-6 py-2 rounded-lg nf-btn-primary font-bold text-base flex items-center gap-2">
            <Play aria-hidden className="h-5 w-5" />{t("Jugar")}
          </button>
        )}
        {!playing && (
          <button type="button" onClick={() => abrir('demo')} className="nf-btn">{t("Ver juego")} </button>
        )}
        <button type="button" className="nf-btn flex items-center gap-1" onClick={() => fav.toggle(game.id)} aria-pressed={fav.has(game.id)}><Heart aria-hidden className="h-4 w-4" fill={fav.has(game.id) ? 'currentColor' : 'none'} />{t("Favorito")}</button>
        {playing && <button type="button" className="nf-btn ml-auto flex items-center gap-1" onClick={() => box.current?.requestFullscreen?.().catch(() => {})}><Maximize2 aria-hidden className="h-4 w-4" />{t("Pantalla completa")}</button>}
      </div>
      <div ref={box} className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black sm:aspect-video">
        {!playing && (
          <div className="absolute inset-0 grid place-items-center" style={{ background: 'radial-gradient(ellipse at center,#1a1006 0%,#000 70%)' }}>
            <button onClick={() => abrir('real')} className="group cursor-pointer">
              <div className="rounded-2xl border-4 border-amber-400 shadow-2xl transition-transform group-hover:scale-105 overflow-hidden">
                {game.images?.thumb
                  ? <img src={game.images.thumb} alt={game.title} className="w-64 h-36 object-cover" />
                  : <div className="w-64 h-36 grid place-items-center text-6xl">🎰</div>}
              </div>
              <p className="mt-3 font-bold text-lg text-amber-300 group-hover:text-amber-200 flex items-center gap-2 justify-center"><Play className="h-5 w-5" />{t("Jugar ahora")}</p>
            </button>
          </div>
        )}
        {playing && err && (
          <div className="absolute inset-0 grid place-items-center p-4 text-center">
            <div>
              <p className="text-amber-300 mb-3">{err}</p>
              <button className="nf-btn" onClick={() => setPlaying(false)}>{t("Volver")}</button>
            </div>
          </div>
        )}
        {playing && launch?.url && (
          <iframe src={launch.url} title={game.title} className="absolute inset-0 h-full w-full border-0" allow="fullscreen; autoplay; clipboard-write; encrypted-media" allowFullScreen sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
        )}
      </div>
    </div>
  );
}

function Related({ game }: { game: Game }) {
  const { t } = useT();
  const g = useGames({ category: game.category, pageSize: 13 });
  return <GameRow title={t("Juegos relacionados")} games={g.items.filter((x) => x.id !== game.id).slice(0, 12)} loading={g.loading} error={g.error} />;
}

export default function GamePage() {
  const { t } = useT();
  const id = String(useParams<{ id: string }>().id);
  const g = useAsync(() => api.game(id), `game:${id}`);
  useEffect(() => { if (g.data) pushRecent(g.data.id); }, [g.data]);
  if (g.error) return <ErrorState message={g.error} onRetry={g.reload} />;
  if (!g.data) return <Skeleton className="aspect-video w-full" />;
  const game = g.data;
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold">{game.title}</h1>
        <p className="text-sm opacity-70">{game.providerName}</p>
      </header>
      <Player game={game} />
      <dl className="nf-panel grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><dt className="opacity-60">{t("RTP")}</dt><dd className="font-semibold">{game.rtp}%</dd></div>
        <div><dt className="opacity-60">{t("Volatilidad")}</dt><dd className="font-semibold">{VOL[game.volatility] ?? game.volatility}</dd></div>
        <div><dt className="opacity-60">{t("Mecánica")}</dt><dd className="font-semibold">{game.mechanic || '—'}</dd></div>
        <div><dt className="opacity-60">{t("Categoría")}</dt><dd className="font-semibold capitalize">{game.category}</dd></div>
      </dl>
      <Related game={game} />
    </div>
  );
}
