import { describe, expect, it } from 'vitest';
import { translateAuthError } from './authErrors';

describe('translateAuthError', () => {
  it.each([
    ['Invalid login credentials', 'E-mail ou senha incorretos.'],
    ['Email not confirmed', 'Este e-mail ainda não foi confirmado. Verifique sua caixa de entrada.'],
    ['Email rate limit exceeded', 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'],
    ['Failed to fetch', 'Falha de conexão. Verifique sua internet e tente novamente.'],
    ['New password should be different from the old password.', 'A nova senha precisa ser diferente da senha atual.'],
    ['Auth session missing!', 'O link expirou. Solicite a recuperação de senha novamente.'],
  ])('traduz "%s"', (original, expected) => {
    expect(translateAuthError(original)).toBe(expected);
  });

  it('não expõe mensagens técnicas desconhecidas', () => {
    expect(translateAuthError('PGRST301: algo interno')).toBe(
      'Não foi possível concluir a operação. Tente novamente.',
    );
  });
});
