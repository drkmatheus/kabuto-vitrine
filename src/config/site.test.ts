import { describe, expect, it } from 'vitest';
import { resolveSite } from './site';

describe('resolveSite', () => {
  it('sem variáveis não mostra contatos nem links sociais', () => {
    const site = resolveSite({});
    expect(site.contactHref).toBeNull();
    expect(site.socialLinks).toEqual([]);
  });

  it('o aviso de demonstração fica ligado, salvo VITE_DEMO_CONTENT=false', () => {
    expect(resolveSite({}).demoContent).toBe(true);
    expect(resolveSite({ VITE_DEMO_CONTENT: 'true' }).demoContent).toBe(true);
    expect(resolveSite({ VITE_DEMO_CONTENT: 'false' }).demoContent).toBe(false);
  });

  it('monta o link do WhatsApp só com dígitos e prefere-o ao e-mail', () => {
    const site = resolveSite({ VITE_CONTACT_WHATSAPP: '+55 (11) 99999-0000', VITE_CONTACT_EMAIL: 'oi@x.com' });
    expect(site.contactHref).toBe('https://wa.me/5511999990000');
    expect(site.socialLinks.map((l) => l.id)).toEqual(['whatsapp']);
  });

  it('usa o e-mail quando não há WhatsApp', () => {
    expect(resolveSite({ VITE_CONTACT_EMAIL: 'oi@restaurante.com' }).contactHref).toBe('mailto:oi@restaurante.com');
  });

  it.each(['abc', '123', '1'.repeat(16)])('ignora WhatsApp inválido (%s)', (value) => {
    expect(resolveSite({ VITE_CONTACT_WHATSAPP: value }).contactHref).toBeNull();
  });

  it('só aceita redes sociais com https (bloqueia javascript: e http:)', () => {
    const site = resolveSite({
      VITE_SOCIAL_INSTAGRAM: 'javascript:alert(1)',
      VITE_SOCIAL_FACEBOOK: 'http://facebook.com/x',
    });
    expect(site.socialLinks).toEqual([]);
    const ok = resolveSite({ VITE_SOCIAL_INSTAGRAM: 'https://instagram.com/sabor' });
    expect(ok.socialLinks).toEqual([
      { id: 'instagram', label: 'Instagram', href: 'https://instagram.com/sabor' },
    ]);
  });

  it('ignora e-mail inválido', () => {
    expect(resolveSite({ VITE_CONTACT_EMAIL: 'nao-e-email' }).contactHref).toBeNull();
  });
});
