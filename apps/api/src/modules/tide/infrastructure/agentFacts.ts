import { accountMethod } from '../../pearl/domain/accountMethods';

/**
 * Datos EN VIVO del casino para el Agente IA, en texto. Solo lectura y tolerante a fallos: si una consulta falla,
 * esa sección se omite (el agente dice que no tiene el dato en vez de inventarlo).
 */

type Row = Record<string, unknown>;
type Finder = { findMany(a: unknown): Promise<Row[]>; findUnique?(a: unknown): Promise<Row | null> };
export interface FactsPrisma {
  operator: { findUnique(a: unknown): Promise<Row | null> };
  pearlBankAccount?: Finder;
  pearlSettings?: { findUnique(a: unknown): Promise<Row | null> };
  promoBonusTemplate?: Finder;
  levGame?: Finder;
}

const COUNTRY: Record<string, string> = { CO: 'Colombia', MX: 'México', AR: 'Argentina', '*': 'cualquier país' };

export function money(minor: unknown, currency: string): string {
  const n = typeof minor === 'bigint' ? minor : BigInt(String(minor ?? 0));
  const major = Number(n) / 100;
  return `${major.toLocaleString('es-CO', { maximumFractionDigits: 2 })} ${currency}`;
}

const time = (d: unknown) => new Date(String(d)).toLocaleString('es-CO', { timeZone: 'America/Bogota', weekday: 'short', hour: '2-digit', minute: '2-digit' });

async function section(title: string, fn: () => Promise<string[]>): Promise<string> {
  try {
    const lines = await fn();
    return lines.length ? `## ${title}\n${lines.join('\n')}` : '';
  } catch {
    return '';
  }
}

export async function buildFacts(db: FactsPrisma, operatorId: string, now = new Date()): Promise<string> {
  const op = await db.operator.findUnique({ where: { id: operatorId }, select: { name: true, defaultCurrency: true, limits: true } }).catch(() => null);
  const cur = String(op?.defaultCurrency ?? 'COP');
  const limits = (op?.limits ?? {}) as Record<string, string | undefined>;

  const parts = await Promise.all([
    section('Casino', async () => [`- Nombre: ${String(op?.name ?? 'el casino')}`, `- Moneda principal: ${cur}`]),
    section('Límites', async () => {
      const l: string[] = [];
      const add = (k: string, label: string) => limits[k] && l.push(`- ${label}: ${money(limits[k], cur)}`);
      add('minDeposit', 'Recarga mínima');
      add('maxDeposit', 'Recarga máxima');
      add('minWithdrawal', 'Retiro mínimo');
      add('maxWithdrawal', 'Retiro máximo');
      add('maxDailyWithdrawal', 'Retiro máximo por día');
      add('minBet', 'Apuesta mínima');
      add('maxBet', 'Apuesta máxima');
      return l;
    }),
    section('Cuentas para recargar por transferencia (copia los datos exactos)', async () => {
      const rows = (await db.pearlBankAccount?.findMany({ where: { operatorId, active: true }, orderBy: { createdAt: 'asc' } })) ?? [];
      return rows.map((r) => {
        const m = accountMethod(r.bank as string | undefined);
        const what = [m?.label ?? (r.bank as string) ?? 'Cuenta', r.bankName, r.accountType].filter(Boolean).join(' · ');
        const extra = [r.alias ? `alias ${String(r.alias)}` : '', r.holderDocument ? `documento ${String(r.holderDocument)}` : ''].filter(Boolean).join(', ');
        return `- [${COUNTRY[String(r.country ?? '*')] ?? String(r.country)}] ${what}: ${String(r.accountNumber)} — titular ${String(r.holderName)}${extra ? ` (${extra})` : ''}`;
      });
    }),
    section('Caja', async () => {
      const s = await db.pearlSettings?.findUnique({ where: { operatorId } });
      if (!s) return [];
      const l = [`- Recarga mínima por comprobante: ${money(s.minAmount, String(s.currency ?? cur))}`];
      if (s.usdtRate) l.push(`- USDT: 1 USDT = ${String(s.usdtRate)} ${cur}`);
      const fx = (s.fxRates ?? {}) as Record<string, string>;
      for (const [c, rate] of Object.entries(fx)) l.push(`- ${c}: 1 ${c} = ${rate} ${cur}`);
      return l;
    }),
    section('Promociones activas', async () => {
      const rows = (await db.promoBonusTemplate?.findMany({ where: { operatorId, status: 'ACTIVE' }, take: 15, orderBy: { createdAt: 'desc' } })) ?? [];
      return rows
        .filter((p) => (!p.validFrom || new Date(String(p.validFrom)) <= now) && (!p.validTo || new Date(String(p.validTo)) >= now))
        .map((p) => {
          const c = String(p.currency ?? cur);
          const d: string[] = [];
          if (p.matchBps) d.push(`${Number(p.matchBps) / 100}% sobre la recarga`);
          if (p.maxBonusAmount) d.push(`hasta ${money(p.maxBonusAmount, c)}`);
          if (p.fixedAmount) d.push(`${money(p.fixedAmount, c)} de bono`);
          if (p.freeSpinCount) d.push(`${String(p.freeSpinCount)} giros gratis`);
          if (p.cashbackBps) d.push(`${Number(p.cashbackBps) / 100}% de cashback`);
          if (p.minDeposit) d.push(`recarga mínima ${money(p.minDeposit, c)}`);
          if (p.firstDepositOnly) d.push('solo primera recarga');
          if (p.code) d.push(`código ${String(p.code)}`);
          if (Number(p.wageringMultiplier) > 0) d.push(`rollover x${String(p.wageringMultiplier)}`);
          return `- ${String(p.name)}: ${d.join(', ') || String(p.type)}`;
        });
    }),
    section('Leviathan: concursos ahora', async () => {
      const rows = (await db.levGame?.findMany({ where: { operatorId, status: { in: ['OPEN', 'RUNNING'] }, roomCode: null }, orderBy: { entriesCloseAt: 'asc' }, take: 5 })) ?? [];
      return rows.map((g) =>
        `- «${String(g.title)}» (${g.status === 'OPEN' ? `inscripciones abiertas hasta ${time(g.entriesCloseAt)}` : `en juego hasta ${time(g.endsAt)}`}): entrada ${BigInt(String(g.entry)) > 0n ? money(g.entry, String(g.currency)) : 'gratis'}`,
      );
    }),
  ]);
  return parts.filter(Boolean).join('\n\n') || '(no hay datos en vivo disponibles)';
}

/** Lo que el agente sabe de fábrica sobre la plataforma (el operador lo puede reemplazar en el nodo). */
export const DEFAULT_KNOWLEDGE = `- Casino online con slots, juegos originales (Crash, Mines, Plinko, Blackjack, Ruleta) y Leviathan. Solo mayores de 18 años. Operamos en Colombia, México y Argentina.
- Registro gratis y en un minuto, aquí mismo por el chat o en la web.
- Recargas: por transferencia (Nequi, Daviplata, Bancolombia, Bre-B y otros bancos en Colombia; SPEI en México; CVU/CBU y Mercado Pago en Argentina; Binance/USDT en todos) enviando la foto del comprobante por este chat, o desde Caja → Depositar en la web (PSE, Nequi y tarjetas en Colombia). Se acreditan en minutos.
- Retiros: se piden por este chat o desde Caja; el equipo los revisa y paga normalmente en menos de 24 horas hábiles, a una cuenta a nombre del titular.
- Leviathan: concursos de apuestas deportivas con partidos de fútbol reales. Pagas la entrada, recibes 1.000 fichas y las apuestas a los partidos del concurso (ganador local, empate o visitante, con cuotas reales). Debes hacer entre 3 y 15 apuestas. Al final, los 3 con más fichas se reparten el pozo: 60 %, 25 % y 15 % (el casino retiene un 5 % de comisión). Si no se completan jugadores, se cancela y se devuelve la entrada. También hay salas privadas para jugar con amigos usando un código.
- Juego responsable: hay límites de recarga y autoexclusión; si alguien lo necesita, se gestiona con el equipo.`;
