import * as THREE from 'three';

// Keep the full certificate visible on the fixed-size paper mesh.
export function createCertificateTexture(image: HTMLImageElement, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  const width = canvas.width = 1024;
  const height = canvas.height = Math.round(width / 1.42);
  const ctx = canvas.getContext('2d')!;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 3);
  ctx.clip();
  ctx.fillStyle = '#fffcf5';
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);

  function draw() {
    const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    texture.needsUpdate = true;
  }

  if (image.complete && image.naturalWidth) draw();
  else image.addEventListener('load', draw, { once: true });

  return {
    texture,
    dispose() {
      image.removeEventListener('load', draw);
      texture.dispose();
    },
  };
}
