import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert } from 'lucide-react';

export type AlertTone = 'error' | 'success' | 'info' | 'warning' | 'loading';

const tones: Record<AlertTone, { box: string; icon: ReactNode }> = {
  error: {
    box: 'border-danger/40 bg-danger-soft text-danger',
    icon: <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />,
  },
  success: {
    box: 'border-leaf/40 bg-leaf-soft text-leaf',
    icon: <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />,
  },
  warning: {
    box: 'border-warning/40 bg-warning-soft text-warning',
    icon: <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />,
  },
  info: {
    box: 'border-line bg-paper text-ink',
    icon: <Info className="mt-0.5 h-5 w-5 shrink-0 text-crimson-700" aria-hidden="true" />,
  },
  loading: {
    box: 'border-line bg-paper text-ink',
    icon: <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-crimson-700" aria-hidden="true" />,
  },
};

type Props = {
  tone?: AlertTone;
  children: ReactNode;
  className?: string;
};

/**
 * Erros usam `role="alert"` (anunciados na hora); os demais, `role="status"`
 * (anunciados quando o leitor de tela estiver livre).
 */
export default function Alert({ tone = 'info', children, className = '' }: Props) {
  const { box, icon } = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${box} ${className}`}
    >
      {icon}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
