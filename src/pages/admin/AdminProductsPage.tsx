import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { LIMITS, type Product } from '@/domain/catalog';
import { nextSortOrder, sameProduct } from '@/domain/catalogDraft';
import { normalizeText } from '@/domain/catalogQuery';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import Pagination from '@/components/admin/Pagination';
import ProductFormDialog, { type EditorTarget } from '@/components/admin/ProductFormDialog';
import ProductTable, { type ProductRow } from '@/components/admin/ProductTable';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

const PAGE_SIZE = 8;

type StatusFilter = 'all' | 'published' | 'hidden';

export default function AdminProductsPage() {
  useDocumentTitle('Produtos — Administração');
  const { state, imageSrc, actions } = useAdminCatalog();
  const { base, working, publish } = state;

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<EditorTarget>(null);
  const [pendingRemoval, setPendingRemoval] = useState<Product | null>(null);

  const busy = publish.kind === 'publishing';
  const categoryName = useMemo(
    () => new Map(working.categories.map((category) => [category.id, category.name])),
    [working.categories],
  );

  const rows = useMemo<ProductRow[]>(() => {
    const baseById = new Map(base.products.map((product) => [product.id, product]));
    const needle = normalizeText(query);

    return [...working.products]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'pt-BR'))
      .filter((product) => {
        if (status === 'published' && !product.published) return false;
        if (status === 'hidden' && product.published) return false;
        if (!needle) return true;
        return normalizeText(`${product.name} ${categoryName.get(product.categoryId) ?? ''}`).includes(needle);
      })
      .map((product) => {
        const original = baseById.get(product.id);
        return {
          product,
          categoryName: categoryName.get(product.categoryId) ?? 'Sem categoria',
          isNew: !original,
          changed: original !== undefined && !sameProduct(original, product),
        };
      });
  }, [base.products, working.products, query, status, categoryName]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const atLimit = working.products.length >= LIMITS.maxProducts;
  const noCategories = working.categories.length === 0;

  const openCreate = () =>
    setEditor({
      mode: 'create',
      draft: {
        name: '',
        description: '',
        categoryId: working.categories[0]?.id ?? '',
        imagePath: '',
        sortOrder: nextSortOrder(working),
        published: true,
        featured: false,
      },
    });

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">Gerenciar Produtos</h1>
          <p className="mt-1 text-muted">Adicione, edite ou remova produtos do catálogo.</p>
        </div>
        <Button onClick={openCreate} disabled={busy || atLimit || noCategories} className="self-start">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo Produto
        </Button>
      </div>
      {(atLimit || noCategories) && (
        <p className="text-sm text-danger">
          {atLimit
            ? `O catálogo atingiu o limite de ${LIMITS.maxProducts} produtos.`
            : 'Cadastre ao menos uma categoria no arquivo do catálogo antes de adicionar produtos.'}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <form role="search" onSubmit={(e) => e.preventDefault()} className="relative flex-1">
          <label htmlFor="admin-busca" className="sr-only">
            Buscar produtos
          </label>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="admin-busca"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar produtos…"
            autoComplete="off"
            className="field rounded-xl pl-11"
          />
        </form>
        <div className="sm:w-48">
          <label htmlFor="admin-status" className="sr-only">
            Filtrar por status
          </label>
          <select
            id="admin-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as StatusFilter);
              setPage(1);
            }}
            className="field rounded-xl"
          >
            <option value="all">Todos</option>
            <option value="published">Publicados</option>
            <option value="hidden">Ocultos</option>
          </select>
        </div>
      </div>

      <p role="status" className="sr-only">
        {rows.length} {rows.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
      </p>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper px-6 py-10 text-center text-muted">
          {working.products.length === 0
            ? 'Nenhum produto cadastrado ainda. Use “Novo Produto” para começar.'
            : 'Nenhum produto corresponde à busca ou ao filtro.'}
        </div>
      ) : (
        <ProductTable
          rows={visibleRows}
          imageSrc={imageSrc}
          disabled={busy}
          onEdit={(product) => setEditor({ mode: 'edit', product })}
          onToggle={(product) => actions.toggleVisibility(product.id)}
          onRemove={setPendingRemoval}
        />
      )}

      <Pagination page={currentPage} pageCount={pageCount} onChange={setPage} />

      <ProductFormDialog
        target={editor}
        categories={working.categories}
        onUploadImage={actions.stageImage}
        imageSrc={imageSrc}
        onSave={(id, draft) => {
          actions.saveProduct(id, draft);
          if (id === null) {
            // O novo item tem a maior ordem: mostra-o (sem filtros) na última página.
            setQuery('');
            setStatus('all');
            setPage(Number.MAX_SAFE_INTEGER);
          }
        }}
        onClose={() => setEditor(null)}
      />

      <ConfirmDialog
        open={pendingRemoval !== null}
        title="Excluir produto?"
        confirmLabel="Excluir"
        tone="danger"
        onCancel={() => setPendingRemoval(null)}
        onConfirm={() => {
          if (pendingRemoval) actions.removeProduct(pendingRemoval.id);
          setPendingRemoval(null);
        }}
      >
        “{pendingRemoval?.name}” será removido do catálogo. A exclusão só é gravada quando você publicar, e
        até lá é possível descartar as alterações. Para apenas tirar o item da vitrine sem excluir, use a
        opção de ocultar.
      </ConfirmDialog>
    </>
  );
}
