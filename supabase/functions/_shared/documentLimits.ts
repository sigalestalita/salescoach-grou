// Shared by the upload form and extraction function; do not raise these limits
// without changing the extraction strategy (the worker buffers binary files).
export const MAX_PDF_FILE_SIZE = 50 * 1024 * 1024;
export const MAX_BINARY_AI_FILE_SIZE = 10 * 1024 * 1024;

export class DocumentSizeError extends Error {
  readonly status = 413;
  readonly code = "DOCUMENT_TOO_LARGE";
}

export function validateDocumentSize(fileName: string, size: number): void {
  const name = fileName.toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".csv")) return;
  const pdf = name.endsWith(".pdf");
  const limit = pdf ? MAX_PDF_FILE_SIZE : MAX_BINARY_AI_FILE_SIZE;
  if (size > limit) {
    throw new DocumentSizeError(
      `${pdf ? "PDF" : "Arquivo"} muito grande (${Math.round(size / 1024 / 1024)} MB). ` +
      `Limite de extração: ${limit / 1024 / 1024} MB. Divida o documento em partes menores ou cole o conteúdo na aba Texto.`
    );
  }
}