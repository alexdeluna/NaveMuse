# Jogo de Nave Espacial — código separado (versão experiência mobile)

## Novidades desta versão
- Ao iniciar a partida, o topo (título, som/ranking, HUD completo e barra de status) é minimizado automaticamente. Durante o jogo fica só uma barrinha compacta com pontos, fase, vidas, bombas e botões de pausar/reiniciar.
- O topo completo volta no menu, entre fases e no fim da partida.
- No celular, a área do jogo ocupa a altura da tela e os controles de toque (setas, manche e C/X/Z, em tamanho compacto) ficam sempre fixos na parte inferior, sem rolagem.
- Manche com menos atraso: zona morta menor (4px, com compensação), velocidade 45% maior que a das setas, leitura do toque mais recente e movimento aplicado já no evento de toque.

## Arquivos
- `index.html` — estrutura da página. Abra este arquivo para jogar / envie ao GitHub Pages.
- `style.css` — todo o visual.
- `game.js` — toda a lógica do jogo.

## Como rodar / atualizar no GitHub
Mantenha os arquivos na mesma pasta. Substitua os arquivos antigos do repositório por estes e aguarde o GitHub Pages atualizar.

## Controles
- Computador: Setas mover | Z atirar | X bomba | C escudo | P pausar | R reiniciar a fase
- Celular: D-pad de setas, manche virtual, botões C/X/Z, ou arrastar o dedo na tela

## Regras (inalteradas)
- 3 vidas, vida extra a cada 5.000 pontos, 10 fases com chefão e Desafio Final
- Ranking/recorde: guardado apenas durante a sessão aberta (limitação conhecida)
