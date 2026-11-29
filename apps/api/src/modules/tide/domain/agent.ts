import type { Conversation } from '../../inbox/domain/types';
import type { NodeConfig } from './nodes';

/** Un mensaje del historial, visto por el agente. */
export interface AgentHistoryItem {
  from: 'contact' | 'bot' | 'agent';
  text: string;
}

/** Acciones reales que el agente puede ejecutar (las resuelve el motor con los módulos de cuentas y caja). */
export interface AgentActions {
  createAccount?(): Promise<{ playerId: string; created: boolean }>;
  requestWithdrawal?(amount: string, account: string, holder: string): Promise<{ ok: boolean }>;
}

export interface AgentTurnInput {
  conversation: Conversation;
  config: NodeConfig<'ai_agent'>;
  /** Últimos mensajes (el más reciente al final; incluye el que acaba de llegar). */
  history: AgentHistoryItem[];
  actions: AgentActions;
}

/** Resultado de un turno: el texto a enviar y si la conversación sigue, pasa a humano o se cierra. */
export interface AgentTurn {
  text: string;
  outcome: 'continue' | 'handoff' | 'close';
  /** Nota interna para el equipo cuando pasa a humano. */
  note?: string;
}

export interface TideAgentPort {
  turn(input: AgentTurnInput): Promise<AgentTurn>;
}
