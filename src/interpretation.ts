/**
 * Leitura em linguagem simples, para quem não conhece astrologia.
 * Funções puras sobre os DTOs já calculados: sem IA, sem rede, sem recálculo.
 */
import type {
  ChartDto,
  ActiveTransitDto,
  NatalDocumentDto,
  ProfectionDto,
  ViewDto,
} from './dto.js';
import { temasNatais } from './temas.js';
import { itensDeAreas } from './areas.js';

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

export const SIGNOS: Record<string, { jeito: string; sol: string; lua: string; asc: string }> = {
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
export const PLANETAS: Record<string, { tema: string; transito: string }> = {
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

export const CASAS: string[] = [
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

export const ASPECTOS: Record<string, { rotulo: string; natal: string; transito: string }> = {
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

function casaNatal(mapa: ChartDto, nome: string): number | undefined {
  const ponto = mapa.corpos.find((c) => c.corpo === nome) ?? Object.values(mapa.angulos).find((a) => a.angulo === nome);
  return ponto ? (ponto.casaPlacidus ?? ponto.casa) : undefined;
}

function itemProfeccao(p: ProfectionDto, mapa: ChartDto): ReadingItem {
  const periodo = `${dataBR(p.inicioSolarLocal)} a ${dataBR(p.fimSolarLocal)}`;
  const casa = casaNatal(mapa, p.senhor);
  const onde = casa
    ? ` No seu mapa natal, ${p.senhor} está na casa ${casa}: é por ${areaDaCasa(casa)} que os assuntos deste período tendem a se resolver.`
    : '';
  return {
    titulo: p.tipo === 'anual' ? `Tema do seu ano (${periodo})` : `Tema do mês (${periodo})`,
    texto: `O foco recai sobre: ${areaDaCasa(p.casa)}. Quem conduz esse período é ${p.senhor}, ligado a ${PLANETAS[p.senhor].tema}.${onde}`,
    base: `Profecção ${p.tipo}: casa ${p.casa}, ${p.signo}, senhor ${p.senhor}`,
  };
}

/** O que cada planeta em trânsito traz: como ajuda, como aperta e o que fazer em cada caso. */
const TRANSITOS: Record<string, { fluxo: string; tensao: string; aproveite: string; cuide: string }> = {
  Sol: {
    fluxo: 'São dias de luz e disposição sobre esse ponto.',
    tensao: 'São dias em que o orgulho e a pressa de ser visto atrapalham.',
    aproveite: 'apareça, apresente o que fez e diga com clareza o que quer.',
    cuide: 'ouça antes de reagir e não transforme discordância em disputa.',
  },
  Mercúrio: {
    fluxo: 'Conversas, notícias e documentos destravam o assunto.',
    tensao: 'Podem surgir mal-entendidos, atrasos e revisões.',
    aproveite: 'marque conversas, envie propostas e coloque o combinado por escrito.',
    cuide: 'releia antes de enviar, confirme horários e não assine com pressa.',
  },
  Vênus: {
    fluxo: 'O clima fica gentil e favorece aproximações e acordos.',
    tensao: 'Aumenta a vontade de agradar demais ou compensar com gastos.',
    aproveite: 'convide, agradeça, negocie e cultive quem importa.',
    cuide: 'diga não quando precisar e espere um dia antes de comprar.',
  },
  Marte: {
    fluxo: 'Chega energia para agir e resolver o que estava parado.',
    tensao: 'A impaciência sobe, com risco de atrito e decisões apressadas.',
    aproveite: 'comece a tarefa adiada e use o embalo para concluir.',
    cuide: 'gaste a energia em exercício ou trabalho concreto antes de discutir.',
  },
  Júpiter: {
    fluxo: 'Fase de expansão, com convites, apoio e confiança.',
    tensao: 'O risco é exagerar e prometer mais do que consegue cumprir.',
    aproveite: 'escolha a melhor oportunidade e invista nela de verdade.',
    cuide: 'faça as contas, reduza a lista e não conte com o que ainda não chegou.',
  },
  Saturno: {
    fluxo: 'O esforço antigo se consolida e começa a ser reconhecido.',
    tensao: 'Vêm cobranças, atrasos e a sensação de peso: a estrutura está sendo testada.',
    aproveite: 'assuma compromissos de longo prazo e organize o que vai durar.',
    cuide: 'corte o supérfluo, cumpra o essencial e peça ajuda em vez de carregar tudo.',
  },
  Urano: {
    fluxo: 'Novidades libertadoras chegam com pouca resistência.',
    tensao: 'Imprevistos quebram a acomodação e pedem adaptação rápida.',
    aproveite: 'experimente um jeito novo de fazer e aceite convites fora do padrão.',
    cuide: 'tenha um plano B e teste a mudança em pequena escala antes de virar a mesa.',
  },
  Netuno: {
    fluxo: 'A inspiração, a fé e a sensibilidade ficam ampliadas.',
    tensao: 'Há névoa: desânimo, idealização ou informação incompleta.',
    aproveite: 'dê espaço à criação, ao descanso e à sua intuição.',
    cuide: 'peça as coisas por escrito, adie decisões confusas e proteja o sono.',
  },
  Plutão: {
    fluxo: 'Uma transformação profunda corre a seu favor.',
    tensao: 'Uma crise obriga a soltar o controle e reconstruir.',
    aproveite: 'encerre o que já acabou e recomece com mais verdade.',
    cuide: 'não force resultados nem pessoas; procure apoio se pesar demais.',
  },
};

/** O que muda conforme o ponto do mapa que recebe o trânsito: [nome curto, a favor, sob pressão]. */
const ALVOS: Record<string, [string, string, string]> = {
  Sol: ['sua confiança', 'Sua vontade ganha direção e as pessoas notam.', 'Sua autoestima e suas escolhas são colocadas à prova.'],
  Lua: ['suas emoções', 'Você se sente mais à vontade em casa e com quem ama.', 'O humor oscila e a casa ou a família pedem atenção.'],
  Mercúrio: ['suas ideias', 'O raciocínio flui e é mais fácil ser entendido.', 'A cabeça acelera e as palavras podem sair atravessadas.'],
  Vênus: ['seus afetos e seu dinheiro', 'Relações e finanças encontram um caminho mais suave.', 'Relações e gastos pedem limites claros.'],
  Marte: ['sua ação', 'Coragem e iniciativa rendem resultado.', 'Frustração pode virar briga ou desgaste físico.'],
  Júpiter: ['seu crescimento', 'Portas se abrem para aprender, ganhar e avançar.', 'Planos grandes precisam caber na realidade.'],
  Saturno: ['suas responsabilidades', 'Você dá conta do compromisso com mais firmeza.', 'Obrigações pesam e um limite precisa ser revisto.'],
  Urano: ['sua liberdade', 'Uma mudança desejada encontra espaço.', 'A inquietação pede saída, mas sem rompimento impensado.'],
  Netuno: ['sua intuição', 'Sonhos e projetos sensíveis ganham forma.', 'Ilusões podem se desfazer; olhe os fatos.'],
  Plutão: ['sua força interior', 'Você recupera poder sobre algo que parecia travado.', 'Disputas de controle vêm à tona.'],
  Ascendente: ['sua imagem', 'Sua presença abre caminhos.', 'O corpo e a forma como você é visto pedem cuidado.'],
  'Meio do Céu': ['sua carreira', 'O trabalho ganha visibilidade.', 'A posição profissional é testada.'],
  Descendente: ['suas parcerias', 'Acordos e relações avançam.', 'Uma parceria pede conversa franca.'],
  'Fundo do Céu': ['sua casa e família', 'A vida doméstica se ajeita.', 'Assuntos de família exigem presença.'],
};

function itemTransito(
  t: ActiveTransitDto,
  mapa: ChartDto,
  quando = `Dura de ${dataBR(t.janelaCompletaInicioLocal)} a ${dataBR(t.janelaCompletaFimLocal)}.`,
  fortes = t.acertosNoPeriodo,
): ReadingItem {
  const dias = fortes.length ? ` Dias mais fortes: ${[...new Set(fortes.map(dataBR))].join(', ')}.` : '';
  const planeta = TRANSITOS[t.transitante];
  const [nome, aFavor, sobPressao] = ALVOS[t.alvo] ?? [temaDoAlvo(t.alvo), '', ''];
  const tenso = t.aspecto === 'quadratura' || t.aspecto === 'oposição';
  const conjuncao = t.aspecto === 'conjunção';
  const titulo = conjuncao
    ? `${t.transitante} abre um novo ciclo para ${nome}`
    : tenso
      ? `${t.transitante} desafia ${nome}`
      : `${t.transitante} favorece ${nome}`;
  const clima = conjuncao
    ? `${planeta.fluxo} ${sobPressao}`
    : tenso
      ? `${planeta.tensao} ${sobPressao}`
      : `${planeta.fluxo} ${aFavor}`;
  const casa = casaNatal(mapa, t.alvo);
  const onde = casa ? ` Na prática, observe ${areaDaCasa(casa)} (sua casa ${casa}).` : '';
  const conselho = tenso ? `Cuidado: ${planeta.cuide}` : `Aproveite: ${planeta.aproveite}`;
  return {
    titulo,
    texto: `${quando} ${clima}${onde} ${conselho}${dias}`,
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
    secoes.push({ id: 'foco', titulo: 'O foco deste período', itens: profeccoes.map((p) => itemProfeccao(p, view.mapaNatal)) });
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
    itens: principais.map((t) => itemTransito(t, view.mapaNatal)),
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

const NOMES_DOS_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const MAX_TRANSITOS_DO_MES = 5;

/** A profecção que cobre a maior parte do intervalo. */
function predominante(lista: ProfectionDto[], inicio: number, fim: number): ProfectionDto | undefined {
  const cobre = (p: ProfectionDto) => Math.min(Date.parse(p.fimLocal), fim) - Math.max(Date.parse(p.inicioLocal), inicio);
  return [...lista].sort((a, b) => cobre(b) - cobre(a)).find((p) => cobre(p) > 0);
}

interface Trecho {
  id: string;
  titulo: string;
  primeiro: string;
  ultimo: string;
}

/** Os meses do calendário, ou as semanas quando a visão foi gerada semana a semana. */
function trechosDoAnoCivil(view: ViewDto): Trecho[] {
  const ano = Number(view.periodo.inicioLocal.slice(0, 4));
  const semanas = (view.detalhes.mapasDoRecorte ?? []).filter((m) => m.id.startsWith('sem-'));
  if (semanas.length > 0) {
    return semanas.map((semana, i) => {
      const proxima = semanas[i + 1]?.instanteLocal.slice(0, 10);
      const ultimo = proxima
        ? new Date(Date.parse(`${proxima}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
        : `${ano}-12-31`;
      return { id: semana.id, titulo: semana.rotulo, primeiro: semana.instanteLocal.slice(0, 10), ultimo };
    });
  }
  return NOMES_DOS_MESES.flatMap((nome, indice) => {
    const mm = String(indice + 1).padStart(2, '0');
    const chave = `${ano}-${mm}`;
    if (chave < view.periodo.inicioLocal.slice(0, 7)) return [];
    const ultimoDia = new Date(Date.UTC(ano, indice + 1, 0)).getUTCDate();
    return [{ id: `mes-${mm}`, titulo: `${nome} de ${ano}`, primeiro: `${chave}-01`, ultimo: `${chave}-${ultimoDia}` }];
  });
}

/** Ano civil: uma seção por mês ou semana, só com datas dentro do próprio trecho. */
function secoesDoAnoCivil(view: ViewDto): ReadingSection[] {
  const fuso = view.periodo.inicioLocal.slice(-6);
  const jaExplicados = new Set<ActiveTransitDto>();
  const secoes: ReadingSection[] = [];
  let focoAnterior = '';

  for (const { id, titulo, primeiro, ultimo } of trechosDoAnoCivil(view)) {
    const semanal = id.startsWith('sem-');
    const inicio = Date.parse(`${primeiro}T00:00:00${fuso}`);
    const fim = Date.parse(`${ultimo}T23:59:59${fuso}`);

    const itens: ReadingItem[] = [];
    const doMes = predominante(view.profeccoes.mensais, inicio, fim);
    const doAno = predominante(view.profeccoes.anuais, inicio, fim);
    const foco = `${doMes?.casa} ${doAno?.casa}`;
    // Nas semanas, o foco só aparece quando muda.
    if (doMes && (!semanal || foco !== focoAnterior)) {
      focoAnterior = foco;
      const casa = casaNatal(view.mapaNatal, doMes.senhor);
      itens.push({
        titulo: semanal ? 'Foco destas semanas' : 'Foco do mês',
        texto:
          `Atenção a: ${areaDaCasa(doMes.casa)}. Quem conduz é ${doMes.senhor}, ligado a ${PLANETAS[doMes.senhor].tema}.` +
          (casa ? ` Os assuntos tendem a se resolver por ${areaDaCasa(casa)}.` : '') +
          (doAno ? ` Pano de fundo do ano: ${areaDaCasa(doAno.casa)}.` : ''),
        base: `Casa ${doMes.casa}, senhor ${doMes.senhor}`,
      });
    }

    const fortesNoMes = (t: ActiveTransitDto) => t.acertosNoPeriodo.filter((d) => d.slice(0, 10) >= primeiro && d.slice(0, 10) <= ultimo);
    const escolhidos = view.transitosAtivos
      .filter((t) => t.inicioLocal.slice(0, 10) <= ultimo && t.fimLocal.slice(0, 10) >= primeiro)
      .sort(
        (a, b) =>
          Number(fortesNoMes(b).length > 0) - Number(fortesNoMes(a).length > 0) ||
          ORDEM_LENTOS.indexOf(a.transitante) - ORDEM_LENTOS.indexOf(b.transitante) ||
          a.orbe - b.orbe,
      )
      .slice(0, MAX_TRANSITOS_DO_MES)
      .sort((a, b) => a.inicioLocal.localeCompare(b.inicioLocal));

    itens.push(
      ...itensDeAreas({
        natal: view.mapaNatal,
        ceu: view.detalhes.mapasDoRecorte?.find((m) => m.id === id)?.mapa,
        transitos: view.transitosAtivos
          .filter((t) => t.inicioLocal.slice(0, 10) <= ultimo && t.fimLocal.slice(0, 10) >= primeiro)
          .map((t) => ({ transito: t, fortes: fortesNoMes(t) })),
        casaDoAlvo: (alvo) => casaNatal(view.mapaNatal, alvo),
        semana: semanal,
      }),
    );

    const areas = itens.filter((item) => /^(Amor|Dinheiro|Trabalho): /.test(item.titulo));
    const nomes = (clima: string) =>
      areas.filter((item) => item.titulo.endsWith(clima)).map((item) => item.titulo.split(':')[0]!.toLowerCase());
    const lista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0]);
    const bons = nomes('momento favorável');
    const atencao = nomes('pede cuidado');
    const frases = [
      bons.length ? `O vento está a favor em ${lista(bons)}.` : '',
      atencao.length ? `Vá com calma em ${lista(atencao)}.` : '',
    ].filter(Boolean);
    itens.unshift({
      titulo: semanal ? 'Resumo da semana' : 'Resumo do mês',
      texto: frases.join(' ') || 'Período estável, bom para manter o que já está andando.',
    });

    for (const t of escolhidos) {
      const de = t.inicioLocal.slice(0, 10) > primeiro ? t.inicioLocal : primeiro;
      const ate = t.fimLocal.slice(0, 10) < ultimo ? t.fimLocal : ultimo;
      const quando =
        de === primeiro && ate === ultimo ? semanal ? 'Vale a semana inteira.' : 'Vale o mês inteiro.' : `De ${dataBR(de)} a ${dataBR(ate)}.`;
      const fortes = fortesNoMes(t);
      const item = itemTransito(t, view.mapaNatal, quando, fortes);
      // Trânsito longo: explica uma vez e depois só lembra que continua.
      if (jaExplicados.has(t)) {
        item.texto =
          `Continua. ${quando}` + (fortes.length ? ` Momentos mais fortes: ${[...new Set(fortes.map(dataBR))].join(', ')}.` : '');
      }
      jaExplicados.add(t);
      itens.push(item);
    }

    secoes.push({ id, titulo, itens });
  }
  return secoes;
}

export function interpretar(documento: NatalDocumentDto | ViewDto): Reading {
  const secoes =
    documento.tipo === 'natal'
      ? temasNatais(documento.mapaNatal)
      : documento.tipo === 'civil'
        ? secoesDoAnoCivil(documento)
        : [...secoesDoPeriodo(documento), ...temasNatais(documento.mapaNatal)];
  return { aviso: AVISO_LEITURA, secoes };
}
