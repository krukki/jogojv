/* TEXTOS. História: "Não se Mexa".
   Quem escreve: Regina Lobo (professora do 3º B), Seu Dirceu (zelador), Irmã Amparo (diretora),
   Anselmo Prata (o retratista) e João Vitão (no verso das fotos que acha). */
export const TITLE = 'João Vitão', SUBTITLE = 'Não se Mexa';

export const INTRO = [
  { text:'Chegou hoje, sem remetente. Uma foto de turma do Colégio Santa Otília, fechado desde 1998.', art:'envelope' },
  { text:'Na fila do meio, entre dois alunos, tem um recorte branco no formato de uma pessoa.', art:'turma' },
  { text:'O seu formato.', art:'recorte' },
  { text:'No verso, a lápis: “falta você”.', art:'verso' },
  { text:'São 23h47. O portão está aberto.', art:'portao' },
];

// páginas: r = salas onde podem cair (uma é sorteada), w = quem escreveu
export const NOTES = {
  terreo:[
    { id:'t1', w:'regina', r:['H'], fixed:true, title:'Diário de classe, 3º B', text:'3 de novembro. Fiz a chamada e deu trinta. Ontem deu trinta e um.\n\nPerguntei quem tinha faltado. Ninguém entendeu a pergunta.\n\nTem uma carteira sobrando perto da janela, com chiclete fresco embaixo.' },
    { id:'t2', w:'dirceu', r:['P', 'T'], title:'Bilhete do zelador', text:'Professora, o quadro de luz caiu de novo e não é a chuva.\n\nToda vez que ele tira foto no porão, some a energia do prédio inteiro. São três fusíveis. Eu guardo a chave do depósito fora do lugar porque ele mexe nas minhas coisas.\n\nDirceu' },
    { id:'t3', w:'amparo', r:['D', 'S'], title:'Circular da direção', text:'Senhores pais,\n\nA foto oficial da turma será feita pelo Sr. Anselmo Prata, retratista de confiança da casa desde 1953.\n\nPedimos cabelo penteado e obediência. Quem se mexe estraga a chapa.\n\nIrmã Amparo' },
    { id:'t4', w:'dirceu', r:['K', 'E', 'A'], title:'Atrás de uma nota fiscal', text:'Vi um aluno no corredor, três da manhã. Camiseta branca, óculos, uma luz vermelha na mão. É o da foto, só que inteiro.\n\nCorri. Fechei a porta e ele passou assim mesmo, feito luz por fresta.\n\nO esquisito é que ele não parecia bravo. Parecia com pressa.' },
    { id:'t5', w:'regina', r:['G', 'Q'], title:'Redação corrigida', text:'Tema: descreva o seu melhor amigo.\n\n“Ele tinha”\n\nA folha acaba aí. A aluna chorou e não soube me dizer por quê.\n\nDei dez.' },
  ],
  andar1:[
    { id:'a1', w:'regina', r:['d'], title:'Diário de classe, 3º B', text:'10 de novembro. Vinte e seis.\n\nA lista impressa muda sozinha. O nome não fica riscado: ele nunca esteve lá.\n\nComecei a escrever os nomes na lousa das quatro salas, junto com os números do armário do laboratório. Giz ele não apaga.' },
    { id:'a2', w:'regina', r:['L', 'W'], title:'Relatório de laboratório', text:'Conferi com uma chapa velha dele. É ortocromática: enxerga azul, enxerga verde, e o vermelho para ela é escuridão.\n\nPor isso a lâmpada do laboratório é vermelha.\n\nSe a máquina não vê o vermelho, quem estiver no vermelho não sai na foto. Guardei um filtro no armário.' },
    { id:'a3', w:'joao', r:['R'], title:'Mural do grêmio', text:'CHAPA ÚNICA\nJoão Vitão pra presidente\n\nPropostas:\n1. recreio de 40 min\n2. liberar pastel fiado\n3. nunca mais foto de turma, dá um azar danado\n\n(se eleito prometo não parar quieto)' },
    { id:'a4', w:'dirceu', r:['Z', 'V'], title:'Caderno do Dirceu', text:'Antes de disparar, o passarinho de lata canta. Dá uns dois segundos.\n\nQuem fica parado some. Quem corre sai borrado, e borrado não serve pra ele.\n\nFoi assim que o menino escapou pela metade.' },
    { id:'a5', w:'amparo', r:['M', 'b'], title:'Carta não enviada', text:'O Sr. Prata diz que as crianças não sofrem. Que ficam com quinze anos para sempre, e que isso é mais do que a filha dele teve.\n\nEu assinei a autorização. Que Santa Otília me tire a vista.' },
    { id:'a6', w:'anselmo', r:['M', 'V', 'b'], title:'Livro do retratista: retoque', text:'O rapaz da cantina mexeu-se em todas as chapas. Cinco tentativas, cinco borrões. Sobraram pedaços bons.\n\nCom lâmina, nanquim e paciência, de cinco ruins faz-se um inteiro.\n\nErrei nos olhos, raspei demais. Em compensação, ouve uma folha cair. Convém ficar quieto quando ele passa.' },
  ],
  ala:[
    { id:'l1', w:'anselmo', r:['L'], title:'Livro do retratista, 1953', text:'Celeste faleceu às quatro da tarde. Às cinco fiz o último retrato.\n\nA chapa saiu perfeita. À noite ela piscou.\n\nDe manhã já estava amarelando.' },
    { id:'l2', w:'anselmo', r:['L', 'R'], title:'Livro do retratista, 1954', text:'Prata pede prata.\n\nPus ao lado dela o retrato de um órfão que ninguém procurava. O dele apagou. O dela ficou fresco como no dia.\n\nNinguém mais no asilo lembrava do menino. Nem do nome.' },
    { id:'l3', w:'regina', r:['K', 'S'], title:'Folha de missal', text:'Você já se olhou no espelho hoje?\n\nEu me olhei. Tinha a pia, tinha a porta, tinha a toalha.\n\nSe você está lendo isto e o relógio não anda, a foto já foi tirada.' },
    { id:'l4', w:'joao', r:['M', 'T'], title:'Verso de uma foto rasgada', text:'mano se tu achou isso aqui presta atenção\n\neu não quero te pegar. quer dizer quero. mas é pra te levar de volta pra porta, longe dele\n\nminha luz ele não enxerga. cola em mim quando o passarinho cantar\n\ndesculpa o susto, faz tempo que eu não falo com gente' },
    { id:'l5', w:'dirceu', r:['U', 'W'], title:'Instrução de projeção', text:'A porta do subsolo é uma foto de porta.\n\nSó abre quando projetam os três slides do dia em que foi fechada. Um tá comigo, um tá com a professora, um tá com a santa.\n\nNão me pergunta como. Eu só varro.' },
  ],
  foto:[
    { id:'f1', w:'joao', r:['H'], fixed:true, title:'Verso, letra apressada', text:'não te assusta com o sol. é foto\n\naqui dentro é 10h15 desde 98. a turma tá aí. eles não têm raiva, só querem encostar em alguém que ainda tá quente\n\neles só andam quando ninguém olha\n\nentão olha' },
    { id:'f2', w:'regina', r:['G', 'P'], title:'Diário de classe, 3º B', text:'Contei pela arquibancada: vinte e um no lugar. Oito andando pela escola. Um que se mexeu e saiu torto.\n\nTrinta.\n\nA trigésima primeira vaga é na fila do meio e ninguém se senta nela. Está cortada com tesoura.' },
    { id:'f3', w:'anselmo', r:['S', 'D'], title:'Recibo do retratista', text:'12 de novembro de 1998. Uma turma, uma chapa, pagamento em prata.\n\nObservação: o que a objetiva não alcança não precisa existir. Economiza-se muito em paredes.' },
    { id:'f4', w:'joao', r:['T', 'E', 'K'], title:'Guardanapo da cantina', text:'rasguei a foto da turma em três quando saí. achei que eles saíam junto. não saíram\n\ncada pedaço que tu junta eles acordam mais um pouco. sem querer eles vão pra cima de ti\n\nquando ficar escuro usa a lanterna. na luz eles param' },
  ],
  subsolo:[
    { id:'s1', w:'anselmo', r:['W', 'D'], title:'Tabela de preços', text:'Retrato 3x4: um dia esquecido.\nRetrato de busto: um ano.\nRetrato de corpo inteiro, bem parado: tudo.\n\nTurmas: a combinar com a direção.' },
    { id:'s2', w:'regina', r:['A', 'N'], title:'Último diário', text:'Doze. Eu sou a décima segunda.\n\nDescobri o que estraga uma chapa: luz do dia. Eles chamam de “velar”. A imagem não morre, ela se solta.\n\nO estúdio dele tem uma claraboia, coberta de tábuas. Ele diz que é por causa da chuva.' },
    { id:'s3', w:'anselmo', r:['L', 'S'], fixed:true, title:'Etiqueta de negativo', text:'Chapa 1.999\n\nModelo: chegou sozinho, à noite, com uma foto na mão.\nPose: em pé, no saguão, olhando para a frente.\nExposição: 23h47.\n\nAinda não revelada.' },
    { id:'s4', w:'joao', r:['Q', 'P'], title:'Verso, letra tremida', text:'eu me mexi porque lembrei de uma piada\n\nsó isso. o resto da turma ficou sério e ficou lá dentro. eu saí torto\n\nse tu queimar tudo queima eles também. se tu sentar no banquinho eu saio e tu fica\n\nabre a janela, só. faz séculos que ninguém abre uma janela aqui' },
    { id:'s5', w:'anselmo', r:['Q'], title:'Verso do retrato de Celeste', text:'Minha filha, papai já arranjou mais um.\n\nVocê está um pouco amarela hoje. É só até o próximo.' },
  ],
};
export const NOTE_TOTAL = Object.values(NOTES).reduce((n, l) => n + l.length, 0);
export const TRUE_NEED = 14;

export const WRITERS = { regina:{ name:'Regina Lobo', font:'Homemade Apple', ink:'#26386b', size:.74 }, dirceu:{ name:'Seu Dirceu', font:'Nothing You Could Do', ink:'#2a2622', size:.9 }, amparo:{ name:'Irmã Amparo', font:'Special Elite', ink:'#1f1b17', size:.8 }, anselmo:{ name:'Anselmo Prata', font:'Special Elite', ink:'#4a1d14', size:.8 }, joao:{ name:'João Vitão', font:'Reenie Beanie', ink:'#1f2a62', size:1.35 } };

// o que João Vitão escreve no verso quando te pega (na ordem; depois repete as últimas)
export const JOAO_SAYS = {
  terreo:['volta pra porta', 'foi mal o susto', 'de novo?? sai do corredor', 'carreguei teu celular. de nada'],
  andar1:['quando cantar CORRE', 'não era pra ti parar', 'ele não vê minha luz', 'eu era rápido no recreio também'],
  ala:['ele tá na sala do lado', 'fica no vermelho', 'cola em mim, sem medo', 'já se olhou no espelho?'],
  foto:['não tira o olho deles', 'anda de costas', 'eles eram gente boa'],
  subsolo:['falta pouco', 'não senta no banquinho', 'abre a janela', 'tamo junto até o fim'],
};

// objetivos: o texto do HUD em cada passo
export const GOALS = {
  terreo:s => s.flags.power ? 'Suba a escada, a grade abriu' : !s.inv.key.includes('deposito') && s.locked('Z') ? 'Ache a chave do depósito do zelador' : s.inv.fuse + s.placed.fuse < 3 ? `Junte os fusíveis: ${s.inv.fuse + s.placed.fuse} de 3` : 'Ponha os fusíveis no quadro de luz, no depósito',
  andar1:s => s.inv.key.includes('ala') || !s.locked('X') ? 'Atravesse para a ala antiga' : `Leia as lousas e abra o armário do laboratório`,
  ala:s => s.flags.projector ? 'Desça pela porta ao lado do palco' : s.inv.slide + s.placed.slide < 3 ? `Ache os slides: ${s.inv.slide + s.placed.slide} de 3` : 'Leve os slides à cabine de projeção',
  foto:s => s.flags.mural ? 'Entre no recorte, no meio da arquibancada' : s.pedacos < 3 ? `Junte a foto da turma: ${s.pedacos} de 3 pedaços` : 'Ponha os pedaços na moldura, na coordenação',
  subsolo:s => s.flags.finale ? s.flags.empty ? 'Decida' : 'Corra em cada clarão' : s.flags.revealed ? 'Entre no estúdio' : ['dev', 'stop', 'fix'].reduce((n, k) => n + s.inv[k] + s.placed[k], 0) < 3 ? `Ache os químicos: ${['dev', 'stop', 'fix'].reduce((n, k) => n + s.inv[k] + s.placed[k], 0)} de 3` : 'Revele a chapa no laboratório fotográfico',
};
export const ITEM_NAMES = { key:'Chave', fuse:'Fusível', battery:'Bateria', bulb:'Lâmpada de flash', slide:'Slide', dev:'Revelador', stop:'Banho interruptor', fix:'Fixador', filter:'Filtro vermelho', pedaco:'Pedaço da foto' };
export const KEY_NAMES = { deposito:'Chave do depósito', ala:'Chave da ala antiga' };

export const ENDINGS = {
  fuga:{ name:'Falta você', text:['Você atravessa o pátio com o negativo apertado na mão. O portão está aberto, a rua está molhada, o relógio anda.', 'Sua mãe abre a porta e olha para os dois lados da calçada.', '“Engraçado”, ela diz para dentro de casa. “Achei que tinham batido.”'], hint:'O negativo não basta. A imagem precisa se soltar.' },
  pose:{ name:'Pose', text:['O banquinho ainda está morno. “Queixo para cima”, diz o pano preto.', 'João Vitão pisca, dobra os joelhos, respira. Ele tem peso. Ele te olha como quem decora um rosto.', 'Toda semana ele muda você de parede, para pegar sol.'], hint:'Ele não queria trocar de lugar com ninguém.' },
  queimar:{ name:'Queimar', text:['Nitrato queima até debaixo d’água. As chapas estalam uma por uma, e em cada estalo alguém é esquecido pela última vez.', 'O Lambe-Lambe para no meio do estúdio com as pernas abertas, sem ninguém para fotografar.', 'Você sai. No bolso, um pedaço de papel do tamanho de uma mão, sem nada impresso.'], hint:'Havia mil novecentas e noventa e nove pessoas ali.' },
  velar:{ name:'Velar a chapa', text:['A última tábua cai. Entra uma manhã inteira pela claraboia.', 'Nas paredes, os rostos voltam primeiro. Depois os nomes. Alguém ri: era a piada, vinte e sete anos atrasada.', 'Celeste amarela devagar, com o pai do lado, e dessa vez ele deixa.', 'Na calçada, um garoto de camiseta branca estica os braços como quem acordou de mau jeito. “Mano”, ele diz, “que fome.”'], hint:'' },
};
export const LOST_FOTO = ['Agora são vinte e dois no lugar.', 'Fila do meio. Queixo para cima.'];
// o número de exposições muda com a dificuldade: 4 no leve, 3 no normal, 2 no difícil
export const LOST = ['A última chapa ficou perfeita.', 'Você está bem nítido.'];
export const lostText = shots => `${['', 'Uma exposição', 'Duas exposições', 'Três exposições', 'Quatro exposições'][shots]}, bem parado. Agora você tem uma moldura, um prego e uma parede no corredor.`;
export const shotSays = (n, of, foto) => n >= of ? (foto ? '“Falta só você.”' : '“Ficou perfeita.”') : (foto ? ['“Fica.”', '“Fica com a gente.”'] : ['“Ótima. Mais uma.”', '“Queixo para cima.”'])[(n - 1) % 2];
export const TIPS_FOTO = ['Quem está na foto só anda quando ninguém olha.', 'Ande de costas quando houver um deles no corredor.', 'No escuro, só a lanterna acesa segura a turma.', 'Uma lâmpada de flash para todos eles por alguns segundos.'];
export const TIPS = ['O passarinho canta uns dois segundos antes do clarão. Corra até ele acabar.', 'Quem corre sai borrado. Borrado não serve.', 'A lanterna acesa entrega você de longe.', 'Agachado, você quase não faz barulho.', 'João Vitão não abre portas: atravessa. O retratista abre.', 'Vermelho é escuridão para a máquina.', 'Uma lâmpada de flash atordoa qualquer um deles.', 'Os armários escondem, se ninguém viu você entrar.', 'Ligue um rádio e vá para o outro lado. A valsa chama todos eles.', 'O Retocado não enxerga, mas ouve tudo. Pare, ou ande agachado, até ele ir embora.', 'Quem está na foto só anda quando ninguém olha.', 'O mapa se desenha sozinho. Risco vermelho é porta trancada.'];
