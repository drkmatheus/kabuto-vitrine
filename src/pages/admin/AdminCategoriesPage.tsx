import { useMemo } from 'react';
import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { sortedCategories } from '@/domain/catalogQuery';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import Alert from '@/components/ui/Alert';

/** Categorias controladas (T09): somente leitura, com a contagem de produtos. */
export default function AdminCategoriesPage() {
  useDocumentTitle('Categorias — Administração');
  const { state } = useAdminCatalog();
  const { working } = state;

  const rows = useMemo(
    () =>
      sortedCategories(working).map((category) => {
        const products = working.products.filter((product) => product.categoryId === category.id);
        return { category, total: products.length, visible: products.filter((p) => p.published).length };
      }),
    [working],
  );

  return (
    <>
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Categorias</h1>
        <p className="mt-1 text-muted">Categorias disponíveis para organizar os produtos do cardápio.</p>
      </div>

      <Alert tone="info">
        As categorias são controladas no arquivo do catálogo (<code>public/catalog.json</code>) e não podem ser
        alteradas por este painel. Para criar ou renomear uma categoria, peça a atualização do arquivo.
      </Alert>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper px-6 py-10 text-center text-muted">
          Nenhuma categoria definida no catálogo.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-paper shadow-card">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <caption className="sr-only">Categorias do catálogo</caption>
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                <th scope="col" className="px-5 py-3 font-semibold">Categoria</th>
                <th scope="col" className="px-5 py-3 font-semibold">Ordem</th>
                <th scope="col" className="px-5 py-3 font-semibold">Produtos</th>
                <th scope="col" className="px-5 py-3 font-semibold">Na vitrine</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ category, total, visible }) => (
                <tr key={category.id} className="border-b border-line/70 last:border-0">
                  <th scope="row" className="px-5 py-3 font-semibold text-ink">
                    {category.name}
                    <span className="block font-mono text-xs font-normal text-muted">{category.id}</span>
                  </th>
                  <td className="px-5 py-3 text-muted">{category.sortOrder}</td>
                  <td className="px-5 py-3">{total}</td>
                  <td className="px-5 py-3">{visible}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
