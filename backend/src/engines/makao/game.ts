import type { ActionResult, GameResult, PlayerId } from '../engine.js';
import { Card } from './card.js';
import { Deck } from './deck.js';
import { MakaoPlayer } from './player.js';
import {
  isRequestableRank,
  isValidCardData,
  isValidSuit,
  type CardData,
  type MakaoAction,
  type MakaoPlayerView,
  type MakaoState,
  type MakaoStatus,
  type RequestableRank,
  type Suit,
} from './types.js';

export const MIN_MAKAO_PLAYERS = 2;
export const MAX_MAKAO_PLAYERS = 4;
export const INITIAL_HAND_SIZE = 5;

export class MakaoGame {
  private readonly players: MakaoPlayer[];
  private readonly deck: Deck;
  private readonly discardPile: Card[];
  private currentPlayerIndex: number;
  private pendingDraw: number;
  private pendingSkip: number;
  private requestedSuit: Suit | null;
  private requestedRank: RequestableRank | null;
  private demandTurnsRemaining: number;
  private drawnCard: Card | null;
  private status: MakaoStatus;
  private winner: PlayerId | null;

  private constructor(params: {
    players: MakaoPlayer[];
    deck: Deck;
    discardPile: Card[];
    currentPlayerIndex: number;
    pendingDraw: number;
    pendingSkip: number;
    requestedSuit: Suit | null;
    requestedRank: RequestableRank | null;
    demandTurnsRemaining: number;
    drawnCard: Card | null;
    status: MakaoStatus;
    winner: PlayerId | null;
  }) {
    this.players = params.players;
    this.deck = params.deck;
    this.discardPile = params.discardPile;
    this.currentPlayerIndex = params.currentPlayerIndex;
    this.pendingDraw = params.pendingDraw;
    this.pendingSkip = params.pendingSkip;
    this.requestedSuit = params.requestedSuit;
    this.requestedRank = params.requestedRank;
    this.demandTurnsRemaining = params.demandTurnsRemaining;
    this.drawnCard = params.drawnCard;
    this.status = params.status;
    this.winner = params.winner;
  }

  public static create(playerIds: PlayerId[]): MakaoGame {
    if (
      playerIds.length < MIN_MAKAO_PLAYERS ||
      playerIds.length > MAX_MAKAO_PLAYERS
    ) {
      throw new Error(
        `Makao requires between ${MIN_MAKAO_PLAYERS} and ${MAX_MAKAO_PLAYERS} players`,
      );
    }

    if (new Set(playerIds).size !== playerIds.length) {
      throw new Error('Makao players must have unique IDs');
    }

    const deck = new Deck();
    const players = playerIds.map((id) => new MakaoPlayer(id));

    for (let i = 0; i < INITIAL_HAND_SIZE; i++) {
      for (const player of players) {
        const card = deck.drawTop();
        if (card) {
          player.addCard(card);
        }
      }
    }

    const initialCard = deck.drawInitialNonFunctionalCard();
    if (!initialCard) {
      throw new Error('Failed to draw initial card from deck');
    }

    return new MakaoGame({
      players,
      deck,
      discardPile: [initialCard],
      currentPlayerIndex: 0,
      pendingDraw: 0,
      pendingSkip: 0,
      requestedSuit: null,
      requestedRank: null,
      demandTurnsRemaining: 0,
      drawnCard: null,
      status: 'playing',
      winner: null,
    });
  }

  public static fromState(state: MakaoState): MakaoGame {
    const eliminatedSet = new Set(state.eliminatedPlayers);
    const players = state.players.map((id) => {
      const handData = state.hands[id] ?? [];
      const hand = handData.map((c) => Card.fromData(c));
      const skipTurns = state.skipTurns[id] ?? 0;
      return new MakaoPlayer(id, hand, skipTurns, eliminatedSet.has(id));
    });

    const currentIdx = Math.max(0, state.players.indexOf(state.currentPlayer));

    return new MakaoGame({
      players,
      deck: Deck.fromData(state.drawPile),
      discardPile: state.discardPile.map((c) => Card.fromData(c)),
      currentPlayerIndex: currentIdx,
      pendingDraw: state.pendingDraw,
      pendingSkip: state.pendingSkip,
      requestedSuit: state.requestedSuit,
      requestedRank: state.requestedRank,
      demandTurnsRemaining: state.demandTurnsRemaining,
      drawnCard: state.drawnCard ? Card.fromData(state.drawnCard) : null,
      status: state.status,
      winner: state.winner,
    });
  }

  public toState(): MakaoState {
    const hands: Record<PlayerId, CardData[]> = {};
    const skipTurns: Record<PlayerId, number> = {};
    const eliminatedPlayers: PlayerId[] = [];

    for (const player of this.players) {
      hands[player.id] = player.getHandData();
      skipTurns[player.id] = player.getSkipTurns();
      if (player.isEliminated()) {
        eliminatedPlayers.push(player.id);
      }
    }

    return {
      players: this.players.map((p) => p.id),
      eliminatedPlayers,
      currentPlayer: this.getCurrentPlayer().id,
      hands,
      skipTurns,
      drawPile: this.deck.toData(),
      discardPile: this.discardPile.map((c) => c.toData()),
      pendingDraw: this.pendingDraw,
      pendingSkip: this.pendingSkip,
      requestedSuit: this.requestedSuit,
      requestedRank: this.requestedRank,
      demandTurnsRemaining: this.demandTurnsRemaining,
      drawnCard: this.drawnCard ? this.drawnCard.toData() : null,
      status: this.status,
      winner: this.winner,
    };
  }

  public getCurrentPlayer(): MakaoPlayer {
    return this.players[this.currentPlayerIndex]!;
  }

  public getTopCard(): Card {
    return this.discardPile[this.discardPile.length - 1]!;
  }

  public getActivePlayers(): PlayerId[] {
    if (this.status === 'finished') return [];
    return [this.getCurrentPlayer().id];
  }

  public getResult(): GameResult | null {
    if (this.status !== 'finished' || !this.winner) {
      return null;
    }

    const result: GameResult = {};
    for (const player of this.players) {
      result[player.id] = player.id === this.winner ? 'win' : 'loss';
    }
    return result;
  }

  public getPlayerView(playerId: PlayerId): MakaoPlayerView {
    const handCounts: Record<PlayerId, number> = {};
    const skipTurns: Record<PlayerId, number> = {};
    const eliminatedPlayers: PlayerId[] = [];
    let myHand: CardData[] = [];

    for (const player of this.players) {
      handCounts[player.id] = player.getCardCount();
      skipTurns[player.id] = player.getSkipTurns();
      if (player.isEliminated()) {
        eliminatedPlayers.push(player.id);
      }
      if (player.id === playerId) {
        myHand = player.getHandData();
      }
    }

    const currentId = this.getCurrentPlayer().id;
    const visibleDrawnCard =
      playerId === currentId && this.drawnCard ? this.drawnCard.toData() : null;

    return {
      players: this.players.map((p) => p.id),
      eliminatedPlayers,
      currentPlayer: currentId,
      myHand,
      handCounts,
      skipTurns,
      topCard: this.getTopCard().toData(),
      drawPileCount: this.deck.size,
      discardPileCount: this.discardPile.length,
      pendingDraw: this.pendingDraw,
      pendingSkip: this.pendingSkip,
      requestedSuit: this.requestedSuit,
      requestedRank: this.requestedRank,
      demandTurnsRemaining: this.demandTurnsRemaining,
      drawnCard: visibleDrawnCard,
      status: this.status,
      winner: this.winner,
    };
  }

  /**
   * Checks whether `card` can legally be played as the FIRST card of a play
   * under the current table state (penalties, demands, suit overrides, or normal matching).
   */
  public canPlayCardAsFirst(card: Card): boolean {
    const top = this.getTopCard();

    // 1. Active +2 / +3 draw penalty: only 2 or 3 matching rank or suit can defend.
    //    Queen does NOT defend against 2 or 3.
    if (this.pendingDraw > 0) {
      if (!card.isDrawPenaltyCard()) return false;
      return card.rank === top.rank || card.suit === top.suit;
    }

    // 2. Active 4 skip penalty: only another 4 can defend.
    //    Queen does NOT defend against 4.
    if (this.pendingSkip > 0) {
      return card.isSkipCard();
    }

    // 3. Active Jack rank demand: only the requested rank or another Jack can be played.
    //    Queen does NOT defend against Jack.
    if (this.requestedRank !== null) {
      return card.rank === this.requestedRank || card.isJack();
    }

    // 4. Normal play: Queen goes on anything ("Dama na wszystko").
    if (card.isQueen()) {
      return true;
    }

    // 5. Active Ace suit change: match the requested suit or play another Ace.
    if (this.requestedSuit !== null) {
      return card.suit === this.requestedSuit || card.isAce();
    }

    // 6. Top card is Queen: anything goes on a Queen ("wszystko na Damę").
    if (top.isQueen()) {
      return true;
    }

    // 7. Standard matching by suit or rank.
    return card.suit === top.suit || card.rank === top.rank;
  }

  public applyAction(
    playerId: PlayerId,
    action: MakaoAction,
  ): ActionResult<MakaoState> {
    if (this.status === 'finished') {
      return { ok: false, reason: 'Game is already over' };
    }

    if (this.getCurrentPlayer().id !== playerId) {
      return { ok: false, reason: 'Not your turn' };
    }

    if (typeof action !== 'object' || action === null) {
      return { ok: false, reason: 'Invalid action payload' };
    }

    switch (action.type) {
      case 'PLAY':
        return this.handlePlay(action);
      case 'DRAW':
        return this.handleDraw();
      case 'PASS':
        return this.handlePass();
      case 'SKIP':
        return this.handleSkip();
      default:
        return { ok: false, reason: 'Unknown action type' };
    }
  }

  public handleTimeout(): MakaoState {
    if (this.status === 'finished') {
      return this.toState();
    }

    const timedOutPlayer = this.getCurrentPlayer();
    const returnedCards = timedOutPlayer.eliminate();
    this.deck.putAtBottom(returnedCards);
    this.drawnCard = null;

    // Penalties targeting the eliminated player are cleared
    this.pendingDraw = 0;
    this.pendingSkip = 0;

    const remaining = this.getNonEliminatedPlayers();
    if (remaining.length <= 1) {
      this.status = 'finished';
      this.winner = remaining[0]?.id ?? null;
      return this.toState();
    }

    if (this.requestedRank !== null) {
      this.consumeDemandTurn();
    }

    this.advanceTurn(1);
    return this.toState();
  }

  private handlePlay(
    action: Extract<MakaoAction, { type: 'PLAY' }>,
  ): ActionResult<MakaoState> {
    if (!Array.isArray(action.cards) || action.cards.length === 0) {
      return { ok: false, reason: 'Must play at least one card' };
    }

    if (!action.cards.every((c) => isValidCardData(c))) {
      return { ok: false, reason: 'Invalid card in play action' };
    }

    const cards = action.cards.map((c) => Card.fromData(c));
    const player = this.getCurrentPlayer();

    // Check for duplicate cards in the action
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        if (cards[i]!.equals(cards[j]!)) {
          return { ok: false, reason: 'Duplicate cards in play action' };
        }
      }
    }

    // All played cards must have the same rank
    const firstCard = cards[0]!;
    if (!cards.every((c) => c.rank === firstCard.rank)) {
      return {
        ok: false,
        reason: 'All cards played together must have the same rank',
      };
    }

    // Verify player actually holds all these cards
    if (!player.hasAllCards(cards)) {
      return { ok: false, reason: 'Player does not hold all specified cards' };
    }

    // If the player already drew a card this turn, the first played card must be that drawn card
    if (this.drawnCard !== null && !firstCard.equals(this.drawnCard)) {
      return {
        ok: false,
        reason:
          'After drawing a card, you can only play the drawn card (optionally with cards of the same rank) or pass',
      };
    }

    // Verify first card is legal against current table rules
    if (!this.canPlayCardAsFirst(firstCard)) {
      return {
        ok: false,
        reason: 'Card cannot be played in the current game state',
      };
    }

    const isWinningPlay = player.getCardCount() === cards.length;

    // Validate Ace suit selection
    if (firstCard.isAce()) {
      if (action.requestedSuit !== undefined) {
        if (!isValidSuit(action.requestedSuit)) {
          return { ok: false, reason: 'Invalid requested suit for Ace' };
        }
      } else if (!isWinningPlay) {
        return {
          ok: false,
          reason: 'Playing an Ace requires specifying a requestedSuit',
        };
      }
    }

    // Validate Jack rank demand
    if (firstCard.isJack()) {
      if (
        action.requestedRank !== undefined &&
        action.requestedRank !== null &&
        !isRequestableRank(action.requestedRank)
      ) {
        return {
          ok: false,
          reason: 'Jack can only demand ranks 5 through 10 (or null)',
        };
      }
    }

    // Execute the play
    player.removeCards(cards);
    this.discardPile.push(...cards);
    this.drawnCard = null;

    // Check immediate victory
    if (player.hasEmptyHand()) {
      this.pendingDraw = 0;
      this.pendingSkip = 0;
      this.requestedSuit = null;
      this.requestedRank = null;
      this.demandTurnsRemaining = 0;
      this.status = 'finished';
      this.winner = player.id;
      return { ok: true, state: this.toState() };
    }

    // Any played card clears an active Ace suit override (another Ace sets a new one below)
    this.requestedSuit = null;

    const topPlayedCard = cards[cards.length - 1]!;

    // Apply card-specific effects and determine next player
    if (firstCard.isDrawPenaltyCard()) {
      const addedPenalty = firstCard.getDrawPenaltyValue() * cards.length;
      this.pendingDraw += addedPenalty;
      // Red 2/3 -> next player (+1), Black 2/3 -> previous player (-1)
      const direction: 1 | -1 = topPlayedCard.isRed() ? 1 : -1;
      this.advanceToTarget(direction);
    } else if (firstCard.isSkipCard()) {
      this.pendingSkip += cards.length;
      this.advanceToTarget(1);
    } else if (firstCard.isJack()) {
      const demanded = action.requestedRank ?? null;
      if (demanded !== null) {
        this.requestedRank = demanded;
        this.demandTurnsRemaining = this.getNonEliminatedPlayers().length - 1;
      } else {
        this.requestedRank = null;
        this.demandTurnsRemaining = 0;
      }
      this.advanceTurn(1);
    } else if (firstCard.isAce()) {
      this.requestedSuit = action.requestedSuit ?? topPlayedCard.suit;
      this.advanceTurn(1);
    } else {
      // Non-functional card (5-10, K) or Queen
      if (this.requestedRank !== null) {
        this.consumeDemandTurn();
      }
      this.advanceTurn(1);
    }

    return { ok: true, state: this.toState() };
  }

  private handleDraw(): ActionResult<MakaoState> {
    if (this.pendingSkip > 0) {
      return {
        ok: false,
        reason:
          'Cannot draw while facing a 4 skip penalty; defend with 4 or SKIP',
      };
    }

    if (this.drawnCard !== null) {
      return {
        ok: false,
        reason: 'You have already drawn a card this turn; play it or PASS',
      };
    }

    const player = this.getCurrentPlayer();

    // Accepting accumulated +2 / +3 draw penalty
    if (this.pendingDraw > 0) {
      const drawn = this.deck.drawMany(this.pendingDraw, this.discardPile);
      player.addCards(drawn);
      this.pendingDraw = 0;
      this.advanceTurn(1);
      return { ok: true, state: this.toState() };
    }

    // Normal 1-card draw (also valid during an active Jack demand)
    const drawn = this.deck.drawWithReshuffle(this.discardPile);
    if (!drawn) {
      // Deck and recyclable discard pile are completely empty
      if (this.requestedRank !== null) {
        this.consumeDemandTurn();
      }
      this.advanceTurn(1);
      return { ok: true, state: this.toState() };
    }

    player.addCard(drawn);

    // If the drawn card can be played immediately, keep the turn on this player
    if (this.canPlayCardAsFirst(drawn)) {
      this.drawnCard = drawn;
      return { ok: true, state: this.toState() };
    }

    // Drawn card is not playable: automatically finish the turn
    if (this.requestedRank !== null) {
      this.consumeDemandTurn();
    }
    this.advanceTurn(1);
    return { ok: true, state: this.toState() };
  }

  private handlePass(): ActionResult<MakaoState> {
    if (this.pendingDraw > 0) {
      return {
        ok: false,
        reason: 'Cannot pass while facing a draw penalty; defend or DRAW',
      };
    }

    if (this.pendingSkip > 0) {
      return {
        ok: false,
        reason:
          'Cannot pass while facing a skip penalty; defend with 4 or SKIP',
      };
    }

    const noCardsAvailableToDraw =
      this.deck.isEmpty() && this.discardPile.length <= 1;

    if (this.drawnCard === null && !noCardsAvailableToDraw) {
      return {
        ok: false,
        reason: 'You must draw a card before passing',
      };
    }

    this.drawnCard = null;
    if (this.requestedRank !== null) {
      this.consumeDemandTurn();
    }
    this.advanceTurn(1);
    return { ok: true, state: this.toState() };
  }

  private handleSkip(): ActionResult<MakaoState> {
    if (this.pendingSkip <= 0) {
      return {
        ok: false,
        reason: 'There is no active skip penalty to accept',
      };
    }

    const player = this.getCurrentPlayer();
    // Current turn counts as the 1st skipped turn; remaining turns are stored on the player
    player.addSkipTurns(this.pendingSkip - 1);
    this.pendingSkip = 0;
    this.advanceTurn(1);
    return { ok: true, state: this.toState() };
  }

  private getNonEliminatedPlayers(): MakaoPlayer[] {
    return this.players.filter((p) => !p.isEliminated());
  }

  private findNeighborIndex(fromIndex: number, direction: 1 | -1): number {
    const count = this.players.length;
    let idx = fromIndex;
    for (let step = 0; step < count; step++) {
      idx = (idx + direction + count) % count;
      if (!this.players[idx]!.isEliminated()) {
        return idx;
      }
    }
    return fromIndex;
  }

  /**
   * Moves turn directly to the immediate neighbor in `direction` (+1 or -1)
   * for active attacks (2, 3, 4), without auto-skipping the target.
   */
  private advanceToTarget(direction: 1 | -1): void {
    this.currentPlayerIndex = this.findNeighborIndex(
      this.currentPlayerIndex,
      direction,
    );
  }

  /**
   * Advances turn in `direction`, automatically skipping any non-eliminated
   * players who still have remaining skip turns from previous 4 penalties.
   */
  private advanceTurn(direction: 1 | -1): void {
    let nextIdx = this.findNeighborIndex(this.currentPlayerIndex, direction);

    while (this.players[nextIdx]!.getSkipTurns() > 0) {
      this.players[nextIdx]!.consumeSkipTurn();
      if (this.requestedRank !== null) {
        this.consumeDemandTurn();
      }
      nextIdx = this.findNeighborIndex(nextIdx, direction);
    }

    this.currentPlayerIndex = nextIdx;
  }

  private consumeDemandTurn(): void {
    if (this.demandTurnsRemaining > 0) {
      this.demandTurnsRemaining -= 1;
    }
    if (this.demandTurnsRemaining <= 0) {
      this.requestedRank = null;
      this.demandTurnsRemaining = 0;
    }
  }
}
