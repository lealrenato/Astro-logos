import { downloadText } from './browser';
import { CHART_SVG_HEIGHT, CHART_SVG_WIDTH } from './chart-svg';

const SVG_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n';
const PDF_RASTER_SCALE = 2;

export function chartSvgDocument(svg: string): string {
  return `${SVG_DECLARATION}${svg}`;
}

export function downloadChartSvg(filename: string, svg: string): void {
  downloadText(filename, chartSvgDocument(svg), 'image/svg+xml');
}

export async function rasterizeSvgToJpeg(svg: string, scale = PDF_RASTER_SCALE): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('A exportação em PDF precisa ser feita no navegador.');
  }
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // segue com as fontes disponíveis
    }
  }

  const blob = new Blob([chartSvgDocument(svg)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.width = CHART_SVG_WIDTH;
    image.height = CHART_SVG_HEIGHT;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Não foi possível renderizar o mapa para PDF.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = CHART_SVG_WIDTH * scale;
    canvas.height = CHART_SVG_HEIGHT * scale;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas indisponível para gerar o PDF.');
    context.fillStyle = '#fffdf8';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.95);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadChartPdf(filename: string, svg: string): Promise<void> {
  const jpegDataUrl = await rasterizeSvgToJpeg(svg);
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  pdf.setProperties({
    title: filename.replace(/\.pdf$/i, ''),
    creator: 'Astrologos',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const maxWidth = pageWidth - margin * 2;
  const maxHeight = pageHeight - margin * 2;
  const aspect = CHART_SVG_WIDTH / CHART_SVG_HEIGHT;
  let width = maxWidth;
  let height = width / aspect;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspect;
  }
  const x = (pageWidth - width) / 2;
  const y = (pageHeight - height) / 2;

  pdf.addImage(jpegDataUrl, 'JPEG', x, y, width, height);
  pdf.save(filename);
}
