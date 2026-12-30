export interface CompressedImageResult {
  file: File;
  originalSize: number;
  compressedSize: number;
}

/**
 * Auto-compresses an image file in the browser using Canvas (max 1280px, JPEG 0.72).
 * Falls back to the original file if compression cannot run or increases size.
 */
export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? 1280;
  const quality = options.quality ?? 0.72;
  const originalSize = file.size;

  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return { file, originalSize, compressedSize: originalSize };
  }

  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read image"));
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Failed to load image"));
      image.src = dataUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { file, originalSize, compressedSize: originalSize };
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality)
    );

    if (!blob || blob.size >= originalSize) {
      return { file, originalSize, compressedSize: originalSize };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "usage-photo";
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalSize,
      compressedSize: compressedFile.size,
    };
  } catch {
    return { file, originalSize, compressedSize: originalSize };
  }
}

/**
 * Compresses an uploaded screenshot using Canvas and converts it to WebP.
 * Large images are proportionally resized and compressed across quality steps.
 */
export async function compressImageToWebp(
  file: File,
  options: { maxDimension?: number; targetBytes?: number } = {}
): Promise<File> {
  const maxDimension = options.maxDimension ?? 1600;
  const targetBytes = options.targetBytes ?? 450 * 1024;

  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      try {
        URL.revokeObjectURL(objectUrl);
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const toWebpBlob = (quality: number) =>
          new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/webp", quality));

        const qualities = [0.84, 0.72, 0.6, 0.48];
        let bestBlob: Blob | null = null;

        for (const q of qualities) {
          const blob = await toWebpBlob(q);
          if (!blob) continue;
          bestBlob = blob;
          if (blob.size <= targetBytes) break;
        }

        if (!bestBlob) {
          resolve(file);
          return;
        }

        const baseName = file.name.replace(/\.[^/.]+$/, "") || `screenshot-${Date.now()}`;
        const webpFile = new File([bestBlob], `${baseName}.webp`, {
          type: "image/webp",
          lastModified: Date.now(),
        });
        resolve(webpFile);
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
