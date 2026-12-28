import type {
  ActionResult,
  GameEngine,
  GameResult,
  PlayerId,
} from '../engine.js';
import { MAX_MAKAO_PLAYERS, MIN_MAKAO_PLAYERS, MakaoGame } from './game.js';
import type { MakaoAction, MakaoPlayerView, MakaoState } from './types.js';

export { Card } from './card.js';
export { Deck } from './deck.js';
export { MakaoPlayer } from './player.js';
export { MakaoGame } from './game.js';
export * from './types.js';

export class MakaoEngine implements GameEngine<
  MakaoState,
  MakaoAction,
  MakaoPlayerView
> {
  public readonly id = 'makao';
  public readonly name = 'Makao';
  public readonly usesElo = false;
  public readonly minPlayers = MIN_MAKAO_PLAYERS;
  public readonly maxPlayers = MAX_MAKAO_PLAYERS;

  public createInitialState(players: PlayerId[]): MakaoState {
    return MakaoGame.create(players).toState();
  }

  public getActivePlayers(state: MakaoState): PlayerId[] {
    return MakaoGame.fromState(state).getActivePlayers();
  }

  public applyAction(
    state: MakaoState,
    playerId: PlayerId,
    action: MakaoAction,
  ): ActionResult<MakaoState> {
    return MakaoGame.fromState(state).applyAction(playerId, action);
  }

  public onTurnTimeout(state: MakaoState): MakaoState {
    return MakaoGame.fromState(state).handleTimeout();
  }

  public getPlayerView(state: MakaoState, playerId: PlayerId): MakaoPlayerView {
    return MakaoGame.fromState(state).getPlayerView(playerId);
  }

  public getResult(state: MakaoState): GameResult | null {
    return MakaoGame.fromState(state).getResult();
  }
}

export default MakaoEngine;
