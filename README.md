# João Vitão: Não se Mexa

Jogo de terror em primeira pessoa que roda no navegador, no computador e no celular.

**Jogar:** https://krukki.github.io/jogojv/

O Colégio Santa Otília fechou em 1998, depois da última foto da turma. Você entra para achar quem ficou lá dentro. Alguém ainda está tirando retratos. Quem fica parado sai bonito na foto, e não sai mais do colégio.

![Menu](assets/ui/entrada.webp)

## Como se joga

| Tecla | O que faz |
|---|---|
| WASD, mouse | Andar e olhar |
| Shift, C | Correr, agachar |
| E | Usar, pegar, abrir, se esconder |
| F, Q, R | Lanterna, lâmpada de flash, filtro vermelho |
| M, J, Esc | Mapa, páginas guardadas, pausa |

No celular os botões aparecem na tela. Controle de videogame também funciona.

São cinco capítulos (três andares do colégio, uma fotografia de 1998 e o subsolo), vinte e cinco páginas para achar e quatro finais. O jogo salva no começo de cada andar. Com amigos, dá para jogar a história juntos ou escolher um dos dois modos de rodada: **Pega-pega** (um de vocês é o João Vitão) e **Contato** (quem ele encosta vira ele). Quem cria a sala passa o código.

## Rodar no seu computador

Não precisa instalar nem compilar nada, só de um servidor de arquivos:

```
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`. Abrir o `index.html` com dois cliques não funciona, porque o navegador bloqueia os módulos.

A versão antiga do jogo está inteira em [`antigo/`](antigo/index.html).

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `js/floors.js`, `js/furnish.js` | Os cinco andares e os móveis |
| `js/plan.js` | Paredes, portas, colisão e caminhos, a partir dos andares |
| `js/sim.js` | As regras: itens, João Vitão, o retratista, o Retocado, a turma da foto, modos de rodada |
| `js/story.js` | Todos os textos |
| `js/net.js` | Partidas com amigos |
| `js/audio.js` | Os sons, quase todos feitos em código |
| `js/render/` | Desenho: materiais, luz, personagens, efeitos |
| `assets/light/` | A luz de cada andar, já calculada |

### Mudou parede, porta, móvel grande ou lâmpada?

A luz do andar precisa ser recalculada (uns vinte minutos, com `g++` instalado):

```
npm i --no-save @gltf-transform/core @gltf-transform/extensions meshoptimizer sharp
tools/bake/tudo.sh 128 .
```

## Testes

```
node --test tests/andares.test.mjs      # todo andar tem saída, em 200 sorteios de itens
node --test tests/inimigos.test.mjs     # um robô joga contra os perseguidores
node --test tests/retocado.test.mjs     # o Retocado ouve quem corre e ignora quem fica quieto
node --test tests/textos.test.mjs       # o que o jogo diz bate com o que ele faz

npm i --no-save playwright aedes ws
node tests/navegador/historia.cjs 0 fuga     # joga de verdade, no navegador (andar 0 a 4; no 4, o final: fuga, pose, queimar ou velar)
node tests/navegador/celular.cjs             # telas e dedos, com o celular deitado e em pé
node tests/navegador/som.cjs                 # os sons existem e nada estoura
node tests/navegador/conforto.cjs            # ajustes, pausa e o que fica salvo
node tests/navegador/menus.cjs               # menus só com teclado ou controle, e desistir de conectar
node tests/navegador/historia.cjs 0 velar tudo # a história inteira numa partida só
node tests/navegador/efeitos.cjs             # reflexos, luz volumétrica e PC fraco: ligar, desligar e trocar jogando
node tests/navegador/fusivel.cjs             # convidado que perde a conexão volta e continua pegando fusível
node tests/navegador/rede.cjs historia       # três pessoas numa sala: historia, versus ou infeccao, e o andar

npm i --no-save @gltf-transform/core @gltf-transform/extensions meshoptimizer
node --import ./tools/three-node.mjs tools/conferir.mjs 0 .   # nada voando nem enterrado (andar 0 a 4)
```

## Créditos

- **João Vitão**, como ele mesmo, com o modelo 3D dele. O modelo do Retocado também foi trazido pelo dono do projeto, não é CC0. `tools/personagens.mjs` converte os dois originais para `assets/models/joao.glb` e `retocado.glb`.
- Modelos e texturas: [Poly Haven](https://polyhaven.com), domínio público (CC0).
- [Three.js](https://threejs.org) (MIT) e [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT).
- Letras: Bevan, Special Elite, Reenie Beanie, Homemade Apple, Nothing You Could Do e Archivo, de uso livre.
- Voz do retratista feita com ElevenLabs.
