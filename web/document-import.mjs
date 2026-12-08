// PDF bytes are parsed on the user's device. Only the extracted text is sent
// to the review endpoint when the user explicitly submits the review form.
export const PDFJS_VERSION = '6.5.438';
const pdfBase = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + PDFJS_VERSION + '/';
const maxCharacters = 80000;
let libraryPromise;

async function loadPdfJs() {
  if (!libraryPromise) {
    libraryPromise = import(pdfBase + 'build/pdf.min.mjs').then(pdfjs => {
      pdfjs.GlobalWorkerOptions.workerSrc = pdfBase + 'build/pdf.worker.min.mjs';
      return pdfjs;
    }).catch(() => {
      libraryPromise = undefined;
      throw new Error('The PDF reader could not load. Check your connection and try again, or paste the text instead.');
    });
  }
  return libraryPromise;
}

export function textFromItems(items) {
  let text = '';
  let lastY;
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const y = item.transform?.[5];
    if (text && Number.isFinite(y) && Number.isFinite(lastY) && Math.abs(y - lastY) > 3 && !text.endsWith('\n')) text += '\n';
    text += item.str + (item.hasEOL ? '\n' : ' ');
    if (Number.isFinite(y)) lastY = y;
  }
  return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function checkLength(text) {
  if (text.length > maxCharacters) throw new Error('This document contains more than 80,000 characters. Import a shorter CV or paste only the relevant sections.');
}

export async function readEvidenceFile(file, { loadLibrary = loadPdfJs, onProgress = () => {}, timeoutMs = 45000 } = {}) {
  const pdf = /\.pdf$/i.test(file.name);
  if (!pdf && !/\.(txt|md)$/i.test(file.name)) throw new Error('Choose a PDF, TXT, or Markdown file.');
  if (!file.size) throw new Error('This file is empty. Choose another document.');
  if (file.size > (pdf ? 10 : 1) * 1024 * 1024) throw new Error(pdf ? 'Choose a PDF smaller than 10 MB.' : 'Choose a text document smaller than 1 MB.');
  if (!pdf) {
    const text = (await file.text()).trim();
    if (!text) throw new Error('No readable text was found in this document.');
    checkLength(text);
    return { text, filename: file.name, pages: null, warning: '' };
  }

  let loadingTask;
  let document;
  let timer;
  let cancelled = false;
  const work = async () => {
    onProgress('Loading PDF reader…');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = new TextDecoder('latin1').decode(bytes.slice(0, 1024));
    if (!header.includes('%PDF-')) throw new Error('This file is not a valid PDF. Export it as a PDF again and retry.');
    const pdfjs = await loadLibrary();
    if (cancelled) throw new Error('PDF import cancelled.');
    loadingTask = pdfjs.getDocument({
      data: bytes,
      isEvalSupported: false,
      useWasm: false,
      enableXfa: false,
      cMapUrl: pdfBase + 'cmaps/',
      cMapPacked: true,
      standardFontDataUrl: pdfBase + 'standard_fonts/',
    });
    document = await loadingTask.promise;
    if (document.numPages > 50) throw new Error('This PDF has more than 50 pages. Import a shorter document or paste only the relevant sections.');
    const pages = [];
    let emptyPages = 0;
    for (let number = 1; number <= document.numPages; number++) {
      if (cancelled) throw new Error('PDF import cancelled.');
      onProgress('Reading page ' + number + ' of ' + document.numPages + '…');
      const page = await document.getPage(number);
      try {
        const content = await page.getTextContent();
        const text = textFromItems(content.items);
        if (!text.trim()) emptyPages++;
        pages.push(text);
        checkLength(pages.join('\n\n'));
      } finally {
        page.cleanup();
      }
    }
    const text = pages.join('\n\n').trim();
    if (text.replace(/\s/g, '').length < 30) throw new Error('This PDF has little or no selectable text and may be scanned. Use OCR to make it searchable, then try again, or paste the text instead.');
    return { text, filename: file.name, pages: document.numPages, warning: emptyPages ? emptyPages + ' page(s) had no readable text and may need OCR. Check the imported text before reviewing.' : '' };
  };

  try {
    return await Promise.race([
      work(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          cancelled = true;
          reject(new Error('Reading this PDF took too long. Try a smaller file or paste the text instead.'));
        }, timeoutMs);
      }),
    ]);
  } catch (error) {
    if (error?.name === 'PasswordException') throw new Error('This PDF is password protected. Export an unlocked copy and try again.');
    if (['InvalidPDFException', 'FormatError', 'UnknownErrorException'].includes(error?.name)) throw new Error('This PDF could not be read. It may be damaged or unsupported. Export a new PDF and try again.');
    throw error;
  } finally {
    cancelled = true;
    clearTimeout(timer);
    // Destroy the loading task: current PDF.js versions do not expose destroy()
    // on PDFDocumentProxy. Task cleanup also terminates its worker.
    if (loadingTask) await Promise.resolve(loadingTask.destroy()).catch(() => {});
  }
}
