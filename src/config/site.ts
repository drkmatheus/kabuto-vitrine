/**
 * Identidade e contatos do site.
 *
 * Os contatos vêm de variáveis `VITE_*` e só aparecem na interface quando
 * estão preenchidos e válidos: nenhum link morto ou número inventado.
 */

export type SocialLink = { id: 'instagram' | 'facebook' | 'whatsapp'; label: string; href: string };

export type SiteConfig = {
  name: string;
  /** Aviso de conteúdo fictício; desligue com VITE_DEMO_CONTENT=false (T73). */
  demoContent: boolean;
  contactHref: string | null;
  socialLinks: SocialLink[];
};

type EnvLike = Partial<Record<string, string | undefined>>;

function httpsUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function whatsappUrl(value: string | undefined): string | null {
  const digits = (value ?? '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15 ? `https://wa.me/${digits}` : null;
}

function mailtoUrl(value: string | undefined): string | null {
  const email = (value ?? '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? `mailto:${email}` : null;
}

export function resolveSite(env: EnvLike): SiteConfig {
  const whatsapp = whatsappUrl(env.VITE_CONTACT_WHATSAPP);
  const instagram = httpsUrl(env.VITE_SOCIAL_INSTAGRAM);
  const facebook = httpsUrl(env.VITE_SOCIAL_FACEBOOK);

  const socialLinks: SocialLink[] = [];
  if (instagram) socialLinks.push({ id: 'instagram', label: 'Instagram', href: instagram });
  if (facebook) socialLinks.push({ id: 'facebook', label: 'Facebook', href: facebook });
  if (whatsapp) socialLinks.push({ id: 'whatsapp', label: 'WhatsApp', href: whatsapp });

  return {
    name: 'Restaurante Kabuto',
    demoContent: env.VITE_DEMO_CONTENT !== 'false',
    contactHref: whatsapp ?? mailtoUrl(env.VITE_CONTACT_EMAIL),
    socialLinks,
  };
}

export const site = resolveSite(import.meta.env);
