# API

### `GET /games`
Lista gier.
```json
[{ "id": "checkers", "name": "Checkers", "minPlayers": 2, "maxPlayers": 2, "usesElo": true },
 { "id": "domino",   "name": "Domino",   "minPlayers": 2, "maxPlayers": 4, "usesElo": true }]
```

### `GET /tables/:gameId`
Publiczne stoły tej gry, które są jeszcze w lobby (`TableSnapshot[]`, format w punkcie 3). Prywatne i trwające stoły nie są listowane.
Odświeżaj listę przy wejściu do lobby. Aktualizacji na żywo dla listy nie ma (są tylko dla stołu, przy którym siedzisz).

### `GET /users/:id/stats`
Statystyki gracza per gra. Pusta tablica, jeśli gracz nie rozegrał meczu rankingowego (goście nigdy nie mają statystyk).
```json
[{ "gameId": "checkers", "userId": "…", "name": "Anna", "elo": 1016,
   "wins": 1, "draws": 0, "losses": 0, "played": 1 }]
```
`elo` jest `null` w grach bez ELO. `played` to `wins + draws + losses` w danej grze.

### `GET /users/:id/matches?gameId=&limit=`
Historia meczów gracza, od najnowszego. `gameId` opcjonalne. `limit` domyślnie 20, maksymalnie 100.
```json
[{ "matchId": "…", "gameId": "checkers", "startedAt": "2027-01-02T11:47:18.267Z",
   "endedAt": "2027-01-02T11:47:18.269Z", "ranked": true, "outcome": "win" }]
```
`outcome`: `win` | `loss` | `draw`. Nie ma w niej nazw przeciwników.

### `GET /games/:gameId/ranking?limit=`
Ranking gry. `limit` domyślnie 50, maksymalnie 100. Nieznana gra daje `404`.
```json
[{ "userId": "…", "name": "Anna", "elo": 1016, "wins": 1, "draws": 0, "losses": 0 }]
```
- Gry z ELO: sortowanie po `elo` malejąco.
- Gry bez ELO: sortowanie po `wins`, ale tylko gracze z co najmniej 3 rozegranymi partiami.

### Co jest rankingowe
Mecz jest rankingowy (`ranked: true`), gdy stół jest **publiczny** i **nikt przy nim nie jest gościem**. Tylko takie mecze zmieniają ELO i liczniki.
Mecze nierankingowe są w historii, ale nie ma ich w statystykach.