import { Controller, Get, Param, Query } from '@nestjs/common';
import { MatchesService } from './matches.service.js';

@Controller()
export class MatchesController {
  constructor(private readonly matches: MatchesService) {}

  @Get('users/:id/stats')
  stats(@Param('id') id: string) {
    return this.matches.userStats(id);
  }

  @Get('users/:id/matches')
  history(
    @Param('id') id: string,
    @Query('gameId') gameId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.matches.userMatches(id, gameId, limit);
  }

  @Get('games/:gameId/ranking')
  ranking(@Param('gameId') gameId: string, @Query('limit') limit?: string) {
    return this.matches.ranking(gameId, limit);
  }
}
