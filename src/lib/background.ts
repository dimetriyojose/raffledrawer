import { deleteMedia, loadMedia, putMedia, useMediaUrl } from './mediaStore'

export { blobToDataUrl, dataUrlToBlob } from './mediaStore'

const MAX_W = 3840
const MAX_H = 2160

/** Downscales to at most 4K and re-encodes, returning the stored blob. */
export async function saveBackgroundImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (JPG, PNG or WebP).')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_W / bitmap.width, MAX_H / bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the image.'))), 'image/webp', 0.9),
  )
  await putMedia('background', blob)
  return blob
}

export const putBackgroundBlob = (blob: Blob) => putMedia('background', blob)
export const loadBackgroundBlob = () => loadMedia('background')
export const deleteBackgroundImage = () => deleteMedia('background')

/** Object URL for the stored background image, or null. */
export const useBackgroundUrl = (imageId: string | null) => useMediaUrl('background', imageId)
