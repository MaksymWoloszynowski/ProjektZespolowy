import type { PlayerId } from '../engine.js';
import { Card } from './card.js';
import type { CardData } from './types.js';

export class MakaoPlayer {
  public readonly id: PlayerId;
  private hand: Card[];
  private skipTurns: number;
  private eliminated: boolean;

  constructor(
    id: PlayerId,
    hand: Card[] = [],
    skipTurns = 0,
    eliminated = false,
  ) {
    this.id = id;
    this.hand = [...hand];
    this.skipTurns = skipTurns;
    this.eliminated = eliminated;
  }

  public getHand(): readonly Card[] {
    return this.hand;
  }

  public getHandData(): CardData[] {
    return this.hand.map((c) => c.toData());
  }

  public getCardCount(): number {
    return this.hand.length;
  }

  public hasEmptyHand(): boolean {
    return this.hand.length === 0;
  }

  public hasCard(card: Card | CardData): boolean {
    return this.hand.some((c) => c.equals(card));
  }

  public hasAllCards(cards: readonly (Card | CardData)[]): boolean {
    return cards.every((card) => this.hasCard(card));
  }

  public addCard(card: Card): void {
    this.hand.push(card);
  }

  public addCards(cards: readonly Card[]): void {
    this.hand.push(...cards);
  }

  public removeCards(cardsToRemove: readonly (Card | CardData)[]): boolean {
    if (!this.hasAllCards(cardsToRemove)) return false;

    for (const target of cardsToRemove) {
      const idx = this.hand.findIndex((c) => c.equals(target));
      if (idx === -1) return false;
      this.hand.splice(idx, 1);
    }
    return true;
  }

  public clearHand(): Card[] {
    return this.hand.splice(0, this.hand.length);
  }

  public getSkipTurns(): number {
    return this.skipTurns;
  }

  public addSkipTurns(turns: number): void {
    if (turns > 0) {
      this.skipTurns += turns;
    }
  }

  public consumeSkipTurn(): boolean {
    if (this.skipTurns <= 0) return false;
    this.skipTurns -= 1;
    return true;
  }

  public isEliminated(): boolean {
    return this.eliminated;
  }

  public eliminate(): Card[] {
    this.eliminated = true;
    this.skipTurns = 0;
    return this.clearHand();
  }
}
