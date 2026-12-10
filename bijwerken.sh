#!/bin/sh
# Patch Radar bijwerken: updates ophalen en online zetten (tijdelijk, tot de GitHub Action draait)
cd "$(dirname "$0")" || exit 1
echo "Updates ophalen..."
node fetch/fetch.mjs || { echo "Ophalen mislukt."; printf "Enter om te sluiten"; read x; exit 1; }
git add data
if git diff --cached --quiet -- data/updates.json; then
  echo "Geen nieuwe updates."
else
  git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "Updates bijgewerkt" && git push -q && echo "Online gezet."
fi
printf "Klaar. Enter om te sluiten"; read x
