import { formatNumber } from '../format';
import type { ChartDto } from '../types';

export interface ChartViewProps {
  chart: ChartDto;
  title?: string;
}

export function ChartView({ chart, title }: ChartViewProps) {
  const angles = [
    chart.angulos.ascendente,
    chart.angulos.meioDoCeu,
    chart.angulos.descendente,
    chart.angulos.fundoDoCeu,
  ];

  return (
    <div className="chart-view">
      {title ? <h4 className="subsection-title">{title}</h4> : null}

      <div className="chart-block">
        <h5>Planetas</h5>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Corpo</th>
                <th scope="col">Posição</th>
                <th scope="col">Casa</th>
                <th scope="col">Movimento</th>
              </tr>
            </thead>
            <tbody>
              {chart.corpos.map((body) => (
                <tr key={body.corpo}>
                  <th scope="row">{body.corpo}</th>
                  <td>{body.posicaoFormatada}</td>
                  <td>Casa {body.casa}</td>
                  <td>
                    {body.retrogrado ? (
                      <span className="badge badge--retro">Retrógrado</span>
                    ) : (
                      <span className="badge badge--soft">Direto</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="chart-block">
        <h5>Ângulos</h5>
        <div className="angles-grid">
          {angles.map((angle) => (
            <div className="mini-card" key={angle.angulo}>
              <span className="mini-card__label">{angle.angulo}</span>
              <span className="mini-card__value">{angle.posicaoFormatada}</span>
              <span className="mini-card__meta">Casa {angle.casa}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="chart-block">
        <h5>Casas (Whole Sign)</h5>
        <div className="houses-grid">
          {chart.casas.map((house) => (
            <div className="house-item" key={house.numero}>
              <span className="house-item__number">Casa {house.numero}</span>
              <span className="house-item__sign">{house.signo}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="chart-block">
        <h5>Aspectos</h5>
        {chart.aspectos.length === 0 ? (
          <p className="muted">Nenhum aspecto dentro dos orbes configurados.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Corpo A</th>
                  <th scope="col">Aspecto</th>
                  <th scope="col">Corpo B</th>
                  <th scope="col">Orbe</th>
                  <th scope="col">Aplicação</th>
                </tr>
              </thead>
              <tbody>
                {chart.aspectos.map((aspect, index) => (
                  <tr key={`${aspect.corpoA}-${aspect.aspecto}-${aspect.corpoB}-${index}`}>
                    <td>{aspect.corpoA}</td>
                    <td>
                      <span className="badge badge--soft">{aspect.aspecto}</span>
                    </td>
                    <td>{aspect.corpoB}</td>
                    <td>{formatNumber(aspect.orbe, 2)}°</td>
                    <td>{aspect.aplicacao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
