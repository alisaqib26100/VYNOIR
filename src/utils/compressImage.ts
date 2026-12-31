export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 1200,
  quality = 0.82
): Promise<{ dataUrl: string; fileName: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid PNG, JPG, or WebP image file.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  // Load into an Image element so we can resize/compress large mobile camera shots cleanly.
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    element.src = rawDataUrl;
  });

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    return { dataUrl: rawDataUrl, fileName: file.name || 'review-photo.jpg' };
  }

  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, fileName: file.name || 'review-photo.jpg' };
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const webpUrl = canvas.toDataURL('image/webp', quality);
  if (webpUrl.startsWith('data:image/webp')) {
    const baseName = (file.name || 'review-photo').replace(/\.[^.]+$/, '');
    return { dataUrl: webpUrl, fileName: `${baseName}.webp` };
  }

  const jpegUrl = canvas.toDataURL('image/jpeg', quality);
  const baseName = (file.name || 'review-photo').replace(/\.[^.]+$/, '');
  return { dataUrl: jpegUrl, fileName: `${baseName}.jpg` };
}
