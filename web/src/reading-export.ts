/** PDF da leitura: texto selecionável, com a roda de cada mês ou semana quando houver. */
import type { Reading } from '../../src/interpretation.js';
import { rasterizeSvgToJpeg } from './chart-export';
import { CHART_SVG_HEIGHT, CHART_SVG_WIDTH } from './chart-svg';

const MARGIN = 16;
const WHEEL_WIDTH = 120;

/** As fontes padrão do PDF só cobrem o alfabeto latino. */
function latin(text: string): string {
  return text.replace(/[—–]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export async function downloadReadingPdf(params: {
  filename: string;
  title: string;
  reading: Reading;
  wheels: Map<string, string>;
}): Promise<void> {
  const { filename, title, reading, wheels } = params;
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  pdf.setProperties({ title, creator: 'Astrologos' });
  const width = pdf.internal.pageSize.getWidth() - MARGIN * 2;
  const bottom = pdf.internal.pageSize.getHeight() - MARGIN;
  let y = MARGIN;

  const room = (height: number) => {
    if (y + height > bottom) {
      pdf.addPage();
      y = MARGIN;
    }
  };
  const write = (text: string, size: number, style: 'normal' | 'bold' | 'italic', gap: number) => {
    pdf.setFont('helvetica', style);
    pdf.setFontSize(size);
    const lineHeight = size * 0.47;
    for (const line of pdf.splitTextToSize(latin(text), width) as string[]) {
      room(lineHeight);
      pdf.text(line, MARGIN, y + lineHeight * 0.8);
      y += lineHeight;
    }
    y += gap;
  };

  write(title, 18, 'bold', 3);
  write(reading.aviso, 9, 'italic', 6);

  for (const [index, section] of reading.secoes.entries()) {
    const wheel = wheels.get(section.id);
    // Cada mês ou semana começa em página nova, com a sua roda.
    if (wheel && index > 0) {
      pdf.addPage();
      y = MARGIN;
    }
    room(24);
    write(section.titulo, 14, 'bold', 3);
    if (section.introducao) write(section.introducao, 10, 'italic', 3);
    if (wheel) {
      const height = (WHEEL_WIDTH * CHART_SVG_HEIGHT) / CHART_SVG_WIDTH;
      room(height);
      const image = await rasterizeSvgToJpeg(wheel, 1);
      pdf.addImage(image, 'JPEG', MARGIN + (width - WHEEL_WIDTH) / 2, y, WHEEL_WIDTH, height);
      y += height + 4;
    }
    for (const item of section.itens) {
      room(16);
      write(item.titulo, 11, 'bold', 1);
      write(item.texto, 10, 'normal', item.base ? 0.5 : 4);
      if (item.base) write(item.base, 8, 'italic', 4);
    }
  }

  pdf.save(filename);
}
