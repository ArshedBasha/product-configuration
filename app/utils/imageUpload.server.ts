// app/utils/imageUpload.server.ts
// Image upload utility for handling option value images
 
// For development - converts image to base64
export async function uploadOptionValueImageDev(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString('base64');
    return `data:${file.type};base64,${base64}`;
  } catch (error) {
    console.error('Error converting image:', error);
    throw new Error('Failed to process image');
  }
}
 
// Main upload function - for now uses base64, will add Cloudinary later
export async function uploadOptionValueImage(
  file: File,
  shopId: string,
  optionSetId: string,
  optionIndex: number,
  valueIndex: number
): Promise<string> {
  // Validate file
  if (!file || file.size === 0) {
    throw new Error('No file provided');
  }
 
  // Check file size (max 5MB)
  const maxSize = 5 * 1024 * 1024; // 5MB in bytes
  if (file.size > maxSize) {
    throw new Error('File size exceeds 5MB limit');
  }
 
  // Check file type
  if (!file.type.startsWith('image/')) {
    throw new Error('File must be an image');
  }
 
  // For now, use base64 (we'll add Cloudinary later)
  return uploadOptionValueImageDev(file);
}