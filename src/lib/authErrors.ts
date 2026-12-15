/** Mensagens de autenticação compreensíveis para o usuário (T28). */
export function translateAuthError(message: string): string {
  const text = message.toLowerCase();

  if (text.includes('invalid login credentials') || text.includes('invalid credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (text.includes('email not confirmed')) {
    return 'Este e-mail ainda não foi confirmado. Verifique sua caixa de entrada.';
  }
  if (text.includes('rate limit') || text.includes('too many') || text.includes('over_email_send_rate_limit')) {
    return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
  }
  if (text.includes('same password') || text.includes('different from the old')) {
    return 'A nova senha precisa ser diferente da senha atual.';
  }
  if (text.includes('password should be') || text.includes('weak password')) {
    return 'A senha é muito fraca. Use pelo menos 8 caracteres.';
  }
  if (text.includes('failed to fetch') || text.includes('network') || text.includes('fetch failed')) {
    return 'Falha de conexão. Verifique sua internet e tente novamente.';
  }
  if (text.includes('session') && (text.includes('missing') || text.includes('expired'))) {
    return 'O link expirou. Solicite a recuperação de senha novamente.';
  }
  return 'Não foi possível concluir a operação. Tente novamente.';
}
