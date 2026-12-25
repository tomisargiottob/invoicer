export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const MAX_WIDTH = 600;
const MAX_HEIGHT = 300;
// El backend rechaza los que lo superan (services/invoiceDesign.js)
const MAX_LENGTH = 70000;
const QUALITIES = [0.9, 0.75, 0.6];

const loadImage = async (file: File) => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
};

// Devuelve el logo como JPEG en base64, achicado hasta que entre en el límite
export const readLogo = async (file: File) => {
  if (!LOGO_TYPES.includes(file.type)) throw new Error('El logo tiene que ser una imagen PNG, JPG o WebP.');
  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch (err) {
    throw new Error('No pudimos abrir esa imagen. Probá con otra.');
  }
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  let scale = Math.min(1, MAX_WIDTH / image.naturalWidth, MAX_HEIGHT / image.naturalHeight);
  for (;;) {
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    // El JPEG no tiene transparencia: sin fondo, saldría negro
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of QUALITIES) {
      const logo = canvas.toDataURL('image/jpeg', quality);
      if (logo.length <= MAX_LENGTH) return logo;
    }
    scale *= 0.75;
  }
};
