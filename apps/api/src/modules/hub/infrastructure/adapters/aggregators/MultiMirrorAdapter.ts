/**
 * Mirror multi-estudio: catálogo de MUCHOS creadores servido por el runner propio
 * (el mismo componente del modo "ruso": primer frame del casino → juego adentro, todo
 * en el dominio del operador). Cada entrada declara su estudio (p. ej. pragmatic,
 * nexus, …) y se lanza en /mm/<estudio>/<juego>/page del mirror.
 *
 * Variables:
 * - HUB_MULTIMIRROR_API_URL                base del mirror (su /api/catalogo/multi entrega los juegos).
 * - HUB_PROVIDER_MULTI_MIRROR_SECRET       secreto HMAC para el wallet del runner (saldo real dentro del juego).
 */
import { z } from 'zod';
import { HttpError } from '../../../../shared/http/errors';
import type { ModuleLogger } from '../../../../shared/module';
import { providerError } from './aggregatorSupport';
import { providerSecret, StandardProviderAdapter } from '../StandardProviderAdapter';
import { GAME_CATEGORIES, type GameDTO } from '../../../domain/types';
import type { GameCategory } from '../../../../shared/events/EventBus';
import type { DemoContext, LaunchContext, LaunchResult } from '../../../domain/ProviderAdapter';

export const MULTI_MIRROR_ID = 'multi-mirror';

const zImage = z.string().url().max(1024).or(z.string().startsWith('/').max(1024));
const zCatalog = z.object({
  items: z.array(z.object({
    externalId: z.string().min(1).max(160),
    title: z.string().min(1).max(200),
    studio: z.string().max(80).optional(),
    category: z.enum(GAME_CATEGORIES as unknown as [string, ...string[]]).optional(),
    mechanic: z.string().max(60).optional(),
    rtp: z.number().min(50).max(100).optional(),
    volatility: z.enum(['low', 'medium', 'high', 'very_high']).optional(),
    images: z.object({ thumb: zImage.optional(), banner: zImage.optional() }).optional(),
    hasDemo: z.boolean().optional(),
    popularity: z.number().int().min(0).max(1_000_000).optional(),
  })).max(5000),
});

/** Partes del externalId `estudio:juego` (mismo modelo que los agregadores). */
export function splitExternalId(externalId: string): { studio: string; gameId: string } {
  const sep = externalId.indexOf(':');
  if (sep <= 0) throw new HttpError(400, 'GAME_UNAVAILABLE', 'Multi-Mirror: externalId sin estudio (<estudio>:<juego>)');
  return { studio: externalId.slice(0, sep), gameId: externalId.slice(sep + 1) };
}

export class MultiMirrorAdapter extends StandardProviderAdapter {
  readonly id = MULTI_MIRROR_ID;
  readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(cfg: { baseUrl: string; secret?: string; logger?: ModuleLogger; fetchImpl?: typeof fetch }) {
    super(cfg.secret);
    this.baseUrl = cfg.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = cfg.fetchImpl ?? fetch;
  }

  static fromEnv(env: NodeJS.ProcessEnv): MultiMirrorAdapter | null {
    const baseUrl = env.HUB_MULTIMIRROR_API_URL?.trim().replace(/\/+$/, '');
    if (!baseUrl) return null;
    return new MultiMirrorAdapter({ baseUrl, secret: providerSecret(env, MULTI_MIRROR_ID) });
  }

  override get enabled(): boolean {
    return Boolean(this.baseUrl);
  }

  async syncCatalog(): Promise<GameDTO[]> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}/api/catalogo/multi`, { signal: AbortSignal.timeout(20_000) });
    } catch (e) {
      throw providerError('Multi-Mirror', e instanceof Error ? e.message : String(e));
    }
    if (!res.ok) throw providerError('Multi-Mirror', `catálogo HTTP ${res.status}`);
    const raw: unknown = await res.json();
    const parsed = zCatalog.safeParse(raw);
    if (!parsed.success) throw providerError('Multi-Mirror', 'catálogo con formato inesperado');
    return parsed.data.items.map((it) => ({
      externalId: it.externalId,
      title: it.title,
      category: (it.category ?? 'slots') as GameCategory,
      ...(it.mechanic ? { mechanic: it.mechanic } : {}),
      ...(it.rtp !== undefined ? { rtp: it.rtp } : {}),
      ...(it.volatility ? { volatility: it.volatility } : {}),
      ...(it.images ? { images: it.images } : {}),
      hasDemo: it.hasDemo ?? true,
      ...(it.popularity !== undefined ? { tags: [`studio:${it.studio ?? splitExternalId(it.externalId).studio}`, `rank:${it.popularity}`] } : { tags: [`studio:${it.studio ?? splitExternalId(it.externalId).studio}`] }),
    }));
  }

  /** El runner del mirror apuesta contra el ledger con sessionToken (wallet HMAC del proveedor). */
  async launchGame(ctx: LaunchContext): Promise<LaunchResult> {
    const { studio, gameId } = splitExternalId(ctx.game.externalId);
    const q = new URLSearchParams({
      token: ctx.session.token,
      playerId: ctx.session.playerId,
      operatorId: ctx.session.operatorId,
      currency: ctx.session.currency,
      mode: ctx.session.mode,
      language: ctx.language ?? 'es',
      externalSessionId: ctx.session.id,
    });
    if (ctx.returnUrl) q.set('returnUrl', ctx.returnUrl);
    return { url: `${this.baseUrl}/mm/${encodeURIComponent(studio)}/${encodeURIComponent(gameId)}/page?${q.toString()}`, externalSessionId: ctx.session.id };
  }

  /** Mismo page, en créditos: sin token el runner monta su HUD demo. */
  async launchDemo(ctx: DemoContext): Promise<{ url: string }> {
    const { studio, gameId } = splitExternalId(ctx.game.externalId);
    const q = new URLSearchParams({ mode: 'demo', language: ctx.language ?? 'es' });
    if (ctx.returnUrl) q.set('returnUrl', ctx.returnUrl);
    return { url: `${this.baseUrl}/mm/${encodeURIComponent(studio)}/${encodeURIComponent(gameId)}/page?${q.toString()}` };
  }
}