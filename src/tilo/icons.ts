// Verbatim vector icon paths from Tilo's res/drawable/*.xml and BrutalBottomNav.kt NavGlyph.

export function tiloLogoSvg(size = 34): string {
  return `<svg viewBox="0 0 108 108" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <rect width="108" height="108" rx="26" fill="#191917"/>
    <path fill="#FF623A" fill-rule="evenodd" d="M39 24A14 14 0 1 1 39 52A14 14 0 1 1 39 24Z M31 34L33 31L39 36L46 30L49 33L39 42Z"/>
    <path fill="#E0FA63" fill-rule="evenodd" d="M56 25H73Q83 25 83 35V52H66Q56 52 56 42Z"/>
    <path fill="#BEB6FE" fill-rule="evenodd" d="M25 83V70A13.5 13.5 0 0 1 52 70V83Z"/>
    <path fill="#FFF9EC" fill-rule="evenodd" d="M56 56H70A13.5 13.5 0 0 1 70 83H56Z M64 65H69A4.5 4.5 0 0 1 69 74H64Z"/>
  </svg>`;
}

export type TiloIconName =
  | 'heart'
  | 'heart_filled'
  | 'search'
  | 'menu'
  | 'back'
  | 'lock'
  | 'nav_explore'
  | 'nav_widgets'
  | 'nav_wallpapers'
  | 'nav_settings';

export function tiloIconSvg(name: TiloIconName, size = 21): string {
  switch (name) {
    case 'heart':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 21L3 12C-2 5 7 0 12 7C17 0 26 5 21 12Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'heart_filled':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 21L3 12C-2 5 7 0 12 7C17 0 26 5 21 12Z" fill="currentColor" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'search':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M17 17L22 22 M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'menu':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M4 6H20 M4 12H20 M4 18H20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'back':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M20 12H4M11 5L4 12 11 19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'lock':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'nav_explore':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><rect x="2" y="2" width="8" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="2" width="8" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="2" y="14" width="8" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="18" r="4.5" fill="currentColor"/></svg>`;
    case 'nav_widgets':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><rect x="2" y="3" width="20" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="2" y="15" width="8" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="15" width="8" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
    case 'nav_wallpapers':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="2" fill="currentColor"/><path d="M3 18L9 13L12 16L18 10L22 14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'nav_settings':
      return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M2 5H5M11 5H22M2 12H13M19 12H22M2 19H5M11 19H22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="8" cy="5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="19" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
  }
}
