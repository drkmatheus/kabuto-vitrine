// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminGate from '@/components/admin/AdminGate';
import { AuthContext } from '@/lib/auth';
import { adminFetchCatalog, adminPublishCatalog, adminUploadImage } from '@/lib/catalogApi';
import { preparePhoto } from '@/lib/imageProcessing';
import type { ProductDraft } from '@/domain/catalog';
import { makeCatalog } from '@/test/fixtures';
import { makeAuth } from '@/test/render';
import { AdminCatalogProvider, useAdminCatalog, type AdminCatalogValue } from './AdminCatalogProvider';

vi.mock('@/lib/catalogApi', () => ({
  adminFetchCatalog: vi.fn(),
  adminPublishCatalog: vi.fn(),
  adminUploadImage: vi.fn(),
}));
// Reduzir a foto usa canvas (só existe no navegador); aqui basta devolver um resultado.
vi.mock('@/lib/imageProcessing', () => ({ preparePhoto: vi.fn() }));
// A verificação de deploy tem teste próprio; aqui ela só precisa ficar quieta.
vi.mock('./useDeployWatch', () => ({ useDeployWatch: () => 'waiting' }));

const fetchMock = vi.mocked(adminFetchCatalog);
const publishMock = vi.mocked(adminPublishCatalog);
const uploadMock = vi.mocked(adminUploadImage);
const prepareMock = vi.mocked(preparePhoto);
const V1 = 'a'.repeat(40);
const V2 = 'b'.repeat(40);
const V3 = 'c'.repeat(40);

const snapshot = (catalog = makeCatalog(), version = V1) => ({ ok: true as const, data: { catalog, version } });

/** O valor mais recente do contexto, para os testes chamarem as ações diretamente. */
const latest: { current: AdminCatalogValue | null } = { current: null };
const api = () => latest.current!;

function Probe() {
  const value = useAdminCatalog();
  latest.current = value;
  const { state, dirty, diff, actions } = value;
  return (
    <div>
      <p data-testid="phase">{state.phase}</p>
      <p data-testid="dirty">{String(dirty)}</p>
      <p data-testid="publish">{state.publish.kind}</p>
      <p data-testid="version">{state.version}</p>
      <p data-testid="hidden">{diff.hidden.map((p) => p.id).join(',')}</p>
      <p data-testid="price">{state.working.products.find((p) => p.id === 'bruschetta-classica')?.price}</p>
      <button onClick={() => actions.toggleVisibility('petit-gateau')}>ocultar</button>
      <button onClick={() => void actions.publish()}>publicar</button>
    </div>
  );
}

function mount(token: string) {
  const tree = (t: string) => (
    <AuthContext.Provider value={makeAuth({ accessToken: t })}>
      <MemoryRouter>
        <AdminCatalogProvider>
          <Probe />
        </AdminCatalogProvider>
      </MemoryRouter>
    </AuthContext.Provider>
  );
  const view = render(tree(token));
  return { rerenderWithToken: (t: string) => view.rerender(tree(t)) };
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockResolvedValue(snapshot());
});

describe('carregamento e rascunho (T33/T39)', () => {
  it('carrega o catálogo com o token da sessão', async () => {
    mount('token-1');
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));
    expect(fetchMock).toHaveBeenCalledWith('token-1');
    expect(screen.getByTestId('dirty')).toHaveTextContent('false');
  });

  it('REGRESSÃO: renovar o token do Supabase não recarrega o catálogo nem apaga o rascunho', async () => {
    const user = userEvent.setup();
    const { rerenderWithToken } = mount('token-1');
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));

    await user.click(screen.getByText('ocultar'));
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');

    rerenderWithToken('token-2-renovado');
    rerenderWithToken('token-3-renovado');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
    expect(screen.getByTestId('hidden')).toHaveTextContent('petit-gateau');
  });

  it('usa o token mais recente ao publicar', async () => {
    const user = userEvent.setup();
    publishMock.mockResolvedValue({ ok: true, data: { ok: true, committed: true, version: V2, commitSha: null, commitUrl: null } });
    const { rerenderWithToken } = mount('token-1');
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));

    await user.click(screen.getByText('ocultar'));
    rerenderWithToken('token-renovado');
    await user.click(screen.getByText('publicar'));

    expect(publishMock).toHaveBeenCalledWith('token-renovado', expect.anything(), V1, []);
  });
});

describe('publicação (T55/T56)', () => {
  it('sucesso: envia o rascunho com a versão base, limpa o rascunho e guarda a nova versão', async () => {
    const user = userEvent.setup();
    publishMock.mockResolvedValue({ ok: true, data: { ok: true, committed: true, version: V2, commitSha: 'x', commitUrl: 'u' } });
    mount('t');
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));

    await user.click(screen.getByText('ocultar'));
    await user.click(screen.getByText('publicar'));

    await waitFor(() => expect(screen.getByTestId('publish')).toHaveTextContent('saved'));
    const [, sentCatalog, sentVersion] = publishMock.mock.calls[0]!;
    expect(sentVersion).toBe(V1);
    expect(sentCatalog.products.find((p) => p.id === 'petit-gateau')?.published).toBe(false);
    expect(screen.getByTestId('dirty')).toHaveTextContent('false');
    expect(screen.getByTestId('version')).toHaveTextContent(V2);
  });

  it('falha: o rascunho é preservado', async () => {
    const user = userEvent.setup();
    publishMock.mockResolvedValue({ ok: false, status: 502, code: 'upstream_error', message: 'GitHub fora do ar' });
    mount('t');
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));

    await user.click(screen.getByText('ocultar'));
    await user.click(screen.getByText('publicar'));

    await waitFor(() => expect(screen.getByTestId('publish')).toHaveTextContent('failed'));
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
    expect(screen.getByTestId('version')).toHaveTextContent(V1);
  });

  it('conflito: busca a versão nova e reaplica o rascunho por cima (T51)', async () => {
    const user = userEvent.setup();
    const remote = makeCatalog();
    remote.products.find((p) => p.id === 'bruschetta-classica')!.price = 50;
    fetchMock.mockResolvedValueOnce(snapshot()).mockResolvedValueOnce(snapshot(remote, V3));
    publishMock.mockResolvedValue({ ok: false, status: 409, code: 'conflict', message: 'conflito' });
    mount('t');
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));

    await user.click(screen.getByText('ocultar'));
    await user.click(screen.getByText('publicar'));

    await waitFor(() => expect(screen.getByTestId('version')).toHaveTextContent(V3));
    expect(screen.getByTestId('price')).toHaveTextContent('50'); // o que o outro publicou
    expect(screen.getByTestId('hidden')).toHaveTextContent('petit-gateau'); // o que eu fiz
  });

  it('não dispara duas publicações ao mesmo tempo', async () => {
    const user = userEvent.setup();
    let release!: () => void;
    publishMock.mockReturnValue(
      new Promise((resolve) => {
        release = () => resolve({ ok: true, data: { ok: true, committed: true, version: V2, commitSha: null, commitUrl: null } });
      }),
    );
    mount('t');
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));
    await user.click(screen.getByText('ocultar'));

    await user.click(screen.getByText('publicar'));
    await user.click(screen.getByText('publicar'));
    expect(publishMock).toHaveBeenCalledTimes(1);
    await act(async () => release());
  });
});

describe('fotos do prato (upload de imagem)', () => {
  const PATH = '/images/catalog/img-333333333333.jpg';
  const SHA = '3'.repeat(40);
  const file = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'prato.jpg', { type: 'image/jpeg' });
  const published = { ok: true as const, data: { ok: true as const, committed: true, version: V2, commitSha: null, commitUrl: null } };

  beforeEach(() => {
    prepareMock.mockResolvedValue({ ok: true, blob: new Blob(['jpeg'], { type: 'image/jpeg' }), dataUrl: 'data:image/jpeg;base64,AAAA' });
    uploadMock.mockResolvedValue({ ok: true, data: { ok: true, path: PATH, blobSha: SHA, bytes: 4 } });
    publishMock.mockResolvedValue(published);
  });

  async function ready(token = 't') {
    mount(token);
    await waitFor(() => expect(screen.getByTestId('phase')).toHaveTextContent('ready'));
  }

  const stage = async () => {
    let result!: Awaited<ReturnType<AdminCatalogValue['actions']['stageImage']>>;
    await act(async () => {
      result = await api().actions.stageImage(file);
    });
    return result;
  };

  /** Novo produto que usa a foto enviada. */
  const useNewPhotoInProduct = () => {
    const draft: ProductDraft = {
      name: 'Prato Novo',
      description: 'Um prato novo.',
      categoryId: 'entradas',
      imagePath: PATH,
      sortOrder: 9,
      published: true,
      featured: false,
    };
    return act(() => api().actions.saveProduct(null, draft));
  };

  it('reduz a foto, envia o JPEG com o token da sessão e devolve o caminho do servidor', async () => {
    await ready('token-da-sessao');
    const result = await stage();

    expect(result).toEqual({ ok: true, path: PATH });
    expect(prepareMock).toHaveBeenCalledWith(file);
    expect(uploadMock).toHaveBeenCalledWith('token-da-sessao', expect.any(Blob));
  });

  it('enviar a foto NÃO altera o rascunho nem conta como alteração não publicada', async () => {
    await ready();
    await stage();
    expect(screen.getByTestId('dirty')).toHaveTextContent('false');
    expect(api().pendingImages).toEqual([]); // nenhum produto a usa ainda
  });

  it('a prévia local passa a valer para o caminho da foto enviada', async () => {
    await ready();
    expect(api().imageSrc(PATH)).toBe(PATH);
    await stage();
    expect(api().imageSrc(PATH)).toBe('data:image/jpeg;base64,AAAA');
    expect(api().imageSrc('/images/catalog/outra.svg')).toBe('/images/catalog/outra.svg');
  });

  it('publicar inclui a foto usada pelo rascunho', async () => {
    const user = userEvent.setup();
    await ready();
    await stage();
    await useNewPhotoInProduct();
    expect(api().pendingImages).toEqual([{ path: PATH, blobSha: SHA }]);

    await user.click(screen.getByText('publicar'));

    await waitFor(() => expect(screen.getByTestId('publish')).toHaveTextContent('saved'));
    const [, sentCatalog, , sentImages] = publishMock.mock.calls[0]!;
    expect(sentImages).toEqual([{ path: PATH, blobSha: SHA }]);
    expect(sentCatalog.products.some((p) => p.imagePath === PATH)).toBe(true);
  });

  it('foto enviada e abandonada (nenhum produto a usa) não vai na publicação', async () => {
    const user = userEvent.setup();
    await ready();
    await stage();
    await user.click(screen.getByText('ocultar')); // há algo a publicar, mas sem usar a foto
    await user.click(screen.getByText('publicar'));

    await waitFor(() => expect(screen.getByTestId('publish')).toHaveTextContent('saved'));
    expect(publishMock.mock.calls[0]![3]).toEqual([]);
  });

  it('depois de publicar, a prévia continua (o deploy ainda não terminou) e a foto não é reenviada', async () => {
    const user = userEvent.setup();
    await ready();
    await stage();
    await useNewPhotoInProduct();
    await user.click(screen.getByText('publicar'));
    await waitFor(() => expect(screen.getByTestId('publish')).toHaveTextContent('saved'));

    expect(api().imageSrc(PATH)).toBe('data:image/jpeg;base64,AAAA');
    expect(api().pendingImages).toEqual([]);
  });

  it('falha ao publicar mantém a foto para a próxima tentativa, sem reenviar', async () => {
    const user = userEvent.setup();
    publishMock.mockResolvedValueOnce({ ok: false, status: 502, code: 'upstream_error', message: 'GitHub fora do ar' });
    await ready();
    await stage();
    await useNewPhotoInProduct();
    await user.click(screen.getByText('publicar'));
    await waitFor(() => expect(screen.getByTestId('publish')).toHaveTextContent('failed'));

    expect(api().pendingImages).toEqual([{ path: PATH, blobSha: SHA }]);
    await user.click(screen.getByText('publicar'));
    await waitFor(() => expect(screen.getByTestId('publish')).toHaveTextContent('saved'));
    expect(publishMock.mock.calls[1]![3]).toEqual([{ path: PATH, blobSha: SHA }]);
    expect(uploadMock).toHaveBeenCalledTimes(1);
  });

  it('descartar as alterações descarta também a prévia das fotos não publicadas', async () => {
    await ready();
    await stage();
    await useNewPhotoInProduct();
    act(() => api().actions.discard());

    expect(api().imageSrc(PATH)).toBe(PATH);
    expect(api().pendingImages).toEqual([]);
  });

  it('foto que não pôde ser preparada: devolve a mensagem e não envia nada', async () => {
    prepareMock.mockResolvedValue({ ok: false, message: 'Esse arquivo não é uma imagem.' });
    await ready();

    expect(await stage()).toEqual({ ok: false, message: 'Esse arquivo não é uma imagem.' });
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it('falha no envio: devolve a mensagem do servidor e não registra a foto', async () => {
    uploadMock.mockResolvedValue({ ok: false, status: 502, code: 'upstream_error', message: 'GitHub recusou o acesso.' });
    await ready();

    expect(await stage()).toEqual({ ok: false, message: 'GitHub recusou o acesso.' });
    expect(api().imageSrc(PATH)).toBe(PATH);
  });

  it('sem sessão: pede para entrar de novo, sem preparar nem enviar', async () => {
    mount('');
    await waitFor(() => expect(screen.getByTestId('phase')).toBeInTheDocument());

    const result = await api().actions.stageImage(file);
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.message).toMatch(/sessão expirou/);
    expect(prepareMock).not.toHaveBeenCalled();
    expect(uploadMock).not.toHaveBeenCalled();
  });
});

describe('AdminGate — autorização (T41/T62)', () => {
  function gate() {
    render(
      <AuthContext.Provider value={makeAuth()}>
        <MemoryRouter initialEntries={['/admin']}>
          <AdminCatalogProvider>
            <Routes>
              <Route path="/admin" element={<AdminGate />}>
                <Route index element={<p>conteúdo do painel</p>} />
              </Route>
            </Routes>
          </AdminCatalogProvider>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
  }

  it('mostra o painel quando a Function autoriza', async () => {
    gate();
    expect(await screen.findByText('conteúdo do painel')).toBeInTheDocument();
  });

  it('403: usuário autenticado fora da lista vê "Acesso não autorizado" e nada mais', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403, code: 'forbidden', message: 'sem permissão' });
    gate();
    expect(await screen.findByRole('heading', { name: 'Acesso não autorizado' })).toBeInTheDocument();
    expect(screen.queryByText('conteúdo do painel')).not.toBeInTheDocument();
  });

  it('401: sessão expirada pede novo login', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, code: 'unauthorized', message: 'expirou' });
    gate();
    expect(await screen.findByText('Sua sessão expirou')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar novamente' })).toBeInTheDocument();
  });

  it('falha de rede oferece tentar de novo', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: null, code: 'network', message: 'Falha de conexão.' });
    gate();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('conteúdo do painel')).toBeInTheDocument();
  });
});
