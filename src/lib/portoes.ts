export type Papel = "usuario" | "moderador" | "admin";

/** Papel que vale para os portões e menus: moderador bloqueado perde a moderação (o banco faz o mesmo em eh_moderador). */
export function papelEfetivo(papel: Papel | null | undefined, bloqueado: boolean): Papel {
  if (!papel) return "usuario";
  return papel === "moderador" && bloqueado ? "usuario" : papel;
}

export type EstadoUsuario =
  | { logado: false }
  | { logado: true; perfilCompleto: boolean; precisaTrocarSenha: boolean; papel: Papel };

/** Rotas que visitantes podem abrir (prefixos de segmento). */
export const ROTAS_PUBLICAS = ["/", "/entrar", "/cadastro", "/auth", "/termos", "/privacidade", "/receitas", "/pratos", "/explorar", "/exclusao-de-dados", "/api/locais", "/api/ingredientes", "/api/meta/exclusao-de-dados"];

/** Rotas que continuam abertas mesmo com portões pendentes (perfil/senha). Excluir a conta é um direito: não espera o perfil. */
const ROTAS_SEMPRE_LIVRES = ["/termos", "/privacidade", "/auth", "/perfil/excluir", "/exclusao-de-dados", "/api/meta/exclusao-de-dados", "/api/locais", "/api/ingredientes"];

function casa(caminho: string, prefixo: string): boolean {
  if (prefixo === "/") return caminho === "/";
  return caminho === prefixo || caminho.startsWith(prefixo + "/");
}

const algum = (caminho: string, lista: string[]) => lista.some((p) => casa(caminho, p));

/**
 * Para onde redirecionar quem tenta abrir `caminho`, ou `null` para deixar passar.
 * Ordem: login → troca de senha → perfil completo → papel no /admin.
 */
export function destinoPortao(estado: EstadoUsuario, caminho: string): string | null {
  if (!estado.logado) {
    return algum(caminho, ROTAS_PUBLICAS) ? null : `/entrar?volta=${encodeURIComponent(caminho)}`;
  }
  if (algum(caminho, ROTAS_SEMPRE_LIVRES)) return null;

  if (estado.precisaTrocarSenha) return casa(caminho, "/trocar-senha") ? null : "/trocar-senha";
  if (!estado.perfilCompleto) return casa(caminho, "/completar-perfil") ? null : "/completar-perfil";
  if (casa(caminho, "/completar-perfil")) return "/";
  if (casa(caminho, "/entrar") || casa(caminho, "/cadastro")) return "/"; // já entrou
  if (casa(caminho, "/admin") && estado.papel === "usuario") return "/";
  return null;
}
