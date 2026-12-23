import type { ReactNode } from 'react';
import {
  formatCoord,
  formatDateBR,
  formatLocalShort,
  formatNumber,
  formatOffset,
  formatTimeShort,
  periodTypeLabel,
} from '../format';
import type {
  BirthDto,
  InstantChartDto,
  MonthDetailsDto,
  NatalDocumentDto,
  PeriodDto,
  ProfectionDto,
  SolarReturnDetailDto,
  ViewDto,
} from '../types';
import { ChartView } from './ChartView';
import { EventsList } from './EventsList';
import { ProfectionsView } from './ProfectionsView';
import { TransitsList } from './TransitsList';

export interface SummaryViewProps {
  documento: NatalDocumentDto | ViewDto;
}

function SummaryItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="summary-item">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function BirthSummary({ birth }: { birth: BirthDto }) {
  return (
    <dl className="summary-grid">
      {birth.nome ? <SummaryItem label="Nome">{birth.nome}</SummaryItem> : null}
      <SummaryItem label="Nascimento">
        {formatDateBR(birth.dataLocal)} às {formatTimeShort(birth.horaLocal)}
      </SummaryItem>
      <SummaryItem label="Fuso">
        {birth.fuso} ({formatOffset(birth.utcOffsetMinutos)})
      </SummaryItem>
      <SummaryItem label="Instante UTC">{birth.instanteUtc.replace('T', ' ').replace('.000Z', ' UTC')}</SummaryItem>
      <SummaryItem label="Local">
        {birth.local ? `${birth.local} — ` : ''}
        {formatCoord(birth.latitude)}°, {formatCoord(birth.longitude)}°
      </SummaryItem>
    </dl>
  );
}

function PeriodSummary({ period, birth, fusoLeitura }: { period: PeriodDto; birth: BirthDto; fusoLeitura: string }) {
  return (
    <dl className="summary-grid">
      <SummaryItem label="Recorte">{periodTypeLabel(period.tipo)}</SummaryItem>
      <SummaryItem label="Início">{formatLocalShort(period.inicioLocal)}</SummaryItem>
      <SummaryItem label="Fim">{formatLocalShort(period.fimLocal)}</SummaryItem>
      <SummaryItem label="Duração">{formatNumber(period.duracaoDias, 2)} dias</SummaryItem>
      <SummaryItem label="Fuso de leitura">{fusoLeitura}</SummaryItem>
      <SummaryItem label="Nascimento">
        {formatDateBR(birth.dataLocal)} às {formatTimeShort(birth.horaLocal)}
        {birth.local ? ` — ${birth.local}` : ''}
      </SummaryItem>
    </dl>
  );
}

function LocalLine({ local }: { local: { latitude: number; longitude: number; nome?: string } }) {
  return (
    <p className="muted">
      {local.nome ? `${local.nome} — ` : ''}
      {formatCoord(local.latitude)}°, {formatCoord(local.longitude)}°
    </p>
  );
}

function SolarReturnSection({ retorno }: { retorno: SolarReturnDetailDto }) {
  return (
    <section className="result-section" aria-labelledby="solar-return-title">
      <div className="result-section__head">
        <h3 id="solar-return-title">Retorno solar</h3>
        <span className="badge badge--soft">{formatLocalShort(retorno.instanteLocal)}</span>
      </div>
      <LocalLine local={retorno.local} />
      <ChartView chart={retorno.mapa} />
    </section>
  );
}

function InstantChartSection({ mapa }: { mapa: InstantChartDto }) {
  const profeccoes: { anuais: ProfectionDto[]; mensais: ProfectionDto[] } = {
    anuais: mapa.profeccaoAnual ? [mapa.profeccaoAnual] : [],
    mensais: mapa.profeccaoMensal ? [mapa.profeccaoMensal] : [],
  };
  return (
    <section className="result-section" aria-labelledby="instant-chart-title">
      <div className="result-section__head">
        <h3 id="instant-chart-title">Mapa do instante</h3>
        <span className="badge badge--soft">{formatLocalShort(mapa.instanteLocal)}</span>
      </div>
      <LocalLine local={mapa.local} />
      <ProfectionsView profeccoes={profeccoes} compact />
      <ChartView chart={mapa.mapa} />
    </section>
  );
}

function MonthAccordion({ month }: { month: MonthDetailsDto }) {
  return (
    <details className="month-card">
      <summary>
        <span className="month-card__title">{month.periodo.rotulo}</span>
        <span className="month-card__dates">
          {formatLocalShort(month.periodo.inicioLocal)} a {formatLocalShort(month.periodo.fimLocal)}
        </span>
      </summary>
      <div className="month-card__body">
        <h4 className="subsection-title">Profecções</h4>
        <ProfectionsView
          profeccoes={{
            anuais: [month.profeccaoAnual],
            mensais: [month.profeccaoMensal],
          }}
          compact
        />

        <h4 className="subsection-title">Eventos exatos ({month.eventos.length})</h4>
        <EventsList eventos={month.eventos} compact />

        <h4 className="subsection-title">Trânsitos ativos ({month.transitosAtivos.length})</h4>
        <TransitsList transitos={month.transitosAtivos} compact />
      </div>
    </details>
  );
}

function EventsAndTransits({ eventos, transitos }: { eventos: ViewDto['eventos']; transitos: ViewDto['transitosAtivos'] }) {
  return (
    <>
      <section className="result-section" aria-labelledby="events-title">
        <div className="result-section__head">
          <h3 id="events-title">Eventos exatos</h3>
          <span className="badge badge--soft">{eventos.length}</span>
        </div>
        <EventsList eventos={eventos} />
      </section>

      <section className="result-section" aria-labelledby="transits-title">
        <div className="result-section__head">
          <h3 id="transits-title">Trânsitos ativos</h3>
          <span className="badge badge--soft">{transitos.length}</span>
        </div>
        <details className="disclosure" open={transitos.length <= 12}>
          <summary>{transitos.length <= 12 ? 'Lista de trânsitos ativos' : `Ver ${transitos.length} trânsitos ativos`}</summary>
          <TransitsList transitos={transitos} />
        </details>
      </section>
    </>
  );
}

function NatalSummary({ documento }: { documento: NatalDocumentDto }) {
  return (
    <div className="summary">
      <section className="result-section" aria-labelledby="birth-title">
        <div className="result-section__head">
          <h3 id="birth-title">Dados de nascimento</h3>
        </div>
        <BirthSummary birth={documento.nascimento} />
      </section>

      <section className="result-section" aria-labelledby="natal-chart-title">
        <div className="result-section__head">
          <h3 id="natal-chart-title">Mapa natal</h3>
        </div>
        <ChartView chart={documento.mapaNatal} />
      </section>
    </div>
  );
}

function ViewSummary({ documento }: { documento: ViewDto }) {
  const { detalhes } = documento;
  return (
    <div className="summary">
      <section className="result-section" aria-labelledby="period-title">
        <div className="result-section__head">
          <h3 id="period-title">Período</h3>
        </div>
        <PeriodSummary period={documento.periodo} birth={documento.nascimento} fusoLeitura={documento.fusoLeitura} />
      </section>

      <section className="result-section" aria-labelledby="profections-title">
        <div className="result-section__head">
          <h3 id="profections-title">Profecções</h3>
        </div>
        <ProfectionsView profeccoes={documento.profeccoes} />
      </section>

      {detalhes.retornoSolar ? <SolarReturnSection retorno={detalhes.retornoSolar} /> : null}

      {detalhes.meses && detalhes.meses.length > 0 ? (
        <section className="result-section" aria-labelledby="months-title">
          <div className="result-section__head">
            <h3 id="months-title">Meses solares</h3>
            <span className="badge badge--soft">{detalhes.meses.length}</span>
          </div>
          <div className="months-list">
            {detalhes.meses.map((month) => (
              <MonthAccordion key={month.numeroMes} month={month} />
            ))}
          </div>
        </section>
      ) : null}

      {detalhes.mapaDoInstante ? <InstantChartSection mapa={detalhes.mapaDoInstante} /> : null}

      <EventsAndTransits eventos={documento.eventos} transitos={documento.transitosAtivos} />

      <section className="result-section" aria-labelledby="natal-chart-title">
        <div className="result-section__head">
          <h3 id="natal-chart-title">Mapa natal</h3>
        </div>
        <ChartView chart={documento.mapaNatal} />
      </section>
    </div>
  );
}

export function SummaryView({ documento }: SummaryViewProps) {
  if (documento.tipo === 'natal') {
    return <NatalSummary documento={documento} />;
  }
  return <ViewSummary documento={documento} />;
}
