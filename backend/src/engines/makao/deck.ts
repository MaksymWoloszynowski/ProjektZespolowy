import { Card } from './card.js';
import { RANKS, SUITS, type CardData } from './types.js';

export class Deck {
  private cards: Card[];

  constructor(cards?: Card[]) {
    this.cards = cards ? [...cards] : Deck.createShuffledStandard52();
  }

  public static createStandard52(): Card[] {
    const cards: Card[] = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push(new Card(suit, rank));
      }
    }
    return cards;
  }

  public static shuffle(cards: Card[]): Card[] {
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = tmp;
    }
    return copy;
  }

  public static createShuffledStandard52(): Card[] {
    return Deck.shuffle(Deck.createStandard52());
  }

  public static fromData(data: CardData[]): Deck {
    return new Deck(data.map((c) => Card.fromData(c)));
  }

  public toData(): CardData[] {
    return this.cards.map((c) => c.toData());
  }

  public get size(): number {
    return this.cards.length;
  }

  public isEmpty(): boolean {
    return this.cards.length === 0;
  }

  public drawTop(): Card | null {
    return this.cards.pop() ?? null;
  }

  /**
   * Draws a single card, reshuffling the discard pile (except its top card)
   * if the draw pile is currently empty.
   */
  public drawWithReshuffle(discardPile: Card[]): Card | null {
    if (this.cards.length === 0) {
      this.refillFromDiscard(discardPile);
    }
    return this.cards.pop() ?? null;
  }

  /**
   * Draws up to `count` cards, reshuffling from discard pile whenever needed.
   */
  public drawMany(count: number, discardPile: Card[]): Card[] {
    const drawn: Card[] = [];
    for (let i = 0; i < count; i++) {
      const card = this.drawWithReshuffle(discardPile);
      if (!card) break;
      drawn.push(card);
    }
    return drawn;
  }

  /**
   * Removes and returns the first non-functional card from the deck (used for
   * the initial card on the discard pile).
   */
  public drawInitialNonFunctionalCard(): Card | null {
    for (let i = this.cards.length - 1; i >= 0; i--) {
      if (this.cards[i]!.isNonFunctional()) {
        const [card] = this.cards.splice(i, 1);
        return card ?? null;
      }
    }
    return this.drawTop();
  }

  /**
   * Places cards at the bottom of the draw pile (e.g. when a player is eliminated).
   */
  public putAtBottom(cards: Card[]): void {
    if (cards.length === 0) return;
    this.cards.unshift(...Deck.shuffle(cards));
  }

  private refillFromDiscard(discardPile: Card[]): void {
    if (discardPile.length <= 1) return;
    const topCard = discardPile.pop()!;
    const recycled = Deck.shuffle(discardPile.splice(0, discardPile.length));
    discardPile.push(topCard);
    this.cards.unshift(...recycled);
  }
}
