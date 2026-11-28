# Infinite Abyss — Documento de traspaso técnico

> Para el desarrollador que toma el proyecto. Estado al **28-nov-2026**.
> Este documento **no contiene secretos**: las credenciales las entrega el dueño por un canal privado y conviene rotarlas en el traspaso (ver §12).
> Documentos complementarios en `docs/`: `architecture.md` (ledger y money-path), `contracts.md` (dinero e interfaces), `integration.md` (cómo se montan los módulos), `all-in-one.md` (mapa de productos), `paridad.md` (qué se portó de los repos originales).

---

## 1. Qué es

**Infinite Abyss** es una plataforma iGaming *all-in-one* y multi-operador (white-label): casino del jugador, backoffice, caja, CRM, bots, retención, concursos y hub de proveedores en un solo monorepo.

| Producto (nombre comercial) | Carpeta en `apps/api/src/modules/` | Qué hace |
|---|---|---|
| Abyss Casino | `apps/web` | Casino del jugador: lobby, juegos, caja, cuenta, legales |
| Abyss Command | `apps/backoffice` + `backoffice-api` | Panel del operador y de la plataforma |
| Trench (Hub) | `hub` | Catálogo unificado, seamless wallet, adaptadores de proveedores |
| Pearl | `pearl` | Caja asistida: cuentas por país, comprobantes con IA, tasas de cambio, USDT |
| Sonar | `crm`, `inbox` | CRM e inbox omnicanal (webchat, WhatsApp, Telegram) |
| Tide | `tide` | Flujos y bots visuales |
| Undertow | `marketing`, `promotions` | Segmentos, campañas, push, cashback, promos |
| Crew | `crew` | Turnos, tareas, nómina y caja del equipo |
| Ascend | `gamification` | XP, ligas y retos |
| Leviathan | `leviathan` | Concursos de fichas sobre partidos reales (API-Football) |
| Reef | `reef` | Plantillas white-label por operador |
| Feed / Nautilus / Studio | `feed`, `nautilus`, `studio` | Feed social, utilidades y contenido |
| Integraciones | `integrations` | Catálogo de llaves de terceros, cifradas por operador |

Nota: el código y los textos internos todavía dicen "Nymfo" en varios sitios (`NymfoModule`, `nymfo.*` en el storage del navegador, `package.json`). Es el nombre histórico; la marca es Infinite Abyss.

---

## 2. Estado en producción

| Qué | URL |
|---|---|
| Casino | https://infinite-abyss.com |
| Backoffice | https://admin.infinite-abyss.com |
| API | https://api.infinite-abyss.com |
| Repo | https://github.com/juancamp7777/Infinite-Abyss (rama `main`) |

- Último PR fusionado por el flujo normal: **#60** (Leviathan: portada, partidos que vienen, concursos automáticos).
- **Atención — commit `b56eae6` en `main`** (ver §11.1): se subió directo, sin PR, y **CI está en rojo** desde ahí (`tsc`: `externalSessionId` no existe en `{ url: string }` en `ContractAdapters.ts:50`). El despliegue corrió igual y producción tiene `IMAGE_TAG=b56eae6…`. Hoy el adaptador está inactivo porque en el servidor no están sus variables de entorno.
- Mercados: **Colombia, México y Argentina**. **Brasil está excluido** a propósito (regulación de 2026). EE. UU. solo donde la ley estatal y la licencia lo permitan.
- Moneda base del casino: **COP**. Se aceptan ARS, MXN y USDT por Pearl, convertidos con tasas que fija el operador.

---

## 3. Stack

- **API:** Node 20+, TypeScript, Express, Prisma (PostgreSQL), Socket.IO, zod 4, vitest + supertest. Arquitectura por capas: `domain/`, `application/`, `infrastructure/`, `http/`.
- **Web y backoffice:** Next.js 16 (App Router) + Tailwind. **Ojo:** Next 16 trae cambios que rompen respecto a versiones anteriores; lee `node_modules/next/dist/docs/` antes de tocar convenciones (`apps/web/AGENTS.md`).
- **Base de datos:** PostgreSQL en **Supabase** (producción). En local, Postgres en Docker.
- **Infraestructura:** AWS Lightsail (Ubuntu) + Docker Compose + Caddy (TLS) detrás de **Cloudflare**. Imágenes en **GHCR** (`ghcr.io/juancamp7777/infinite-abyss-{api,web,backoffice}`).
- **Idioma:** toda la interfaz y los mensajes están en **español** (hay diccionarios i18n en web).

---

## 4. Estructura del repo

```
apps/
  api/            Express + Prisma. src/modules/* = un módulo por producto (ver §1)
    prisma/       schema.prisma + migrations/ (28 migraciones; nunca editar una ya aplicada)
    tests/        auth, e2e, integration, ledger, payments, reconciliation…
  web/            Next 16: casino del jugador
  backoffice/     Next 16: panel (rutas en src/app/(panel)/*, menú en src/lib/auth.ts → NAV)
infra/
  docker-compose.prod.yml   pila de producción (api, web, backoffice, caddy, backup; postgres solo con perfil localdb)
  caddy/Caddyfile           dominios, proxy y cabeceras de seguridad
  backup/                   backup.sh / restore.sh (pg_dump diario, 14 días)
  ansible/                  puesta en marcha de un servidor nuevo
docs/                       arquitectura y este traspaso
_source/                    repos originales de referencia: SOLO LECTURA, nunca se suben ni se modifican
.github/workflows/          ci.yml (lint, tsc, pruebas, build) y deploy.yml
```

**Cómo se registra un módulo:** cada módulo exporta un `NymfoModule` (`name`, `register(app, io, deps)`) y se agrega a `ALL_MODULES` en `apps/api/src/modules/index.ts`. Los servicios se publican en `deps` como `<modulo>.<clave>` y `<clave>`. `MODULES_ENABLED` permite activar solo algunos.

---

## 5. Desarrollo local

```bash
npm ci                                  # en la raíz y en cada app
docker compose up -d                    # Postgres local (desarrollo); tests usan docker-compose.test.yml (puerto 5433)
npm --prefix apps/api run migrate:deploy
npm --prefix apps/api run seed          # operadores demo, admin de plataforma y fichas demo
npm run dev:api                         # API en :4000
npm run dev:web                         # casino en :3000
npm --prefix apps/backoffice run dev    # backoffice en :3001
```

- Pruebas: `npm test` (≈670 pruebas vitest; las de integración necesitan el Postgres de pruebas). `npm --prefix apps/api run typecheck` debe quedar limpio.
- **Windows:** detén la API antes de `npx prisma generate` (si no, da `EPERM` por el motor bloqueado).
- El casino llama a la API por `/api-proxy/*` (mismo dominio). En producción Caddy hace ese proxy.
- Variables: `apps/api/src/config/env.ts` es la fuente de verdad (valida con zod y **falla al arrancar** si falta algo obligatorio). Cada módulo con variables propias tiene su `.env.example`.

---

## 6. Producción e infraestructura

### 6.1 Servidor
- AWS Lightsail, IP **54.175.92.180**, usuario `ubuntu` (acceso solo por llave SSH).
- La app vive en **`/opt/infinite-abyss/`** (propiedad de root: usar `sudo`):
  - `docker-compose.prod.yml`, `caddy/Caddyfile`, `backup/` → los copia el despliegue en cada push; **no editarlos a mano en el servidor**, se pisan.
  - `.env.production` → secretos de producción. **Solo** vive en el servidor. `IMAGE_TAG` lo reescribe el despliegue.
- Contenedores: `infinite-abyss-{api,web,backoffice,caddy,backup}-1`. Logs: `sudo docker logs infinite-abyss-api-1 --since 10m`.

### 6.2 Despliegue (automático)
1. Push o merge a `main` → `deploy.yml` construye las 3 imágenes y las publica en GHCR con el SHA.
2. Por SSH copia compose, Caddyfile y scripts de backup, fija `IMAGE_TAG=<sha>`, hace `docker compose up -d --pull always` y recarga Caddy.
3. Las migraciones de Prisma se aplican al arrancar la API.

Secretos del entorno `staging` de GitHub Actions: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`. GHCR usa el `GITHUB_TOKEN` del job (el servidor no guarda credenciales de GitHub).

**Ojo:** hoy el despliegue **no espera a que CI pase** (así se coló `b56eae6`). Recomendado: activar protección de rama en `main` (PR obligatorio + check `CI` requerido) y hacer que `deploy.yml` dependa de CI.

**Rollback:** en el servidor, `sudo sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=<sha-bueno>/' .env.production` y `sudo docker compose -f docker-compose.prod.yml --env-file .env.production up -d`. Ojo con migraciones ya aplicadas: no se revierten solas.

### 6.3 Red y dominios
- Cloudflare delante de todo (DNS + proxy). Caddy **solo acepta tráfico de los rangos de Cloudflare** (`EDGE_RANGES`) y emite TLS.
- `infinite-abyss.com`: web; `/api-proxy/*` → api:4000; `/api/webhooks/*` → api (webhooks de pasarelas como Bold).
- `admin.infinite-abyss.com`: backoffice. `api.infinite-abyss.com`: API.

### 6.4 Base de datos y backups
- Supabase (proyecto `khydoutwzeuqhggvscfq`). `DATABASE_URL` en `.env.production`.
- Contenedor `backup`: `pg_dump` diario con retención de 14 días (`infra/backup/`). Restaurar con `restore.sh`.
- **La cadena de conexión es la llave maestra** (saldos, datos personales, llaves cifradas): no se comparte con herramientas ni terceros.

---

## 7. Dinero (lo más delicado)

- **Montos siempre en unidades mínimas, como string de dígitos** en HTTP y `BigInt` en código. Nunca `number` ni coma flotante.
- **Ledger de doble partida** (`architecture.md` §3): todo movimiento es un asiento balanceado. Los saldos se derivan del ledger.
- **WalletPort:** `debit` (TOURNAMENT_BUYIN, BET, OTHER…) y `credit` (TOURNAMENT_PRIZE, REFUND, WIN…), **siempre con `idempotencyKey`**. Reintentar con la misma llave no duplica.
- **Reconciliación** periódica (`RECONCILIATION_INTERVAL_MINUTES`, `npm run reconcile`) que verifica ledger contra saldos.
- **Pasarelas** (`apps/api/src/infrastructure/payments/`): contrato `PaymentProvider` (`createDeposit`, `verifyWebhook`, `getStatus`, `isEnabledFor(operatorId)`), registro con `listEnabledFor`.
  - **Bold** (activa, Colombia: PSE, Nequi, tarjetas). Base `https://integrations.api.bold.co`, cabecera `Authorization: x-api-key <identityKey>`. Webhook con `x-bold-signature` = HMAC-SHA256 hex de base64(rawBody) con la secret key. Eventos `SALE_APPROVED` / `SALE_REJECTED`; `data.metadata.reference` = nuestro `providerReference`.
  - **Barrido de respaldo:** cada 2 min (`DEPOSIT_SWEEP_MS`) `HandleWebhookUseCase.sweepPending('BOLD')` consulta los depósitos pendientes de las últimas 72 h por si un webhook no llegó.
  - Wompi y PassimPay tienen soporte en código (variables en `env.ts`), sin activar.
- **Pearl (caja asistida):** el jugador transfiere a las cuentas del operador (Nequi, Daviplata, Bancolombia, Bre-B, otros bancos, SPEI/CLABE, CVU/CBU, Mercado Pago, Binance Pay, USDT TRC20) y sube el comprobante. IA lee el comprobante (Haiku) y juzga casos dudosos (Opus), y el cruce con el banco decide. Incluye lectura de depósitos de Binance en solo lectura y tasas USDT/ARS/MXN que fija el operador.
- **Límites del casino** (depósito y retiro mínimos, etc.) en backoffice → Límites (`/admin/limits/:operatorId`).

---

## 8. Módulos clave al detalle

### 8.1 Hub / Trench (`modules/hub`)
- Rutas bajo **`/hub/v1`**: catálogo, sesiones de juego, **seamless wallet entrante `/hub/v1/wallet/*`** (balance, bet, win, rollback, firmado con HMAC sobre el raw body), lado saliente `/hub/v1/outbound/*` y reportes.
- Adaptadores en `infrastructure/adapters/` (`ContractAdapters.ts`): cada proveedor implementa `launchGame`, `launchDemo`, `syncCatalog`, `verifySignature`, `mapRequest/mapResponse/mapError`. Los de proveedores sin contrato **fallan cerrado** (rechazan todo callback).
- `MockProviderAdapter` + `/hub/mock-provider` (con `HUB_MOCK_PROVIDER=1`) para probar el flujo completo sin proveedor real.
- Agregador genérico preparado en Integraciones: `apiUrl`, `operatorRef`, `secret` (o `HUB_AGGREGATOR_API_URL`, `HUB_AGGREGATOR_OPERATOR_ID`, `HUB_PROVIDER_AGGREGATOR_SECRET`).
- **Pendiente de negocio:** contrato con un proveedor o agregador **licenciado** (Pragmatic directo, Slotegrator, SoftSwiss, Hub88, EveryMatrix…), con documentación oficial de launch, firma y callbacks.

### 8.2 Leviathan (`modules/leviathan`)
- Concursos de fichas: cada jugador recibe 1.000 fichas y apuesta en partidos reales. Pozo cerrado con **5 % de comisión** (`RAKE_PPM=50000`). El casino no asume riesgo.
- Premios 60/25/15 (`TOP_3_60_25_15`), renormalizados si clasifican menos; reparto por mayor resto. Hay que hacer entre 3 y 15 apuestas para clasificar.
- Modos: **QUICK** (2–100 jugadores, los crea el casino o el automático) y **FRIENDS** (sala con código de 5 caracteres).
- Cancelación = devolución total. Apuestas anuladas si el partido sigue sin resultado 180 min después de `endsAt`.
- **Feed:** API-Football (`https://v3.football.api-sports.io`, cabecera `x-apisports-key`, plan gratis de 100 peticiones al día). Ligas por defecto `[239, 2, 13, 39, 140, 128, 262]`. Se liquida con el marcador de los 90' (`score.fulltime`). Sin llave usa un feed simulado.
- **Concursos automáticos** (`lev_settings`): si están activados en backoffice → Leviathan, siempre hay uno abierto. Recomendado: entrada 5.000, duración 360 min, inscripciones 60 min.
- Tick del motor: `LEVIATHAN_TICK_MS` (15 s por defecto).
- Web: `/lobby/leviathan`, `/lobby/leviathan/[id]`, destacado en el inicio del lobby (`LeviathanSpotlight`).

### 8.3 Integraciones (`modules/integrations`)
- Catálogo en `domain/catalog.ts` y pruebas de conexión en `infrastructure/testers.ts`. Las llaves se guardan **cifradas** por operador o a nivel plataforma y se cargan desde backoffice → Integraciones. **Nunca en el repo ni en chats.**
- Conectadas hoy: Bold, API-Football; IA de Pearl; canales de Sonar según operador.

### 8.4 Marketing / push
- Push web (VAPID) con urgencia alta, envío manual sin tope, segmentación por tipo de jugador (nuevo, recurrente, inactivo…). Broadcast: `POST /marketing/v1/admin/push/broadcast`.

### 8.5 Legales y KYC
- Páginas legales internacionales en `apps/web/src/lib/legal.ts` → `/legal/[slug]` (sin Brasil).
- KYC actual: verificación manual desde Perfil 360 en backoffice (con insignia de estado). **Pendiente:** KYC completo con carga de cédula y selfie y cola de revisión.

---

## 9. Convenciones de trabajo

- **Flujo:** rama desde `origin/main` → PR → CI verde → merge → despliegue automático. Nada directo a `main`.
- Cada cambio con pruebas (unitarias en `src/modules/*/__tests__`, integración y e2e en `apps/api/tests`).
- Migraciones nuevas con fecha en el nombre (`2026MMDDhhmmss_descripcion`); nunca editar una ya aplicada.
- Textos de interfaz en español; montos como strings; `BigInt` para aritmética de dinero.
- zod 4: para mapas con claves dinámicas usar `z.record(z.string().regex(...), …)` (un `z.enum` como clave exige todas las claves).
- `_source/` es solo de referencia y no se sube.

---

## 10. Accesos que debe entregar el dueño (por canal privado)

| Servicio | Para qué |
|---|---|
| GitHub (colaborador en el repo) | Código, Actions, GHCR, secretos de despliegue |
| AWS Lightsail | Servidor (consola y llave SSH) |
| Supabase | Base de datos, backups, logs |
| Cloudflare | DNS, proxy, WAF |
| Backoffice (usuario de plataforma propio, no compartido) | Operación |
| Bold, API-Football, Binance (solo lectura), IA de Pearl, canales de Sonar | Ya cargados en Integraciones; el nuevo dev no necesita verlos salvo para rotarlos |

---

## 11. Pendientes y deuda técnica

### 11.1 Urgente: commit `b56eae6` en `main`
- Lo subió una herramienta externa ("pp-slots-bot") **directo a `main`, sin PR**, usando las credenciales del dueño.
- Reemplaza el esqueleto de Pragmatic en `ContractAdapters.ts` por un adaptador que apunta a un servidor externo (`http://68.183.131.128:3100`, sin HTTPS) que sirve **copias de los juegos de Pragmatic Play sin contrato con Pragmatic**, con un "motor propio" de matemática no certificada. En ese esquema el servidor externo le dice a la billetera cuánto se apostó y ganó.
- Además **rompe CI** (error de tipos) y deja `verifySignature`/`mapRequest` en modo genérico.
- Recomendación técnica y legal: **revertirlo** (`git revert b56eae6` por PR), no cargar sus variables (`HUB_PROVIDER_PRAGMATIC_PLAY_SECRET`, `HUB_PRAGMATIC_API_URL`, `HUB_PRAGMATIC_SECURE_LOGIN`) y conectar solo proveedores licenciados. Juegos no certificados ponen en riesgo la licencia de juego, la cuenta con las pasarelas y a los jugadores.
- Tras el traspaso, **rotar el token de GitHub** que se haya entregado a esa herramienta.

### 11.2 Producto
- KYC completo (documento + selfie + cola de revisión).
- Contrato con agregador licenciado y su adaptador en el Hub.
- Leviathan: traducciones EN/PT, más deportes (API-Baseball/Basketball con la misma llave), modo torneo.
- Calculadora de ganancias para el operador (GGR, RTP, comisión).
- Landing comercial de la suite.

### 11.3 Plataforma
- Protección de rama en `main` y despliegue condicionado a CI (§6.2).
- PR de seguridad general (revisión de cabeceras, rate limits, auditoría de accesos de admin).

### 11.4 Tareas del operador en el panel
- Activar los concursos automáticos de Leviathan.
- Fijar tasas USDT/ARS/MXN en Pearl.
- Completar las cuentas de cobro por país.
- Revisar los límites del casino (depósito mínimo recomendado: 5.000 COP).

---

## 12. Checklist del traspaso

1. Agregar al nuevo dev como colaborador en GitHub; que clone y corra `npm test` en local.
2. **Rotar** todo lo que haya pasado por chats o herramientas: token de GitHub, `JWT_ACCESS_SECRET`, contraseña de Supabase (actualizar `DATABASE_URL` en `.env.production`), llave SSH de despliegue (y su secreto en Actions), contraseña del super-admin.
3. Resolver §11.1 y dejar CI en verde.
4. Activar protección de rama en `main`.
5. Hacer un despliegue de prueba por PR y verificar casino, backoffice y API.
