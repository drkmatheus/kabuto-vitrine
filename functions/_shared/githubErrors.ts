/** Traduz uma falha do GitHub na resposta padronizada da API (T52). */
import type { GithubFailure } from './github';
import { errorResponse } from './http';

export function githubFailureResponse(failure: GithubFailure): Response {
  switch (failure) {
    case 'not_found':
      return errorResponse('not_found');
    case 'conflict':
      return errorResponse('conflict');
    case 'rate_limited':
      return errorResponse('rate_limited');
    case 'forbidden':
      return errorResponse(
        'upstream_error',
        'O GitHub recusou o acesso. Verifique as permissões do token configurado no servidor.',
      );
    default:
      return errorResponse('upstream_error', 'Não foi possível comunicar com o GitHub. Tente novamente.');
  }
}
