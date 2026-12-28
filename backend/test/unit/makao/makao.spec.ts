import { beforeEach, describe, expect, it } from 'vitest';
import {
  Card,
  Deck,
  MakaoEngine,
  MakaoGame,
  MakaoPlayer,
  type CardData,
  type MakaoState,
} from '../../../src/engines/makao/makaoEngine.js';
import { getEngine } from '../../../src/engines/registry.js';

const c = (rank: CardData['rank'], suit: CardData['suit']): CardData => ({
  rank,
  suit,
});

function createCustomState(
  overrides: Partial<MakaoState> & {
    players?: string[];
    hands?: Record<string, CardData[]>;
    discardPile?: CardData[];
  } = {},
): MakaoState {
  const players = overrides.players ?? ['p1', 'p2', 'p3'];
  const defaultHands: Record<string, CardData[]> = {};
  const defaultSkipTurns: Record<string, number> = {};
  for (const p of players) {
    defaultHands[p] = [c('5', 'CLUBS'), c('6', 'DIAMONDS')];
    defaultSkipTurns[p] = 0;
  }

  return {
    players,
    eliminatedPlayers: overrides.eliminatedPlayers ?? [],
    currentPlayer: overrides.currentPlayer ?? players[0]!,
    hands: overrides.hands ?? defaultHands,
    skipTurns: overrides.skipTurns ?? defaultSkipTurns,
    drawPile: overrides.drawPile ?? [
      c('10', 'CLUBS'),
      c('9', 'DIAMONDS'),
      c('8', 'SPADES'),
      c('7', 'HEARTS'),
      c('6', 'CLUBS'),
      c('5', 'SPADES'),
    ],
    discardPile: overrides.discardPile ?? [c('8', 'HEARTS')],
    pendingDraw: overrides.pendingDraw ?? 0,
    pendingSkip: overrides.pendingSkip ?? 0,
    requestedSuit: overrides.requestedSuit ?? null,
    requestedRank: overrides.requestedRank ?? null,
    demandTurnsRemaining: overrides.demandTurnsRemaining ?? 0,
    drawnCard: overrides.drawnCard ?? null,
    status: overrides.status ?? 'playing',
    winner: overrides.winner ?? null,
  };
}

describe('Makao Domain Classes (Card, Deck, MakaoPlayer)', () => {
  it('Card poprawnie rozpoznaje kolory i karty funkcyjne (Król bez funkcji)', () => {
    expect(new Card('HEARTS', '2').isRed()).toBe(true);
    expect(new Card('DIAMONDS', '3').isRed()).toBe(true);
    expect(new Card('CLUBS', '2').isBlack()).toBe(true);
    expect(new Card('SPADES', '3').isBlack()).toBe(true);

    expect(new Card('HEARTS', 'K').isFunctional()).toBe(false);
    expect(new Card('SPADES', 'K').isNonFunctional()).toBe(true);
    expect(new Card('HEARTS', '2').isFunctional()).toBe(true);
    expect(new Card('HEARTS', '3').isFunctional()).toBe(true);
    expect(new Card('HEARTS', '4').isFunctional()).toBe(true);
    expect(new Card('HEARTS', 'J').isFunctional()).toBe(true);
    expect(new Card('HEARTS', 'Q').isFunctional()).toBe(true);
    expect(new Card('HEARTS', 'A').isFunctional()).toBe(true);
    expect(new Card('HEARTS', '7').isNonFunctional()).toBe(true);
  });

  it('Deck tworzy 52 unikalne karty i przetasowuje stos odrzuconych przy pustej talii', () => {
    const deck = new Deck();
    expect(deck.size).toBe(52);

    const uniqueKeys = new Set(
      deck.toData().map((card) => `${card.rank}-${card.suit}`),
    );
    expect(uniqueKeys.size).toBe(52);

    const emptyDeck = new Deck([]);
    const discard = [
      new Card('HEARTS', '5'),
      new Card('CLUBS', '6'),
      new Card('SPADES', '7'),
    ];
    const drawn = emptyDeck.drawMany(2, discard);
    expect(drawn).toHaveLength(2);
    expect(discard).toHaveLength(1);
    expect(discard[0]!.equals(c('7', 'SPADES'))).toBe(true);
  });

  it('MakaoPlayer poprawnie zarządza ręką, postojami i eliminacją', () => {
    const player = new MakaoPlayer('p1', [
      new Card('HEARTS', '7'),
      new Card('DIAMONDS', '7'),
    ]);
    expect(player.getCardCount()).toBe(2);
    expect(player.hasCard(c('7', 'HEARTS'))).toBe(true);

    expect(player.removeCards([c('7', 'HEARTS')])).toBe(true);
    expect(player.getCardCount()).toBe(1);

    player.addSkipTurns(2);
    expect(player.consumeSkipTurn()).toBe(true);
    expect(player.getSkipTurns()).toBe(1);

    const returned = player.eliminate();
    expect(returned).toHaveLength(1);
    expect(player.isEliminated()).toBe(true);
    expect(player.hasEmptyHand()).toBe(true);
  });
});

describe('MakaoEngine (GameEngine Contract & Rules)', () => {
  let engine: MakaoEngine;

  beforeEach(() => {
    engine = new MakaoEngine();
  });

  describe('Rejestracja i inicjalizacja', () => {
    it('jest zarejestrowany w registry pod id "makao"', () => {
      const registered = getEngine('makao');
      expect(registered).toBeInstanceOf(MakaoEngine);
      expect(registered?.name).toBe('Makao');
      expect(registered?.minPlayers).toBe(2);
      expect(registered?.maxPlayers).toBe(4);
    });

    it('wymaga od 2 do 4 unikalnych graczy', () => {
      expect(() => engine.createInitialState(['p1'])).toThrow();
      expect(() =>
        engine.createInitialState(['p1', 'p2', 'p3', 'p4', 'p5']),
      ).toThrow();
      expect(() => engine.createInitialState(['p1', 'p1'])).toThrow();
    });

    it('rozdaje po 5 kart i wykłada niefunkcyjną kartę startową', () => {
      const state = engine.createInitialState(['p1', 'p2', 'p3']);
      expect(state.status).toBe('playing');
      expect(state.currentPlayer).toBe('p1');
      expect(engine.getActivePlayers(state)).toEqual(['p1']);
      expect(engine.getResult(state)).toBeNull();

      expect(state.hands['p1']).toHaveLength(5);
      expect(state.hands['p2']).toHaveLength(5);
      expect(state.hands['p3']).toHaveLength(5);
      expect(state.discardPile).toHaveLength(1);
      expect(state.drawPile).toHaveLength(52 - 15 - 1);

      const startCard = Card.fromData(state.discardPile[0]!);
      expect(startCard.isNonFunctional()).toBe(true);
    });

    it('maskuje ręce przeciwników i dobraną kartę w getPlayerView', () => {
      const state = createCustomState({
        currentPlayer: 'p1',
        drawnCard: c('8', 'CLUBS'),
        hands: {
          p1: [c('8', 'CLUBS'), c('5', 'HEARTS')],
          p2: [c('A', 'SPADES')],
          p3: [c('Q', 'DIAMONDS'), c('K', 'CLUBS'), c('9', 'HEARTS')],
        },
      });

      const view1 = engine.getPlayerView(state, 'p1');
      expect(view1.myHand).toEqual(state.hands['p1']);
      expect(view1.drawnCard).toEqual(c('8', 'CLUBS'));
      expect(view1.handCounts).toEqual({ p1: 2, p2: 1, p3: 3 });
      expect(
        (view1 as unknown as Record<string, unknown>).hands,
      ).toBeUndefined();

      const view2 = engine.getPlayerView(state, 'p2');
      expect(view2.myHand).toEqual(state.hands['p2']);
      expect(view2.drawnCard).toBeNull();
    });

    it('nie mutuje przekazanego stanu przy applyAction', () => {
      const state = createCustomState({
        hands: {
          p1: [c('7', 'HEARTS'), c('5', 'CLUBS')],
          p2: [c('6', 'DIAMONDS')],
          p3: [c('9', 'SPADES')],
        },
        discardPile: [c('8', 'HEARTS')],
      });
      const snapshot = JSON.stringify(state);

      const res = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('7', 'HEARTS')],
      });
      expect(res.ok).toBe(true);
      expect(JSON.stringify(state)).toBe(snapshot);
    });
  });

  describe('Podstawowe dopasowanie i walidacja akcji', () => {
    it('odrzuca ruch poza turą, nieposiadaną kartę i niepasującą kartę', () => {
      const state = createCustomState({
        currentPlayer: 'p1',
        hands: {
          p1: [c('5', 'CLUBS'), c('7', 'HEARTS')],
          p2: [c('8', 'SPADES')],
          p3: [c('9', 'DIAMONDS')],
        },
        discardPile: [c('8', 'HEARTS')],
      });

      expect(
        engine.applyAction(state, 'p2', {
          type: 'PLAY',
          cards: [c('8', 'SPADES')],
        }).ok,
      ).toBe(false);

      expect(
        engine.applyAction(state, 'p1', {
          type: 'PLAY',
          cards: [c('9', 'HEARTS')],
        }).ok,
      ).toBe(false);

      expect(
        engine.applyAction(state, 'p1', {
          type: 'PLAY',
          cards: [c('5', 'CLUBS')],
        }).ok,
      ).toBe(false);

      // Duplikat tej samej karty
      expect(
        engine.applyAction(state, 'p1', {
          type: 'PLAY',
          cards: [c('7', 'HEARTS'), c('7', 'HEARTS')],
        }).ok,
      ).toBe(false);
    });

    it('pozwala zagrać kartę pasującą kolorem lub figurą', () => {
      const state = createCustomState({
        hands: {
          p1: [c('8', 'SPADES'), c('5', 'CLUBS')],
          p2: [c('6', 'SPADES'), c('9', 'DIAMONDS')],
          p3: [c('7', 'CLUBS')],
        },
        discardPile: [c('8', 'HEARTS')],
      });

      const r1 = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('8', 'SPADES')],
      });
      expect(r1.ok).toBe(true);
      if (!r1.ok) return;
      expect(r1.state.currentPlayer).toBe('p2');

      const r2 = engine.applyAction(r1.state, 'p2', {
        type: 'PLAY',
        cards: [c('6', 'SPADES')],
      });
      expect(r2.ok).toBe(true);
      if (!r2.ok) return;
      expect(r2.state.currentPlayer).toBe('p3');
    });
  });

  describe('2 i 3 — obrona, kumulacja i kierunek (czerwone: następny, czarne: poprzedni)', () => {
    it('czerwona 2/3 atakuje następnego gracza, czarna 2/3 atakuje poprzedniego gracza', () => {
      const state = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p2',
        hands: {
          p1: [c('5', 'CLUBS'), c('6', 'HEARTS')],
          p2: [c('2', 'HEARTS'), c('2', 'SPADES'), c('9', 'CLUBS')],
          p3: [c('7', 'DIAMONDS'), c('8', 'CLUBS')],
        },
        discardPile: [c('2', 'DIAMONDS')],
      });

      // p2 gra czerwoną 2♥ -> trafia w następnego (p3)
      const redPlay = engine.applyAction(state, 'p2', {
        type: 'PLAY',
        cards: [c('2', 'HEARTS')],
      });
      expect(redPlay.ok).toBe(true);
      if (redPlay.ok) {
        expect(redPlay.state.pendingDraw).toBe(2);
        expect(redPlay.state.currentPlayer).toBe('p3');
      }

      // p2 gra czarną 2♠ -> trafia w poprzedniego (p1)
      const blackPlay = engine.applyAction(state, 'p2', {
        type: 'PLAY',
        cards: [c('2', 'SPADES')],
      });
      expect(blackPlay.ok).toBe(true);
      if (blackPlay.ok) {
        expect(blackPlay.state.pendingDraw).toBe(2);
        expect(blackPlay.state.currentPlayer).toBe('p1');
      }
    });

    it('pozwala bronić się 3 na 2 tego samego koloru i 2 na 3 tego samego koloru oraz kumuluje kary', () => {
      // p1 -> 2♠ (czarna -> celuje w p3, +2)
      // p3 -> 3♠ (czarna, ten sam kolor ♠ -> celuje w p2, +5)
      // p2 -> 3♥ (czerwona, ta sama figura 3 -> celuje w p3, +8)
      // p3 -> 2♥ (czerwona, ten sam kolor ♥ -> celuje w p1, +10)
      // p1 -> DRAW (bierze 10 kart, tura idzie do p2)
      const initial = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p1',
        hands: {
          p1: [c('2', 'SPADES'), c('5', 'CLUBS')],
          p2: [c('3', 'HEARTS'), c('6', 'CLUBS')],
          p3: [c('3', 'SPADES'), c('2', 'HEARTS'), c('7', 'CLUBS')],
        },
        discardPile: [c('9', 'SPADES')],
        drawPile: [
          c('5', 'HEARTS'),
          c('6', 'HEARTS'),
          c('7', 'HEARTS'),
          c('8', 'HEARTS'),
          c('9', 'HEARTS'),
          c('10', 'HEARTS'),
          c('5', 'DIAMONDS'),
          c('6', 'DIAMONDS'),
          c('7', 'DIAMONDS'),
          c('8', 'DIAMONDS'),
        ],
      });

      const s1 = engine.applyAction(initial, 'p1', {
        type: 'PLAY',
        cards: [c('2', 'SPADES')],
      });
      expect(s1.ok).toBe(true);
      if (!s1.ok) return;
      expect(s1.state.currentPlayer).toBe('p3');
      expect(s1.state.pendingDraw).toBe(2);

      // p3 nie może rzucić 2♥ na 2♠? Może, bo ta sama figura 2!
      // Ale tutaj sprawdzamy obronę 3♠ na 2♠ (ten sam kolor)
      const s2 = engine.applyAction(s1.state, 'p3', {
        type: 'PLAY',
        cards: [c('3', 'SPADES')],
      });
      expect(s2.ok).toBe(true);
      if (!s2.ok) return;
      expect(s2.state.currentPlayer).toBe('p2');
      expect(s2.state.pendingDraw).toBe(5);

      const s3 = engine.applyAction(s2.state, 'p2', {
        type: 'PLAY',
        cards: [c('3', 'HEARTS')],
      });
      expect(s3.ok).toBe(true);
      if (!s3.ok) return;
      expect(s3.state.currentPlayer).toBe('p3');
      expect(s3.state.pendingDraw).toBe(8);

      const s4 = engine.applyAction(s3.state, 'p3', {
        type: 'PLAY',
        cards: [c('2', 'HEARTS')],
      });
      expect(s4.ok).toBe(true);
      if (!s4.ok) return;
      expect(s4.state.currentPlayer).toBe('p1');
      expect(s4.state.pendingDraw).toBe(10);

      const s5 = engine.applyAction(s4.state, 'p1', { type: 'DRAW' });
      expect(s5.ok).toBe(true);
      if (!s5.ok) return;
      expect(s5.state.hands['p1']).toHaveLength(11); // 1 pozostała + 10 dobranych
      expect(s5.state.pendingDraw).toBe(0);
      expect(s5.state.drawnCard).toBeNull();
      expect(s5.state.currentPlayer).toBe('p2');
    });

    it('nie pozwala bronić się 3 na 2 innego koloru ani Damą przed 2/3', () => {
      const state = createCustomState({
        currentPlayer: 'p2',
        pendingDraw: 2,
        discardPile: [c('2', 'HEARTS')],
        hands: {
          p1: [c('5', 'CLUBS')],
          p2: [c('3', 'SPADES'), c('Q', 'HEARTS'), c('7', 'HEARTS')],
          p3: [c('6', 'DIAMONDS')],
        },
      });

      expect(
        engine.applyAction(state, 'p2', {
          type: 'PLAY',
          cards: [c('3', 'SPADES')],
        }).ok,
      ).toBe(false);

      expect(
        engine.applyAction(state, 'p2', {
          type: 'PLAY',
          cards: [c('Q', 'HEARTS')],
        }).ok,
      ).toBe(false);
    });

    it('przy zagraniu wielu 2 lub 3 naraz kierunek zależy od ostatniej (wierzchniej) karty', () => {
      const state = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p2',
        discardPile: [c('9', 'HEARTS')],
        hands: {
          p1: [c('5', 'CLUBS')],
          p2: [c('2', 'HEARTS'), c('2', 'SPADES'), c('7', 'CLUBS')],
          p3: [c('6', 'DIAMONDS')],
        },
      });

      // Pierwsza karta 2♥ pasuje kolorem, ostatnia 2♠ jest czarna -> +4 na p1!
      const res = engine.applyAction(state, 'p2', {
        type: 'PLAY',
        cards: [c('2', 'HEARTS'), c('2', 'SPADES')],
      });
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.state.pendingDraw).toBe(4);
      expect(res.state.currentPlayer).toBe('p1');
      expect(res.state.discardPile.at(-1)).toEqual(c('2', 'SPADES'));
    });
  });

  describe('4 — obrona i kumulacja kolejek postoju', () => {
    it('kumuluje 4 i pomija odpowiednią liczbę tur gracza', () => {
      const state = createCustomState({
        players: ['p1', 'p2'],
        currentPlayer: 'p1',
        discardPile: [c('9', 'HEARTS')],
        hands: {
          p1: [
            c('4', 'HEARTS'),
            c('7', 'DIAMONDS'),
            c('8', 'DIAMONDS'),
            c('9', 'CLUBS'),
          ],
          p2: [
            c('4', 'DIAMONDS'),
            c('5', 'DIAMONDS'),
            c('6', 'DIAMONDS'),
            c('10', 'CLUBS'),
          ],
        },
      });

      // p1 gra 4♥ -> pendingSkip = 1
      const s1 = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('4', 'HEARTS')],
      });
      expect(s1.ok).toBe(true);
      if (!s1.ok) return;
      expect(s1.state.pendingSkip).toBe(1);
      expect(s1.state.currentPlayer).toBe('p2');

      // p2 nie może użyć Damy ani DRAW ani PASS podczas kary 4
      expect(engine.applyAction(s1.state, 'p2', { type: 'DRAW' }).ok).toBe(
        false,
      );
      expect(engine.applyAction(s1.state, 'p2', { type: 'PASS' }).ok).toBe(
        false,
      );

      // p2 broni się 4♦ -> pendingSkip = 2, wraca na p1
      const s2 = engine.applyAction(s1.state, 'p2', {
        type: 'PLAY',
        cards: [c('4', 'DIAMONDS')],
      });
      expect(s2.ok).toBe(true);
      if (!s2.ok) return;
      expect(s2.state.pendingSkip).toBe(2);
      expect(s2.state.currentPlayer).toBe('p1');

      // p1 akceptuje postój (SKIP) -> stoi teraz + jeszcze 1 kolejkę (skipTurns[p1] = 1)
      const s3 = engine.applyAction(s2.state, 'p1', { type: 'SKIP' });
      expect(s3.ok).toBe(true);
      if (!s3.ok) return;
      expect(s3.state.pendingSkip).toBe(0);
      expect(s3.state.skipTurns['p1']).toBe(1);
      expect(s3.state.currentPlayer).toBe('p2');

      // p2 gra zwykłą kartę 5♦ -> p1 automatycznie pominięty, tura wraca do p2!
      const s4 = engine.applyAction(s3.state, 'p2', {
        type: 'PLAY',
        cards: [c('5', 'DIAMONDS')],
      });
      expect(s4.ok).toBe(true);
      if (!s4.ok) return;
      expect(s4.state.skipTurns['p1']).toBe(0);
      expect(s4.state.currentPlayer).toBe('p2');

      // p2 gra kolejną kartę 6♦ -> teraz już normalnie tura przechodzi na p1
      const s5 = engine.applyAction(s4.state, 'p2', {
        type: 'PLAY',
        cards: [c('6', 'DIAMONDS')],
      });
      expect(s5.ok).toBe(true);
      if (!s5.ok) return;
      expect(s5.state.currentPlayer).toBe('p1');
    });

    it('nie pozwala bronić się Damą przed 4', () => {
      const state = createCustomState({
        currentPlayer: 'p2',
        pendingSkip: 1,
        discardPile: [c('4', 'HEARTS')],
        hands: {
          p1: [c('5', 'CLUBS')],
          p2: [c('Q', 'HEARTS'), c('7', 'HEARTS')],
          p3: [c('6', 'DIAMONDS')],
        },
      });

      expect(
        engine.applyAction(state, 'p2', {
          type: 'PLAY',
          cards: [c('Q', 'HEARTS')],
        }).ok,
      ).toBe(false);
    });
  });

  describe('Dama (Q) i Król (K)', () => {
    it('Dama idzie na wszystko (poza karą/żądaniem) i wszystko idzie na Damę', () => {
      const state = createCustomState({
        currentPlayer: 'p1',
        discardPile: [c('7', 'CLUBS')],
        hands: {
          p1: [c('Q', 'HEARTS'), c('5', 'SPADES')],
          p2: [c('9', 'DIAMONDS'), c('6', 'CLUBS')],
          p3: [c('8', 'HEARTS')],
        },
      });

      const s1 = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('Q', 'HEARTS')],
      });
      expect(s1.ok).toBe(true);
      if (!s1.ok) return;

      // 9♦ nie pasuje kolorem ani figurą do Q♥, ale "wszystko na Damę"
      const s2 = engine.applyAction(s1.state, 'p2', {
        type: 'PLAY',
        cards: [c('9', 'DIAMONDS')],
      });
      expect(s2.ok).toBe(true);
    });

    it('Król kier i Król pik nie mają żadnych funkcji specjalnych', () => {
      const state = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p1',
        discardPile: [c('7', 'HEARTS')],
        hands: {
          p1: [c('K', 'HEARTS'), c('5', 'CLUBS')],
          p2: [c('K', 'SPADES'), c('6', 'CLUBS')],
          p3: [c('8', 'SPADES'), c('9', 'CLUBS')],
        },
      });

      const s1 = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('K', 'HEARTS')],
      });
      expect(s1.ok).toBe(true);
      if (!s1.ok) return;
      expect(s1.state.pendingDraw).toBe(0);
      expect(s1.state.pendingSkip).toBe(0);
      expect(s1.state.currentPlayer).toBe('p2');

      const s2 = engine.applyAction(s1.state, 'p2', {
        type: 'PLAY',
        cards: [c('K', 'SPADES')],
      });
      expect(s2.ok).toBe(true);
      if (!s2.ok) return;
      expect(s2.state.pendingDraw).toBe(0);
      expect(s2.state.currentPlayer).toBe('p3'); // Normalnie do przodu, nie cofa!
    });
  });

  describe('Walet (J) i As (A)', () => {
    it('Walet żąda figury 5–10 przez pełną kolejkę, a Dama nie broni przed Waletem', () => {
      const state = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p1',
        discardPile: [c('8', 'HEARTS')],
        hands: {
          p1: [c('J', 'HEARTS'), c('5', 'CLUBS')],
          p2: [c('Q', 'SPADES'), c('7', 'CLUBS'), c('6', 'DIAMONDS')],
          p3: [c('7', 'DIAMONDS'), c('9', 'SPADES')],
        },
      });

      // Walet nie może żądać Króla ani 2
      expect(
        engine.applyAction(state, 'p1', {
          type: 'PLAY',
          cards: [c('J', 'HEARTS')],
          requestedRank: 'K' as never,
        }).ok,
      ).toBe(false);

      const s1 = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('J', 'HEARTS')],
        requestedRank: '7',
      });
      expect(s1.ok).toBe(true);
      if (!s1.ok) return;
      expect(s1.state.requestedRank).toBe('7');
      expect(s1.state.demandTurnsRemaining).toBe(2);

      // p2 nie może zagrać Damy podczas żądania Waleta
      expect(
        engine.applyAction(s1.state, 'p2', {
          type: 'PLAY',
          cards: [c('Q', 'SPADES')],
        }).ok,
      ).toBe(false);

      // p2 gra żądaną 7♣ (inny kolor niż J♥ — dozwolone!)
      const s2 = engine.applyAction(s1.state, 'p2', {
        type: 'PLAY',
        cards: [c('7', 'CLUBS')],
      });
      expect(s2.ok).toBe(true);
      if (!s2.ok) return;
      expect(s2.state.requestedRank).toBe('7');
      expect(s2.state.demandTurnsRemaining).toBe(1);

      // p3 gra 7♦ -> żądanie wygasa po powrocie do p1
      const s3 = engine.applyAction(s2.state, 'p3', {
        type: 'PLAY',
        cards: [c('7', 'DIAMONDS')],
      });
      expect(s3.ok).toBe(true);
      if (!s3.ok) return;
      expect(s3.state.requestedRank).toBeNull();
      expect(s3.state.demandTurnsRemaining).toBe(0);
      expect(s3.state.currentPlayer).toBe('p1');
    });

    it('inny Walet przebija żądanie Waleta (lub je kasuje przez null)', () => {
      const state = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p2',
        discardPile: [c('J', 'HEARTS')],
        requestedRank: '7',
        demandTurnsRemaining: 2,
        hands: {
          p1: [c('5', 'CLUBS')],
          p2: [c('J', 'SPADES'), c('6', 'CLUBS')],
          p3: [c('9', 'DIAMONDS'), c('8', 'SPADES')],
        },
      });

      const s1 = engine.applyAction(state, 'p2', {
        type: 'PLAY',
        cards: [c('J', 'SPADES')],
        requestedRank: '9',
      });
      expect(s1.ok).toBe(true);
      if (!s1.ok) return;
      expect(s1.state.requestedRank).toBe('9');
      expect(s1.state.demandTurnsRemaining).toBe(2);

      // Przebicie z null kasuje żądanie
      const sNull = engine.applyAction(state, 'p2', {
        type: 'PLAY',
        cards: [c('J', 'SPADES')],
        requestedRank: null,
      });
      expect(sNull.ok).toBe(true);
      if (!sNull.ok) return;
      expect(sNull.state.requestedRank).toBeNull();
      expect(sNull.state.demandTurnsRemaining).toBe(0);
    });

    it('As zmienia kolor i wymaga podania requestedSuit (chyba że to karta wygrywająca)', () => {
      const state = createCustomState({
        currentPlayer: 'p1',
        discardPile: [c('8', 'HEARTS')],
        hands: {
          p1: [c('A', 'HEARTS'), c('5', 'CLUBS')],
          p2: [c('9', 'CLUBS'), c('9', 'SPADES'), c('Q', 'DIAMONDS')],
          p3: [c('6', 'SPADES')],
        },
      });

      // Bez requestedSuit przy pozostających kartach -> błąd
      expect(
        engine.applyAction(state, 'p1', {
          type: 'PLAY',
          cards: [c('A', 'HEARTS')],
        }).ok,
      ).toBe(false);

      const s1 = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('A', 'HEARTS')],
        requestedSuit: 'SPADES',
      });
      expect(s1.ok).toBe(true);
      if (!s1.ok) return;
      expect(s1.state.requestedSuit).toBe('SPADES');

      // 9♣ nie pasuje do żądanego koloru SPADES
      expect(
        engine.applyAction(s1.state, 'p2', {
          type: 'PLAY',
          cards: [c('9', 'CLUBS')],
        }).ok,
      ).toBe(false);

      // 9♠ pasuje i kasuje requestedSuit
      const s2 = engine.applyAction(s1.state, 'p2', {
        type: 'PLAY',
        cards: [c('9', 'SPADES')],
      });
      expect(s2.ok).toBe(true);
      if (!s2.ok) return;
      expect(s2.state.requestedSuit).toBeNull();

      // Dama też może być położona na żądany kolor Asa
      const sQueen = engine.applyAction(s1.state, 'p2', {
        type: 'PLAY',
        cards: [c('Q', 'DIAMONDS')],
      });
      expect(sQueen.ok).toBe(true);
      if (!sQueen.ok) return;
      expect(sQueen.state.requestedSuit).toBeNull();
    });
  });

  describe('Wykładanie wielu kart tej samej figury naraz', () => {
    it('pozwala zagrać np. 7 kier i 7 karo naraz, gdy pierwsza pasuje do stosu', () => {
      const state = createCustomState({
        currentPlayer: 'p1',
        discardPile: [c('8', 'HEARTS')],
        hands: {
          p1: [c('7', 'HEARTS'), c('7', 'DIAMONDS'), c('5', 'CLUBS')],
          p2: [c('9', 'DIAMONDS'), c('6', 'CLUBS')],
          p3: [c('10', 'SPADES')],
        },
      });

      // Zła kolejność: 7♦ nie pasuje do 8♥
      expect(
        engine.applyAction(state, 'p1', {
          type: 'PLAY',
          cards: [c('7', 'DIAMONDS'), c('7', 'HEARTS')],
        }).ok,
      ).toBe(false);

      // Różne figury: 7♥ i 5♣ -> odrzucone
      expect(
        engine.applyAction(state, 'p1', {
          type: 'PLAY',
          cards: [c('7', 'HEARTS'), c('5', 'CLUBS')],
        }).ok,
      ).toBe(false);

      // Dobra kolejność: [7♥, 7♦] -> na wierzchu ląduje 7♦
      const res = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('7', 'HEARTS'), c('7', 'DIAMONDS')],
      });
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.state.hands['p1']).toEqual([c('5', 'CLUBS')]);
      expect(res.state.discardPile.at(-1)).toEqual(c('7', 'DIAMONDS'));
      expect(res.state.currentPlayer).toBe('p2');
    });
  });

  describe('Dobieranie karty i natychmiastowe zagranie', () => {
    it('po dobraniu pasującej karty pozwala od razu ją zagrać (także w komplecie z kartą tej samej figury) albo spasować', () => {
      const state = createCustomState({
        currentPlayer: 'p1',
        discardPile: [c('8', 'HEARTS')],
        hands: {
          p1: [c('7', 'DIAMONDS'), c('5', 'CLUBS')],
          p2: [c('6', 'SPADES')],
          p3: [c('9', 'CLUBS')],
        },
        drawPile: [c('10', 'CLUBS'), c('7', 'HEARTS')], // 7♥ jest na wierzchu talii (pop)
      });

      const drawn = engine.applyAction(state, 'p1', { type: 'DRAW' });
      expect(drawn.ok).toBe(true);
      if (!drawn.ok) return;
      // Tura nadal u p1, bo 7♥ pasuje do 8♥
      expect(drawn.state.currentPlayer).toBe('p1');
      expect(drawn.state.drawnCard).toEqual(c('7', 'HEARTS'));

      // Nie można dobrać drugi raz w tej samej turze
      expect(engine.applyAction(drawn.state, 'p1', { type: 'DRAW' }).ok).toBe(
        false,
      );

      // Nie można zagrać innej karty z ręki bez dobranej jako pierwszej
      expect(
        engine.applyAction(drawn.state, 'p1', {
          type: 'PLAY',
          cards: [c('7', 'DIAMONDS')],
        }).ok,
      ).toBe(false);

      // Można zagrać dobraną 7♥ razem z 7♦ z ręki!
      const played = engine.applyAction(drawn.state, 'p1', {
        type: 'PLAY',
        cards: [c('7', 'HEARTS'), c('7', 'DIAMONDS')],
      });
      expect(played.ok).toBe(true);
      if (played.ok) {
        expect(played.state.drawnCard).toBeNull();
        expect(played.state.currentPlayer).toBe('p2');
        expect(played.state.discardPile.at(-1)).toEqual(c('7', 'DIAMONDS'));
      }

      // Alternatywnie można spasować (PASS) po dobraniu
      const passed = engine.applyAction(drawn.state, 'p1', { type: 'PASS' });
      expect(passed.ok).toBe(true);
      if (passed.ok) {
        expect(passed.state.drawnCard).toBeNull();
        expect(passed.state.currentPlayer).toBe('p2');
        expect(passed.state.hands['p1']).toHaveLength(3);
      }
    });

    it('po dobraniu niepasującej karty automatycznie kończy turę', () => {
      const state = createCustomState({
        currentPlayer: 'p1',
        discardPile: [c('8', 'HEARTS')],
        hands: {
          p1: [c('5', 'CLUBS')],
          p2: [c('6', 'SPADES')],
          p3: [c('9', 'CLUBS')],
        },
        drawPile: [c('10', 'CLUBS'), c('6', 'DIAMONDS')], // 6♦ nie pasuje do 8♥
      });

      const res = engine.applyAction(state, 'p1', { type: 'DRAW' });
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.state.drawnCard).toBeNull();
      expect(res.state.currentPlayer).toBe('p2');
      expect(res.state.hands['p1']).toHaveLength(2);
    });
  });

  describe('Wygrana i obsługa timeoutu', () => {
    it('kończy grę natychmiast, gdy gracz pozbędzie się wszystkich kart', () => {
      const state = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p1',
        discardPile: [c('8', 'HEARTS')],
        hands: {
          p1: [c('7', 'HEARTS'), c('7', 'SPADES')],
          p2: [c('6', 'DIAMONDS')],
          p3: [c('9', 'CLUBS')],
        },
      });

      const res = engine.applyAction(state, 'p1', {
        type: 'PLAY',
        cards: [c('7', 'HEARTS'), c('7', 'SPADES')],
      });
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.state.status).toBe('finished');
      expect(res.state.winner).toBe('p1');
      expect(engine.getActivePlayers(res.state)).toEqual([]);
      expect(engine.getResult(res.state)).toEqual({
        p1: 'win',
        p2: 'loss',
        p3: 'loss',
      });
    });

    it('onTurnTimeout przy 2 graczach przyznaje wygraną przeciwnikowi', () => {
      const state = createCustomState({
        players: ['p1', 'p2'],
        currentPlayer: 'p1',
      });

      const after = engine.onTurnTimeout(state);
      expect(after.status).toBe('finished');
      expect(after.winner).toBe('p2');
      expect(engine.getActivePlayers(after)).toEqual([]);
      expect(engine.getResult(after)).toEqual({ p1: 'loss', p2: 'win' });
    });

    it('onTurnTimeout przy 3 graczach eliminuje gracza i kontynuuje grę aż zostanie jeden', () => {
      const state = createCustomState({
        players: ['p1', 'p2', 'p3'],
        currentPlayer: 'p1',
        pendingDraw: 4,
      });

      const s1 = engine.onTurnTimeout(state);
      expect(s1.status).toBe('playing');
      expect(s1.eliminatedPlayers).toEqual(['p1']);
      expect(s1.pendingDraw).toBe(0);
      expect(s1.currentPlayer).toBe('p2');
      expect(s1.hands['p1']).toHaveLength(0);

      // Drugi timeout eliminuje p2 -> p3 wygrywa!
      const s2 = engine.onTurnTimeout(s1);
      expect(s2.status).toBe('finished');
      expect(s2.winner).toBe('p3');
      expect(engine.getResult(s2)).toEqual({
        p1: 'loss',
        p2: 'loss',
        p3: 'win',
      });
    });
  });

  describe('Bezpośrednie użycie klasy MakaoGame', () => {
    it('pozwala rozgrywać partię przez klasę MakaoGame i serializować stan', () => {
      const game = MakaoGame.create(['alice', 'bob']);
      const state = game.toState();
      expect(state.players).toEqual(['alice', 'bob']);
      expect(game.getActivePlayers()).toEqual(['alice']);
      expect(game.getTopCard().isNonFunctional()).toBe(true);
    });
  });
});
