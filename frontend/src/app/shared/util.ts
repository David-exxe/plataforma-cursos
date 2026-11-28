/** Descarga un Blob como archivo (ej. el PDF del comprobante). */
export function descargarBlob(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Agrupa y cuenta: contar([{e:'A'},{e:'A'},{e:'B'}], x => x.e) -> {A:2, B:1} */
export function contar<T>(lista: T[], clave: (x: T) => string): Record<string, number> {
  const r: Record<string, number> = {};
  for (const x of lista) {
    const k = clave(x);
    r[k] = (r[k] ?? 0) + 1;
  }
  return r;
}

/** Texto del bot (formato WhatsApp: *negrita*, saltos de linea, enlaces) -> HTML seguro. */
export function textoWhatsAppAHtml(texto: string): string {
  const escapado = texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return escapado
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br>');
}
