#!/bin/sh
# Steam-spel toevoegen en de pagina bijwerken
cd "$(dirname "$0")" || exit 1
printf "Plak de Steam-link van het spel (of het nummer) en druk Enter:\n> "; read link
if node fetch/add-game.mjs "$link"; then
  git add games.json
  git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "Spel toegevoegd" 2>/dev/null
  exec ./bijwerken.sh
fi
printf "Enter om te sluiten"; read x
