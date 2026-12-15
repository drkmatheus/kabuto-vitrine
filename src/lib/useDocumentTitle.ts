import { useEffect } from 'react';
import { site } from '@/config/site';

/** Título da página (WCAG 2.4.2): "Cardápio — Restaurante Kabuto". */
export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    document.title = title ? `${title} — ${site.name}` : site.name;
  }, [title]);
}
