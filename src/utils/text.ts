// Sin tildes ni mayúsculas, para comparar lo que escribe el usuario
export const normalizeText = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// Los documentos se guardan sin puntos ni guiones, pero se pueden buscar con ellos
export const matchesSearch = (search: string, keywords: string[]) => {
  const text = normalizeText(search);
  const digits = text.replace(/[.\-\s]/g, '');
  return keywords.some((keyword) =>
    normalizeText(keyword).includes(text) || (/^\d+$/.test(digits) && keyword.includes(digits)));
};
