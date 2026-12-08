"use client";

import { startTransition, useActionState, useState } from "react";
import { SeletorIngredientes, type IngredienteEscolhido } from "@/components/receitas/SeletorIngredientes";
import { CameraReceita } from "@/components/receitas/CameraReceita";
import type { Sugerido } from "@/lib/ia/para-formulario";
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
  /** Com o id do usuário, mostra "Fotografar página" (só em /adicionar). */
  uidCamera?: string;
};

/** O que a câmera leu e ainda não está nos campos visíveis do formulário. */
type Lido = { sugeridos: Sugerido[]; incertos: string[]; caminho: string };

function Erro({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p className="erro" id={id}>{msg}</p> : null;
}

/**
 * Formulário de receita (adicionar, editar e edição pela moderação). Com a câmera, a leitura da página
 * troca os valores iniciais e remonta o formulário (key), para os campos virem preenchidos.
 */
export function FormReceita({ uidCamera, inicial = {}, ...resto }: Props) {
  const [versao, setVersao] = useState(0);
  const [valores, setValores] = useState<ValoresReceita>(inicial);
  const [lido, setLido] = useState<Lido>();
  return (
    <>
      {uidCamera && (
        <CameraReceita uid={uidCamera} aoLer={(r) => {
          setValores({ ...r.valores, paisCodigo: r.valores.paisCodigo ?? inicial.paisCodigo });
          setLido({ sugeridos: r.sugeridos, incertos: r.incertos, caminho: r.caminho });
          setVersao((v) => v + 1);
        }} />
      )}
      <CorpoForm key={versao} {...resto} inicial={valores} lido={lido} />
    </>
  );
}

/** Campo marcado pela IA como incerto ganha destaque até a pessoa conferir. */
const CAMPO_DO_INCERTO: Record<string, string> = {
  titulo: "titulo", nome_original: "nomeOriginal", pais: "paisCodigo", tipo: "tipo", categoria: "categoria",
  porcoes: "porcoes", tempo_preparo_min: "tempoPreparo", tempo_cozimento_min: "tempoCozimento",
  dificuldade: "dificuldade", ingredientes: "ingredientes", passos: "passos", dicas: "dicas",
};

/**
 * O envio é por transição (sem reset do formulário), então o que foi digitado fica quando há erro.
 */
function CorpoForm({ acao, paises, pratos, inicial, rotuloEnviar, lido }: Omit<Props, "uidCamera"> & { inicial: ValoresReceita; lido?: Lido }) {
  const [estado, despachar, enviando] = useActionState<EstadoReceita, FormData>(acao, {});
  const [linhas, setLinhas] = useState<LinhaIngrediente[]>(inicial.ingredientes ?? []);
  const [passos, setPassos] = useState<string[]>(inicial.passos?.length ? inicial.passos : [""]);
  const c = estado.campos ?? {};
  const desc = (k: string) => (c[k] ? `erro-${k}` : undefined);
  const incertos = new Set((lido?.incertos ?? []).map((k) => CAMPO_DO_INCERTO[k]).filter(Boolean));
  const inc = (k: string, classe = "entrada") => (incertos.has(k) ? `${classe} incerto` : classe);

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
      {lido && (
        <>
          <input type="hidden" name="origem" value="camera" />
          <input type="hidden" name="imagem_original" value={lido.caminho} />
          {lido.incertos.map((k) => <input key={k} type="hidden" name="incertos" value={k} />)}
          {lido.sugeridos.map((s, i) => (
            <span key={i} hidden>
              <input type="hidden" name="sug_nome" value={s.nome} />
              <input type="hidden" name="sug_qtd" value={s.quantidade ?? ""} />
              <input type="hidden" name="sug_un" value={s.unidade ?? ""} />
            </span>
          ))}
          <div className="aviso-camera" role="status">
            <p style={{ margin: 0 }}>Preenchemos o formulário com a foto. Confira tudo antes de enviar.</p>
            {incertos.size > 0 && <p style={{ margin: ".3rem 0 0" }}>Confira os campos destacados.</p>}
            {lido.sugeridos.length > 0 && (
              <p style={{ margin: ".3rem 0 0" }}>
                Não achamos no cadastro: {lido.sugeridos.map((s) => s.nome).join(", ")}. Eles vão para a moderação junto com a receita.
              </p>
            )}
          </div>
        </>
      )}

      <fieldset className="cartao linho">
        <legend>Sobre a receita</legend>
        <label className="campo-rotulo" htmlFor="titulo">Nome da receita</label>
        <input id="titulo" name="titulo" className={inc("titulo")} defaultValue={inicial.titulo} maxLength={120} required aria-invalid={!!c.titulo} aria-describedby={desc("titulo")} />
        <Erro id="erro-titulo" msg={c.titulo} />

        <label className="campo-rotulo" htmlFor="nomeOriginal">Nome no idioma original (opcional)</label>
        <input id="nomeOriginal" name="nomeOriginal" className={inc("nomeOriginal")} defaultValue={inicial.nomeOriginal} maxLength={120} />

        <label className="campo-rotulo" htmlFor="descricao">Descrição curta (opcional)</label>
        <textarea id="descricao" name="descricao" className="entrada" rows={2} defaultValue={inicial.descricao} maxLength={500} />

        <div className="grade-campos">
          <div>
            <label className="campo-rotulo" htmlFor="paisCodigo">País</label>
            <select id="paisCodigo" name="paisCodigo" className={inc("paisCodigo")} defaultValue={inicial.paisCodigo ?? ""} aria-invalid={!!c.paisCodigo} aria-describedby={desc("paisCodigo")}>
              <option value="">Escolha o país</option>
              {paises.map((p) => <option key={p.codigo} value={p.codigo}>{p.nome}</option>)}
            </select>
            <Erro id="erro-paisCodigo" msg={c.paisCodigo} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="categoria">Categoria</label>
            <select id="categoria" name="categoria" className={inc("categoria")} defaultValue={inicial.categoria ?? ""} aria-invalid={!!c.categoria} aria-describedby={desc("categoria")}>
              <option value="">Escolha a categoria</option>
              {CATEGORIAS.map((k) => <option key={k} value={k}>{ROTULO_CATEGORIA[k]}</option>)}
            </select>
            <Erro id="erro-categoria" msg={c.categoria} />
          </div>
        </div>

        <fieldset className={inc("tipo", "sem-borda")} aria-describedby={desc("tipo")}>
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
            <input id="porcoes" name="porcoes" type="number" min={1} max={100} className={inc("porcoes")} defaultValue={inicial.porcoes} aria-describedby={desc("porcoes")} />
            <Erro id="erro-porcoes" msg={c.porcoes} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="tempoPreparo">Preparo (min)</label>
            <input id="tempoPreparo" name="tempoPreparo" type="number" min={0} max={1440} className={inc("tempoPreparo")} defaultValue={inicial.tempoPreparo} aria-describedby={desc("tempoPreparo")} />
            <Erro id="erro-tempoPreparo" msg={c.tempoPreparo} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="tempoCozimento">Cozimento (min)</label>
            <input id="tempoCozimento" name="tempoCozimento" type="number" min={0} max={1440} className={inc("tempoCozimento")} defaultValue={inicial.tempoCozimento} aria-describedby={desc("tempoCozimento")} />
            <Erro id="erro-tempoCozimento" msg={c.tempoCozimento} />
          </div>
          <div>
            <label className="campo-rotulo" htmlFor="dificuldade">Dificuldade</label>
            <select id="dificuldade" name="dificuldade" className={inc("dificuldade")} defaultValue={inicial.dificuldade ?? ""}>
              <option value="">—</option>
              {DIFICULDADES.map((d) => <option key={d} value={d}>{ROTULO_DIFICULDADE[d]}</option>)}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className={inc("ingredientes", "cartao linho")} aria-describedby={desc("ingredientes")}>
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

      <fieldset className={inc("passos", "cartao linho")} aria-describedby={desc("passos")}>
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
        <textarea id="dicas" name="dicas" className={inc("dicas")} rows={3} maxLength={1000} defaultValue={inicial.dicas} />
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
