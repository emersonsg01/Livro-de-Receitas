/** Traduz erros do Supabase Auth para mensagens em português. */
export function traduzirErroAuth(erro: { code?: string; message?: string } | null | undefined): string {
  switch (erro?.code) {
    case "invalid_credentials": return "E-mail ou senha incorretos.";
    case "email_not_confirmed": return "Confirme seu e-mail antes de entrar.";
    case "user_already_exists":
    case "email_exists": return "Já existe uma conta com este e-mail. Tente entrar.";
    case "weak_password": return "A senha precisa ter pelo menos 8 caracteres.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit": return "Muitas tentativas. Aguarde um pouco e tente de novo.";
    case "same_password": return "A nova senha precisa ser diferente da atual.";
    default: return "Não foi possível concluir agora. Tente de novo em instantes.";
  }
}
