import { useMemo, useState } from 'react';
import { houseFromCusps } from '../../../src/houses.js';
import { downloadChartPdf, downloadChartSvg } from '../chart-export';
import { chartHighlights, formatDegreeMinutes, renderChartSvg } from '../chart-svg';
import { formatDateBR, formatLocalShort, formatTimeShort } from '../format';
import type { ChartDto, NatalDocumentDto, ViewDto } from '../types';

export interface MapaViewProps {
  documento: NatalDocumentDto | ViewDto;
  fileBase: string;
}

interface ChartOption {
  id: string;
  label: string;
  filenameBase: string;
  title: string;
  subtitle: string;
  chart: ChartDto;
}

function buildChartOptions(documento: NatalDocumentDto | ViewDto, fileBase: string): ChartOption[] {
  const name = documento.nascimento.nome?.trim();
  const nameSuffix = name ? ` — ${name}` : '';
  const birth = documento.nascimento;
  const options: ChartOption[] = [
    {
      id: 'natal',
      label: 'Mapa natal',
      filenameBase: fileBase === 'natal' ? 'mapa-natal' : `${fileBase}-mapa-natal`,
      title: `Mapa natal${nameSuffix}`,
      subtitle: `${formatDateBR(birth.dataLocal)} às ${formatTimeShort(birth.horaLocal)}${birth.local ? ` — ${birth.local}` : ''} · ${birth.fuso}`,
      chart: documento.mapaNatal,
    },
  ];

  if (documento.tipo === 'natal') return options;

  const { detalhes, periodo } = documento;

  if (detalhes.retornoSolar) {
    const retorno = detalhes.retornoSolar;
    const year = periodo.anoAniversario;
    options.push({
      id: 'retorno',
      label: 'Retorno solar',
      filenameBase: `${fileBase}-retorno-solar`,
      title: `${year ? `Retorno solar ${year}` : 'Retorno solar'}${nameSuffix}`,
      subtitle: `${formatLocalShort(retorno.instanteLocal)}${retorno.local.nome ? ` — ${retorno.local.nome}` : ''}`,
      chart: retorno.mapa,
    });
  }

  if (detalhes.mapaDoInstante) {
    const instante = detalhes.mapaDoInstante;
    options.push({
      id: 'instante',
      label: 'Mapa do instante',
      filenameBase: `${fileBase}-mapa-do-instante`,
      title: `Mapa do instante${nameSuffix}`,
      subtitle: `${formatLocalShort(instante.instanteLocal)}${instante.local.nome ? ` — ${instante.local.nome}` : ''}`,
      chart: instante.mapa,
    });
  }

  if (detalhes.mapaDoPeriodo) {
    const sky = detalhes.mapaDoPeriodo;
    const label = PERIOD_LABELS[documento.tipo] ?? 'Mapa do período';
    options.push({
      id: 'periodo',
      label,
      filenameBase: `${fileBase}-mapa-do-periodo`,
      title: `${label}${nameSuffix}`,
      subtitle: `Céu de ${formatLocalShort(sky.instanteLocal)}${sky.local.nome ? ` — ${sky.local.nome}` : ''}`,
      chart: sky.mapa,
    });
  }

  for (const sky of detalhes.mapasDoRecorte ?? []) {
    options.push({
      id: sky.id,
      label: sky.rotulo,
      filenameBase: `${fileBase}-mapa-${sky.id}`,
      title: `${sky.id.startsWith('sem-') ? 'Semana de' : 'Mapa de'} ${sky.rotulo.toLowerCase()}${nameSuffix}`,
      subtitle: `Céu de ${formatLocalShort(sky.instanteLocal)}${sky.local.nome ? ` — ${sky.local.nome}` : ''}`,
      chart: sky.mapa,
    });
  }

  return options;
}

/** Fora do mapa natal, a roda é dupla: natal por dentro, céu do período por fora. */
function renderWheel(documento: NatalDocumentDto | ViewDto, option: ChartOption): string {
  const outer = option.id === 'natal' ? undefined : option.chart;
  return renderChartSvg(outer ? documento.mapaNatal : option.chart, {
    title: option.title,
    subtitle: option.subtitle,
    summary: outer
      ? 'Dentro (escuro): seu mapa natal · Fora (dourado): o céu do período'
      : chartHighlights(option.chart),
    ...(outer ? { outer } : {}),
  });
}

/** Rodas dos meses, por id, para a aba Leitura. */
export function monthlyWheels(documento: NatalDocumentDto | ViewDto): Map<string, string> {
  const ids = new Set(documento.tipo === 'natal' ? [] : (documento.detalhes.mapasDoRecorte ?? []).map((m) => m.id));
  return new Map(
    buildChartOptions(documento, 'mapa')
      .filter((option) => ids.has(option.id))
      .map((option) => [option.id, renderWheel(documento, option)]),
  );
}

const PERIOD_LABELS: Record<string, string> = {
  civil: 'Mapa do ano',
  mes: 'Mapa do mês',
  semana: 'Mapa da semana',
  dia: 'Mapa do dia',
};

function natalHouse(natal: ChartDto, longitude: number, signIndex: number): number {
  return natal.cuspidesPlacidus
    ? houseFromCusps(longitude, natal.cuspidesPlacidus)
    : ((signIndex - natal.angulos.ascendente.indiceSigno + 12) % 12) + 1;
}

export function MapaView({ documento, fileBase }: MapaViewProps) {
  const options = useMemo(() => buildChartOptions(documento, fileBase), [documento, fileBase]);
  const [selectedId, setSelectedId] = useState(
    // Abre no mapa do recorte escolhido; o natal continua disponível no seletor.
    () => {
      // No ano civil, começa no mês ou semana atual (ou no primeiro); nos demais, no mapa do recorte.
      if (documento.tipo === 'civil') {
        const now = Date.now();
        const started = (documento.detalhes.mapasDoRecorte ?? []).filter((m) => Date.parse(m.instanteUtc) <= now);
        const inYear = now < Date.parse(documento.periodo.fimUtc);
        const current = inYear ? started.at(-1)?.id : undefined;
        return current ?? options[1]?.id ?? 'natal';
      }
      return ['instante', 'periodo', 'retorno'].find((id) => options.some((o) => o.id === id)) ?? 'natal';
    },
  );
  const [pdfState, setPdfState] = useState<'idle' | 'loading' | 'error'>('idle');

  const selected = options.find((option) => option.id === selectedId) ?? options[0];
  const svg = useMemo(() => (selected ? renderWheel(documento, selected) : ''), [selected, documento]);

  if (!selected) return null;

  const handleSelect = (id: string): void => {
    setSelectedId(id);
    setPdfState('idle');
  };

  const handlePdf = async (): Promise<void> => {
    setPdfState('loading');
    try {
      await downloadChartPdf(`${selected.filenameBase}.pdf`, svg);
      setPdfState('idle');
    } catch {
      setPdfState('error');
    }
  };

  return (
    <div className="chart-panel">
      <div className="chart-panel__toolbar">
        {options.length > 16 ? (
          <select
            className="chart-select"
            aria-label="Mapa exibido"
            value={selected.id}
            onChange={(event) => handleSelect(event.target.value)}
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        ) : options.length > 1 ? (
          <div className="chart-picker" role="group" aria-label="Mapa exibido">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`chart-picker__button${option.id === selected.id ? ' chart-picker__button--active' : ''}`}
                aria-pressed={option.id === selected.id}
                onClick={() => handleSelect(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="chart-panel__label">{selected.label}</p>
        )}

        <div className="chart-panel__actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => downloadChartSvg(`${selected.filenameBase}.svg`, svg)}
          >
            Baixar SVG
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={handlePdf}
            disabled={pdfState === 'loading'}
            aria-busy={pdfState === 'loading'}
          >
            {pdfState === 'loading' ? 'Gerando PDF…' : 'Baixar PDF'}
          </button>
        </div>
      </div>

      {pdfState === 'error' ? (
        <p className="field-error" role="alert">
          Não foi possível gerar o PDF. Tente baixar o SVG.
        </p>
      ) : null}

      <figure className="chart-wheel">
        <div className="chart-wheel__canvas" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption className="chart-wheel__caption">
          <span className="chart-wheel__title">{selected.title}</span>
          <span className="chart-wheel__subtitle">{selected.subtitle}</span>
        </figcaption>
      </figure>

      {selected.id !== 'natal' ? (
        <table className="positions">
          <caption>Céu do período sobre o seu mapa</caption>
          <thead>
            <tr>
              <th scope="col">Planeta</th>
              <th scope="col">Signo</th>
              <th scope="col">Grau</th>
              <th scope="col">Na sua casa</th>
            </tr>
          </thead>
          <tbody>
            {selected.chart.corpos.map((item) => (
              <tr key={item.corpo}>
                <th scope="row">
                  {item.corpo}
                  {item.retrogrado ? ' (R)' : ''}
                </th>
                <td>{item.signo}</td>
                <td>{formatDegreeMinutes(item.grauNoSigno)}</td>
                <td>{natalHouse(documento.mapaNatal, item.longitude, item.indiceSigno)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <table className="positions">
        <caption>Seu mapa natal — {documento.mapaNatal.cuspidesPlacidus ? 'casas Placidus' : 'casas Whole Sign'}</caption>
        <thead>
          <tr>
            <th scope="col">Planeta</th>
            <th scope="col">Signo</th>
            <th scope="col">Casa</th>
            <th scope="col">Grau</th>
          </tr>
        </thead>
        <tbody>
          {[
            ...documento.mapaNatal.corpos.map((item) => ({ name: item.corpo, retro: item.retrogrado, item })),
            ...[
              documento.mapaNatal.angulos.ascendente,
              documento.mapaNatal.angulos.meioDoCeu,
              documento.mapaNatal.angulos.descendente,
              documento.mapaNatal.angulos.fundoDoCeu,
            ].map((item) => ({ name: item.angulo, retro: false, item })),
          ].map(({ name, retro, item }) => (
            <tr key={name}>
              <th scope="row">
                {name}
                {retro ? ' (R)' : ''}
              </th>
              <td>{item.signo}</td>
              <td>{item.casaPlacidus ?? item.casa}</td>
              <td>{formatDegreeMinutes(item.grauNoSigno)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="chart-panel__hint">
        Roda zodiacal em SVG com signos, casas, planetas, graus, movimento retrógrado, ângulos e aspectos. O
        PDF é gerado em página A4 a partir do próprio SVG.
      </p>
    </div>
  );
}
