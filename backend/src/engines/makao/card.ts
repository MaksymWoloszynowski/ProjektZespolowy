import type { CardData, Rank, Suit } from './types.js';

export class Card {
  public readonly suit: Suit;
  public readonly rank: Rank;

  constructor(suit: Suit, rank: Rank) {
    this.suit = suit;
    this.rank = rank;
  }

  public static fromData(data: CardData): Card {
    return new Card(data.suit, data.rank);
  }

  public toData(): CardData {
    return { suit: this.suit, rank: this.rank };
  }

  public equals(other: Card | CardData): boolean {
    return this.suit === other.suit && this.rank === other.rank;
  }

  public isRed(): boolean {
    return this.suit === 'HEARTS' || this.suit === 'DIAMONDS';
  }

  public isBlack(): boolean {
    return this.suit === 'CLUBS' || this.suit === 'SPADES';
  }

  public isDrawPenaltyCard(): boolean {
    return this.rank === '2' || this.rank === '3';
  }

  public getDrawPenaltyValue(): number {
    if (this.rank === '2') return 2;
    if (this.rank === '3') return 3;
    return 0;
  }

  public isSkipCard(): boolean {
    return this.rank === '4';
  }

  public isJack(): boolean {
    return this.rank === 'J';
  }

  public isQueen(): boolean {
    return this.rank === 'Q';
  }

  public isAce(): boolean {
    return this.rank === 'A';
  }

  /**
   * Functional cards in this Makao ruleset: 2, 3, 4, J, Q, A.
   * King (K) has no special function.
   */
  public isFunctional(): boolean {
    return (
      this.rank === '2' ||
      this.rank === '3' ||
      this.rank === '4' ||
      this.rank === 'J' ||
      this.rank === 'Q' ||
      this.rank === 'A'
    );
  }

  public isNonFunctional(): boolean {
    return !this.isFunctional();
  }
}
