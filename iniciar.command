#!/bin/zsh -il
# Compila e abre o Astrologos. Feche esta janela para parar o servidor.
cd "${0:A:h}" || exit 1
npm run build || { echo "Falha na compilação."; read -k 1; exit 1 }
(sleep 2; open http://localhost:3000) &
npm run web
