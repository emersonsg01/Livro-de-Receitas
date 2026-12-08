"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { SeletorIngredientes, type IngredienteEscolhido } from "@/components/receitas/SeletorIngredientes";
import { lerFiltros, paraQuery, FALTANDO_PADRAO, FALTANDO_TODAS, TEMPOS, type Filtros } from "@/lib/receitas/filtros";
import { CATEGORIAS, DIFICULDADES, ROTULO_CATEGORIA, ROTULO_DIFICULDADE } from "@/lib/receitas/tipos";

type Opcoes = { continentes: { id: number; nome: string }[]; paises: { codigo: string; nome: string }[] };

/**
 * Formulário GET para /explorar: funciona sem JavaScript; com JS, cada mudança
 * atualiza a URL limpa (sem os campos vazios).
 */
export function PainelFiltros({ f, escolhidos, opcoes }: { f: Filtros; escolhidos: IngredienteEscolhido[]; opcoes: Opcoes }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);

  function navegar() {
    if (!form.current) return;
    const dados = Object.fromEntries(new FormData(form.current) as unknown as Iterable<[string, string]>);
    const novos = lerFiltros(dados);
    const q = paraQuery({ ...novos, faltando: novos.ing.length && novos.faltando !== FALTANDO_PADRAO ? novos.faltando : null, pagina: 1 });
    router.push(q ? `/explorar?${q}` : "/explorar");
  }
  const faltando = f.faltando ?? FALTANDO_PADRAO;

  return (
    <form ref={form} action="/explorar" method="get" className="filtros linho" aria-label="Filtros"
      onSubmit={(e) => { e.preventDefault(); navegar(); }}
      onChange={(e) => { if ((e.target as HTMLElement).id !== "filtro-termo" && !(e.target as HTMLElement).closest(".seletor-ing")) navegar(); }}>
      <h2>Tenho em casa</h2>
      <SeletorIngredientes key={escolhidos.map((e) => e.id).join(",")} iniciais={escolhidos} aoMudar={() => setTimeout(navegar, 0)} />

      <h2 id="rot-faltando">Mostrar</h2>
      <div className="seg" role="radiogroup" aria-labelledby="rot-faltando">
        <label><input type="radio" name="faltando" value="0" defaultChecked={faltando === 0} />Só o que tenho</label>
        <label><input type="radio" name="faltando" value="2" defaultChecked={faltando > 0 && faltando < FALTANDO_TODAS} />Faltando até 2</label>
        <label><input type="radio" name="faltando" value={FALTANDO_TODAS} defaultChecked={faltando >= FALTANDO_TODAS} />Qualquer</label>
      </div>

      <h2 id="rot-tipo">Tipo</h2>
      <div className="seg" role="radiogroup" aria-label="Tipo">
        <label><input type="radio" name="tipo" value="" defaultChecked={!f.tipo} />Todos</label>
        <label><input type="radio" name="tipo" value="salgado" defaultChecked={f.tipo === "salgado"} />Salgado</label>
        <label><input type="radio" name="tipo" value="doce" defaultChecked={f.tipo === "doce"} />Doce</label>
      </div>

      <h2><label htmlFor="filtro-termo">Nome</label></h2>
      <input type="search" id="filtro-termo" name="termo" defaultValue={f.termo} placeholder="ex.: paella" maxLength={80} />

      <h2><label htmlFor="filtro-continente">Continente</label></h2>
      <select id="filtro-continente" name="continente" defaultValue={f.continente ?? ""}>
        <option value="">Todos</option>
        {opcoes.continentes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>

      <h2><label htmlFor="filtro-pais">País</label></h2>
      <select id="filtro-pais" name="pais" defaultValue={f.pais ?? ""}>
        <option value="">Todos</option>
        {opcoes.paises.map((p) => <option key={p.codigo} value={p.codigo}>{p.nome}</option>)}
      </select>

      <h2><label htmlFor="filtro-categoria">Categoria</label></h2>
      <select id="filtro-categoria" name="categoria" defaultValue={f.categoria ?? ""}>
        <option value="">Todas</option>
        {CATEGORIAS.map((c) => <option key={c} value={c}>{ROTULO_CATEGORIA[c]}</option>)}
      </select>

      <h2><label htmlFor="filtro-dificuldade">Dificuldade</label></h2>
      <select id="filtro-dificuldade" name="dificuldade" defaultValue={f.dificuldade ?? ""}>
        <option value="">Qualquer</option>
        {DIFICULDADES.map((d) => <option key={d} value={d}>{ROTULO_DIFICULDADE[d]}</option>)}
      </select>

      <h2><label htmlFor="filtro-tempo">Tempo total</label></h2>
      <select id="filtro-tempo" name="tempo" defaultValue={f.tempo ?? ""}>
        <option value="">Qualquer</option>
        {TEMPOS.map((t) => <option key={t} value={t}>Até {t < 60 ? `${t} min` : `${t / 60}h`}</option>)}
      </select>

      <label className="meta" style={{ display: "flex", gap: ".5rem", alignItems: "flex-start", marginTop: "1rem" }}>
        <input type="checkbox" name="basicos" value="1" defaultChecked={f.basicos} style={{ accentColor: "var(--primary)", marginTop: ".2rem" }} />
        Contar sal, água, óleo e pimenta como faltando
      </label>

      <button className="btn btn-primario btn-bloco" style={{ marginTop: "1rem" }}>Buscar</button>
    </form>
  );
}
