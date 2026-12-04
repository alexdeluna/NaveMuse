# Jogo de Nave Espacial — código separado (versão escolha de velocidade)

## Novidade desta versão
- Ao clicar em Jogar, abre a tela "Controle a nave e escolha sua velocidade" — o jogo NÃO começa direto.
- Nessa tela você move a nave de teste (setas/teclado, D-pad, manche ou arrastar; sem inimigos e sem dano) e escolhe a velocidade de 1 a 5, com efeito imediato. Também dá para usar as teclas 1–5.
- Escala: nível 1 = 185 px/s (velocidade real dos disparos dos inimigos atiradores), subindo de 25 em 25: 185 / 210 / 235 / 260 / 285 px/s. Nível 5 abaixo dos 302 px/s antigos.
- A tela só sai pelo botão "Iniciar aventura". A escolha fica salva na sessão, é aplicada como velocidade fixa da partida e vem pré-selecionada na próxima vez.
- Durante a partida: velocidade única, fixa e constante no nível escolhido, igual para todos os controles, diagonal normalizada, sem inércia.
- O nível atual aparece no HUD, na barrinha compacta e no painel de Controles.

## Mantido
- Topo minimizado na partida, controles fixos na parte inferior no celular, manche rápido.
- 3 vidas, vida extra a cada 5.000 pontos, 10 fases com chefão e Desafio Final.

## Arquivos
- `index.html` — estrutura. Abra para jogar / envie ao GitHub Pages.
- `style.css` — visual. | `game.js` — lógica.
Mantenha os arquivos na mesma pasta e substitua os antigos no repositório.
