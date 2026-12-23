/**
 * Leitura em linguagem simples, para quem não conhece astrologia.
 * Funções puras sobre os DTOs já calculados: sem IA, sem rede, sem recálculo.
 */
import type {
  ActiveTransitDto,
  AspectDto,
  BodyDto,
  ChartDto,
  NatalDocumentDto,
  ProfectionDto,
  ViewDto,
} from './dto.js';

export interface ReadingItem {
  titulo: string;
  texto: string;
  /** Termo astrológico de origem, para quem quiser conferir. */
  base?: string;
}

export interface ReadingSection {
  id: string;
  titulo: string;
  introducao?: string;
  itens: ReadingItem[];
}

export interface Reading {
  aviso: string;
  secoes: ReadingSection[];
}

export const AVISO_LEITURA =
  'Esta leitura descreve tendências simbólicas da astrologia, para reflexão. Não é previsão garantida e não substitui orientação médica, financeira ou jurídica.';

const SIGNOS: Record<string, { jeito: string; sol: string; lua: string; asc: string }> = {
  Áries: {
    jeito: 'direta, corajosa e rápida',
    sol: 'Você tende a brilhar quando toma a iniciativa e encara desafios. Gosta de começar coisas; o aprendizado é ter paciência para terminá-las.',
    lua: 'Suas emoções surgem rápido e com intensidade. Você se sente bem quando pode agir e resolver logo o que incomoda.',
    asc: 'Você costuma passar uma imagem decidida, franca e cheia de energia.',
  },
  Touro: {
    jeito: 'calma, prática e persistente',
    sol: 'Você tende a brilhar quando constrói algo sólido, no seu ritmo. Valoriza segurança e conforto; o aprendizado é aceitar mudanças.',
    lua: 'Você se sente bem com estabilidade, rotina e prazeres simples. Mudanças bruscas costumam incomodar.',
    asc: 'Você costuma passar uma imagem tranquila, confiável e firme.',
  },
  Gêmeos: {
    jeito: 'curiosa, comunicativa e flexível',
    sol: 'Você tende a brilhar quando aprende, conversa e conecta ideias. Gosta de variedade; o aprendizado é aprofundar antes de mudar de assunto.',
    lua: 'Você entende o que sente falando ou escrevendo sobre isso. Precisa de novidade e troca para se sentir bem.',
    asc: 'Você costuma passar uma imagem leve, esperta e boa de conversa.',
  },
  Câncer: {
    jeito: 'sensível, cuidadosa e protetora',
    sol: 'Você tende a brilhar quando cuida e cria vínculos. Família e memória pesam muito; o aprendizado é não se fechar quando se magoa.',
    lua: 'Você sente tudo com profundidade e precisa de um lugar seguro e de pessoas próximas.',
    asc: 'Você costuma passar uma imagem acolhedora e um pouco reservada no começo.',
  },
  Leão: {
    jeito: 'calorosa, confiante e criativa',
    sol: 'Você tende a brilhar quando se expressa e é reconhecido. Tem generosidade; o aprendizado é não depender de aplauso.',
    lua: 'Você se sente bem quando recebe carinho e atenção, e costuma demonstrar afeto com generosidade.',
    asc: 'Você costuma passar uma imagem marcante, alegre e segura.',
  },
  Virgem: {
    jeito: 'atenta, organizada e útil',
    sol: 'Você tende a brilhar quando melhora as coisas e resolve detalhes. O aprendizado é não se cobrar além da conta.',
    lua: 'Você se acalma quando há ordem e quando se sente útil. A preocupação pode aparecer com facilidade.',
    asc: 'Você costuma passar uma imagem discreta, observadora e cuidadosa.',
  },
  Libra: {
    jeito: 'diplomática, justa e voltada à parceria',
    sol: 'Você tende a brilhar quando cria harmonia e trabalha em parceria. O aprendizado é decidir sem esperar agradar a todos.',
    lua: 'Você se sente bem em ambientes pacíficos e em boa companhia. Conflitos pesam bastante.',
    asc: 'Você costuma passar uma imagem gentil, educada e agradável.',
  },
  Escorpião: {
    jeito: 'intensa, profunda e reservada',
    sol: 'Você tende a brilhar quando vai fundo e atravessa transformações. O aprendizado é confiar e soltar o controle.',
    lua: 'Suas emoções são fortes e nem sempre visíveis. Confiança é essencial para você se abrir.',
    asc: 'Você costuma passar uma imagem magnética, séria e difícil de decifrar.',
  },
  Sagitário: {
    jeito: 'otimista, aberta e exploradora',
    sol: 'Você tende a brilhar quando busca sentido, aprende e amplia horizontes. O aprendizado é cuidar dos detalhes e das promessas.',
    lua: 'Você precisa de liberdade e esperança para se sentir bem. Costuma se recuperar olhando para a frente.',
    asc: 'Você costuma passar uma imagem expansiva, sincera e animada.',
  },
  Capricórnio: {
    jeito: 'responsável, paciente e estratégica',
    sol: 'Você tende a brilhar quando assume responsabilidades e alcança metas de longo prazo. O aprendizado é descansar sem culpa.',
    lua: 'Você costuma guardar o que sente e se sente seguro quando tem tudo sob controle.',
    asc: 'Você costuma passar uma imagem séria, madura e competente.',
  },
  Aquário: {
    jeito: 'independente, original e coletiva',
    sol: 'Você tende a brilhar quando inova e contribui com grupos. O aprendizado é não se distanciar de quem está perto.',
    lua: 'Você precisa de espaço e tende a analisar o que sente antes de demonstrar.',
    asc: 'Você costuma passar uma imagem diferente, amistosa e independente.',
  },
  Peixes: {
    jeito: 'sensível, imaginativa e compassiva',
    sol: 'Você tende a brilhar quando cria, ajuda e segue a intuição. O aprendizado é colocar limites.',
    lua: 'Você absorve o clima ao redor e precisa de momentos de silêncio para se recompor.',
    asc: 'Você costuma passar uma imagem suave, sonhadora e receptiva.',
  },
};

/** `tema`: o que o planeta representa. `transito`: o clima que ele traz quando está em ação. */
const PLANETAS: Record<string, { tema: string; transito: string }> = {
  Sol: { tema: 'identidade e vontade', transito: 'foco e visibilidade' },
  Lua: { tema: 'emoções e necessidades', transito: 'oscilação de humor' },
  Mercúrio: { tema: 'pensamento e comunicação', transito: 'conversas, estudos e decisões' },
  Vênus: { tema: 'afetos, gostos e dinheiro', transito: 'aproximação, prazer e acordos' },
  Marte: { tema: 'ação, coragem e conflitos', transito: 'energia, pressa e atritos' },
  Júpiter: { tema: 'crescimento, confiança e oportunidades', transito: 'expansão e oportunidades' },
  Saturno: { tema: 'responsabilidade, limites e maturidade', transito: 'cobrança, esforço e consolidação' },
  Urano: { tema: 'liberdade e mudança', transito: 'surpresas e vontade de mudar' },
  Netuno: { tema: 'sonhos, fé e sensibilidade', transito: 'inspiração, mas também confusão' },
  Plutão: { tema: 'poder e transformação', transito: 'transformações profundas' },
};

const ANGULOS: Record<string, string> = {
  Ascendente: 'seu jeito de ser e de se apresentar',
  'Meio do Céu': 'carreira e reputação',
};

const CASAS: string[] = [
  'você mesmo, corpo e jeito de se apresentar',
  'dinheiro, recursos e valores',
  'comunicação, estudos, irmãos e vizinhança',
  'casa, família e raízes',
  'criatividade, namoro, filhos e lazer',
  'rotina, trabalho diário e cuidado com a saúde',
  'relacionamentos e parcerias',
  'intimidade, perdas, recomeços e recursos partilhados',
  'viagens, ensino superior e visão de mundo',
  'carreira, reputação e metas',
  'amizades, grupos e projetos para o futuro',
  'descanso, bastidores e vida interior',
];

const ASPECTOS: Record<string, { rotulo: string; natal: string; transito: string }> = {
  conjunção: {
    rotulo: 'Andam juntos',
    natal: 'Essas duas partes de você agem como uma só, com bastante força.',
    transito: 'É um momento de começo ou de destaque para esse assunto.',
  },
  sextil: {
    rotulo: 'Colaboram',
    natal: 'Há uma boa ajuda entre elas, que rende quando você toma a iniciativa.',
    transito: 'Surge uma abertura que vale aproveitar, se você der o primeiro passo.',
  },
  quadratura: {
    rotulo: 'Em desafio',
    natal: 'Há uma tensão entre elas que incomoda, mas empurra você a crescer.',
    transito: 'Pode haver pressão ou obstáculo que pede ajuste.',
  },
  trígono: {
    rotulo: 'Fluem bem',
    natal: 'Elas se apoiam com naturalidade; é um talento que você talvez nem perceba.',
    transito: 'As coisas tendem a andar com mais facilidade.',
  },
  oposição: {
    rotulo: 'Puxam para lados opostos',
    natal: 'Você pode oscilar entre uma e outra; o caminho é equilibrar as duas.',
    transito: 'Pode aparecer um contraste, muitas vezes através de outra pessoa.',
  },
};

const ORDEM_LENTOS = ['Plutão', 'Netuno', 'Urano', 'Saturno', 'Júpiter', 'Marte', 'Sol', 'Vênus', 'Mercúrio', 'Lua'];

const MAX_ASPECTOS = 6;
const MAX_TRANSITOS = 8;

function areaDaCasa(numero: number): string {
  return CASAS[numero - 1] ?? 'um setor da vida';
}

function temaDoAlvo(alvo: string): string {
  return ANGULOS[alvo] ?? PLANETAS[alvo]?.tema ?? alvo;
}

function maiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function dataBR(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

function itemPlaneta(corpo: BodyDto): ReadingItem {
  const planeta = PLANETAS[corpo.corpo];
  const signo = SIGNOS[corpo.signo];
  const retro = corpo.retrogrado
    ? ' Como o planeta estava retrógrado (parecia andar para trás), esse assunto tende a ser vivido de forma mais interna.'
    : '';
  return {
    titulo: `${corpo.corpo}: ${planeta.tema}`,
    texto: `Você tende a viver esse assunto de maneira ${signo.jeito}. Ele aparece principalmente em: ${areaDaCasa(corpo.casa)}.${retro}`,
    base: `${corpo.corpo} em ${corpo.signo}, casa ${corpo.casa}`,
  };
}

function secaoEssencia(mapa: ChartDto): ReadingSection {
  const itens: ReadingItem[] = [];
  const sol = mapa.corpos.find((c) => c.corpo === 'Sol');
  const lua = mapa.corpos.find((c) => c.corpo === 'Lua');
  const asc = mapa.angulos.ascendente;
  if (sol) {
    itens.push({
      titulo: 'Quem você é',
      texto: `${SIGNOS[sol.signo].sol} Isso se destaca em: ${areaDaCasa(sol.casa)}.`,
      base: `Sol em ${sol.signo}, casa ${sol.casa}`,
    });
  }
  if (lua) {
    itens.push({
      titulo: 'Como você sente',
      texto: `${SIGNOS[lua.signo].lua} Suas emoções se ligam muito a: ${areaDaCasa(lua.casa)}.`,
      base: `Lua em ${lua.signo}, casa ${lua.casa}`,
    });
  }
  itens.push({
    titulo: 'Como os outros veem você',
    texto: SIGNOS[asc.signo].asc,
    base: `Ascendente em ${asc.signo}`,
  });
  return { id: 'essencia', titulo: 'Sua essência', introducao: 'Os três pontos mais importantes do seu mapa.', itens };
}

function itemAspecto(aspecto: AspectDto): ReadingItem {
  const info = ASPECTOS[aspecto.aspecto];
  return {
    titulo: `${info.rotulo}: ${PLANETAS[aspecto.corpoA].tema} × ${PLANETAS[aspecto.corpoB].tema}`,
    texto: info.natal,
    base: `${aspecto.corpoA} ${aspecto.aspecto} ${aspecto.corpoB}`,
  };
}

function secoesNatais(mapa: ChartDto): ReadingSection[] {
  const secoes: ReadingSection[] = [
    secaoEssencia(mapa),
    {
      id: 'areas',
      titulo: 'Outras partes de você',
      itens: mapa.corpos.filter((c) => c.corpo !== 'Sol' && c.corpo !== 'Lua').map(itemPlaneta),
    },
  ];
  const fortes = [...mapa.aspectos].sort((a, b) => a.orbe - b.orbe).slice(0, MAX_ASPECTOS);
  if (fortes.length > 0) {
    secoes.push({
      id: 'aspectos',
      titulo: 'Talentos e tensões',
      introducao: 'Como as partes do seu mapa conversam entre si, das ligações mais fortes para as mais fracas.',
      itens: fortes.map(itemAspecto),
    });
  }
  return secoes;
}

function itemProfeccao(p: ProfectionDto): ReadingItem {
  const periodo = `${dataBR(p.inicioSolarLocal)} a ${dataBR(p.fimSolarLocal)}`;
  return {
    titulo: p.tipo === 'anual' ? `Tema do seu ano (${periodo})` : `Tema do mês (${periodo})`,
    texto: `O foco recai sobre: ${areaDaCasa(p.casa)}. Quem conduz esse período é ${p.senhor}, ligado a ${PLANETAS[p.senhor].tema}.`,
    base: `Profecção ${p.tipo}: casa ${p.casa}, ${p.signo}, senhor ${p.senhor}`,
  };
}

function itemTransito(t: ActiveTransitDto): ReadingItem {
  const acertos = t.acertosNoPeriodo.length
    ? ` Momentos mais fortes: ${t.acertosNoPeriodo.map(dataBR).join(', ')}.`
    : '';
  return {
    titulo: `${maiuscula(PLANETAS[t.transitante].transito)} — mexe com ${temaDoAlvo(t.alvo)}`,
    texto: `De ${dataBR(t.inicioLocal)} a ${dataBR(t.fimLocal)}. ${ASPECTOS[t.aspecto].transito}${acertos}`,
    base: `${t.transitante} ${t.aspecto} ${t.alvo} natal`,
  };
}

/** Prioriza o que tem pico no período e os planetas lentos, que pesam mais. */
function transitosPrincipais(transitos: ActiveTransitDto[]): ActiveTransitDto[] {
  return [...transitos]
    .sort(
      (a, b) =>
        Number(b.acertosNoPeriodo.length > 0) - Number(a.acertosNoPeriodo.length > 0) ||
        ORDEM_LENTOS.indexOf(a.transitante) - ORDEM_LENTOS.indexOf(b.transitante) ||
        a.orbe - b.orbe,
    )
    .slice(0, MAX_TRANSITOS)
    .sort((a, b) => a.inicioUtc.localeCompare(b.inicioUtc));
}

function secoesDoPeriodo(view: ViewDto): ReadingSection[] {
  const secoes: ReadingSection[] = [];
  const profeccoes = [...view.profeccoes.anuais, ...(view.tipo === 'ano' ? [] : view.profeccoes.mensais)];
  if (profeccoes.length > 0) {
    secoes.push({ id: 'foco', titulo: 'O foco deste período', itens: profeccoes.map(itemProfeccao) });
  }

  const principais = transitosPrincipais(view.transitosAtivos);
  const restantes = view.transitosAtivos.length - principais.length;
  secoes.push({
    id: 'momento',
    titulo: 'O que está em movimento',
    introducao:
      principais.length === 0
        ? 'Nenhuma influência forte sobre o seu mapa neste período.'
        : restantes > 0
          ? `As ${principais.length} influências mais relevantes. Outras ${restantes} aparecem na aba Resumo.`
          : 'As influências deste período sobre o seu mapa.',
    itens: principais.map(itemTransito),
  });

  if (view.detalhes.meses?.length) {
    secoes.push({
      id: 'meses',
      titulo: 'Mês a mês',
      introducao: 'Cada mês conta a partir do seu aniversário.',
      itens: view.detalhes.meses.map((m) => ({
        titulo: `${dataBR(m.periodo.inicioLocal)} a ${dataBR(m.periodo.fimLocal)}`,
        texto: `Atenção a: ${areaDaCasa(m.profeccaoMensal.casa)}.`,
        base: `Casa ${m.profeccaoMensal.casa}, senhor ${m.profeccaoMensal.senhor}`,
      })),
    });
  }
  return secoes;
}

export function interpretar(documento: NatalDocumentDto | ViewDto): Reading {
  const secoes =
    documento.tipo === 'natal'
      ? secoesNatais(documento.mapaNatal)
      : [...secoesDoPeriodo(documento), secaoEssencia(documento.mapaNatal)];
  return { aviso: AVISO_LEITURA, secoes };
}
