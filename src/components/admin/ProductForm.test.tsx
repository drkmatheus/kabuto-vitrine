// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { StageImageResult } from '@/admin/AdminCatalogProvider';
import type { ProductDraft } from '@/domain/catalog';
import { makeCatalog } from '@/test/fixtures';
import ProductForm from './ProductForm';

const categories = makeCatalog().categories;
const empty: ProductDraft = {
  name: '',
  description: '',
  categoryId: 'entradas',
  imagePath: '',
  sortOrder: 5,
  published: true,
  featured: false,
};

const PHOTO_PATH = '/images/catalog/img-333333333333.jpg';
const photoFile = () => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'prato.jpg', { type: 'image/jpeg' });

function setup(
  initial: ProductDraft = empty,
  isNew = true,
  extra: { onUploadImage?: (file: File) => Promise<StageImageResult>; imageSrc?: (path: string) => string } = {},
) {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  const onUploadImage = extra.onUploadImage ?? vi.fn(async (): Promise<StageImageResult> => ({ ok: true, path: PHOTO_PATH }));
  render(
    <ProductForm
      categories={categories}
      initial={initial}
      isNew={isNew}
      onUploadImage={onUploadImage}
      imageSrc={extra.imageSrc}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />,
  );
  return { onSubmit, onCancel, onUploadImage, user: userEvent.setup() };
}

const photoButton = () => screen.getByRole('button', { name: /^(Escolher foto|Trocar foto|Enviando)/ });
const fileInput = () => screen.getByTestId('photo-input');

describe('ProductForm — validação por campo (T38)', () => {
  it('impede o envio e mostra uma mensagem por campo, com resumo focado', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Nome/)).toHaveAccessibleDescription('Informe o nome do produto.');
    expect(screen.getByLabelText(/^Nome/)).toBeInvalid();
    expect(screen.getByLabelText(/^Descrição/)).toHaveAccessibleDescription(/Informe a descrição do produto\./);
    expect(photoButton()).toHaveAccessibleDescription(/Escolha uma foto do prato\./);

    // Um único alerta (sem aninhamento) e o foco vai para o resumo que o contém.
    const summary = screen.getByRole('alert');
    expect(summary.parentElement).toHaveFocus();
    expect(within(summary).getByText('Corrija 3 campos:')).toBeInTheDocument();
  });

  it('o link do resumo leva o foco ao campo com erro', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));
    await user.click(within(screen.getByRole('alert')).getByRole('link', { name: 'Descrição' }));
    expect(screen.getByLabelText(/^Descrição/)).toHaveFocus();
  });

  it('o link "Foto do prato" do resumo leva o foco ao botão de escolher a foto', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));
    await user.click(within(screen.getByRole('alert')).getByRole('link', { name: 'Foto do prato' }));
    expect(photoButton()).toHaveFocus();
  });

  it('o erro some ao corrigir o campo', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));
    await user.type(screen.getByLabelText(/^Nome/), 'Risoto');
    expect(screen.getByLabelText(/^Nome/)).not.toBeInvalid();
  });

  it('o erro da foto some quando uma foto é enviada', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));
    expect(photoButton()).toHaveAccessibleDescription(/Escolha uma foto do prato\./);

    await user.upload(fileInput(), photoFile());
    await waitFor(() => expect(photoButton()).not.toHaveAccessibleDescription(/Escolha uma foto do prato\./));
  });

  it('rejeita preço inválido e imagem atual inválida (catálogo editado à mão)', async () => {
    const { user, onSubmit } = setup({
      ...empty,
      name: 'Prato',
      description: 'Bom prato',
      imagePath: 'https://x.com/a.png',
    });
    await user.type(screen.getByLabelText(/^Preço/), 'doze');
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Preço/)).toHaveAccessibleDescription(/Informe um valor válido, como 34,90\./);
    expect(photoButton()).toHaveAccessibleDescription(/A imagem atual não é válida\. Escolha outra foto\./);
  });

  it('envia o rascunho normalizado, com o caminho da foto enviada, quando tudo é válido', async () => {
    const { user, onSubmit, onUploadImage } = setup();
    await user.type(screen.getByLabelText(/^Nome/), '  Caipirinha  ');
    await user.type(screen.getByLabelText(/^Descrição/), 'Cachaça e limão.');
    await user.selectOptions(screen.getByLabelText(/^Categoria/), 'sobremesas');
    await user.type(screen.getByLabelText(/^Preço/), '19,90');
    await user.upload(fileInput(), photoFile());
    await screen.findByText(/Foto pronta/);
    await user.click(screen.getByLabelText('Mostrar em “Nossos destaques”'));
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));

    expect(onUploadImage).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Caipirinha',
      description: 'Cachaça e limão.',
      categoryId: 'sobremesas',
      imagePath: PHOTO_PATH,
      price: 19.9,
      sortOrder: 5,
      published: true,
      featured: true,
    });
  });

  it('preço é opcional', async () => {
    const { user, onSubmit } = setup({ ...empty, name: 'Prato', description: 'Bom', imagePath: '/images/catalog/p.jpg' });
    await user.click(screen.getByRole('button', { name: 'Adicionar ao rascunho' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.not.objectContaining({ price: expect.anything() }));
  });
});

describe('ProductForm — foto do prato (upload de imagem)', () => {
  it('sem foto: o botão convida a escolher e a prévia mostra um marcador', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Escolher foto' })).toBeInTheDocument();
    expect(screen.queryByAltText('Pré-visualização da foto do prato')).not.toBeInTheDocument();
  });

  it('com foto: o botão passa a "Trocar foto" e a prévia aparece', () => {
    setup({ ...empty, imagePath: '/images/catalog/p.jpg' });
    expect(screen.getByRole('button', { name: 'Trocar foto' })).toBeInTheDocument();
    expect(screen.getByAltText('Pré-visualização da foto do prato')).toHaveAttribute('src', '/images/catalog/p.jpg');
  });

  it('a prévia usa o endereço resolvido (foto local ainda não publicada)', () => {
    setup({ ...empty, imagePath: PHOTO_PATH }, true, {
      imageSrc: (path) => (path === PHOTO_PATH ? 'data:image/jpeg;base64,AAAA' : path),
    });
    expect(screen.getByAltText('Pré-visualização da foto do prato')).toHaveAttribute('src', 'data:image/jpeg;base64,AAAA');
  });

  it('escolher a foto envia o arquivo, mostra a prévia e avisa que só vai ao site ao publicar', async () => {
    const { user, onUploadImage } = setup(empty, true, {
      imageSrc: (path) => (path === PHOTO_PATH ? 'data:image/jpeg;base64,AAAA' : path),
    });
    const file = photoFile();

    await user.upload(fileInput(), file);

    expect(onUploadImage).toHaveBeenCalledWith(file);
    expect(await screen.findByText('Foto pronta. Ela só vai para o site quando você publicar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trocar foto' })).toBeInTheDocument();
    expect(screen.getByAltText('Pré-visualização da foto do prato')).toHaveAttribute('src', 'data:image/jpeg;base64,AAAA');
  });

  it('o botão abre o seletor de arquivos', async () => {
    const { user } = setup();
    const clicked = vi.fn();
    fileInput().addEventListener('click', clicked);
    await user.click(screen.getByRole('button', { name: 'Escolher foto' }));
    expect(clicked).toHaveBeenCalledOnce();
  });

  it('durante o envio: mostra "Enviando…", bloqueia o salvar e não abre outro seletor', async () => {
    let finish!: (result: StageImageResult) => void;
    const onUploadImage = vi.fn(() => new Promise<StageImageResult>((resolve) => (finish = resolve)));
    const { user } = setup({ ...empty, name: 'Prato', description: 'Bom' }, true, { onUploadImage });

    await user.upload(fileInput(), photoFile());

    const busyButton = await screen.findByRole('button', { name: 'Enviando…' });
    expect(busyButton).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('Enviando a foto…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar ao rascunho' })).toBeDisabled();

    const clicked = vi.fn();
    fileInput().addEventListener('click', clicked);
    await user.click(busyButton);
    expect(clicked).not.toHaveBeenCalled();

    await act(async () => finish({ ok: true, path: PHOTO_PATH }));
    expect(screen.getByRole('button', { name: 'Adicionar ao rascunho' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Trocar foto' })).toBeInTheDocument();
  });

  it('falha no envio: mostra o motivo, mantém a foto anterior e não bloqueia o formulário', async () => {
    const onUploadImage = vi.fn(async (): Promise<StageImageResult> => ({ ok: false, message: 'Esse arquivo não é uma imagem.' }));
    const { user } = setup({ ...empty, imagePath: '/images/catalog/antiga.jpg' }, false, { onUploadImage });

    await user.upload(fileInput(), photoFile());

    expect(await screen.findByRole('alert')).toHaveTextContent('Esse arquivo não é uma imagem.');
    expect(screen.getByAltText('Pré-visualização da foto do prato')).toHaveAttribute('src', '/images/catalog/antiga.jpg');
    expect(screen.getByRole('button', { name: 'Salvar no rascunho' })).toBeEnabled();
  });

  it('erro inesperado no envio também vira mensagem (nunca trava a tela)', async () => {
    const onUploadImage = vi.fn(async (): Promise<StageImageResult> => {
      throw new Error('boom');
    });
    const { user } = setup(empty, true, { onUploadImage });

    await user.upload(fileInput(), photoFile());

    expect(await screen.findByRole('alert')).toHaveTextContent(/Não foi possível enviar a foto/);
    expect(screen.getByRole('button', { name: 'Adicionar ao rascunho' })).toBeEnabled();
  });

  it('tentar de novo depois de um erro limpa a mensagem anterior', async () => {
    const onUploadImage = vi
      .fn<(file: File) => Promise<StageImageResult>>()
      .mockResolvedValueOnce({ ok: false, message: 'Falha de conexão.' })
      .mockResolvedValueOnce({ ok: true, path: PHOTO_PATH });
    const { user } = setup(empty, true, { onUploadImage });

    await user.upload(fileInput(), photoFile());
    expect(await screen.findByRole('alert')).toHaveTextContent('Falha de conexão.');

    await user.upload(fileInput(), photoFile());
    await screen.findByText(/Foto pronta/);
    expect(screen.queryByText('Falha de conexão.')).not.toBeInTheDocument();
  });
});

describe('ProductForm — edição (T35)', () => {
  const existing: ProductDraft = {
    name: 'Steak Angus',
    description: 'Corte nobre.',
    categoryId: 'entradas',
    imagePath: '/images/catalog/steak.jpg',
    price: 89.9,
    sortOrder: 3,
    published: false,
    featured: true,
  };

  it('carrega os valores atuais', () => {
    setup(existing, false);
    expect(screen.getByLabelText(/^Nome/)).toHaveValue('Steak Angus');
    expect(screen.getByLabelText(/^Preço/)).toHaveValue('89,90');
    expect(screen.getByLabelText('Visível na vitrine')).not.toBeChecked();
    expect(screen.getByLabelText('Mostrar em “Nossos destaques”')).toBeChecked();
    expect(screen.getByRole('button', { name: 'Salvar no rascunho' })).toBeInTheDocument();
  });

  it('permite tornar visível e salvar', async () => {
    const { user, onSubmit } = setup(existing, false);
    await user.click(screen.getByLabelText('Visível na vitrine'));
    await user.click(screen.getByRole('button', { name: 'Salvar no rascunho' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ published: true, price: 89.9 }));
  });

  it('trocar a foto de um produto existente grava o novo caminho', async () => {
    const { user, onSubmit } = setup(existing, false);
    await user.upload(fileInput(), photoFile());
    await screen.findByText(/Foto pronta/);
    await user.click(screen.getByRole('button', { name: 'Salvar no rascunho' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ imagePath: PHOTO_PATH }));
  });

  it('cancelar não envia nada', async () => {
    const { user, onSubmit, onCancel } = setup(existing, false);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('todos os campos têm rótulo associado', () => {
    setup(existing, false);
    for (const control of [...screen.getAllByRole('textbox'), ...screen.getAllByRole('combobox'), ...screen.getAllByRole('checkbox')]) {
      expect(control).toHaveAccessibleName();
    }
    expect(screen.getByRole('group', { name: /Foto do prato/ })).toBeInTheDocument();
  });
});
