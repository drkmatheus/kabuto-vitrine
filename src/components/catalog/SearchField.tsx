import { Search } from 'lucide-react';
import { useId } from 'react';

type Props = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
};

/** Campo de pesquisa com rótulo (T17/T21). O Enter não recarrega a página. */
export default function SearchField({
  value,
  onChange,
  label = 'Pesquisar no cardápio',
  placeholder = 'Buscar no cardápio…',
  className = '',
}: Props) {
  const id = useId();

  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="search"
          className="field rounded-full pl-11"
        />
      </div>
    </form>
  );
}
