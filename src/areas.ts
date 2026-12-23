/**
 * Amor, Dinheiro e Trabalho em um trecho (mês ou semana): textos fixos a partir de onde
 * Vênus, o Sol e Marte estão nas casas natais e dos trânsitos que tocam cada área.
 */
import type { ActiveTransitDto, ChartDto } from './dto.js';
import { houseFromCusps } from './houses.js';

/** Vênus passando por cada casa natal: o que acontece no amor. */
const AMOR: string[] = [
  'Você fica mais atraente e com vontade de se cuidar. Bom para se mostrar, conhecer gente e renovar o visual.',
  'O afeto pede segurança e gestos concretos: presente, comida boa, presença. Cuidado com ciúme de posse.',
  'A conquista passa pela conversa. Mensagens, passeios curtos e bom humor aproximam.',
  'Vontade de ficar em casa com quem se ama. Bom para falar de família, morar junto ou fazer as pazes em casa.',
  'Fase de romance e paquera, a mais leve para o coração. Saia, se divirta e demonstre o que sente.',
  'O amor aparece nos detalhes do dia a dia: ajudar, organizar, cuidar. Evite criticar demais.',
  'Relacionamento em primeiro plano. Bom momento para acordos, compromisso e para quem quer namorar.',
  'Sentimentos intensos e desejo forte. Conversas profundas unem; jogos de poder afastam.',
  'O coração quer novidade: viagem, estudo, gente de outro lugar. Ótimo para sair da rotina a dois.',
  'Você pensa no futuro da relação. Pode haver interesse no ambiente de trabalho; aja com discrição.',
  'Amizade e amor se misturam. Alguém pode surgir por amigos, grupos ou redes.',
  'Período mais reservado: saudade, lembranças e sentimentos guardados. Não decida nada no impulso.',
];

/** O Sol passando por cada casa natal: onde o dinheiro se movimenta. */
const DINHEIRO: string[] = [
  'Sua iniciativa conta: vale investir em você e na sua imagem profissional, sem gastar por impulso.',
  'Dinheiro em destaque. Ótimo para organizar contas, cobrar o que é seu e planejar o orçamento.',
  'Ganhos podem vir de conversas, vendas, contatos e pequenos serviços. Leia bem antes de assinar.',
  'Gastos com casa e família. Faça reserva e revise despesas fixas.',
  'Vontade de gastar com lazer e prazer. Defina um limite e evite apostas.',
  'Dinheiro vem do trabalho bem feito. Bom para cortar desperdícios e cuidar da rotina financeira.',
  'Parcerias pesam no bolso, para o bem ou para o mal. Combine valores por escrito.',
  'Momento para dívidas, impostos, empréstimos e valores divididos. Renegocie em vez de adiar.',
  'Bom para investir em estudo e planejar viagem. Não prometa além do que o caixa aguenta.',
  'Carreira em alta: peça reconhecimento, aumento ou uma nova responsabilidade.',
  'Retorno de projetos e da rede de contatos. Bom para planos de médio prazo.',
  'Hora de segurar gastos e fechar pendências. Evite negócios pouco claros.',
];

/** Marte passando por cada casa natal: onde vai a energia no trabalho. */
const TRABALHO: string[] = [
  'Você tem pique para tomar a frente. Bom para começar projetos, sem atropelar colegas.',
  'O esforço se volta para ganhar mais: negocie, venda e valorize o que você faz.',
  'Muitas reuniões, mensagens e correria. Seja direto, mas sem rispidez.',
  'Energia dividida com assuntos de casa. Organize a base antes de assumir mais.',
  'Criatividade em alta. Bom para propor ideias e liderar algo seu.',
  'Muito serviço e disposição para resolver. Priorize e não descuide do corpo.',
  'O trabalho depende de parceiros e clientes. Alinhe combinados para evitar disputa.',
  'Fase de pressão e viradas. Resolva o que está travado, sem jogo de poder.',
  'Bom para cursos, expansão, viagens a trabalho e novos mercados.',
  'Ambição e visibilidade. Mostre resultado e cuide do trato com a chefia.',
  'Trabalho em equipe e rede de contatos abrem portas.',
  'Melhor atuar nos bastidores: concluir pendências e preparar o próximo passo.',
];

const PESADOS = ['Saturno', 'Marte', 'Plutão'];
const LEVES = ['Vênus', 'Júpiter', 'Sol'];

function sinal(t: ActiveTransitDto): number {
  if (t.aspecto === 'trígono' || t.aspecto === 'sextil') return 1;
  if (t.aspecto === 'quadratura' || t.aspecto === 'oposição') return -1;
  return LEVES.includes(t.transitante) ? 1 : PESADOS.includes(t.transitante) ? -1 : 0;
}

export interface AreaItem {
  titulo: string;
  texto: string;
  base?: string;
}

export function itensDeAreas(params: {
  natal: ChartDto;
  ceu: ChartDto | undefined;
  /** Trânsitos ativos no trecho, com os dias fortes já limitados a ele. */
  transitos: Array<{ transito: ActiveTransitDto; fortes: string[] }>;
  casaDoAlvo: (alvo: string) => number | undefined;
  semana: boolean;
}): AreaItem[] {
  const { natal, ceu, transitos, casaDoAlvo, semana } = params;
  const trecho = semana ? 'a semana' : 'o mês';
  const casaNoCeu = (planeta: string): number | undefined => {
    const corpo = ceu?.corpos.find((c) => c.corpo === planeta);
    if (!corpo) return undefined;
    return natal.cuspidesPlacidus
      ? houseFromCusps(corpo.longitude, natal.cuspidesPlacidus)
      : ((corpo.indiceSigno - natal.angulos.ascendente.indiceSigno + 12) % 12) + 1;
  };

  const montar = (
    nome: string,
    planeta: string,
    textos: string[],
    pertence: (t: ActiveTransitDto) => boolean,
    conselhos: [string, string, string],
  ): AreaItem => {
    const relevantes = transitos.filter(({ transito }) => pertence(transito));
    // Um trânsito com dia forte no trecho pesa mais que um apenas ativo.
    const saldo = relevantes.reduce((soma, r) => soma + sinal(r.transito) * (r.fortes.length ? 3 : 1), 0);
    const [clima, conselho] =
      saldo > 0
        ? ['momento favorável', conselhos[0]]
        : saldo < 0
          ? ['pede cuidado', conselhos[1]]
          : ['sem grandes mudanças', conselhos[2]];
    const casa = casaNoCeu(planeta);
    const onde = casa ? `${textos[casa - 1]} ` : '';
    // Vários movimentos podem cair no mesmo dia: vale o saldo, para ele entrar em uma lista só.
    const saldoDoDia = new Map<string, number>();
    for (const r of relevantes) {
      for (const dia of new Set(r.fortes.map((d) => d.slice(0, 10)))) {
        saldoDoDia.set(dia, (saldoDoDia.get(dia) ?? 0) + sinal(r.transito));
      }
    }
    const dias = (bom: number) =>
      [...saldoDoDia]
        .filter(([, total]) => Math.sign(total) === bom)
        .map(([dia]) => dia)
        .sort()
        .slice(0, 4)
        .map((d) => d.split('-').reverse().join('/'));
    const bons = dias(1);
    const tensos = dias(-1);
    return {
      titulo: `${nome}: ${clima}`,
      texto:
        `${onde}${conselho}` +
        (bons.length ? ` Dias bons: ${bons.join(', ')}.` : '') +
        (tensos.length ? ` Dias de atenção: ${tensos.join(', ')}.` : ''),
      ...(casa ? { base: `${planeta} começa ${trecho} na sua casa ${casa}` } : {}),
    };
  };

  return [
    montar(
      'Amor',
      'Vênus',
      AMOR,
      (t) => t.transitante === 'Vênus' || t.alvo === 'Vênus' || t.alvo === 'Descendente' || [5, 7].includes(casaDoAlvo(t.alvo) ?? 0),
      [
        'Se você tem alguém, proponha um programa a dois e diga o que admira na pessoa. Se está só, aceite convites e tome a iniciativa de uma conversa.',
        'Se você tem alguém, escolha a hora certa para os assuntos difíceis e troque cobrança por pedido. Se está só, não se apresse para preencher um vazio.',
        'Não há grande virada à vista: pequenos gestos, mensagens e presença mantêm o laço vivo.',
      ],
    ),
    montar(
      'Dinheiro',
      'Sol',
      DINHEIRO,
      (t) => t.transitante === 'Júpiter' || t.alvo === 'Júpiter' || [2, 8].includes(casaDoAlvo(t.alvo) ?? 0),
      [
        'Há abertura para ganhar mais: negocie, envie orçamentos, cobre pendências e separe uma parte do que entrar.',
        'Adie compras grandes, revise faturas e contratos, e não empreste nem avalize.',
        'Siga o orçamento, anote os gastos e use a calma para organizar metas.',
      ],
    ),
    montar(
      'Trabalho',
      'Marte',
      TRABALHO,
      (t) => t.alvo === 'Meio do Céu' || t.alvo === 'Saturno' || [6, 10].includes(casaDoAlvo(t.alvo) ?? 0),
      [
        'Há espaço para avançar: apresente resultados, proponha uma melhoria e peça o que precisa a quem decide.',
        'Evite bater de frente. Revise prazos, registre os combinados e entregue o essencial antes de aceitar mais.',
        'Ritmo normal: feche pendências, cuide da rotina e prepare o próximo passo.',
      ],
    ),
  ];
}
