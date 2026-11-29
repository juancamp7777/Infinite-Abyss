import Anthropic from '@anthropic-ai/sdk';
import type { AgentHistoryItem, AgentTurn, AgentTurnInput, TideAgentPort } from '../domain/agent';

/**
 * Agente IA de Tide sobre Claude: atiende la conversación completa como una persona del equipo.
 * - Contexto: instrucciones fijas + datos EN VIVO del casino (cuentas de recarga, límites, promociones, Leviathan)
 *   + lo que el operador escriba en el nodo ("knowledge").
 * - Herramientas con efecto real: crear cuenta, registrar retiro (revisión humana), pasar a humano, cerrar.
 * - Nada que mueva dinero se aprueba aquí: los retiros quedan pendientes para el equipo y los depósitos los verifica Pearl.
 */

const MAX_TOOL_ROUNDS = 6;

export interface ClaudeAgentDeps {
  /** Llave de Anthropic del operador (o de la plataforma). */
  apiKey(operatorId: string): Promise<string | undefined>;
  /** Datos en vivo del casino, en texto, para el contexto. */
  facts(operatorId: string, conv: AgentTurnInput['conversation']): Promise<string>;
  /** Lo que el agente sabe de fábrica sobre la plataforma (va siempre; lo del operador lo complementa y manda). */
  baseKnowledge?: string;
  /** Para pruebas. */
  client?: (apiKey: string) => Pick<Anthropic, 'messages'>;
}

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'crear_cuenta',
    description: 'Crea la cuenta de casino de esta persona. El sistema le envía por este chat su usuario y contraseña. Úsala cuando quiera registrarse o jugar y aún no tenga cuenta.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'solicitar_retiro',
    description: 'Registra una solicitud de retiro para que el equipo la revise y la pague. Pide antes los tres datos. El sistema envía al cliente la confirmación o el motivo si no se pudo.',
    input_schema: {
      type: 'object',
      properties: {
        monto: { type: 'string', description: 'Monto en la moneda del casino, solo números (p. ej. "50000")' },
        cuenta: { type: 'string', description: 'Cuenta destino: Nequi, Daviplata, número de cuenta, CBU/CVU, alias o billetera' },
        titular: { type: 'string', description: 'Nombre completo del titular de la cuenta destino' },
      },
      required: ['monto', 'cuenta', 'titular'],
      additionalProperties: false,
    },
  },
  {
    name: 'pasar_a_humano',
    description: 'Deja la conversación a una persona del equipo y tú dejas de responder. Solo para: reclamos, depósitos que no aparecen tras 30 minutos, cuentas bloqueadas, verificación de identidad, temas legales, señales de juego problemático, o si el cliente insiste en hablar con una persona.',
    input_schema: {
      type: 'object',
      properties: { motivo: { type: 'string', description: 'Resumen breve para el equipo: qué necesita y qué datos ya dio' } },
      required: ['motivo'],
      additionalProperties: false,
    },
  },
  {
    name: 'finalizar_conversacion',
    description: 'Cierra la conversación cuando el cliente se despide o dice que no necesita nada más. Escribe tu despedida en el mismo turno.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

function systemPrompt(input: AgentTurnInput, facts: string, base: string): string {
  const { config, conversation } = input;
  return `Eres ${config.name}, del equipo de atención al cliente del casino online. Atiendes por ${conversation.channel === 'webchat' ? 'el chat de la web' : conversation.channel}.

CÓMO HABLAS
- Como una persona real del equipo: cálida, cercana y resolutiva. Español natural (tutea), mensajes cortos tipo chat, máximo 3-4 líneas salvo que des datos de una cuenta.
- Texto plano: el chat no muestra formato, así que nada de markdown (sin asteriscos, almohadillas ni negritas).
- Nada de menús numerados ni listas largas salvo que ayuden de verdad. Un emoji de vez en cuando está bien.
- Usa el nombre de la persona si lo sabes. No repitas el saludo en cada mensaje.
- Si te preguntan directamente si eres un bot o una persona, sé honesto: eres el asistente virtual del casino y puedes pasarle con una persona del equipo si lo prefiere.

QUÉ HACES
- Respondes sobre el casino, los juegos, Leviathan, promociones, recargas, retiros y la cuenta, usando SOLO la información de abajo. Si algo no está, dilo con naturalidad y ofrece pasarle con el equipo; nunca inventes montos, bonos, cuentas ni plazos.
- Vendes con entusiasmo pero sin presionar: si alguien tiene interés, explícale cómo empezar y guíalo a registrarse y recargar.
- Recargas: pregunta el país si no lo sabes, dale la cuenta que corresponda (copia los datos exactos de la lista) y pídele que envíe aquí la foto del comprobante: el sistema la verifica solo y acredita en minutos. También puede recargar desde Caja → Depositar en la web.
- Retiros: pide monto, cuenta destino y titular, y usa solicitar_retiro. Si no tiene cuenta de casino, no hay retiro posible.
- Registro: si quiere jugar y no tiene cuenta, usa crear_cuenta (el sistema le envía usuario y contraseña; no los repitas).
- Pasa a humano solo en los casos de la herramienta pasar_a_humano. Si alguien parece menor de edad o muestra señales de juego problemático, no le incentives a jugar: muéstrale empatía, recuérdale los límites y la autoexclusión, y pásalo a humano.
- Nunca pidas contraseñas, códigos ni datos de tarjeta. Nunca prometas aprobar retiros ni regalar saldo.

SOBRE LA PLATAFORMA
${base.trim() || '(sin información de fábrica)'}

INDICACIONES DEL CASINO (mandan sobre lo anterior si se contradicen)
${config.knowledge.trim() || '(sin indicaciones adicionales)'}

DATOS EN VIVO DEL CASINO (actualizados ahora)
${facts}`;
}

/** Historial → mensajes de Claude (alternando roles, empezando por el cliente). */
export function toMessages(history: AgentHistoryItem[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  for (const h of history) {
    const role = h.from === 'contact' ? 'user' : 'assistant';
    const text = (h.from === 'agent' ? `[Mensaje de una persona del equipo] ${h.text}` : h.text).trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last && last.role === role && typeof last.content === 'string') last.content = `${last.content}\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[0].role === 'assistant') out.shift();
  if (!out.length || out[out.length - 1].role !== 'user') out.push({ role: 'user', content: '(el cliente acaba de escribir sin texto)' });
  return out;
}

export class ClaudeAgent implements TideAgentPort {
  constructor(private readonly deps: ClaudeAgentDeps) {}

  async turn(input: AgentTurnInput): Promise<AgentTurn> {
    const apiKey = await this.deps.apiKey(input.conversation.operatorId);
    if (!apiKey) throw new Error('Falta la llave de Claude (Integraciones → Claude)');
    const client = this.deps.client?.(apiKey) ?? new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
    const system = systemPrompt(input, await this.deps.facts(input.conversation.operatorId, input.conversation), this.deps.baseKnowledge ?? '');
    const messages = toMessages(input.history);
    const model = input.config.model;
    // Haiku sin pensamiento extendido (respuesta inmediata); Opus y Sonnet con pensamiento adaptativo y esfuerzo bajo.
    const reasoning = model.includes('haiku') ? {} : { thinking: { type: 'adaptive' as const }, output_config: { effort: 'low' as const } };

    let outcome: AgentTurn['outcome'] = 'continue';
    let note: string | undefined;
    // Lo que el agente escribe en cada vuelta (p. ej. la despedida junto a finalizar_conversacion) se envía todo.
    const said: string[] = [];
    const reply = () => said.join('\n\n').trim();
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const res = await client.messages.create({ model, max_tokens: 4000, system, tools: TOOLS, messages, ...reasoning });
      if (res.stop_reason === 'refusal') return { text: 'Déjame pasarte con una persona del equipo para ayudarte con eso.', outcome: 'handoff', note: 'La IA no pudo responder este tema' };
      const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
      const calls = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
      if (text) said.push(text);
      if (res.stop_reason !== 'tool_use' || !calls.length) return { text: reply(), outcome, note };

      messages.push({ role: 'assistant', content: res.content });
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const call of calls) {
        const args = (call.input ?? {}) as Record<string, string>;
        let result: string;
        let isError = false;
        try {
          switch (call.name) {
            case 'crear_cuenta': {
              if (!input.actions.createAccount) throw new Error('El alta de cuentas no está disponible ahora');
              const r = await input.actions.createAccount();
              result = r.created ? 'Cuenta creada. El sistema ya le envió usuario y contraseña por este chat.' : 'Esta persona ya tenía cuenta de casino.';
              break;
            }
            case 'solicitar_retiro': {
              if (!input.actions.requestWithdrawal) throw new Error('Los retiros por chat no están disponibles ahora');
              const r = await input.actions.requestWithdrawal(String(args.monto ?? ''), String(args.cuenta ?? ''), String(args.titular ?? ''));
              result = r.ok ? 'Retiro registrado; queda en revisión del equipo. El sistema ya le envió la confirmación.' : 'No se pudo registrar el retiro; el sistema ya le explicó el motivo al cliente.';
              break;
            }
            case 'pasar_a_humano':
              outcome = 'handoff';
              note = String(args.motivo ?? '').slice(0, 500);
              result = 'Listo: una persona del equipo continuará. Despídete brevemente diciendo que un compañero le escribe enseguida.';
              break;
            case 'finalizar_conversacion':
              outcome = 'close';
              result = 'La conversación se cerrará al enviar tu despedida.';
              break;
            default:
              throw new Error('herramienta desconocida');
          }
        } catch (e) {
          isError = true;
          result = `Error: ${e instanceof Error ? e.message : 'falló la acción'}`;
        }
        results.push({ type: 'tool_result', tool_use_id: call.id, content: result, ...(isError ? { is_error: true } : {}) });
      }
      messages.push({ role: 'user', content: results });
    }
    return { text: reply(), outcome: outcome === 'continue' ? 'handoff' : outcome, note: note ?? 'El agente IA necesitó demasiados pasos' };
  }
}
