import { useMemo, useState } from 'react';
import { downloadChartPdf, downloadChartSvg } from '../chart-export';
import { chartHighlights, renderChartSvg } from '../chart-svg';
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

  return options;
}

export function MapaView({ documento, fileBase }: MapaViewProps) {
  const options = useMemo(() => buildChartOptions(documento, fileBase), [documento, fileBase]);
  const [selectedId, setSelectedId] = useState(options[0]?.id ?? 'natal');
  const [pdfState, setPdfState] = useState<'idle' | 'loading' | 'error'>('idle');

  const selected = options.find((option) => option.id === selectedId) ?? options[0];
  const svg = useMemo(() => {
    if (!selected) return '';
    return renderChartSvg(selected.chart, {
      title: selected.title,
      subtitle: selected.subtitle,
      summary: chartHighlights(selected.chart),
    });
  }, [selected]);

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
        {options.length > 1 ? (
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

      <p className="chart-panel__hint">
        Roda zodiacal em SVG com signos, casas Whole Sign, planetas, graus, movimento retrógrado, ângulos e aspectos. O
        PDF é gerado em página A4 a partir do próprio SVG.
      </p>
    </div>
  );
}
