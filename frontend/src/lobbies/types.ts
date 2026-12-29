export type PlayerId = string
export type Ack = { ok: true } | { ok: false; reason: string };

export type TableSettings = { maxPlayers: number; private: boolean; timeSeconds: number };
export type TableStatus = 'lobby' | 'playing';

export type TableSnapshot = {
  id: string;
  gameId: string;
  hostId: PlayerId;
  players: PlayerId[];
  names: Record<PlayerId, string>;
  status: TableStatus;
  settings: TableSettings;
};

export type GameResult = Record<PlayerId, 'win' | 'loss' | 'draw'>;
export type ClockEvent = { clocks: Record<PlayerId, number>; active: PlayerId[] };
export type ChatMessage = { from: PlayerId; text: string } | { from: PlayerId; event: 'joined' | 'left' };

export type GameType = {id: string, name: string, minPlayers: number, maxPlayers: number, usesElo: boolean}