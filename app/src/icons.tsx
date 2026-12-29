/**
 * Iconos de la interfaz: trazo redondeado de 1,8 px en rejilla de 24, con relleno suave opcional (.duo)
 * en el color de acento del contexto. Un solo componente y un mapa de trazos para que todos sean coherentes.
 */
const P: Record<string, string[]> = {
  ring: ['M11 4.1A8 8 0 0 0 11 19.9', 'M13 4.1A8 8 0 0 1 13 19.9'],
  jar: ['M7 6.5h10', 'M6.5 9.5h11v8a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3z', 'M8 3.5h8v3H8z'],
  plus: ['M12 5v14', 'M5 12h14'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5'],
  sun: ['M12 16.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4z', 'M12 2.8v2M12 19.2v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.8 12h2M19.2 12h2M4.6 19.4L6 18M18 6l1.4-1.4'],
  moon: ['M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  chev: ['M9 5.5l6.5 6.5L9 18.5'],
  back: ['M15 5.5L8.5 12l6.5 6.5'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  camera: ['M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5L16 6.5h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
  barcode: ['M4 6v12M7 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12', 'M2.5 4.5v-1h3M18.5 3.5h3v1M2.5 19.5v1h3M18.5 20.5h3v-1'],
  label: ['M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 20z', 'M14.5 3.5V8H19', 'M9 12h6M9 15h6M9 18h3.5'],
  paste: ['M8 4.5h8v3H8z', 'M8 6H6.5A1.5 1.5 0 0 0 5 7.5v12A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-12A1.5 1.5 0 0 0 17.5 6H16', 'M9 12h6M9 15.5h4'],
  keyboard: ['M3.5 7h17v10h-17z', 'M7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17 10.5h.01M8 14h8'],
  edit: ['M14.5 5.5l4 4L9 19H5v-4z', 'M12.5 7.5l4 4'],
  trash: ['M5 7h14', 'M9.5 7V4.5h5V7', 'M7 7l1 13h8l1-13'],
  search: ['M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M15.5 15.5L20 20'],
  bulb: ['M9 18h6M10 21h4', 'M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'],
  shield: ['M12 3.5l7 2.6v5.2c0 4.6-3 8-7 9.2-4-1.2-7-4.6-7-9.2V6.1z'],
  heart: ['M12 19.5s-7-4.3-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.1c0 5.1-7 9.4-7 9.4z'],
  compass: ['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', 'M14.8 9.2l-1.7 3.9-3.9 1.7 1.7-3.9z'],
  umbrella: ['M3.5 12a8.5 8.5 0 0 1 17 0z', 'M12 12v6.5a2 2 0 0 1-4 0M12 3.5v-1'],
  note: ['M8 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M11 17V5l8-1.5v11', 'M16.5 17a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  spark: ['M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z', 'M18.5 16v4M16.5 18h4'],
  lock: ['M6 11h12v9H6z', 'M9 11V8.5a3 3 0 0 1 6 0V11'],
  swap: ['M7 7h12l-3-3', 'M17 17H5l3 3'],
  clock: ['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', 'M12 7.5V12l3 2'],
  bell: ['M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z', 'M10 20.5a2 2 0 0 0 4 0'],
  info: ['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', 'M12 11v5.5M12 8h.01'],
  torch: ['M9 3.5h6v4l-2 3v10h-2v-10l-2-3z'],
  drop: ['M12 3.5S6 10.2 6 14.2a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5z'],
  image: ['M4 5.5h16v13H4z', 'M4 15.5l4.5-4.5 4 4 2.5-2.5 5 5', 'M15.5 9.5h.01'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  download: ['M12 4v11', 'M7.5 10.5L12 15l4.5-4.5', 'M5 19.5h14'],
  upload: ['M12 15V4', 'M7.5 8.5L12 4l4.5 4.5', 'M5 19.5h14'],
  flame: ['M12 21c3.6 0 6-2.5 6-6 0-4-3-6-4-9-1.5 2-2 3.5-2 5-1-1-1.5-2-1.5-3.5C8 9 6 11.5 6 15c0 3.5 2.4 6 6 6z'],
  filter: ['M4 6h16M7 12h10M10 18h4'],
};
/** Formas rellenas suaves que se pintan debajo del trazo. */
const DUO: Record<string, string> = {
  jar: 'M6.5 9.5h11v8a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3z', sun: 'M12 16.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4z', moon: P.moon[0], shield: P.shield[0], heart: P.heart[0],
  bulb: P.bulb[1], spark: P.spark[0], umbrella: P.umbrella[0], drop: P.drop[0], label: P.label[0], camera: P.camera[0], flame: P.flame[0], compass: P.compass[0],
};

export type IconName = keyof typeof P;
export function Icon({ name, size = 22, label, class: cls = '' }: { name: IconName; size?: number; label?: string; class?: string }) {
  return (
    <svg class={`ico ico--${name} ${cls}`} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      {DUO[name] && <path class="duo" d={DUO[name]} stroke="none" />}
      {name === 'ring'
        ? (<><path class="ring-am" d={P.ring[0]} stroke-width="2.6" /><path class="ring-pm" d={P.ring[1]} stroke-width="2.6" /><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" /></>)
        : P[name].map((d) => <path d={d} key={d} />)}
    </svg>
  );
}

/** Marca: la cara de Fina mochi sobre un amanecer rosa. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg class="logo" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs><linearGradient id="logoSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D8C9FF" /><stop offset=".55" stop-color="#FFB8CF" /><stop offset="1" stop-color="#FFC59A" /></linearGradient></defs>
      <rect width="64" height="64" rx="18" fill="url(#logoSky)" />
      <path d="M32 15c14 0 21 11 21 23s-9 18-21 18-21-6-21-18 7-23 21-23z" fill="#fff" stroke="#45284D" stroke-width="2.6" />
      <ellipse cx="22.5" cy="42" rx="4" ry="2.4" fill="#FF8FB1" opacity=".6" />
      <ellipse cx="41.5" cy="42" rx="4" ry="2.4" fill="#FF8FB1" opacity=".6" />
      <ellipse cx="26" cy="35.5" rx="2.3" ry="2.9" fill="#45284D" />
      <ellipse cx="38" cy="35.5" rx="2.3" ry="2.9" fill="#45284D" />
      <path d="M28.5 41.5q3.5 3.5 7 0" fill="none" stroke="#45284D" stroke-width="2.2" stroke-linecap="round" />
      <path d="M46 10l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#FFC94D" stroke="#45284D" stroke-width="1.4" stroke-linejoin="round" />
    </svg>
  );
}
