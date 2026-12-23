# Build it with me: the contract between the pieces (lane-firstday, piece 1)

1. `maker.begin(words, { ..., earlier: string[] })`. Piece 1 passes only the sentences that may go
   (cloud: only ones said under the consent; never private ones or Work IQ). Piece 2 puts them in
   the first message as given, for any provider. This replaces "local only": the owner decided it.
2. `maker.news(id)` of a ready app may carry `idea` (string) and `say` (string). A SAY reply saves no
   version: `{ id, state: 'ready', name, say, idea?, change: true }`.
3. Offer tool: `{ kind: 'builder', do: 'offer', ticket, wish, to, name, covers, ask, lang }`.
   `name`: the app's name, '' for a new app. `to`: the company, '' for this computer.
   `covers: true`: show "What you say about this app goes there too, until you close it."
4. While an offer card is up, the glasses report `about: { kind: 'builder', offer: ticket }`.
   That is how a spoken "yes" or "no" finds it.
5. A spoken yes answers with a reply and `{ kind: 'builder', do: 'watch', id, lang, request, change }`
   (or the app itself, when no model was needed). The building screen shows `request`.
6. `POST builder-idea { id }` answers `{ tool: <offer> }`, `{ id }` (building), `{ made: true, id, name }`,
   or `{ late: true }`.
7. `builder/next.mjs` exports `nextIdea(recipe, lang, shown) -> string` ('' for none): the whole line
   ("Try saying: goal 30"). Piece 1 shows it as `said` on the app that opens; `idea` is remembered.
