import * as pdfjsLib from 'pdfjs-dist';
import { createWorker } from 'tesseract.js';
import { ProcessingStatus } from '../types';

const OCR_TEXT_THRESHOLD = 100; // If total text is less than this, assume scanned.

/**
 * Extracts text from a PDF file, using OCR as a fallback for scanned documents.
 * @param file The PDF file.
 * @param onStatusUpdate Callback to report progress.
 * @returns The extracted text content.
 */
export const processPdf = async (
  file: File,
  onStatusUpdate: (status: ProcessingStatus, message?: string) => void
): Promise<string> => {
  onStatusUpdate(ProcessingStatus.PARSING, "Analyzing PDF structure...");
  
  const fileReader = new FileReader();
  const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    fileReader.onload = (e) => resolve(e.target?.result as ArrayBuffer);
    fileReader.onerror = reject;
    fileReader.readAsArrayBuffer(file);
  });

  const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
  const numPages = pdf.numPages;
  let rawText = '';

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map(item => ('str' in item ? item.str : '')).join(' ');
    rawText += pageText + '\n';
  }

  // Heuristic: If the extracted text is very short, assume it's a scanned PDF
  if (rawText.trim().length < OCR_TEXT_THRESHOLD) {
    onStatusUpdate(ProcessingStatus.OCR, "Scanned PDF detected. Starting OCR process... This may take a while.");
    
    let ocrText = '';
    const worker = await createWorker('eng');

    for (let i = 1; i <= numPages; i++) {
        onStatusUpdate(ProcessingStatus.OCR, `Processing page ${i} of ${numPages} with OCR...`);
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 }); // Higher scale for better OCR accuracy
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        if (context) {
            // Fix: The project's type definitions for pdf.js's render method require the 'canvas' property, so we pass it to satisfy the TypeScript compiler.
            await page.render({ canvasContext: context, viewport: viewport, canvas: canvas }).promise;
            const { data: { text } } = await worker.recognize(canvas);
            ocrText += text + '\n';
        }
    }
    await worker.terminate();
    return ocrText;
  }

  return rawText;
};