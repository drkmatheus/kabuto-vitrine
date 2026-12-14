export type ButtonVariant = 'primary' | 'dark' | 'outline' | 'outline-accent' | 'outline-light' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

const variants: Record<ButtonVariant, string> = {
  /** Ação principal ("Explorar cardápio", "Publicar"). Vermelho da marca. */
  primary: 'bg-crimson text-paper hover:bg-crimson-700',
  /** Ação principal sobre fundo claro ("Novo Produto"). */
  dark: 'bg-night text-onDark hover:bg-night-700',
  outline: 'border border-ink/40 bg-paper text-ink hover:border-ink hover:bg-cream-100',
  /** Secundário sobre fundo escuro ("Entrar", "Fale conosco"). */
  'outline-accent': 'border border-crimson-400 text-crimson-400 hover:border-crimson hover:bg-crimson hover:text-paper',
  /** Secundário sobre a faixa vermelha ("Ver o cardápio completo"). */
  'outline-light': 'border border-onDark text-onDark hover:bg-onDark hover:text-crimson-700',
  ghost: 'text-ink hover:bg-cream-100',
  danger: 'bg-danger text-paper hover:bg-danger/90',
};

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-11 px-6 py-2.5 text-sm',
  sm: 'min-h-10 px-4 py-2 text-sm',
};

/** Classes do botão; também servem para `<Link>` e `<a>` com aparência de botão. */
export function buttonStyles(variant: ButtonVariant = 'dark', size: ButtonSize = 'md'): string {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}
