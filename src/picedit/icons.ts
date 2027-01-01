// Verbatim vector icon paths from PicEdit's res/drawable/ic_*.xml files.

export type IconName =
  | 'arrow_back'
  | 'chevron_right'
  | 'settings'
  | 'lock'
  | 'crown'
  | 'add_photo'
  | 'undo'
  | 'edit'
  | 'compress'
  | 'resize'
  | 'crop'
  | 'convert'
  | 'pdf'
  | 'exif'
  | 'bgremove'
  | 'watermark'
  | 'adjust'
  | 'markup'
  | 'stitch'
  | 'split'
  | 'collage'
  | 'passport';

const PATHS: Record<IconName, { paths: string[]; fill?: boolean; strokeWidth?: number }> = {
  arrow_back: { paths: ['M19,12H5M12,19l-7,-7l7,-7'] },
  chevron_right: {
    fill: true,
    paths: ['M9.29,6.71a0.996,0.996 0,0 0,0 1.41L13.17,12l-3.88,3.88a0.996,0.996 0,1 0,1.41 1.41l4.59,-4.59a0.996,0.996 0,0 0,0 -1.41L10.7,6.7a0.996,0.996 0,0 0,-1.41 0.01z'],
  },
  settings: {
    paths: [
      'M12,15A3,3 0,1 0,12 9A3,3 0,1 0,12 15Z',
      'M19.4,15a1.65,1.65 0,0 0,0.33 1.82l0.06,0.06a2,2 0,0 1,0 2.83a2,2 0,0 1,-2.83 0l-0.06,-0.06a1.65,1.65 0,0 0,-1.82 -0.33a1.65,1.65 0,0 0,-1 1.51V21a2,2 0,0 1,-4 0v-0.09A1.65,1.65 0,0 0,9 19.4a1.65,1.65 0,0 0,-1.82 0.33l-0.06,0.06a2,2 0,0 1,-2.83 0a2,2 0,0 1,0 -2.83l0.06,-0.06a1.65,1.65 0,0 0,0.33 -1.82a1.65,1.65 0,0 0,-1.51 -1H3a2,2 0,0 1,0 -4h0.09A1.65,1.65 0,0 0,4.6 9a1.65,1.65 0,0 0,-0.33 -1.82l-0.06,-0.06a2,2 0,0 1,0 -2.83a2,2 0,0 1,2.83 0l0.06,0.06a1.65,1.65 0,0 0,1.82 0.33H9a1.65,1.65 0,0 0,1 -1.51V3a2,2 0,0 1,4 0v0.09a1.65,1.65 0,0 0,1 1.51a1.65,1.65 0,0 0,1.82 -0.33l0.06,-0.06a2,2 0,0 1,2.83 0a2,2 0,0 1,0 2.83l-0.06,0.06a1.65,1.65 0,0 0,-0.33 1.82V9a1.65,1.65 0,0 0,1.51 1H21a2,2 0,0 1,0 4h-0.09a1.65,1.65 0,0 0,-1.51 1Z',
    ],
  },
  lock: {
    strokeWidth: 2,
    paths: [
      'M6,11h12a2,2 0 0,1 2,2v7a2,2 0 0,1 -2,2H6a2,2 0 0,1 -2,-2v-7a2,2 0 0,1 2,-2z',
      'M8,11V7a4,4 0 0,1 8,0v4',
    ],
  },
  crown: { paths: ['M3 6l5 5 4-7 4 7 5-5-2 11H5zM6 20h12'] },
  add_photo: { paths: ['M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M3 17l5-5 4 4 2-2 6 5M16 5h6m-3-3v6M10 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0'] },
  undo: { paths: ['M9,14L4,9l5,-5M4,9h10.5a5.5,5.5 0,0 1,0 11H11'] },
  edit: { paths: ['M16.5,3.5a2.12,2.12 0,0 1,3 3L7,19l-4,1l1,-4Z'] },
  compress: { paths: ['M4,14h6v6M20,10h-6V4M14,10l7,-7M3,21l7,-7'] },
  resize: { paths: ['M15,3h6v6M9,21H3v-6M21,3l-7,7M3,21l7,-7'] },
  crop: { paths: ['M6,2v14a2,2 0 0,0 2,2h14M18,22V8a2,2 0 0,0 -2,-2H2'] },
  convert: { paths: ['M17,2l4,4l-4,4M3,11V9a3,3 0 0,1 3,-3h15M7,22l-4,-4l4,-4M21,13v2a3,3 0 0,1 -3,3H3'] },
  pdf: { paths: ['M14,2H6a2,2 0 0,0 -2,2v16a2,2 0 0,0 2,2h12a2,2 0 0,0 2,-2V8zM14,2v6h6M8,13h8M8,17h5'] },
  exif: { paths: ['M12,2a10,10 0 1,0 0,20a10,10 0 1,0 0,-20zM12,16v-4M12,8h0.01'] },
  bgremove: {
    paths: [
      'M5,3h14a2,2 0 0,1 2,2v14a2,2 0 0,1 -2,2H5a2,2 0 0,1 -2,-2V5a2,2 0 0,1 2,-2z',
      'M12,8a2.5,2.5 0 1,0 0,5a2.5,2.5 0 1,0 0,-5zM7.5,20a4.5,4.5 0 0,1 9,0',
    ],
  },
  watermark: { paths: ['M4,4h16a2,2 0 0,1 2,2v12a2,2 0 0,1 -2,2H4a2,2 0 0,1 -2,-2V6a2,2 0 0,1 2,-2zM7,15l3,-3l3,3l4,-4l3,3'] },
  adjust: { paths: ['M4,21v-7M4,10V3M12,21v-9M12,8V3M20,21v-5M20,12V3M1,14h6M9,8h6M17,16h6'] },
  markup: { paths: ['M12,20h9M16.5,3.5a2.12,2.12 0,0 1,3 3L7,19l-4,1l1,-4z'] },
  stitch: { paths: ['M5,3h14a1,1 0 0,1 1,1v6a1,1 0 0,1 -1,1H5a1,1 0 0,1 -1,-1V4a1,1 0 0,1 1,-1zM5,13h14a1,1 0 0,1 1,1v6a1,1 0 0,1 -1,1H5a1,1 0 0,1 -1,-1v-6a1,1 0 0,1 1,-1z'] },
  split: { paths: ['M4,4h16v16H4zM12,4v16M4,12h16'] },
  collage: { paths: ['M4,3h16a1,1 0 0,1 1,1v16a1,1 0 0,1 -1,1H4a1,1 0 0,1 -1,-1V4a1,1 0 0,1 1,-1zM12,3v18M3,12h18'] },
  passport: {
    paths: [
      'M6,3h12a2,2 0 0,1 2,2v14a2,2 0 0,1 -2,2H6a2,2 0 0,1 -2,-2V5a2,2 0 0,1 2,-2z',
      'M12,7.5a2.5,2.5 0 1,0 0,5a2.5,2.5 0 1,0 0,-5zM8,18.5a4,4 0 0,1 8,0',
    ],
  },
};

export function iconSvg(name: IconName, size = 24): string {
  const def = PATHS[name];
  const sw = def.strokeWidth ?? 1.8;
  const body = def.fill
    ? def.paths.map((d) => `<path d="${d}" fill="currentColor"/>`).join('')
    : def.paths
        .map(
          (d) =>
            `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`
        )
        .join('');
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
}

export function brandMarkSvg(size = 29): string {
  return `<svg viewBox="0 0 29 29" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <path d="M4.64 13.92V4.64H13.92M15.08 24.36H24.36V15.08" fill="none" stroke="currentColor" stroke-width="3.625" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="14.5" cy="14.5" r="5.22" fill="var(--pe-primary)"/>
  </svg>`;
}
