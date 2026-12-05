/**
 * Ruby Play — proveedor EMPAQUETADO: el catálogo viaja con el binario (snapshot
 * de rubyplay.com/wp-json: acf.game_id, play_demo_url y game_icon por juego),
 * así el proveedor y sus juegos existen SIN depender de servicios externos al arrancar.
 *
 * Lanzamiento:
 * - HUB_RUBYPLAY_MIRROR_URL definido  → runner propio del mirror (/mm/ruby-play/<id>/page),
 *   misma técnica frame-propio que Pragmatic; preparado para el wallet bridge.
 * - Sin esa variable (hoy)            → launcher demo OFICIAL de Ruby Play embebido
 *   (play_demo_url del catálogo; frame-src autorizado en la web).
 *
 * Neteo posterior (puente del wallet): cuando corre por el mirror, cada giro pasa por
 * el interceptor gs2c → delta créditos → COP → ledger (gs2c-bridge.js); el auditable.
 */
import { HttpError } from '../../../../shared/http/errors';
import type { ModuleLogger } from '../../../../shared/module';
import { providerSecret, StandardProviderAdapter } from '../StandardProviderAdapter';
import { RUBYPLAY_CATALOG } from './rubyplay.catalog';
import type { DemoContext, LaunchContext, LaunchResult } from '../../../domain/ProviderAdapter';
import type { GameDTO } from '../../../domain/types';

export const RUBY_PLAY_ID = 'ruby-play';

interface FilaJuego { id: string; nombre: string; demo: string; cover: string | null }

const JUEGOS: FilaJuego[] = RUBYPLAY_CATALOG;
const POR_ID = new Map(JUEGOS.map((j) => [j.id, j]));

export class RubyPlayAdapter extends StandardProviderAdapter {
  readonly id = RUBY_PLAY_ID;
  private readonly mirrorUrl?: string;

  constructor(opts: { mirrorUrl?: string; secret?: string; logger?: ModuleLogger }) {
    super(opts.secret);
    this.mirrorUrl = opts.mirrorUrl?.replace(/\/+$/, '') || undefined;
  }

  static fromEnv(env: NodeJS.ProcessEnv, deps: { logger?: ModuleLogger } = {}): RubyPlayAdapter {
    return new RubyPlayAdapter({
      mirrorUrl: env.HUB_RUBYPLAY_MIRROR_URL?.trim() || undefined,
      secret: providerSecret(env, RUBY_PLAY_ID),
      logger: deps.logger,
    });
  }

  override get enabled(): boolean {
    return true; // catálogo empaquetado: siempre disponible
  }

  async syncCatalog(): Promise<GameDTO[]> {
    return JUEGOS.map((j) => ({
      externalId: j.id,
      title: j.nombre,
      category: 'slots' as const,
      mechanic: 'video-slots',
      rtp: 96.5,
      volatility: 'medium' as const,
      // Carátula oficial del estudio; con mirror servida como /pp/caratula/<id>.png (cacheada).
      images: j.cover ? { thumb: j.cover, banner: j.cover } : {},
      hasDemo: true,
      tags: ['studio:Ruby Play'],
    }));
  }

  private urlDemoConMoneda(gameId: string, lang: string, currency: string): string {
    const j = POR_ID.get(gameId);
    if (!j) throw new HttpError(404, 'GAME_NOT_FOUND', 'Ruby Play: juego desconocido');
    const moneda = (currency || 'COP').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) || 'COP';
    const sep = j.demo.includes('?') ? '&' : '?';
    let url = `${j.demo}${sep}lang=${encodeURIComponent(lang)}`;
    // Moneda del jugador (los launchers demo traen EUR grabado).
    if (/[?&]currency=/.test(url)) url = url.replace(/([?&])currency=[^&]*/, `$1currency=${encodeURIComponent(moneda)}`);
    else url += `&currency=${encodeURIComponent(moneda)}`;
    return url;
  }

  /** Base del runner propio (frame del casino). Env > inferida de la web del jugador > relativa '/pp'. */
  private baseMirror(ctxWebUrl: string): string {
    if (this.mirrorUrl) return this.mirrorUrl;
    const web = (ctxWebUrl || '').replace(/\/+$/, '');
    return web ? `${web}/pp` : '/pp';
  }

  /** Por el runner propio (frame del casino + HUD de saldo real + bridge). La base relativa
   *  '/pp' resuelve contra el origen del casino en el iframe (deploy same-origin). */
  private urlLanzamiento(gameId: string, lang: string, currency: string, webUrl: string, qs?: URLSearchParams): { url: string } {
    const base = this.baseMirror(webUrl);
    const q = new URLSearchParams(qs ?? {});
    q.set('lang', lang);
    q.set('currency', (currency || 'COP').toUpperCase());
    return { url: `${base}/mm/ruby-play/${encodeURIComponent(gameId)}/page?${q.toString()}` };
  }

  async launchGame(ctx: LaunchContext): Promise<LaunchResult> {
    const q = new URLSearchParams({
      token: ctx.session.token,
      playerId: ctx.session.playerId,
      operatorId: ctx.session.operatorId,
      currency: ctx.session.currency,
      mode: ctx.session.mode,
      externalSessionId: ctx.session.id,
    });
    if (ctx.returnUrl) q.set('returnUrl', ctx.returnUrl);
    const { url } = this.urlLanzamiento(ctx.game.externalId, ctx.language ?? 'es', ctx.session.currency, ctx.webUrl, q);
    return { url };
  }

  async launchDemo(ctx: DemoContext): Promise<{ url: string }> {
    const q = new URLSearchParams({ mode: 'demo' });
    if (ctx.returnUrl) q.set('returnUrl', ctx.returnUrl);
    const { url } = this.urlLanzamiento(ctx.game.externalId, ctx.language ?? 'es', ctx.currency, ctx.webUrl, q);
    return { url };
  }
}