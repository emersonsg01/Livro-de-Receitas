"use client";

import { useEffect, useId, useRef, useState } from "react";

export type IngredienteEscolhido = { id: number; nome: string };
type Sugestao = { id: number; nome: string; casou: string };

/**
 * Autocompletar de ingredientes (combobox acessível) + chips removíveis.
 * Envia os ids escolhidos num campo oculto (`nomeCampo`, separados por vírgula).
 */
export function SeletorIngredientes({
  iniciais = [], nomeCampo = "ing", rotulo = "Ingredientes que você tem", placeholder = "Digite um ingrediente… (ex.: mandioca, aipim, macaxeira)",
  aoMudar, rotuloVisivel = false, mostrarChips = true,
}: {
  iniciais?: IngredienteEscolhido[];
  nomeCampo?: string;
  rotulo?: string;
  placeholder?: string;
  aoMudar?: (escolhidos: IngredienteEscolhido[]) => void;
  rotuloVisivel?: boolean;
  /** false quando o pai mostra a lista (ex.: linhas do formulário de receita). */
  mostrarChips?: boolean;
}) {
  const id = useId();
  const [escolhidos, setEscolhidos] = useState<IngredienteEscolhido[]>(iniciais);
  // Quando a URL muda por fora (ex.: "Limpar filtros"), acompanha sem remontar,
  // para não perder o foco nem o que está sendo digitado.
  const chaveIniciais = iniciais.map((e) => e.id).join(",");
  const [chaveVista, setChaveVista] = useState(chaveIniciais);
  if (chaveVista !== chaveIniciais) {
    setChaveVista(chaveIniciais);
    setEscolhidos(iniciais);
  }
  const [texto, setTexto] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [ativo, setAtivo] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const aberta = sugestoes.length > 0;

  useEffect(() => {
    const q = texto.trim();
    if (!q) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/ingredientes?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: { sugestoes: Sugestao[] }) => {
          setSugestoes(d.sugestoes.filter((s) => !escolhidos.some((e) => e.id === s.id)));
          setAtivo(0);
        })
        .catch(() => {});
    }, 200);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [texto, escolhidos]);

  function mudar(lista: IngredienteEscolhido[]) {
    setEscolhidos(lista);
    aoMudar?.(lista);
  }
  function escolher(s: Sugestao) {
    if (!escolhidos.some((e) => e.id === s.id)) mudar([...escolhidos, { id: s.id, nome: s.nome }]);
    setTexto("");
    setSugestoes([]);
    campo.current?.focus();
  }
  function aoTeclar(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && aberta) { e.preventDefault(); setAtivo((a) => (a + 1) % sugestoes.length); }
    else if (e.key === "ArrowUp" && aberta) { e.preventDefault(); setAtivo((a) => (a - 1 + sugestoes.length) % sugestoes.length); }
    else if (e.key === "Enter" && aberta) { e.preventDefault(); escolher(sugestoes[ativo]); }
    else if (e.key === "Escape") { setSugestoes([]); }
    else if (e.key === "Backspace" && !texto && escolhidos.length) { mudar(escolhidos.slice(0, -1)); }
  }

  return (
    <div className="seletor-ing">
      <label htmlFor={`${id}-campo`} className={rotuloVisivel ? "campo-rotulo" : "sr-only"}>{rotulo}</label>
      <div className="campo-busca">
        <span aria-hidden="true">🔍</span>
        <input
          ref={campo} id={`${id}-campo`} role="combobox" aria-autocomplete="list" aria-expanded={aberta}
          aria-controls={`${id}-lista`} aria-activedescendant={aberta ? `${id}-op-${ativo}` : undefined}
          value={texto} placeholder={placeholder} autoComplete="off"
          onChange={(e) => { setTexto(e.target.value); if (!e.target.value.trim()) setSugestoes([]); }}
          onKeyDown={aoTeclar}
          onBlur={() => setTimeout(() => setSugestoes([]), 150)}
        />
      </div>
      {aberta && (
        <ul className="lista" id={`${id}-lista`} role="listbox" aria-label="Sugestões de ingredientes">
          {sugestoes.map((s, n) => (
            <li key={s.id} id={`${id}-op-${n}`} role="option" aria-selected={n === ativo}
              onMouseDown={(e) => { e.preventDefault(); escolher(s); }}>
              {s.casou !== s.nome ? <>{s.casou} → {s.nome}</> : s.nome}
            </li>
          ))}
        </ul>
      )}
      {mostrarChips && escolhidos.length > 0 && (
        <ul className="chips-ing" aria-label="Ingredientes escolhidos" style={{ padding: 0, listStyle: "none" }}>
          {escolhidos.map((e) => (
            <li key={e.id} className="chip-ing">
              {e.nome}
              <button type="button" aria-label={`Remover ${e.nome}`} onClick={() => mudar(escolhidos.filter((x) => x.id !== e.id))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <input type="hidden" name={nomeCampo} value={escolhidos.map((e) => e.id).join(",")} />
    </div>
  );
}
