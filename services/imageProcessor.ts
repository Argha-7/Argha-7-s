import { createWorker } from 'tesseract.js';
import { ProcessingStatus } from '../types';

export const processImages = async (
  files: File[],
  onStatusUpdate: (status: ProcessingStatus, message?: string) => void
): Promise<string> => {
  onStatusUpdate(ProcessingStatus.OCR, `Initializing OCR engine...`);
  const worker = await createWorker('eng');
  let combinedText = '';

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onStatusUpdate(ProcessingStatus.OCR, `Processing image ${i + 1} of ${files.length}: ${file.name}...`);
    const { data: { text } } = await worker.recognize(file);
    combinedText += text + '\n\n';
  }

  await worker.terminate();
  return combinedText;
};