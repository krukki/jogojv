/* PLANTAS DO COLÉGIO SANTA OTÍLIA — só dados.
   Cada sala é um ou mais retângulos [x, y, largura, fundo] em metros (y cresce para o sul).
   Portas: [x, y, lado, largura, tipo, tranca] na aresta da célula (x, y), lado 'E' ou 'S'.
     tipo: wood | metal | double | open (vão sem folha) | grille | front
     tranca: { key:'id' } (gasta uma chave) ou { flag:'id' } (abre quando o mecanismo funciona)
   low/high = cor do barrado e da parede; lamp = tipo de luminária e grupo:
     g 'E' sempre acesa, 'P' só com energia, '-' queimada; flick = pisca. */
const cream = [0.80, 0.76, 0.66], white = [0.82, 0.82, 0.78], bege = [0.74, 0.68, 0.56], cinza = [0.62, 0.62, 0.60];
const verde = [0.24, 0.34, 0.28], azul = [0.25, 0.31, 0.37], vinho = [0.36, 0.13, 0.13], ocre = [0.52, 0.36, 0.16], petroleo = [0.20, 0.30, 0.30];

export const FLOORS = [
  /* ------------------------------------------------------------------ */
  { id:'terreo', name:'Térreo', W:36, H:28, tint:{ E:[1, .62, .34], P:[.86, 1, .84] }, moon:1,
    epigraph:'“Falta você.” Escrito a lápis no verso de uma foto de turma.',
    rooms:{
      T:{ name:'Cantina', type:'cafeteria', r:[[0,0,11,7]], low:verde, high:cream, floor:'terrazzo', win:1, lamps:[['tube','P'],['tube','-'],['tube','P','flick']] },
      K:{ name:'Cozinha', type:'kitchen', r:[[11,0,6,7]], wall:'tile', low:white, high:cream, floor:'square', win:1, lamps:[['tube','P']] },
      B:{ name:'Banheiro', type:'bathroom', r:[[17,0,5,7]], wall:'tile', low:white, high:cream, floor:'square', win:1, lamps:[['tube','E','flick']] },
      Z:{ name:'Depósito do zelador', type:'storage', r:[[22,0,4,7]], low:cinza, high:cinza, floor:'concrete', lamps:[['bulb','E']] },
      P:{ name:'Sala dos professores', type:'staff', r:[[26,0,10,7]], low:azul, high:cream, floor:'parquet', win:1, lamps:[['tube','P'],['tube','P']] },
      C:{ name:'Corredor do pátio', type:'corridor', r:[[8,7,20,3],[8,18,20,3],[8,10,3,8],[25,10,3,8]], low:verde, high:cream, floor:'terrazzo',
          lampAt:[[12,8.5,'tube','P'],[18,8.5,'tube','P','flick'],[24,8.5,'tube','-'],[9.5,14,'tube','P'],[26.5,14,'tube','P','flick'],[12,19.5,'tube','-'],[24,19.5,'tube','P'],[18,19.5,'bulb','E']] },
      J:{ name:'Pátio', type:'courtyard', r:[[11,10,14,8]], wall:'ext', low:cinza, high:bege, floor:'mosaic', sky:1, h:4.6 },
      E:{ name:'Enfermaria', type:'infirmary', r:[[0,7,8,7]], wall:'tile', low:white, high:white, floor:'square', win:1, lamps:[['tube','E','flick']] },
      A:{ name:'Arquivo', type:'archive', r:[[0,14,8,7]], low:ocre, high:bege, floor:'parquet', lamps:[['bulb','E']] },
      X:{ name:'Escada', type:'stairUp', r:[[28,7,8,6]], low:verde, high:cream, floor:'terrazzo', win:1, lamps:[['tube','P']] },
      S:{ name:'Secretaria', type:'office', r:[[28,13,8,8]], low:azul, high:cream, floor:'parquet', win:1, lamps:[['tube','P'],['tube','-']] },
      G:{ name:'Sala 1º A', type:'classroom', front:'W', r:[[0,21,12,7]], low:verde, high:cream, floor:'parquet', win:1, lamps:[['tube','P'],['tube','-'],['tube','P']] },
      H:{ name:'Saguão', type:'hall', r:[[12,21,12,7]], low:vinho, high:cream, floor:'checker', lamps:[['bulb','E']] },
      D:{ name:'Diretoria', type:'principal', r:[[24,21,6,7]], wall:'panel', low:white, high:bege, floor:'parquet', win:1, lamps:[['bulb','P']] },
      Q:{ name:'Coordenação', type:'office', r:[[30,21,6,7]], low:azul, high:cream, floor:'parquet', win:1, lamps:[['tube','P']] },
    },
    doors:[ [8,6,'S',2,'double'], [10,3,'E',1,'wood'], [13,6,'S',1,'wood'], [19,6,'S',1,'wood'], [23,6,'S',1,'metal',{ key:'deposito' }], [26,6,'S',1,'wood'],
      [7,10,'E',1,'wood'], [3,13,'S',1,'wood'], [7,17,'E',1,'wood'], [27,16,'E',1,'wood'], [27,9,'E',2,'grille',{ flag:'power' }],
      [9,20,'S',1,'wood'], [11,25,'E',1,'wood'], [15,20,'S',6,'open'], [25,20,'S',1,'wood'], [29,24,'E',1,'wood'], [32,20,'S',1,'wood'],
      [17,27,'S',2,'front'],
      [12,9,'S',3,'open'], [16,9,'S',4,'open'], [21,9,'S',3,'open'], [12,17,'S',3,'open'], [16,17,'S',4,'open'], [21,17,'S',3,'open'],
      [10,11,'E',2,'open'], [10,15,'E',2,'open'], [24,11,'E',2,'open'], [24,15,'E',2,'open'] ],
    start:[18, 25.6, 'N'], exit:'X',
    device:{ id:'power', kind:'fusebox', room:'Z', side:'N', at:2, need:{ fuse:3 } },
    items:{ key:[['deposito']], fuse:3, battery:4, bulb:1 },
    bell:150, joao:{ speed:2.55, first:55, hide:[38,60] }, lambe:null },

  /* ------------------------------------------------------------------ */
  { id:'andar1', name:'Primeiro andar', W:40, H:27, tint:{ E:[.80, .95, 1], P:[.86, 1, .84] }, moon:1.1,
    epigraph:'Na chamada de novembro havia trinta carteiras e vinte e nove nomes. Ninguém se lembrava de quem era a outra.',
    rooms:{
      a:{ name:'Sala 1º B', type:'classroom', front:'W', board:0, r:[[0,0,10,7]], low:azul, high:cream, floor:'parquet', win:1, lamps:[['tube','-'],['tube','E','flick']] },
      b:{ name:'Sala 2º A', type:'classroom', front:'E', board:1, r:[[10,0,10,7]], low:azul, high:cream, floor:'parquet', win:1, lamps:[['tube','-'],['tube','-']] },
      c:{ name:'Sala 2º B', type:'classroom', front:'W', board:2, r:[[20,0,10,7]], low:azul, high:cream, floor:'parquet', win:1, lamps:[['tube','E'],['tube','-']] },
      M:{ name:'Sala de música', type:'music', r:[[30,0,10,7]], wall:'panel', low:white, high:bege, floor:'parquet', win:1, lamps:[['bulb','E']] },
      C:{ name:'Corredor', type:'corridor', r:[[0,7,40,3],[0,17,40,3],[0,10,3,7],[18,10,3,7],[37,10,3,7]], low:petroleo, high:cream, floor:'terrazzo', win:1,
          lampAt:[[5,8.5,'tube','E','flick'],[14,8.5,'tube','-'],[23,8.5,'tube','E'],[33,8.5,'tube','-'],[7,18.5,'tube','-'],[15,18.5,'tube','E'],[26,18.5,'tube','E','flick'],[35,18.5,'tube','E'],[19.5,13.5,'tube','-'],[1.5,13.5,'bulb','E'],[38.5,13.5,'tube','E','flick']] },
      B:{ name:'Banheiro', type:'bathroom', r:[[3,10,6,7]], wall:'tile', low:white, high:cream, floor:'square', lamps:[['tube','E','flick']] },
      R:{ name:'Grêmio estudantil', type:'club', r:[[9,10,9,7]], low:ocre, high:cream, floor:'parquet', lamps:[['bulb','E']] },
      V:{ name:'Sala de vídeo', type:'video', r:[[21,10,8,7]], low:vinho, high:bege, floor:'parquet', lamps:[['tube','-']] },
      Z:{ name:'Almoxarifado', type:'storage', r:[[29,10,8,7]], low:cinza, high:cinza, floor:'concrete', lamps:[['bulb','E']] },
      d:{ name:'Sala 3º B', type:'classroom', front:'W', board:3, r:[[0,20,10,7]], low:azul, high:cream, floor:'parquet', win:1, lamps:[['tube','-'],['tube','E','flick']] },
      L:{ name:'Laboratório de ciências', type:'lab', r:[[10,20,13,7]], wall:'tile', low:white, high:cream, floor:'square', win:1, lamps:[['tube','E'],['tube','-'],['tube','E','flick']] },
      W:{ name:'Sala de preparo', type:'prep', r:[[23,20,5,7]], wall:'tile', low:white, high:cream, floor:'square', win:1, lamps:[['bulb','E']] },
      Y:{ name:'Escada do térreo', type:'stairDown', r:[[28,20,5,7]], low:petroleo, high:cream, floor:'terrazzo', win:1, lamps:[['tube','E']] },
      X:{ name:'Passagem da ala antiga', type:'stairUp', r:[[33,20,7,7]], low:petroleo, high:cream, floor:'terrazzo', win:1, lamps:[['bulb','E']] },
    },
    doors:[ [4,6,'S',1,'wood'],[14,6,'S',1,'wood'],[24,6,'S',1,'wood'],[34,6,'S',1,'wood'],[9,1,'E',1,'wood'],[29,3,'E',1,'wood'],
      [5,16,'S',1,'wood'],[13,9,'S',1,'wood'],[15,16,'S',1,'wood'],[24,9,'S',1,'wood'],[20,13,'E',1,'wood'],[32,16,'S',1,'metal'],[36,13,'E',1,'wood'],
      [6,19,'S',1,'wood'],[12,19,'S',1,'wood'],[20,19,'S',1,'wood'],[22,23,'E',1,'wood'],[25,19,'S',1,'wood'],[29,19,'S',2,'open'],[36,19,'S',1,'metal',{ key:'ala' }] ],
    start:[30, 22.4, 'N'], exit:'X',
    device:{ id:'cabinet', kind:'keypad', room:'L', side:'W', at:3.5, code:4, gives:[{ type:'key', id:'ala' }, { type:'filter' }] },
    items:{ battery:4, bulb:2 },
    bell:130, joao:{ speed:2.75, first:40, hide:[32,52] }, lambe:{ speed:1.7, first:100, away:[50,75], glimpse:1 }, retocado:{ speed:1.15, run:3.0, first:70, away:[55,80] } },

  /* ------------------------------------------------------------------ */
  { id:'ala', name:'Ala antiga', W:40, H:30, tint:{ E:[1, .66, .36], P:[1, .8, .55] }, moon:1.2,
    epigraph:'Os retratos da galeria estão todos virados para a parede. Alguém os virou por dentro.',
    rooms:{
      Y:{ name:'Escada', type:'stairDown', r:[[0,12,6,6]], wall:'panel', low:white, high:bege, floor:'oldwood', win:1, lamps:[['bulb','E']] },
      G:{ name:'Galeria dos formandos', type:'gallery', r:[[6,12,22,4]], wall:'panel', low:white, high:bege, floor:'parquet', h:4, lampAt:[[9,14,'bulb','E'],[17,14,'bulb','E','flick'],[25,14,'bulb','E']] },
      L:{ name:'Biblioteca', type:'library', r:[[0,0,17,12]], wall:'panel', low:white, high:bege, floor:'parquet', h:4, win:1, lamps:[['bulb','E'],['bulb','-'],['bulb','E','flick']] },
      R:{ name:'Sala de leitura', type:'reading', r:[[17,0,11,12]], wall:'panel', low:white, high:bege, floor:'parquet', h:4, win:1, lamps:[['bulb','E']] },
      S:{ name:'Sacristia', type:'sacristy', r:[[28,0,6,6]], low:bege, high:bege, floor:'oldwood', win:1, lamps:[['bulb','E']] },
      T:{ name:'Rouparia', type:'uniforms', r:[[34,0,6,6]], low:bege, high:bege, floor:'oldwood', win:1, lamps:[['bulb','E','flick']] },
      K:{ name:'Capela de Santa Otília', type:'chapel', r:[[28,6,12,10]], low:bege, high:white, floor:'checker', h:5, win:1, lampAt:[[38.2,9.2,'candle','E'],[38.2,12.8,'candle','E']] },
      c:{ name:'Corredor de serviço', type:'corridor', r:[[6,16,4,4],[4,18,2,2]], low:vinho, high:bege, floor:'oldwood', lamps:[['bulb','E','flick']] },
      B:{ name:'Lavabo', type:'bathroom', r:[[0,18,4,6]], wall:'tile', low:white, high:cream, floor:'square', win:1, lamps:[['bulb','E']] },
      W:{ name:'Cabine de projeção', type:'booth', r:[[4,20,6,6]], low:vinho, high:bege, floor:'oldwood', lamps:[['bulb','E']] },
      U:{ name:'Auditório', type:'auditorium', r:[[10,16,20,14]], wall:'panel', low:white, high:vinho, floor:'oldwood', h:5, lampAt:[[14,29,'bulb','E'],[27,20,'bulb','E','flick']] },
      M:{ name:'Camarim', type:'dressing', r:[[30,16,8,8]], low:vinho, high:bege, floor:'oldwood', lamps:[['bulb','E']] },
      X:{ name:'Escada do subsolo', type:'stairDownExit', r:[[30,24,8,6]], low:cinza, high:cinza, floor:'concrete', lamps:[['bulb','E','flick']] },
    },
    doors:[ [5,14,'E',2,'open'],[12,11,'S',2,'double'],[16,5,'E',2,'open'],[21,11,'S',1,'wood'],[27,3,'E',1,'wood'],[30,5,'S',1,'wood'],[36,5,'S',1,'wood'],
      [27,13,'E',2,'double'],[7,15,'S',1,'wood'],[3,18,'E',1,'wood'],[6,19,'S',1,'wood'],[9,23,'E',1,'wood'],[13,15,'S',2,'double'],[21,15,'S',2,'double'],
      [33,15,'S',1,'wood'],[29,18,'E',1,'wood'],[29,26,'E',1,'metal',{ flag:'projector' }] ],
    start:[4.7, 15, 'E'], exit:'X',
    device:{ id:'projector', kind:'projector', room:'W', x:8.2, y:22, rot:90, need:{ slide:3 } },
    items:{ slide:3, battery:4, bulb:2 },
    bell:140, joao:{ speed:2.9, first:35, hide:[28,46] }, lambe:{ speed:1.9, first:70, away:[38,60] }, retocado:{ speed:1.2, run:3.15, first:55, away:[45,70] } },

  /* ------------------------------------------------------------------ */
  null, // 'foto': o térreo ao contrário, montado logo abaixo

  /* ------------------------------------------------------------------ */
  { id:'subsolo', name:'Subsolo', W:38, H:33, tint:{ E:[1.9, .13, .055], P:[2.3, 1.68, 1.0] }, moon:0,
    epigraph:'Luz vermelha acesa: não abra a porta. Tem gente se revelando.',
    rooms:{
      Y:{ name:'Escada', type:'stairDown', r:[[0,0,6,6]], wall:'concrete', low:cinza, high:cinza, floor:'concrete', lamps:[['bulb','P']] },
      C:{ name:'Galeria técnica', type:'tunnel', r:[[6,2,24,3],[6,5,3,16],[27,5,3,16],[6,21,24,3],[16,5,2,16]], wall:'concrete', low:cinza, high:cinza, floor:'concrete', h:2.7,
          lampAt:[[11,3.5,'safe','E'],[24,3.5,'bulb','P','flick'],[7.5,13,'bulb','P'],[28.5,9,'safe','E'],[28.5,17,'bulb','P','flick'],[17,13,'safe','E'],[12,22.5,'bulb','P','flick'],[24,22.5,'safe','E']] },
      B:{ name:'Casa das caldeiras', type:'boiler', r:[[9,5,7,9]], wall:'brick', low:cinza, high:cinza, floor:'concrete', h:3.6, lamps:[['bulb','P']] },
      D:{ name:'Depósito de carteiras', type:'deskpile', r:[[9,14,7,7]], wall:'brick', low:cinza, high:cinza, floor:'concrete', lamps:[['bulb','P','flick']] },
      A:{ name:'Arquivo de chapas', type:'plates', r:[[18,5,9,9]], wall:'concrete', low:cinza, high:cinza, floor:'concrete', lamps:[['safe','E'],['bulb','P']] },
      W:{ name:'Sala de espera', type:'waiting', r:[[18,14,9,7]], low:vinho, high:bege, floor:'checker', lamps:[['bulb','P']] },
      N:{ name:'Almoxarifado', type:'storage', r:[[0,6,6,9]], wall:'brick', low:cinza, high:cinza, floor:'concrete', lamps:[['bulb','P']] },
      P:{ name:'Lavanderia', type:'laundry', r:[[0,15,6,9]], wall:'tile', low:white, high:cinza, floor:'square', lamps:[['bulb','P','flick']] },
      L:{ name:'Laboratório fotográfico', type:'darkroom', r:[[30,2,8,10]], wall:'concrete', low:cinza, high:cinza, floor:'square', lamps:[['safe','E'],['safe','E']] },
      S:{ name:'Sala de secagem', type:'drying', r:[[30,12,8,7]], wall:'concrete', low:cinza, high:cinza, floor:'concrete', lamps:[['safe','E']] },
      Q:{ name:'Quarto do retratista', type:'bedroom', r:[[30,19,8,7]], low:ocre, high:bege, floor:'oldwood', lamps:[['bulb','P']] },
      X:{ name:'Estúdio', type:'studio', r:[[10,24,17,9]], wall:'panel', low:white, high:bege, floor:'oldwood', h:4.4, lampAt:[[14,27,'bulb','P'],[23,30,'bulb','P']] },
    },
    doors:[ [5,3,'E',1,'metal'],[8,8,'E',1,'metal'],[15,10,'E',1,'metal'],[15,17,'E',1,'wood'],[11,20,'S',1,'wood'],[21,4,'S',1,'metal'],[17,9,'E',1,'wood'],[22,13,'S',1,'wood'],
      [17,17,'E',1,'wood'],[26,17,'E',1,'wood'],[5,9,'E',1,'metal'],[5,18,'E',1,'wood'],[2,14,'S',1,'wood'],[29,6,'E',1,'wood'],[33,11,'S',1,'wood'],[29,15,'E',1,'wood'],
      [29,22,'E',1,'wood'],[35,18,'S',1,'wood'],[18,23,'S',2,'double',{ flag:'revealed' }] ],
    start:[4.7, 3.5, 'E'], exit:null, seal:[18.5, 29],
    device:{ id:'revealed', kind:'trays', room:'L', x:34, y:6.5, rot:0, need:{ dev:1, stop:1, fix:1 } },
    items:{ dev:1, stop:1, fix:1, battery:4, bulb:3 },
    joao:{ speed:3.0, first:45, hide:[30,50] }, lambe:{ speed:2.05, first:35, away:[26,44] }, retocado:{ speed:1.25, run:3.3, first:60, away:[40,62] } },
];

/* A FOTOGRAFIA. O térreo de 12 de novembro de 1998, virado como um negativo: de dia, sem chuva, sem relógio.
   O que a câmera não viu ficou em branco. Mesma mobília do térreo, espelhada (mirror) por furnish.js. */
const branco = name => ({ name, type:'branco', wall:'branco', low:[1, 1, 1], high:[1, 1, 1], floor:'branco', win:0, front:undefined });
FLOORS[3] = (d => {
  const M = d.W, V = (r, o) => ({ ...r, r:r.r.map(([x, y, w, h]) => [M - x - w, y, w, h]), lamps:undefined, lampAt:undefined, ...o }), R = Object.fromEntries(Object.entries(d.rooms).map(([k, r]) => [k, V(r)]));
  for (const [k, n] of [['Z', 'Em branco'], ['A', 'Em branco'], ['X', 'Em branco']]){ const b = R[k].r[0]; Object.assign(R[k], branco(n), { lampAt:[[.25, .25], [.75, .25], [.25, .75], [.75, .75]].map(([u, v]) => [b[0] + b[2]*u, b[1] + b[3]*v, 'luz', 'E']) }); }
  R.J = { ...R.J, type:'photocourt', name:'Pátio, 12 de novembro' }; R.Q = { ...R.Q, name:'Coordenação' };
  const fora = new Set(['12,9,S', '16,9,S', '21,9,S']); // a arquibancada da foto fica nesse lado do pátio
  return { id:'foto', name:'A fotografia', base:'terreo', mirror:true, day:1, W:d.W, H:d.H, tint:{ E:[1, .97, .90], P:[1, .97, .90] }, moon:0,
    epigraph:'12 de novembro de 1998, 10h15. Fila do meio, queixo para cima, ninguém respira.', rooms:R,
    doors:d.doors.filter(q => !fora.has(q.slice(0, 3).join())).map(([x, y, s, w, kind]) => [s === 'S' ? M - x - w : M - 2 - x, y, s, w, kind === 'grille' ? 'open' : kind]),
    start:[M - d.start[0], d.start[1], 'N'], exit:'J', exitFlag:'mural',
    device:{ id:'mural', kind:'moldura', room:'Q', side:'W', at:1.55, need:{ pedaco:3 } },
    items:{ pedaco:3, battery:2, bulb:3 }, prefer:['Z', 'A', 'X'], joao:null, lambe:null,
    parados:{ speed:2.5, first:16, awake:[2, 3, 5, 8], posts:[[26.4, 19.6], [9.6, 8.4], [12, 2.6], [32, 17.4], [3.4, 10], [31, 1.3], [33.4, 24.6], [17.6, 8.4]] } };
})(FLOORS[0]);
