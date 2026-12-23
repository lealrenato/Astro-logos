declare module 'tz-lookup' {
  /** Retorna o fuso IANA aproximado para as coordenadas informadas. */
  export default function tzLookup(latitude: number, longitude: number): string;
}
