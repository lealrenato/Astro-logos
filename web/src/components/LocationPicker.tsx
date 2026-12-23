import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { geocode, reverseGeocode } from '../api';
import { formatCoord } from '../format';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import type { GeocodeResult, LocationValue } from '../types';

const DEFAULT_CENTER: [number, number] = [-14.235, -51.925];

const pinIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export interface LocationPickerProps {
  id: string;
  label: string;
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  onTimezoneDetected?: (timezone: string) => void;
  error?: string;
  helpText?: string;
  compact?: boolean;
}

export function LocationPicker({
  id,
  label,
  value,
  onChange,
  onTimezoneDetected,
  error,
  helpText,
  compact = false,
}: LocationPickerProps) {
  const [query, setQuery] = useState(value.nome ?? '');
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const callbacksRef = useRef({ onChange, onTimezoneDetected });
  const pickRef = useRef<(lat: number, lng: number) => void>(() => {});

  const debouncedQuery = useDebouncedValue(query.trim(), 400);

  useEffect(() => {
    callbacksRef.current = { onChange, onTimezoneDetected };
  });

  const handlePick = (rawLat: number, rawLng: number): void => {
    const latitude = Math.round(rawLat * 1e6) / 1e6;
    const longitude = Math.round(rawLng * 1e6) / 1e6;
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    setMapError(null);
    setSearchOpen(false);
    setResults([]);
    setSearchError(null);
    setQuery('');
    callbacksRef.current.onChange({ latitude, longitude });
    reverseGeocode(latitude, longitude, controller.signal)
      .then((local) => {
        const nome = local.rotulo || local.nome || `${formatCoord(latitude)}, ${formatCoord(longitude)}`;
        callbacksRef.current.onChange({ latitude, longitude, nome });
        if (local.fuso) callbacksRef.current.onTimezoneDetected?.(local.fuso);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setMapError('Local marcado no mapa. Não foi possível obter o nome do lugar, mas as coordenadas foram salvas.');
      });
  };
  pickRef.current = handlePick;

  useEffect(() => {
    if (value.nome !== undefined) {
      setQuery(value.nome);
    }
  }, [value.nome]);

  useEffect(() => {
    if (value.latitude === null || value.longitude === null) {
      setQuery('');
    }
  }, [value.latitude, value.longitude]);

  // Inicializa o mapa uma única vez.
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;
    const hasInitial = value.latitude !== null && value.longitude !== null;
    const initial: [number, number] = hasInitial
      ? [value.latitude as number, value.longitude as number]
      : DEFAULT_CENTER;
    const map = L.map(container, {
      center: initial,
      zoom: hasInitial ? 12 : 4,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    map.on('click', (event: L.LeafletMouseEvent) => {
      pickRef.current(event.latlng.lat, event.latlng.lng);
    });
    mapRef.current = map;
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 50);
    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mantém o marcador sincronizado com o valor controlado.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (value.latitude === null || value.longitude === null) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }
    const latlng: [number, number] = [value.latitude, value.longitude];
    if (!markerRef.current) {
      const marker = L.marker(latlng, {
        icon: pinIcon,
        draggable: true,
        alt: 'Local selecionado',
      });
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        pickRef.current(pos.lat, pos.lng);
      });
      marker.addTo(map);
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(latlng);
    }
    const center = map.getCenter();
    const moved = Math.abs(center.lat - latlng[0]) > 0.02 || Math.abs(center.lng - latlng[1]) > 0.02;
    if (moved || map.getZoom() < 10) {
      map.setView(latlng, Math.max(map.getZoom(), 12));
    }
  }, [value.latitude, value.longitude]);

  // Busca de endereços com debounce.
  useEffect(() => {
    if (!searchOpen) return;
    if (debouncedQuery.length < 3) {
      setResults([]);
      setSearchLoading(false);
      setSearchError(null);
      return;
    }
    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError(null);
    geocode(debouncedQuery, controller.signal)
      .then((found) => {
        if (controller.signal.aborted) return;
        setResults(found);
        setSearchLoading(false);
        if (found.length === 0) {
          setSearchError('Nenhum local encontrado. Tente outro nome ou clique no mapa.');
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResults([]);
        setSearchLoading(false);
        setSearchError(err instanceof Error ? err.message : 'Não foi possível buscar locais.');
      });
    return () => controller.abort();
  }, [debouncedQuery, searchOpen]);

  useEffect(() => {
    return () => reverseAbortRef.current?.abort();
  }, []);

  const chooseResult = (result: GeocodeResult): void => {
    reverseAbortRef.current?.abort();
    setQuery(result.rotulo);
    setSearchOpen(false);
    setResults([]);
    setSearchError(null);
    setMapError(null);
    setSearchLoading(false);
    callbacksRef.current.onChange({
      latitude: result.latitude,
      longitude: result.longitude,
      nome: result.rotulo,
    });
    if (result.fuso) callbacksRef.current.onTimezoneDetected?.(result.fuso);
  };

  const clearLocation = (): void => {
    reverseAbortRef.current?.abort();
    setQuery('');
    setResults([]);
    setSearchError(null);
    setMapError(null);
    setSearchOpen(false);
    callbacksRef.current.onChange({ latitude: null, longitude: null, nome: undefined });
  };

  const useMyLocation = (): void => {
    setMapError(null);
    if (!navigator.geolocation) {
      setMapError('Geolocalização não está disponível neste navegador.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        pickRef.current(position.coords.latitude, position.coords.longitude);
      },
      () => {
        setLocating(false);
        setMapError('Não foi possível obter sua localização. Você pode buscar pelo nome ou clicar no mapa.');
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const hasLocation = value.latitude !== null && value.longitude !== null;
  const displayError = error ?? mapError;
  const showDropdown = searchOpen;
  const searchInputId = `${id}-search`;
  const resultsId = `${id}-results`;

  return (
    <div className={`location-picker${compact ? ' location-picker--compact' : ''}`}>
      <div className="field">
        <label htmlFor={searchInputId}>{label}</label>
        <div className="search-field">
          <input
            id={searchInputId}
            type="text"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={resultsId}
            aria-autocomplete="list"
            aria-invalid={Boolean(error)}
            autoComplete="off"
            spellCheck={false}
            placeholder="Digite cidade, endereço ou local…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchOpen(true);
              setMapError(null);
            }}
            onFocus={() => {
              if (query.trim().length >= 3 && query.trim() !== (value.nome ?? '')) {
                setSearchOpen(true);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setSearchOpen(false);
                return;
              }
              if (event.key === 'Enter' && searchOpen && results.length > 0) {
                event.preventDefault();
                chooseResult(results[0]);
              }
            }}
          />
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={useMyLocation}
            disabled={locating}
          >
            {locating ? 'Localizando…' : 'Usar minha localização'}
          </button>
        </div>
        {showDropdown ? (
          <div className="search-dropdown" id={resultsId} role="listbox" aria-label={`Resultados para ${label}`}>
            {query.trim().length < 3 ? (
              <p className="search-hint">Digite pelo menos 3 letras para buscar.</p>
            ) : searchLoading ? (
              <p className="search-hint">Buscando locais…</p>
            ) : results.length > 0 ? (
              <ul className="search-results">
                {results.map((result) => (
                  <li key={result.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected="false"
                      className="search-result"
                      onClick={() => chooseResult(result)}
                    >
                      <span className="search-result__name">{result.nome}</span>
                      {result.descricao ? (
                        <span className="search-result__desc">{result.descricao}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : searchError ? (
              <p className="search-hint search-hint--error">{searchError}</p>
            ) : (
              <p className="search-hint">Nenhum local encontrado.</p>
            )}
          </div>
        ) : null}
        {helpText ? <p className="field-help">{helpText}</p> : null}
      </div>

      <div
        id={`${id}-map`}
        ref={mapContainerRef}
        className="location-map"
        aria-label={`Mapa para escolher: ${label}`}
      />

      <div className="location-meta">
        {hasLocation ? (
          <>
            <span className="location-coords">
              Latitude {formatCoord(value.latitude as number)} • Longitude {formatCoord(value.longitude as number)}
            </span>
            <button type="button" className="button button--link button--small" onClick={clearLocation}>
              Limpar local
            </button>
          </>
        ) : (
          <span className="location-coords location-coords--empty">Nenhum local selecionado.</span>
        )}
      </div>
      {displayError ? (
        <p className="field-error" role="alert">
          {displayError}
        </p>
      ) : null}
    </div>
  );
}
