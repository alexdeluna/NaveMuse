# Jogo de Nave Espacial — código separado (versão com manche)

Projeto separado a partir do arquivo único atualizado, sem mudar a lógica do jogo.

## Arquivos
- `index.html` — estrutura da página (menu, HUD, canvas, ranking). Abra este arquivo para jogar.
- `style.css` — todo o visual: cores, layout, telas do jogo e o manche virtual.
- `game.js` — toda a lógica: nave, inimigos, fases, chefões, pontuação, vidas e controles (incluindo o manche).

## Como rodar
Abra o `index.html` no navegador (duplo clique). Funciona offline, exceto a fonte do Google Fonts, que precisa de internet para carregar — sem ela, o jogo usa uma fonte padrão do sistema.

Importante: mantenha os 3 arquivos na mesma pasta, porque o `index.html` chama o `style.css` e o `game.js` por nome.

## Controles
- Computador: Setas mover | Z atirar | X bomba | C escudo | P pausar | R reiniciar a fase
- Celular: D-pad de setas, manche virtual (inclinar para mover, velocidade proporcional; empurrar também atira), botões C/X/Z, ou arrastar o dedo na tela (move e atira automaticamente)

## Regras implementadas
- 3 vidas, vida extra a cada 5.000 pontos
- Pontos por tempo voando sem dano (multiplicador até x5) e por inimigo destruído
- 10 fases, chefão no fim de cada uma e Desafio Final na fase 10
- Ranking/recorde: guardado apenas durante a sessão aberta (limitação da versão atual)
