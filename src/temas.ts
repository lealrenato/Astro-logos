/**
 * Leitura natal organizada em 12 temas. Textos próprios e fixos, combinados a
 * partir do mapa calculado: sem IA, sem rede, sem recálculo.
 */
import type { AspectDto, BodyDto, ChartDto } from './dto.js';
import {
  ASPECTOS,
  PLANETAS,
  CASAS,
  SIGNOS,
  type ReadingItem,
  type ReadingSection,
} from './interpretation.js';
import { PAR } from './textos-aspectos.js';
import { PLANETA_NA_CASA } from './textos-casas.js';
import { SIGN_NAMES_PT } from './types.js';

type PorSigno = Record<string, string>;

const SIGNOS_EM_ORDEM = Object.values(SIGN_NAMES_PT);

function porSigno(textos: string[]): PorSigno {
  return Object.fromEntries(SIGNOS_EM_ORDEM.map((signo, i) => [signo, textos[i]]));
}

const MERCURIO = porSigno([
  'Pensa depressa e fala sem rodeios. Aprende testando; vale respirar antes de responder.',
  'Raciocina com calma e gosta de exemplos concretos. Demora a mudar de opinião, mas fixa bem o que aprende.',
  'Mente ágil e curiosa, que liga assuntos diferentes. O desafio é escolher no que se aprofundar.',
  'Aprende pela memória afetiva. Comunica-se com cuidado e percebe o que não foi dito.',
  'Expressa ideias com entusiasmo e presença. Ensina e convence bem quando acredita no assunto.',
  'Analisa detalhes, organiza e encontra falhas com facilidade. Cuidado para não exigir perfeição.',
  'Pondera os dois lados e negocia com tato. Decidir sozinho pode levar mais tempo.',
  'Investiga até o fundo e desconfia de respostas fáceis. Fala pouco e com precisão.',
  'Enxerga o quadro geral e gosta de ideias que ampliam horizontes. Atenção aos detalhes.',
  'Pensa com método e foco em resultado. Prefere planos realistas a hipóteses.',
  'Raciocina de forma original e independente. Gosta de debater ideias à frente do tempo.',
  'Pensa por imagens e intuição. Anotar ajuda a dar forma ao que percebe.',
]);

const VENUS = porSigno([
  'No amor, gosta de conquista, iniciativa e novidade. A rotina esfria; a franqueza aproxima.',
  'Busca constância, carinho físico e conforto. Demora a se entregar e valoriza a lealdade.',
  'Apaixona-se pela conversa. Precisa de leveza, troca de ideias e espaço para variar.',
  'Ama cuidando. Procura intimidade, proteção e sinais de que pode confiar.',
  'Ama com generosidade e gosta de ser admirado. Gestos de reconhecimento contam muito.',
  'Demonstra afeto em atitudes úteis e atenção aos detalhes. Vale relaxar a autocrítica.',
  'Valoriza parceria, gentileza e beleza. Evitar todo conflito pode adiar conversas necessárias.',
  'Ama com intensidade e exclusividade. Confiança é a base; o ciúme pede atenção.',
  'Quer companhia para crescer e explorar. Liberdade e bom humor mantêm o vínculo.',
  'Leva o amor a sério e constrói devagar. Compromisso pesa mais que declarações.',
  'Precisa de amizade dentro do amor. Aprecia vínculos sem posse e fora do padrão.',
  'Ama de forma romântica e compassiva. Cuidado para não idealizar quem está ao lado.',
]);

const MARTE = porSigno([
  'Age de imediato e gosta de liderar. A energia é grande; a impaciência também.',
  'Avança devagar e não desiste. Irrita-se raramente, mas com força.',
  'Age por várias frentes e usa as palavras como ferramenta. Foco é o ponto a treinar.',
  'Luta para proteger o que ama. A raiva tende a vir em ondas, ligada ao humor.',
  'Age com coragem e orgulho. Projetos que dão visibilidade mobilizam muito.',
  'Trabalha com precisão e disciplina. A tensão pode se acumular no corpo.',
  'Prefere negociar a confrontar e age em parceria. Indecisão pode travar a ação.',
  'Tem resistência e estratégia. Vai até o fim e não esquece com facilidade.',
  'Move-se por ideais e aventura. Precisa de metas grandes e de movimento.',
  'Age com ambição, paciência e controle. Rende muito com objetivos claros.',
  'Luta por causas e por autonomia. Resiste a ordens sem explicação.',
  'Age pela inspiração e de modo indireto. Rotina física ajuda a não dispersar.',
]);

const JUPITER = porSigno([
  'A sorte aparece quando você começa algo novo por conta própria.',
  'Cresce construindo patrimônio e qualidade de vida com paciência.',
  'Oportunidades chegam por estudos, contatos, escrita e comércio.',
  'Cresce ao cuidar de pessoas, da casa e das origens.',
  'Cresce ao criar, liderar e se mostrar com generosidade.',
  'Abre portas com competência, serviço bem feito e melhoria contínua.',
  'Parcerias, acordos e senso de justiça trazem expansão.',
  'Cresce nas viradas, na pesquisa e ao administrar recursos compartilhados.',
  'Ensino, viagens, filosofia e fé ampliam o caminho com naturalidade.',
  'O crescimento vem pela responsabilidade assumida e reconhecida com o tempo.',
  'Grupos, tecnologia e projetos coletivos trazem chances.',
  'Intuição, solidariedade e arte abrem caminhos inesperados.',
]);

const SATURNO = porSigno([
  'O aprendizado é agir com coragem sem atropelar nem se paralisar.',
  'Há lições sobre segurança material, valor próprio e apego.',
  'O desafio é confiar no que pensa e comunicar sem rigidez.',
  'Pede maturidade emocional: cuidar sem se fechar.',
  'Convida a se expressar sem depender de aprovação.',
  'Cobra ordem e método; o risco é a autocrítica excessiva.',
  'Ensina compromisso nas relações e decisões justas.',
  'Trabalha controle, confiança e entrega. A força nasce de atravessar crises.',
  'Pede coerência entre crenças e atitudes.',
  'Traz senso de dever forte; lembre que descanso também é responsabilidade.',
  'Pede equilíbrio entre independência e pertencimento ao grupo.',
  'O desafio é dar forma à sensibilidade e colocar limites.',
]);

const MEIO_DO_CEU = porSigno([
  'Carreira com iniciativa, liderança e competição saudável.',
  'Carreira estável, ligada a recursos, estética, alimentos ou construção de valor.',
  'Carreira em comunicação, ensino, vendas ou funções variadas.',
  'Carreira em que cuidar, acolher e criar vínculos conta: educação, saúde, casa, alimentação, público.',
  'Carreira com autoria, palco, gestão ou criação.',
  'Carreira técnica e analítica, com método e serviço.',
  'Carreira em relações, direito, mediação, design ou parcerias.',
  'Carreira de profundidade: investigação, finanças, psicologia, gestão de crises.',
  'Carreira ligada a ensino, viagens, direito, ideias e expansão.',
  'Carreira de longo prazo, com autoridade construída passo a passo.',
  'Carreira em tecnologia, inovação, ciência ou causas coletivas.',
  'Carreira em arte, cuidado, espiritualidade ou ajuda ao próximo.',
]);

const REGENTE: PorSigno = porSigno([
  'Marte', 'Vênus', 'Mercúrio', 'Lua', 'Sol', 'Mercúrio',
  'Vênus', 'Marte', 'Júpiter', 'Saturno', 'Saturno', 'Júpiter',
]);

const ELEMENTOS = [
  { nome: 'Fogo', forte: 'entusiasmo, coragem e ação', fraco: 'Acender a motivação pode pedir um esforço consciente.' },
  { nome: 'Terra', forte: 'senso prático, constância e realismo', fraco: 'Rotina, prazos e dinheiro podem pedir mais atenção.' },
  { nome: 'Ar', forte: 'raciocínio, conversa e visão social', fraco: 'Tomar distância e conversar sobre o que acontece ajuda.' },
  { nome: 'Água', forte: 'sensibilidade, empatia e intuição', fraco: 'Reconhecer e nomear sentimentos pode ser um aprendizado.' },
];

const RITMOS = [
  { nome: 'Cardinal', texto: 'você tende a iniciar e puxar movimentos.' },
  { nome: 'Fixo', texto: 'você tende a sustentar e levar até o fim.' },
  { nome: 'Mutável', texto: 'você tende a se adaptar e transformar o caminho.' },
];

function casaDe(corpo: { casa: number; casaPlacidus?: number }): number {
  return corpo.casaPlacidus ?? corpo.casa;
}

function area(casa: number): string {
  return CASAS[casa - 1];
}

function achar(mapa: ChartDto, nome: string): BodyDto | undefined {
  return mapa.corpos.find((c) => c.corpo === nome);
}

function emSigno(mapa: ChartDto, nome: string, titulo: string, textos: PorSigno): ReadingItem[] {
  const corpo = achar(mapa, nome);
  if (!corpo) return [];
  const retro = corpo.retrogrado ? ' Por estar retrógrado, o processo é mais interno e pede revisão.' : '';
  return [{ titulo, texto: `${textos[corpo.signo]}${retro}`, base: `${nome} em ${corpo.signo}` }];
}

function naCasa(mapa: ChartDto, nome: string, titulo: string): ReadingItem[] {
  const corpo = achar(mapa, nome);
  if (!corpo) return [];
  const casa = casaDe(corpo);
  return [{ titulo: `${titulo}: ${area(casa)}`, texto: PLANETA_NA_CASA[nome][casa - 1], base: `${nome} na casa ${casa}` }];
}

const ORDEM = Object.keys(PLANETA_NA_CASA);
const FRACAS = ['Urano|Netuno', 'Urano|Plutão', 'Netuno|Plutão'];

function itemAspecto(a: AspectDto): ReadingItem {
  const [x, y] = [a.corpoA, a.corpoB].sort((m, n) => ORDEM.indexOf(m) - ORDEM.indexOf(n));
  const tipo = a.aspecto === 'conjunção' ? 0 : a.aspecto === 'sextil' || a.aspecto === 'trígono' ? 1 : 2;
  const exato = a.orbe <= 2 ? ' Este é um dos traços mais fortes do seu mapa, pois o aspecto é quase exato.' : '';
  return {
    titulo: `${ASPECTOS[a.aspecto].rotulo}: ${PLANETAS[x].tema} × ${PLANETAS[y].tema}`,
    texto: `${PAR[`${x}|${y}`][tipo]}${exato}`,
    base: `${x} ${a.aspecto} ${y}, orbe ${a.orbe.toFixed(1).replace('.', ',')}°`,
  };
}

/** Até três aspectos mais exatos que envolvem o planeta. */
function aspectosDe(mapa: ChartDto, nome: string): ReadingItem[] {
  return mapa.aspectos
    .filter((a) => a.corpoA === nome || a.corpoB === nome)
    .filter((a) => !FRACAS.includes(`${a.corpoA}|${a.corpoB}`))
    .sort((a, b) => a.orbe - b.orbe)
    .slice(0, 4)
    .map(itemAspecto);
}

function secao(id: string, titulo: string, introducao: string, itens: ReadingItem[]): ReadingSection {
  return { id, titulo, introducao, itens };
}

function identidade(mapa: ChartDto): ReadingSection {
  const sol = achar(mapa, 'Sol');
  const asc = mapa.angulos.ascendente;
  const itens: ReadingItem[] = [];
  if (sol) {
    itens.push({ titulo: 'Quem você é', texto: SIGNOS[sol.signo].sol, base: `Sol em ${sol.signo}` });
  }
  itens.push(...naCasa(mapa, 'Sol', 'Onde você quer brilhar'));
  itens.push({ titulo: 'Como os outros veem você', texto: SIGNOS[asc.signo].asc, base: `Ascendente em ${asc.signo}` });
  itens.push(...aspectosDe(mapa, 'Sol'));
  return secao('identidade', 'Identidade', 'Sol e Ascendente: essência e apresentação.', itens);
}

function vidaAfetiva(mapa: ChartDto): ReadingSection {
  const dsc = mapa.angulos.descendente;
  return secao('afetiva', 'Vida afetiva', 'Vênus e a casa das parcerias.', [
    ...emSigno(mapa, 'Vênus', 'Seu jeito de amar', VENUS),
    ...naCasa(mapa, 'Vênus', 'Onde o afeto aparece'),
    {
      titulo: 'O que você procura no outro',
      texto: `Você tende a se atrair por uma presença ${SIGNOS[dsc.signo].jeito}, que complete o seu jeito de ser.`,
      base: `Descendente em ${dsc.signo}`,
    },
    ...aspectosDe(mapa, 'Vênus'),
  ]);
}

function emocional(mapa: ChartDto): ReadingSection {
  const lua = achar(mapa, 'Lua');
  const itens: ReadingItem[] = lua
    ? [{ titulo: 'Como você sente', texto: SIGNOS[lua.signo].lua, base: `Lua em ${lua.signo}` }]
    : [];
  itens.push(...naCasa(mapa, 'Lua', 'Onde as emoções se ligam'));
  itens.push(...aspectosDe(mapa, 'Lua'));
  return secao('emocional', 'Emocional', 'Lua: necessidades e reações.', itens);
}

function temperamento(mapa: ChartDto): ReadingSection {
  const indices = [...mapa.corpos.map((c) => c.indiceSigno), mapa.angulos.ascendente.indiceSigno];
  const conta = (modulo: number) =>
    Array.from({ length: modulo }, (_, i) => indices.filter((s) => s % modulo === i).length);
  const elementos = conta(4);
  const ritmos = conta(3);
  const forte = elementos.indexOf(Math.max(...elementos));
  const fraco = elementos.indexOf(Math.min(...elementos));
  const ritmo = ritmos.indexOf(Math.max(...ritmos));
  return secao('temperamento', 'Temperamento', 'Elementos e ritmos dos 10 planetas e do Ascendente.', [
    {
      titulo: `Predomínio de ${ELEMENTOS[forte].nome}`,
      texto: `Destacam-se ${ELEMENTOS[forte].forte}.`,
      base: ELEMENTOS.map((e, i) => `${e.nome} ${elementos[i]}`).join(', '),
    },
    { titulo: `Menos ${ELEMENTOS[fraco].nome}`, texto: ELEMENTOS[fraco].fraco, base: `${elementos[fraco]} ponto(s)` },
    {
      titulo: `Ritmo ${RITMOS[ritmo].nome.toLowerCase()}`,
      texto: `No modo de agir, ${RITMOS[ritmo].texto}`,
      base: RITMOS.map((r, i) => `${r.nome} ${ritmos[i]}`).join(', '),
    },
  ]);
}

function planetaTema(
  mapa: ChartDto,
  id: string,
  titulo: string,
  nome: string,
  textos: PorSigno,
  rotulo: string,
): ReadingSection {
  return secao(id, titulo, `${nome}: ${PLANETAS[nome].tema}.`, [
    ...emSigno(mapa, nome, rotulo, textos),
    ...naCasa(mapa, nome, 'Na área de'),
    ...aspectosDe(mapa, nome),
  ]);
}

function evolucao(mapa: ChartDto): ReadingSection {
  return secao(
    'evolucao',
    'Evolução pessoal',
    'Urano, Netuno e Plutão. O signo deles vale para uma geração; a casa mostra o que é seu.',
    [
      ...naCasa(mapa, 'Urano', 'Onde se libertar'),
      ...naCasa(mapa, 'Netuno', 'Onde sonhar'),
      ...naCasa(mapa, 'Plutão', 'Onde se transformar'),
      ...aspectosDe(mapa, 'Plutão'),
    ],
  );
}

function acumulos(mapa: ChartDto): ReadingSection {
  const grupos = (chave: (c: BodyDto) => string) => {
    const mapaDeGrupos = new Map<string, string[]>();
    for (const c of mapa.corpos) mapaDeGrupos.set(chave(c), [...(mapaDeGrupos.get(chave(c)) ?? []), c.corpo]);
    return [...mapaDeGrupos].filter(([, nomes]) => nomes.length >= 3);
  };
  const itens: ReadingItem[] = [
    ...grupos((c) => c.signo).map(([signo, nomes]) => ({
      titulo: `Concentração em ${signo}`,
      texto: `Há muita ênfase em viver as coisas de maneira ${SIGNOS[signo].jeito}.`,
      base: nomes.join(', '),
    })),
    ...grupos((c) => String(casaDe(c))).map(([casa, nomes]) => ({
      titulo: `Concentração na casa ${casa}`,
      texto: `Boa parte da sua energia se volta para: ${area(Number(casa))}.`,
      base: nomes.join(', '),
    })),
  ];
  if (itens.length === 0) {
    itens.push({
      titulo: 'Energia distribuída',
      texto: 'Nenhum signo ou casa reúne três ou mais planetas: seus interesses se espalham por várias áreas.',
    });
  }
  return secao('acumulos', 'Acúmulos planetários', 'Três ou mais planetas no mesmo signo ou na mesma casa.', itens);
}

const PESSOAIS = ['Sol', 'Lua', 'Mercúrio', 'Vênus', 'Marte'];
const PESADOS = ['Saturno', 'Netuno', 'Plutão'];

function medos(mapa: ChartDto): ReadingSection {
  const itens: ReadingItem[] = [];
  const doze = mapa.corpos.filter((c) => casaDe(c) === 12);
  for (const c of doze) {
    itens.push({
      titulo: `Nos bastidores: ${PLANETAS[c.corpo].tema}`,
      texto: 'Esse assunto tende a ficar guardado. Dar a ele um espaço reservado, com reflexão ou apoio, evita que aja sem você notar.',
      base: `${c.corpo} na casa 12`,
    });
  }
  itens.push(...naCasa(mapa, 'Saturno', 'Onde a insegurança aparece'));
  itens.push(
    ...mapa.aspectos
      .filter(
        (a) =>
          (a.aspecto === 'quadratura' || a.aspecto === 'oposição' || a.aspecto === 'conjunção') &&
          ((PESADOS.includes(a.corpoA) && PESSOAIS.includes(a.corpoB)) ||
            (PESADOS.includes(a.corpoB) && PESSOAIS.includes(a.corpoA))),
      )
      .map(itemAspecto),
  );
  return secao('medos', 'Medos e bloqueios', 'Pontos sensíveis para observar com gentileza.', itens);
}

function carreira(mapa: ChartDto): ReadingSection {
  const mc = mapa.angulos.meioDoCeu;
  const regente = REGENTE[mc.signo];
  const itens: ReadingItem[] = [
    { titulo: 'Sua vocação pública', texto: MEIO_DO_CEU[mc.signo], base: `Meio do Céu em ${mc.signo}` },
    ...naCasa(mapa, regente, 'Por onde a carreira se constrói'),
  ];
  for (const c of mapa.corpos.filter((c) => casaDe(c) === 10)) {
    itens.push({
      titulo: `Na vitrine: ${PLANETAS[c.corpo].tema}`,
      texto: 'Essa qualidade tende a marcar sua reputação e suas metas.',
      base: `${c.corpo} na casa 10`,
    });
  }
  return secao('carreira', 'Carreira e propósito', 'Meio do Céu, seu regente e o Sol.', itens);
}

const COMBINA_ELEMENTOS: Record<string, string> = {
  '0|0': 'querer e sentir são puro fogo: entusiasmo imediato, que pede pausa para não queimar etapas.',
  '0|1': 'a iniciativa esbarra na necessidade de segurança; juntas, ousam com plano.',
  '0|2': 'ação e ideia se alimentam: você se anima quando pode falar do que vai fazer.',
  '0|3': 'coragem por fora e muita sensibilidade por dentro; uma protege a outra.',
  '1|1': 'vontade e emoção buscam o concreto: constância de sobra, com cuidado para não engessar.',
  '1|2': 'o realismo conversa com a curiosidade: você quer entender e também ver funcionar.',
  '1|3': 'praticidade e sensibilidade se completam: você cuida construindo.',
  '2|2': 'tudo passa pela mente: brilhante para relacionar ideias, precisa lembrar do corpo.',
  '2|3': 'a razão quer distância e o coração quer fusão; traduzir um para o outro é seu dom.',
  '3|3': 'vontade e emoção nadam fundo: empatia rara, que exige limites.',
};

function sintese(mapa: ChartDto): ReadingSection {
  const sol = achar(mapa, 'Sol')!;
  const lua = achar(mapa, 'Lua')!;
  const asc = mapa.angulos.ascendente;
  const regenteNome = REGENTE[asc.signo];
  const regente = achar(mapa, regenteNome)!;
  const [e1, e2] = [sol.indiceSigno % 4, lua.indiceSigno % 4].sort();
  const exato = mapa.aspectos
    .filter((a) => [a.corpoA, a.corpoB].some((n) => ['Sol', 'Lua', 'Mercúrio', 'Vênus', 'Marte'].includes(n)))
    .sort((a, b) => a.orbe - b.orbe)[0];
  const itens: ReadingItem[] = [
    {
      titulo: `Sol em ${sol.signo}, Lua em ${lua.signo}, Ascendente em ${asc.signo}`,
      texto: `Por dentro, o que move você é a maneira ${SIGNOS[sol.signo].jeito} de ${sol.signo}; para se sentir seguro, busca a forma ${SIGNOS[lua.signo].jeito} de ${lua.signo}; e quem chega de fora encontra primeiro ${asc.signo}. Entre Sol e Lua, ${COMBINA_ELEMENTOS[`${e1}|${e2}`]}`,
    },
    {
      titulo: `Quem comanda o seu mapa: ${regenteNome}, na casa ${casaDe(regente)}`,
      texto: `${regenteNome} rege o seu Ascendente, por isso o rumo da vida passa por ${area(casaDe(regente))}. ${PLANETA_NA_CASA[regenteNome][casaDe(regente) - 1]}`,
      base: `Regente do Ascendente: ${regenteNome} em ${regente.signo}`,
    },
  ];
  if (exato) itens.push({ ...itemAspecto(exato), titulo: `Seu traço mais marcante: ${PLANETAS[exato.corpoA].tema} × ${PLANETAS[exato.corpoB].tema}` });
  return secao('sintese', 'Retrato geral', 'O que dá o tom do mapa inteiro.', itens);
}

/** Cada aspecto aparece uma única vez, no primeiro tema que o cita. */
function semRepetir(secoes: ReadingSection[]): ReadingSection[] {
  const vistos = new Set<string>();
  return secoes.map((s) => ({
    ...s,
    itens: s.itens.filter((item) => {
      if (!item.base?.includes(', orbe ')) return true;
      const novo = !vistos.has(item.base);
      vistos.add(item.base);
      return novo;
    }),
  }));
}

export function temasNatais(mapa: ChartDto): ReadingSection[] {
  return semRepetir([
    sintese(mapa),
    identidade(mapa),
    vidaAfetiva(mapa),
    emocional(mapa),
    temperamento(mapa),
    planetaTema(mapa, 'intelecto', 'Intelecto', 'Mercúrio', MERCURIO, 'Como você pensa'),
    planetaTema(mapa, 'oportunidades', 'Oportunidades', 'Júpiter', JUPITER, 'Por onde você cresce'),
    planetaTema(mapa, 'desafios', 'Desafios', 'Saturno', SATURNO, 'O que pede maturidade'),
    planetaTema(mapa, 'forca', 'Força interior', 'Marte', MARTE, 'Como você age'),
    evolucao(mapa),
    acumulos(mapa),
    medos(mapa),
    carreira(mapa),
  ]);
}
