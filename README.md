# Jogo de Nave Espacial — código separado (escala nova + teste com tela limpa)

## Novidades desta versão
- NOVA ESCALA DE VELOCIDADE: 93 / 116 / 139 / 162 / 185 px/s.
  A antiga velocidade 1 (185) virou o nível 5 (máximo); a nova velocidade 1 (93) é metade dela. Intervalos iguais de ~23.
- FLUXO DE TESTE: na tela "Controle a nave e escolha sua velocidade", ao escolher um nível o painel de ajuste SOME e a nave fica livre na tela para testar, restando só uma barra fina com "Alterar velocidade" e "Iniciar aventura".
  "Alterar velocidade" traz o seletor de volta para trocar e testar outra, quantas vezes quiser.
  Só "Iniciar aventura" salva o nível (sessão, pré-selecionado pelo número 1–5 na próxima vez) e começa a partida.

## Mantido
- Velocidade fixa e constante no nível escolhido durante a partida, sem progressão/inércia, diagonal normalizada, igual em todos os controles.
- Topo minimizado na partida, controles fixos embaixo no celular, manche rápido.
- 3 vidas, vida extra a cada 5.000 pontos, 10 fases com chefão e Desafio Final.

## Arquivos
- `index.html` — estrutura. Abra para jogar / envie ao GitHub Pages.
- `style.css` — visual. | `game.js` — lógica.
Mantenha os arquivos na mesma pasta e substitua os antigos no repositório.
