// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chartSvgDocument, downloadChartSvg } from '../web/src/chart-export';

beforeEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(URL, 'createObjectURL', {
    value: vi.fn(() => 'blob:svg'),
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: vi.fn(),
    configurable: true,
    writable: true,
  });
});

describe('exportação do mapa em SVG', () => {
  it('prepara um documento SVG autônomo com declaração XML', () => {
    const doc = chartSvgDocument('<svg xmlns="http://www.w3.org/2000/svg"><title>Mapa</title></svg>');
    expect(doc.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg')).toBe(true);
  });

  it('baixa o SVG com o nome de arquivo e tipo corretos', async () => {
    const blobs: Blob[] = [];
    vi.mocked(URL.createObjectURL).mockImplementation((value: Blob | MediaSource) => {
      blobs.push(value as Blob);
      return 'blob:svg';
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    let downloaded = '';
    let downloadName = '';
    const originalCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tagName: string) => {
      const element = originalCreate(tagName);
      if (tagName.toLowerCase() === 'a') {
        const anchor = element as HTMLAnchorElement;
        anchor.click = () => {
          downloaded = anchor.href;
          downloadName = anchor.download;
        };
      }
      return element;
    }) as typeof document.createElement);

    downloadChartSvg('ano-mapa-natal.svg', '<svg xmlns="http://www.w3.org/2000/svg"><title>Mapa</title></svg>');

    expect(downloadName).toBe('ano-mapa-natal.svg');
    expect(downloaded).toBe('blob:svg');
    expect(blobs).toHaveLength(1);
    expect(blobs[0].type).toContain('image/svg+xml');
    const text = await blobs[0].text();
    expect(text).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(text).toContain('<title>Mapa</title>');
    click.mockRestore();
  });
});
