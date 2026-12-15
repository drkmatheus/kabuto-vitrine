// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { AdminCatalogContext, type AdminCatalogValue } from '@/admin/AdminCatalogProvider';
import { initialAdminState } from '@/admin/adminState';
import { diffCatalog } from '@/domain/catalogDraft';
import { makeCatalog } from '@/test/fixtures';
import PublishReviewDialog from './PublishReviewDialog';

const PHOTO = '/images/catalog/img-333333333333.jpg';
const PREVIEW = 'data:image/jpeg;base64,AAAA';

function renderDialog(options: { withPhoto: boolean }) {
  const base = makeCatalog();
  const working = makeCatalog();
  if (options.withPhoto) {
    working.products = working.products.map((p) => (p.id === 'petit-gateau' ? { ...p, imagePath: PHOTO } : p));
  }
  const value: AdminCatalogValue = {
    state: { ...initialAdminState, phase: 'ready', base, working },
    diff: diffCatalog(base, working),
    dirty: true,
    deploy: 'idle',
    reviewOpen: true,
    pendingImages: options.withPhoto ? [{ path: PHOTO, blobSha: '3'.repeat(40) }] : [],
    imageSrc: (path) => (path === PHOTO ? PREVIEW : path),
    actions: {
      reload: vi.fn(),
      saveProduct: vi.fn(),
      stageImage: vi.fn(),
      toggleVisibility: vi.fn(),
      removeProduct: vi.fn(),
      discard: vi.fn(),
      publish: vi.fn(),
      dismissPublishStatus: vi.fn(),
      openReview: vi.fn(),
      closeReview: vi.fn(),
    },
  };
  render(
    <AdminCatalogContext.Provider value={value}>
      <PublishReviewDialog />
    </AdminCatalogContext.Provider>,
  );
}

describe('PublishReviewDialog — fotos novas', () => {
  it('lista os pratos que ganharam foto nova, com a prévia local', () => {
    renderDialog({ withPhoto: true });

    const heading = screen.getByRole('heading', { name: 'Fotos novas (1)' });
    const section = heading.closest('section')!;
    expect(within(section).getByText('Petit Gâteau')).toBeInTheDocument();
    expect(section.querySelector('img')).toHaveAttribute('src', PREVIEW);
  });

  it('sem fotos novas, a seção não aparece', () => {
    renderDialog({ withPhoto: false });
    expect(screen.queryByRole('heading', { name: /Fotos novas/ })).not.toBeInTheDocument();
  });

  it('a troca de foto aparece também como produto "Alterado"', () => {
    renderDialog({ withPhoto: true });
    expect(screen.getByRole('heading', { name: 'Alterados (1)' })).toBeInTheDocument();
  });
});
