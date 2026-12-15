import { describe, expect, it } from 'vitest';
import { CATALOG_PATH, loadConfig } from '../../functions/_shared/config';
import { ADMIN_ID, makeEnv } from './helpers';

describe('loadConfig', () => {
  it('aceita uma configuração completa e fixa o caminho do arquivo no código', () => {
    const result = loadConfig(makeEnv());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.github.path).toBe(CATALOG_PATH);
    expect(result.config.github.branch).toBe('main');
    expect([...result.config.adminIds]).toEqual([ADMIN_ID]);
  });

  it('usa "main" quando a branch não é informada', () => {
    const result = loadConfig(makeEnv({ GITHUB_BRANCH: undefined }));
    expect(result.ok && result.config.github.branch).toBe('main');
  });

  it('falha fechada quando falta qualquer variável obrigatória', () => {
    for (const key of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'ADMIN_USER_IDS', 'GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO'] as const) {
      const result = loadConfig(makeEnv({ [key]: '' }));
      expect(result.ok, key).toBe(false);
      if (!result.ok) expect(result.problems).toContain(key);
    }
  });

  it('só aceita UUIDs como administradores (e-mail é ignorado)', () => {
    expect(loadConfig(makeEnv({ ADMIN_USER_IDS: 'admin@example.com' })).ok).toBe(false);
    const mixed = loadConfig(makeEnv({ ADMIN_USER_IDS: `admin@example.com, ${ADMIN_ID.toUpperCase()} ` }));
    expect(mixed.ok && [...mixed.config.adminIds]).toEqual([ADMIN_ID]);
  });

  it.each([
    ['dono/outro', 'GITHUB_OWNER'],
    ['../x', 'GITHUB_REPO'],
  ])('rejeita nome de repositório inseguro (%s)', (value, key) => {
    const result = loadConfig(makeEnv({ [key]: value }));
    expect(result.ok).toBe(false);
  });

  it.each(['../main', 'feature//x', 'branch/', 'x.lock', '-main', 'a b'])('rejeita branch insegura (%s)', (branch) => {
    expect(loadConfig(makeEnv({ GITHUB_BRANCH: branch })).ok).toBe(false);
  });

  it('exige https na URL do Supabase (exceto localhost)', () => {
    expect(loadConfig(makeEnv({ SUPABASE_URL: 'http://projeto.supabase.co' })).ok).toBe(false);
    expect(loadConfig(makeEnv({ SUPABASE_URL: 'não é url' })).ok).toBe(false);
  });

  it('normaliza ALLOWED_ORIGIN e rejeita valores inválidos', () => {
    const ok = loadConfig(makeEnv({ ALLOWED_ORIGIN: 'https://a.example.com/, http://localhost:5173' }));
    expect(ok.ok && ok.config.allowedOrigins).toEqual(['https://a.example.com', 'http://localhost:5173']);
    expect(loadConfig(makeEnv({ ALLOWED_ORIGIN: 'ftp://x' })).ok).toBe(false);
  });

  it('o resultado de erro lista só nomes de variáveis, nunca valores', () => {
    const result = loadConfig(makeEnv({ GITHUB_TOKEN: '', GITHUB_OWNER: 'inválido/valor' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(JSON.stringify(result.problems)).not.toContain('inválido/valor');
  });
});
