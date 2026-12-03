import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InMemoryWallet } from '../../shared/adapters/InMemoryWallet';
import { devToken, MockAuth } from '../../shared/adapters/MockAuth';
import { InMemoryEventBus } from '../../shared/events/EventBus';
import { ModuleDeps, silentLogger } from '../../shared/module';
import { InMemoryPlayerCompliance } from '../../shared/ports/PlayerCompliancePort';
import { createSalesModule, InMemoryDemoRequestStore, ipLimiter } from '../index';

const valid = { name: 'Laura Gómez', company: 'Casino Norte SAS', country: 'CO', license: 'licensed', whatsapp: '+57 300 123 4567', email: 'Laura@CasinoNorte.co', comments: 'Queremos lanzar en enero', source: 'meta' };

describe('Ventas: solicitudes de demo', () => {
  let server: HttpServer;
  let base = '';
  const store = new InMemoryDemoRequestStore();
  const platform = devToken('PLATFORM_ADMIN', 'op-x', 'plat-1');
  const operator = devToken('OPERATOR_ADMIN', 'op-x', 'adm-1');
  const call = async (method: string, path: string, token?: string, body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  };

  beforeAll(async () => {
    const app = express();
    server = createServer(app);
    const deps: ModuleDeps = {
      wallet: new InMemoryWallet(), bus: new InMemoryEventBus(), auth: new MockAuth({ NODE_ENV: 'test' }), compliance: new InMemoryPlayerCompliance(),
      logger: silentLogger, env: {}, services: {},
    };
    await createSalesModule({ store }).register(app, undefined, deps);
    await new Promise<void>((r) => server.listen(0, r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/sales/v1`;
  });
  afterAll(async () => {
    await new Promise<void>((r) => server.close(() => r()));
  });

  it('guarda la solicitud pública y la ve solo el admin de plataforma', async () => {
    expect((await call('POST', '/demo-requests', undefined, valid)).status).toBe(201);
    expect(store.rows[0]).toMatchObject({ name: 'Laura Gómez', email: 'laura@casinonorte.co', country: 'CO', license: 'licensed', status: 'new', source: 'meta' });
    expect((await call('GET', '/admin/demo-requests')).status).toBe(401);
    expect((await call('GET', '/admin/demo-requests', undefined)).status).toBe(401);
    expect((await call('GET', '/admin/demo-requests', operator)).status).toBe(403);
    const list = await call('GET', '/admin/demo-requests', platform);
    expect(list.body.items).toHaveLength(1);
    const upd = await call('PATCH', `/admin/demo-requests/${store.rows[0].id}`, platform, { status: 'contacted' });
    expect(upd.body.status).toBe('contacted');
  });

  it('valida los campos y descarta en silencio a los bots (campo trampa)', async () => {
    const bad = await call('POST', '/demo-requests', undefined, { ...valid, email: 'no-es-email', country: 'BR' });
    expect(bad.status).toBe(400);
    const before = store.rows.length;
    expect((await call('POST', '/demo-requests', undefined, { ...valid, website: 'http://spam' })).status).toBe(201);
    expect(store.rows.length).toBe(before);
  });

  it('limita los envíos por IP', () => {
    let t = 0;
    const ok = ipLimiter(2, 1000, () => t);
    expect([ok('a'), ok('a'), ok('a'), ok('b')]).toEqual([true, true, false, true]);
    t = 1500;
    expect(ok('a')).toBe(true);
  });
});
