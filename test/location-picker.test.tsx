// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocationPicker } from '../web/src/components/LocationPicker';
import { geocode, reverseGeocode } from '../web/src/api';

const mocks = vi.hoisted(() => ({
  maps: [] as any[],
  markers: [] as any[],
  tileLayers: [] as any[],
}));

vi.mock('../web/src/api', () => ({
  geocode: vi.fn(),
  reverseGeocode: vi.fn(),
}));

vi.mock('leaflet', () => {
  class FakeMap {
    handlers: Record<string, (event: any) => void> = {};
    center: { lat: number; lng: number };
    zoom: number;
    options: any;
    setView = vi.fn((latlng: [number, number], zoom: number) => {
      this.center = { lat: latlng[0], lng: latlng[1] };
      this.zoom = zoom;
      return this;
    });
    getCenter = () => this.center;
    getZoom = () => this.zoom;
    on = vi.fn((event: string, handler: (payload: any) => void) => {
      this.handlers[event] = handler;
      return this;
    });
    addLayer = vi.fn();
    removeLayer = vi.fn();
    remove = vi.fn();
    invalidateSize = vi.fn();

    constructor(_container: HTMLElement, options: any) {
      this.options = options;
      this.center = { lat: options.center[0], lng: options.center[1] };
      this.zoom = options.zoom;
      mocks.maps.push(this);
    }

    __fire(event: string, payload: unknown): void {
      this.handlers[event]?.(payload);
    }
  }

  class FakeMarker {
    handlers: Record<string, () => void> = {};
    latlng: [number, number];
    options: any;
    on = vi.fn((event: string, handler: () => void) => {
      this.handlers[event] = handler;
      return this;
    });
    addTo = vi.fn(() => this);
    setLatLng = vi.fn((latlng: [number, number]) => {
      this.latlng = latlng;
      return this;
    });
    getLatLng = () => ({ lat: this.latlng[0], lng: this.latlng[1] });

    constructor(latlng: [number, number], options: any) {
      this.latlng = latlng;
      this.options = options;
      mocks.markers.push(this);
    }

    __dragTo(lat: number, lng: number): void {
      this.latlng = [lat, lng];
      this.handlers.dragend?.();
    }
  }

  return {
    default: {
      icon: vi.fn((options: unknown) => options),
      map: vi.fn((container: HTMLElement, options: unknown) => new FakeMap(container, options)),
      tileLayer: vi.fn((url: string, options: unknown) => {
        const layer = { url, options, addTo: vi.fn(() => layer) };
        mocks.tileLayers.push(layer);
        return layer;
      }),
      marker: vi.fn((latlng: [number, number], options: unknown) => new FakeMarker(latlng, options)),
    },
  };
});

const mockedGeocode = vi.mocked(geocode);
const mockedReverse = vi.mocked(reverseGeocode);

function renderPicker(overrides: Partial<Parameters<typeof LocationPicker>[0]> = {}) {
  const onChange = vi.fn();
  const onTimezoneDetected = vi.fn();
  const initialValue = overrides.value ?? { latitude: null, longitude: null };
  const rest = { ...overrides };
  delete rest.value;
  delete rest.onChange;
  delete rest.onTimezoneDetected;

  function Harness() {
    const [value, setValue] = useState(initialValue);
    return (
      <LocationPicker
        id="local"
        label="Local de nascimento"
        {...rest}
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        onTimezoneDetected={onTimezoneDetected}
      />
    );
  }

  const view = render(<Harness />);
  return { ...view, onChange, onTimezoneDetected };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.maps.length = 0;
  mocks.markers.length = 0;
  mocks.tileLayers.length = 0;
  mockedGeocode.mockResolvedValue([
    {
      id: '1',
      rotulo: 'Recife, Pernambuco, Brasil',
      nome: 'Recife',
      descricao: 'Pernambuco, Brasil',
      latitude: -8.0476,
      longitude: -34.877,
      fuso: 'America/Recife',
    },
  ]);
  mockedReverse.mockResolvedValue({
    rotulo: 'Rio de Janeiro, RJ, Brasil',
    nome: 'Rio de Janeiro',
    latitude: -22.9068,
    longitude: -43.1729,
    fuso: 'America/Sao_Paulo',
  });
});

describe('LocationPicker', () => {
  it('inicializa o mapa no Brasil com tiles do OpenStreetMap', () => {
    renderPicker();
    expect(mocks.maps).toHaveLength(1);
    expect(mocks.maps[0].center).toEqual({ lat: -14.235, lng: -51.925 });
    expect(mocks.tileLayers[0].url).toContain('tile.openstreetmap.org');
    expect(screen.getByRole('combobox', { name: 'Local de nascimento' })).toBeInTheDocument();
    expect(screen.getByText('Nenhum local selecionado.')).toBeInTheDocument();
  });

  it('busca pelo texto, seleciona um resultado e preenche coordenadas e fuso', async () => {
    const user = userEvent.setup();
    const { onChange, onTimezoneDetected } = renderPicker();

    await user.type(screen.getByRole('combobox'), 'Recife');
    const option = await screen.findByRole('option', { name: /Recife/ }, { timeout: 3000 });
    expect(mockedGeocode).toHaveBeenCalledWith('Recife', expect.anything());
    await user.click(option);

    expect(onChange).toHaveBeenLastCalledWith({
      latitude: -8.0476,
      longitude: -34.877,
      nome: 'Recife, Pernambuco, Brasil',
    });
    expect(onTimezoneDetected).toHaveBeenCalledWith('America/Recife');
    expect(mocks.markers).toHaveLength(1);
    expect(mocks.markers[0].latlng).toEqual([-8.0476, -34.877]);
    expect(screen.getByRole('combobox')).toHaveValue('Recife, Pernambuco, Brasil');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('mostra mensagem amigável quando nenhum local é encontrado', async () => {
    mockedGeocode.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPicker();

    await user.type(screen.getByRole('combobox'), 'Lugar Inexistente');
    expect(
      await screen.findByText(/Nenhum local encontrado\. Tente outro nome ou clique no mapa\./, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it('mostra erro de busca sem quebrar o mapa', async () => {
    mockedGeocode.mockRejectedValue(new Error('Serviço de busca indisponível.'));
    const user = userEvent.setup();
    renderPicker();

    await user.type(screen.getByRole('combobox'), 'Salvador');
    expect(await screen.findByText('Serviço de busca indisponível.', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(mocks.maps[0]).toBeDefined();
  });

  it('clique no mapa atualiza coordenadas e busca o nome do local', async () => {
    const { onChange, onTimezoneDetected } = renderPicker();
    act(() => {
      mocks.maps[0].__fire('click', { latlng: { lat: -22.9068, lng: -43.1729 } });
    });

    await waitFor(() => {
      expect(mockedReverse).toHaveBeenCalledWith(-22.9068, -43.1729, expect.anything());
      expect(onChange).toHaveBeenLastCalledWith({
        latitude: -22.9068,
        longitude: -43.1729,
        nome: 'Rio de Janeiro, RJ, Brasil',
      });
    });
    expect(onChange).toHaveBeenCalledWith({ latitude: -22.9068, longitude: -43.1729 });
    expect(onTimezoneDetected).toHaveBeenCalledWith('America/Sao_Paulo');
    expect(mocks.markers[0].latlng).toEqual([-22.9068, -43.1729]);
  });

  it('arrastar o marcador atualiza coordenadas e nome', async () => {
    const { onChange, onTimezoneDetected } = renderPicker({
      value: { latitude: -8.0476, longitude: -34.877, nome: 'Recife' },
    });
    expect(mocks.markers).toHaveLength(1);

    act(() => {
      mocks.markers[0].__dragTo(-8.1, -34.95);
    });

    await waitFor(() => {
      expect(mockedReverse).toHaveBeenCalledWith(-8.1, -34.95, expect.anything());
      expect(onChange).toHaveBeenLastCalledWith({
        latitude: -8.1,
        longitude: -34.95,
        nome: 'Rio de Janeiro, RJ, Brasil',
      });
    });
    expect(onTimezoneDetected).toHaveBeenCalledWith('America/Sao_Paulo');
  });

  it('limpa o local selecionado', async () => {
    const user = userEvent.setup();
    const { onChange } = renderPicker({
      value: { latitude: -8.0476, longitude: -34.877, nome: 'Recife' },
    });

    await user.click(screen.getByRole('button', { name: 'Limpar local' }));
    expect(onChange).toHaveBeenCalledWith({ latitude: null, longitude: null, nome: undefined });
    expect(mocks.maps[0].removeLayer).toHaveBeenCalled();
  });
});
