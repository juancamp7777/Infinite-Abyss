import express, { Router, type Request } from 'express';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import type { NymfoModule } from '../shared/module';
import type { AuthPort } from '../shared/ports/AuthPort';
import { requireAuth, requireRole } from '../shared/http/auth';
import { asyncHandler, HttpError, moduleErrorHandler, sendJson } from '../shared/http/errors';
import { parse } from '../shared/http/validate';

export const SALES_PREFIX = '/sales/v1';

/** Solicitud de demo tal como se guarda. */
export interface DemoRequest {
  id: string;
  name: string;
  company: string;
  country: 'CO' | 'MX' | 'PE' | 'OTHER';
  license: 'licensed' | 'in_progress' | 'none';
  whatsapp: string;
  email: string;
  comments: string | null;
  source: string | null;
  ip: string | null;
  status: 'new' | 'contacted' | 'closed';
  createdAt: Date;
}

export interface DemoRequestStore {
  create(r: DemoRequest): Promise<DemoRequest>;
  list(limit: number): Promise<DemoRequest[]>;
  setStatus(id: string, status: DemoRequest['status']): Promise<DemoRequest | null>;
}

export class InMemoryDemoRequestStore implements DemoRequestStore {
  readonly rows: DemoRequest[] = [];
  async create(r: DemoRequest) {
    this.rows.push(r);
    return r;
  }
  async list(limit: number) {
    return [...this.rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }
  async setStatus(id: string, status: DemoRequest['status']) {
    const r = this.rows.find((x) => x.id === id);
    if (!r) return null;
    r.status = status;
    return r;
  }
}

type DemoPrisma = {
  demoRequest: {
    create(a: { data: DemoRequest }): Promise<unknown>;
    findMany(a: { orderBy: { createdAt: 'desc' }; take: number }): Promise<unknown[]>;
    updateMany(a: { where: { id: string }; data: { status: string } }): Promise<{ count: number }>;
    findUnique(a: { where: { id: string } }): Promise<unknown>;
  };
};

export class PrismaDemoRequestStore implements DemoRequestStore {
  constructor(private readonly db: DemoPrisma) {}
  async create(r: DemoRequest) {
    await this.db.demoRequest.create({ data: r });
    return r;
  }
  async list(limit: number) {
    return (await this.db.demoRequest.findMany({ orderBy: { createdAt: 'desc' }, take: limit })) as DemoRequest[];
  }
  async setStatus(id: string, status: DemoRequest['status']) {
    const { count } = await this.db.demoRequest.updateMany({ where: { id }, data: { status } });
    return count ? ((await this.db.demoRequest.findUnique({ where: { id } })) as DemoRequest) : null;
  }
}

const line = (max: number) => z.string().trim().min(1).max(max);
export const DemoRequestInput = z.object({
  name: line(80),
  company: line(120),
  country: z.enum(['CO', 'MX', 'PE', 'OTHER']),
  license: z.enum(['licensed', 'in_progress', 'none']),
  whatsapp: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, 'WhatsApp no válido'),
  email: z.string().trim().toLowerCase().email('Email no válido').max(160),
  comments: z.string().trim().max(1000).optional(),
  source: z.string().trim().max(120).optional(),
  /** Campo trampa: los humanos no lo ven; si viene lleno es un bot. */
  website: z.string().max(200).optional(),
});

/** Límite sencillo por IP: N envíos por ventana (en memoria; suficiente para un formulario de contacto). */
export function ipLimiter(max: number, windowMs: number, now = () => Date.now()) {
  const hits = new Map<string, number[]>();
  return (ip: string): boolean => {
    const t = now();
    const recent = (hits.get(ip) ?? []).filter((x) => t - x < windowMs);
    if (recent.length >= max) {
      hits.set(ip, recent);
      return false;
    }
    recent.push(t);
    hits.set(ip, recent);
    if (hits.size > 10_000) hits.clear();
    return true;
  };
}

export function buildSalesRouter(d: { auth: AuthPort; store: DemoRequestStore; now?: () => Date; limit?: (ip: string) => boolean }): Router {
  const r = Router();
  const limit = d.limit ?? ipLimiter(5, 10 * 60_000);
  // Detrás de Cloudflare → Caddy → Next la IP del socket es la del proxy: se usa la que informa Cloudflare.
  const ipOf = (req: Request) => (String(req.headers['cf-connecting-ip'] ?? '') || req.ip || '').slice(0, 64) || 'desconocida';

  /** Público: formulario de /demo. Responde igual aunque sea un bot (campo trampa) para no darle pistas. */
  r.post('/demo-requests', asyncHandler(async (req, res) => {
    if (!limit(ipOf(req))) throw new HttpError(429, 'RATE_LIMITED', 'Recibimos varias solicitudes; intenta de nuevo en unos minutos');
    const b = parse(DemoRequestInput, req.body);
    if (b.website) return sendJson(res, { ok: true }, 201);
    await d.store.create({
      id: randomUUID(),
      name: b.name,
      company: b.company,
      country: b.country,
      license: b.license,
      whatsapp: b.whatsapp,
      email: b.email,
      comments: b.comments || null,
      source: b.source || null,
      ip: ipOf(req),
      status: 'new',
      createdAt: d.now?.() ?? new Date(),
    });
    sendJson(res, { ok: true }, 201);
  }));

  const admin = [requireAuth(d.auth), requireRole('PLATFORM_ADMIN')];
  r.get('/admin/demo-requests', ...admin, asyncHandler(async (_req, res) => {
    sendJson(res, { items: await d.store.list(500) });
  }));
  r.patch('/admin/demo-requests/:id', ...admin, asyncHandler(async (req, res) => {
    const b = parse(z.object({ status: z.enum(['new', 'contacted', 'closed']) }), req.body);
    const row = await d.store.setStatus(String(req.params.id), b.status);
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Solicitud no encontrada');
    sendJson(res, row);
  }));
  r.use(moduleErrorHandler());
  return r;
}

/**
 * Ventas: solicitudes de demo de la web comercial (/demo). Público: POST /sales/v1/demo-requests.
 * Panel (solo plataforma): GET/PATCH /sales/v1/admin/demo-requests.
 */
export function createSalesModule(opts: { store?: DemoRequestStore } = {}): NymfoModule {
  return {
    name: 'sales',
    async register(app, _io, deps) {
      const store = opts.store ?? (deps.prisma ? new PrismaDemoRequestStore(deps.prisma as DemoPrisma) : new InMemoryDemoRequestStore());
      app.use(SALES_PREFIX, express.json({ limit: '20kb' }), buildSalesRouter({ auth: deps.auth, store }));
      return { 'sales.demoRequests': store };
    },
  };
}

export const salesModule = createSalesModule();
