import { SeletorLocal } from "./SeletorLocal";

export type ValoresPerfil = {
  nome?: string | null; sobrenome?: string | null; data_nascimento?: string | null;
  pais_codigo?: string | null; estado?: string | null; cidade?: string | null;
};

/** Campos compartilhados por /completar-perfil e /perfil. */
export function CamposPerfil({ paises, valores }: { paises: { codigo: string; nome: string }[]; valores: ValoresPerfil }) {
  return (
    <>
      <div className="linha-2">
        <div>
          <label className="campo-rotulo" htmlFor="nome">Nome</label>
          <input id="nome" name="nome" className="entrada" autoComplete="given-name" defaultValue={valores.nome ?? ""} required maxLength={60} />
        </div>
        <div>
          <label className="campo-rotulo" htmlFor="sobrenome">Sobrenome</label>
          <input id="sobrenome" name="sobrenome" className="entrada" autoComplete="family-name" defaultValue={valores.sobrenome ?? ""} required maxLength={60} />
        </div>
      </div>
      <label className="campo-rotulo" htmlFor="dataNascimento">Data de nascimento</label>
      <input id="dataNascimento" name="dataNascimento" type="date" className="entrada" autoComplete="bday" defaultValue={valores.data_nascimento ?? ""} required />
      <SeletorLocal paises={paises} inicial={{ paisCodigo: valores.pais_codigo, estado: valores.estado, cidade: valores.cidade }} />
    </>
  );
}
