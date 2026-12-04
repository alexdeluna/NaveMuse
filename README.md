# Jogo de Nave Espacial — código separado (versão velocidade fixa)

## Novidade desta versão
- Velocidade da nave agora é ÚNICA e CONSTANTE: 302 px/s (equivalente proporcional à referência de 340 px/s do gênero para este canvas de 480px — atravessa a tela em ~1,6s).
- Sem velocidade progressiva: o manche só indica a direção (vetor normalizado), sem multiplicador e sem acelerar conforme a inclinação.
- Sem inércia: a nave muda de direção e para instantaneamente.
- Diagonal normalizada: mesma velocidade do movimento reto.
- A mesma velocidade vale para teclado, D-pad e manche.

## Mantido das versões anteriores
- Topo minimizado durante a partida, barrinha compacta, controles fixos na parte inferior no celular.
- Manche com resposta rápida (zona morta de 4px).

## Arquivos
- `index.html` — estrutura. Abra para jogar / envie ao GitHub Pages.
- `style.css` — visual.
- `game.js` — lógica do jogo.
Mantenha os arquivos na mesma pasta e substitua os antigos no repositório.

## Controles
- Computador: Setas | Z atirar | X bomba | C escudo | P pausar | R reiniciar fase
- Celular: setas, manche, botões C/X/Z, ou arrastar o dedo na tela

## Regras (inalteradas)
- 3 vidas, vida extra a cada 5.000 pontos, 10 fases com chefão e Desafio Final
- Ranking/recorde: apenas durante a sessão aberta (limitação conhecida)
