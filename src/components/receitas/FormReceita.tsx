"use client";

import { startTransition, useActionState, useState } from "react";
import { SeletorIngredientes, type IngredienteEscolhido } from "@/components/receitas/SeletorIngredientes";
import { CATEGORIAS, DIFICULDADES, ROTULO_CATEGORIA, ROTULO_DIFICULDADE } from "@/lib/receitas/tipos";

export type EstadoReceita = { erro?: string; campos?: Record<string, string> };

export type LinhaIngrediente = { id: number; nome: string; qtd: string; un: string; obs: string; opc: boolean };

export type ValoresReceita = {
  titulo?: string; nomeOriginal?: string; descricao?: string; paisCodigo?: string; tipo?: string; categoria?: string;
  porcoes?: string; tempoPreparo?: string; tempoCozimento?: string; dificuldade?: string; dicas?: string; pratoId?: string;
  ingredientes?: LinhaIngrediente[]; passos?: string[];
};

type Props = {
  acao: (estado: EstadoReceita, form: FormData) => Promise<EstadoReceita>;
  paises: { codigo: string; nome: string }[];
  pratos: { id: number; nome: string }[];
  inicial?: ValoresReceita;
  rotuloEnviar: string;
  mostrarCamera?: boolean;
};

function Erro({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p className="erro" id={id}>{msg}</p> : null;
}

/**
 * Formulário de receita (adicionar, editar e edição pela moderação).
 * O envio é por transição (sem reset do formulário), então o que foi digitado fica quando há erro.
 */
export function FormReceita({ acao, paises, pratos, inicial = {}, rotuloEnviar, mostrarCamera = false }: Props) {
  const [estado, despachar, enviando] = useActionState<EstadoReceita, FormData>(acao, {});
  const [linhas, setLinhas] = useState<LinhaIngrediente[]>(inicial.ingredientes ?? []);
  const [passos, setPassos] = useState<string[]>(inicial.passos?.length ? inicial.passos : [""]);
  const c = estado.campos ?? {};
  const desc = (k: string) => (c[k] ? `erro-${k}` : undefined);

  function aoMudarIngredientes(lista: IngredienteEscolhido[]) {
    setLinhas((atuais) => lista.map((e) => atuais.find((l) => l.id === e.id) ?? { id: e.id, nome: e.nome, qtd: "", un: "", obs: "", opc: false }));
  }
  function mudarLinha(id: number, campo: keyof LinhaIngrediente, valor: string | boolean) {
    setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, [campo]: valor } : l)));
  }

  return (
    <form
      className="form-receita" noValidate aria-busy={enviando}
      onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => despachar(f)); }}
    >
      {mostrarCamera && (
        <p className="meta">
          <button type="button" className="btn btn-sec" disabled aria-describedby="camera-breve">📷 Fotografar página</button>{" "}
          <span id="camera-breve">Em breve: fotografe a página de um livro e o formulário já vem preenchido.</span>
        </p>
      )}

      <fieldset className="cartao linho">
        <legend>Sobre a receita</legend>
        <label className="campo-rotulo" htmlFor="titulo">Nome da receita</label>
        <input id="titulo" name="titulo" className="entrada" defaultValue={inicial.titulo} maxLength={120} required aria-invalid={!!c.titulo} aria-describedby={desc("titulo")} />
        <Erro id="erro-titulo" msg={c.titulo} />

        <label className="campo-rotulo" htmlFor="nomeOriginal">Nome no idioma original (opcional)</label>
        <input id="nomeOriginal" name="nomeOriginal" className="entrada" defaultValue={inicial.nomeOriginal} maxLength={120} />

        <label className="campo-rotulo" htmlFor="descricao">Descrição curta (opcional)</label>
        <textarea id="descricao" name="descricao" className="entrada" rows={2} defaultValue={inicial.descricao} maxLength={500} />

        <div className="grade-campos">
          <div>
            <label className="campo-rotulo" htmlFor="paisCodigo">País</label>
            <select id="paisCodigo" name="paisCodigo" className="entrada" defaultValue={inicial.paisCodigo ?? ""} aria-invalid={!!c.paisCodigo} aria-describedby={desc("paisCodigo")}>
              <option value="">Escolha o país</option>
              {paises.map((p) => <option key={p.codigo} value={p.codigo}>{p.nome}</option>)}
            </select>
            <Erro id="erro-paisCodigo" msg={c.paisCodigo} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="categoria">Categoria</label>
            <select id="categoria" name="categoria" className="entrada" defaultValue={inicial.categoria ?? ""} aria-invalid={!!c.categoria} aria-describedby={desc("categoria")}>
              <option value="">Escolha a categoria</option>
              {CATEGORIAS.map((k) => <option key={k} value={k}>{ROTULO_CATEGORIA[k]}</option>)}
            </select>
            <Erro id="erro-categoria" msg={c.categoria} />
          </div>
        </div>

        <fieldset className="sem-borda" aria-describedby={desc("tipo")}>
          <legend className="campo-rotulo">Tipo</legend>
          <div className="seg">
            <label><input type="radio" name="tipo" value="salgado" defaultChecked={inicial.tipo === "salgado"} />Salgado</label>
            <label><input type="radio" name="tipo" value="doce" defaultChecked={inicial.tipo === "doce"} />Doce</label>
          </div>
          <Erro id="erro-tipo" msg={c.tipo} />
        </fieldset>

        <div className="grade-campos quatro">
          <div>
            <label className="campo-rotulo" htmlFor="porcoes">Porções</label>
            <input id="porcoes" name="porcoes" type="number" min={1} max={100} className="entrada" defaultValue={inicial.porcoes} aria-describedby={desc("porcoes")} />
            <Erro id="erro-porcoes" msg={c.porcoes} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="tempoPreparo">Preparo (min)</label>
            <input id="tempoPreparo" name="tempoPreparo" type="number" min={0} max={1440} className="entrada" defaultValue={inicial.tempoPreparo} aria-describedby={desc("tempoPreparo")} />
            <Erro id="erro-tempoPreparo" msg={c.tempoPreparo} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="tempoCozimento">Cozimento (min)</label>
            <input id="tempoCozimento" name="tempoCozimento" type="number" min={0} max={1440} className="entrada" defaultValue={inicial.tempoCozimento} aria-describedby={desc("tempoCozimento")} />
            <Erro id="erro-tempoCozimento" msg={c.tempoCozimento} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="dificuldade">Dificuldade</label>
            <select id="dificuldade" name="dificuldade" className="entrada" defaultValue={inicial.dificuldade ?? ""}>
              <option value="">—</option>
              {DIFICULDADES.map((d) => <option key={d} value={d}>{ROTULO_DIFICULDADE[d]}</option>)}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="cartao linho" aria-describedby={desc("ingredientes")}>
        <legend>Ingredientes</legend>
        <SeletorIngredientes
          rotulo="Ingredientes da receita" rotuloVisivel nomeCampo="ing_lista" mostrarChips={false}
          placeholder="Digite e escolha um ingrediente… (ex.: arroz, frango)"
          iniciais={linhas.map((l) => ({ id: l.id, nome: l.nome }))} aoMudar={aoMudarIngredientes}
        />
        <Erro id="erro-ingredientes" msg={c.ingredientes} />
        {linhas.length > 0 && (
          <ul className="linhas-ing" aria-label="Ingredientes escolhidos">
            {linhas.map((l) => (
              <li key={l.id}>
                <input type="hidden" name="ing_id" value={l.id} />
                <input type="hidden" name="ing_opc" value={l.opc ? "1" : ""} />
                <b>{l.nome}</b>
                <input name="ing_qtd" className="entrada" inputMode="decimal" placeholder="qtd." aria-label={`Quantidade de ${l.nome}`}
                  value={l.qtd} onChange={(e) => mudarLinha(l.id, "qtd", e.target.value)} />
                <input name="ing_un" className="entrada" placeholder="unidade" maxLength={20} aria-label={`Unidade de ${l.nome}`}
                  value={l.un} onChange={(e) => mudarLinha(l.id, "un", e.target.value)} />
                <input name="ing_obs" className="entrada" placeholder="observação (ex.: picado)" maxLength={80} aria-label={`Observação de ${l.nome}`}
                  value={l.obs} onChange={(e) => mudarLinha(l.id, "obs", e.target.value)} />
                <label className="caixa" style={{ marginTop: 0 }}>
                  <input type="checkbox" checked={l.opc} onChange={(e) => mudarLinha(l.id, "opc", e.target.checked)} aria-label={`${l.nome} é opcional`} />
                  <span aria-hidden="true">opcional</span>
                </label>
                <button type="button" className="btn-icone" aria-label={`Remover ${l.nome}`} onClick={() => setLinhas((ls) => ls.filter((x) => x.id !== l.id))}>×</button>
              </li>
            ))}
          </ul>
        )}
        <p className="meta">Não achou um ingrediente? Escreva nas dicas: a moderação cadastra e liga à receita.</p>
      </fieldset>

      <fieldset className="cartao linho" aria-describedby={desc("passos")}>
        <legend>Modo de preparo</legend>
        <ol className="linhas-passos">
          {passos.map((p, i) => (
            <li key={i}>
              <label className="campo-rotulo" htmlFor={`passo-${i}`}>Passo {i + 1}</label>
              <div className="linha-passo">
                <textarea id={`passo-${i}`} name="passo" className="entrada" rows={2} maxLength={1000} value={p}
                  onChange={(e) => setPassos((ps) => ps.map((x, j) => (j === i ? e.target.value : x)))} />
                {passos.length > 1 && (
                  <button type="button" className="btn-icone" aria-label={`Remover passo ${i + 1}`}
                    onClick={() => setPassos((ps) => ps.filter((_, j) => j !== i))}>×</button>
                )}
              </div>
            </li>
          ))}
        </ol>
        <Erro id="erro-passos" msg={c.passos} />
        {passos.length < 30 && (
          <button type="button" className="btn btn-sec" onClick={() => setPassos((ps) => [...ps, ""])}>＋ Passo</button>
        )}
      </fieldset>

      <fieldset className="cartao linho">
        <legend>Detalhes</legend>
        <label className="campo-rotulo" htmlFor="dicas">Dicas (opcional)</label>
        <textarea id="dicas" name="dicas" className="entrada" rows={3} maxLength={1000} defaultValue={inicial.dicas} />
        <label className="campo-rotulo" htmlFor="pratoId">Prato-mãe (opcional)</label>
        <select id="pratoId" name="pratoId" className="entrada" defaultValue={inicial.pratoId ?? ""}>
          <option value="">Nenhum / não sei</option>
          {pratos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </fieldset>

      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <button className="btn btn-primario" disabled={enviando}>{enviando ? "Enviando…" : rotuloEnviar}</button>
    </form>
  );
}
