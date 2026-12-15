// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeCatalog } from '@/test/fixtures';
import { renderApp } from '@/test/render';
import MenuPage from './MenuPage';

const ready = (catalog = makeCatalog()) => ({ status: 'ready' as const, catalog });
const articles = () => screen.queryAllByRole('article');
const names = () => articles().map((a) => within(a).getByRole('heading').textContent);

describe('MenuPage — listagem (T14/T15)', () => {
  it('mostra só os produtos publicados e o total', () => {
    renderApp(<MenuPage />, { catalog: ready() });
    expect(names()).toEqual(['Bruschetta Clássica', 'Risoto de Cogumelos', 'Petit Gâteau']);
    expect(screen.getByRole('status')).toHaveTextContent('3 itens no cardápio');
    expect(screen.queryByText('Prato Oculto')).not.toBeInTheDocument();
  });

  it('mostra preço formatado e destaque', () => {
    renderApp(<MenuPage />, { catalog: ready() });
    const risoto = screen.getByRole('article', { name: 'Risoto de Cogumelos' });
    expect(risoto).toHaveTextContent(/R\$\s*62,90/);
    expect(risoto).toHaveTextContent('Destaque');
  });

  it('lista as categorias como botões de alternância', () => {
    renderApp(<MenuPage />, { catalog: ready() });
    const group = screen.getByRole('group', { name: 'Filtrar por categoria' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Todos',
      'Entradas',
      'Pratos Principais',
      'Sobremesas',
    ]);
    expect(within(group).getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('MenuPage — filtro e pesquisa (T16–T18)', () => {
  it('filtra por categoria e volta a todas', async () => {
    const user = userEvent.setup();
    renderApp(<MenuPage />, { catalog: ready() });

    await user.click(screen.getByRole('button', { name: 'Entradas' }));
    expect(names()).toEqual(['Bruschetta Clássica']);
    expect(screen.getByRole('button', { name: 'Entradas' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('1 item encontrado em Entradas');

    await user.click(screen.getByRole('button', { name: 'Todos' }));
    expect(articles()).toHaveLength(3);
  });

  it('pesquisa sem diferenciar maiúsculas nem acentos', async () => {
    const user = userEvent.setup();
    renderApp(<MenuPage />, { catalog: ready() });

    await user.type(screen.getByRole('searchbox', { name: 'Pesquisar no cardápio' }), 'GATEAU');
    expect(names()).toEqual(['Petit Gâteau']);
  });

  it('combina pesquisa e categoria', async () => {
    const user = userEvent.setup();
    renderApp(<MenuPage />, { catalog: ready() });

    await user.type(screen.getByRole('searchbox'), 'cogumelos');
    await user.click(screen.getByRole('button', { name: 'Entradas' }));
    expect(screen.getByText('Nenhum item encontrado')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pratos Principais' }));
    expect(names()).toEqual(['Risoto de Cogumelos']);
    expect(screen.getByRole('status')).toHaveTextContent('1 item encontrado em Pratos Principais para “cogumelos”');
  });

  it('sem resultados oferece limpar os filtros', async () => {
    const user = userEvent.setup();
    renderApp(<MenuPage />, { catalog: ready() });

    await user.type(screen.getByRole('searchbox'), 'xyzzy');
    expect(articles()).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(articles()).toHaveLength(3);
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('categoria sem produtos publicados mostra mensagem própria (T20)', async () => {
    const user = userEvent.setup();
    const catalog = makeCatalog();
    catalog.categories.push({ id: 'bebidas', name: 'Bebidas', sortOrder: 4 });
    renderApp(<MenuPage />, { catalog: ready(catalog) });

    await user.click(screen.getByRole('button', { name: 'Bebidas' }));
    expect(screen.getByText('Ainda não há itens em Bebidas')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver todos os itens' }));
    expect(articles()).toHaveLength(3);
  });
});

describe('MenuPage — estados (T12/T20)', () => {
  it('carregando: anuncia o estado e não mostra produtos', () => {
    renderApp(<MenuPage />, { catalog: { status: 'loading' } });
    expect(screen.getByText('Carregando cardápio…')).toBeInTheDocument();
    expect(articles()).toHaveLength(0);
  });

  it('erro: mostra a mensagem e permite tentar de novo', async () => {
    const user = userEvent.setup();
    const reload = vi.fn();
    renderApp(<MenuPage />, { catalog: { status: 'error', message: 'Sem conexão.' }, reload });

    expect(screen.getByRole('alert')).toHaveTextContent('Sem conexão.');
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('catálogo sem nada publicado não mostra filtros', () => {
    const catalog = makeCatalog({ products: [] });
    renderApp(<MenuPage />, { catalog: ready(catalog) });
    expect(screen.getByText('O cardápio está sendo preparado')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });
});

describe('MenuPage — detalhes (T19/T21)', () => {
  it('abre o diálogo com nome, descrição e preço, e fecha', async () => {
    const user = userEvent.setup();
    renderApp(<MenuPage />, { catalog: ready() });

    await user.click(screen.getByRole('button', { name: 'Ver detalhes de Risoto de Cogumelos' }));
    const dialog = screen.getByRole('dialog', { name: 'Risoto de Cogumelos' });
    expect(dialog).toHaveTextContent('Arroz arbóreo, cogumelos frescos e parmesão.');
    expect(dialog).toHaveTextContent('Pratos Principais');
    expect(dialog).toHaveTextContent(/R\$\s*62,90/);

    await user.click(within(dialog).getByRole('button', { name: 'Fechar detalhes' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('toda imagem tem texto alternativo', () => {
    renderApp(<MenuPage />, { catalog: ready() });
    for (const img of screen.getAllByRole('img')) expect(img).toHaveAccessibleName();
  });

  it('imagem que falha mostra alternativa em texto', async () => {
    renderApp(<MenuPage />, { catalog: ready() });
    const img = screen.getByAltText('Imagem de Bruschetta Clássica');
    img.dispatchEvent(new Event('error'));
    expect(await screen.findByRole('img', { name: 'Imagem de Bruschetta Clássica indisponível' })).toBeInTheDocument();
  });

  it('tem um único h1 e a hierarquia de títulos não pula níveis', () => {
    renderApp(<MenuPage />, { catalog: ready() });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const levels = screen.getAllByRole('heading', { hidden: true }).map((h) => Number(h.tagName[1]));
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]!).toBeLessThanOrEqual(1);
    });
  });
});
