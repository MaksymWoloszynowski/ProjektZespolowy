import type { PlayerId } from '../engine.js';

export const SUITS = ['HEARTS', 'DIAMONDS', 'CLUBS', 'SPADES'] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
] as const;
export type Rank = (typeof RANKS)[number];

export const REQUESTABLE_RANKS = ['5', '6', '7', '8', '9', '10'] as const;
export type RequestableRank = (typeof REQUESTABLE_RANKS)[number];

export interface CardData {
  suit: Suit;
  rank: Rank;
}

export type MakaoStatus = 'playing' | 'finished';

export interface MakaoState {
  players: PlayerId[];
  eliminatedPlayers: PlayerId[];
  currentPlayer: PlayerId;
  hands: Record<PlayerId, CardData[]>;
  skipTurns: Record<PlayerId, number>;
  drawPile: CardData[];
  discardPile: CardData[];
  pendingDraw: number;
  pendingSkip: number;
  requestedSuit: Suit | null;
  requestedRank: RequestableRank | null;
  demandTurnsRemaining: number;
  drawnCard: CardData | null;
  status: MakaoStatus;
  winner: PlayerId | null;
}

export type MakaoAction =
  | {
      type: 'PLAY';
      cards: CardData[];
      requestedSuit?: Suit;
      requestedRank?: RequestableRank | null;
    }
  | { type: 'DRAW' }
  | { type: 'PASS' }
  | { type: 'SKIP' };

export interface MakaoPlayerView {
  players: PlayerId[];
  eliminatedPlayers: PlayerId[];
  currentPlayer: PlayerId;
  myHand: CardData[];
  handCounts: Record<PlayerId, number>;
  skipTurns: Record<PlayerId, number>;
  topCard: CardData;
  drawPileCount: number;
  discardPileCount: number;
  pendingDraw: number;
  pendingSkip: number;
  requestedSuit: Suit | null;
  requestedRank: RequestableRank | null;
  demandTurnsRemaining: number;
  drawnCard: CardData | null;
  status: MakaoStatus;
  winner: PlayerId | null;
}

export function isValidSuit(value: unknown): value is Suit {
  return (
    typeof value === 'string' && (SUITS as readonly string[]).includes(value)
  );
}

export function isValidRank(value: unknown): value is Rank {
  return (
    typeof value === 'string' && (RANKS as readonly string[]).includes(value)
  );
}

export function isRequestableRank(value: unknown): value is RequestableRank {
  return (
    typeof value === 'string' &&
    (REQUESTABLE_RANKS as readonly string[]).includes(value)
  );
}

export function isValidCardData(value: unknown): value is CardData {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return isValidSuit(candidate.suit) && isValidRank(candidate.rank);
}
