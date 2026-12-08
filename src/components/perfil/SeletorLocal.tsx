"use client";

import { useEffect, useState } from "react";

type Pais = { codigo: string; nome: string };
type Estado = { codigo: string; nome: string };

/**
 * País → estado → cidade. Grava em campos `paisCodigo`, `estado` (nome) e `cidade`.
 * Sem estados/cidades no catálogo, o campo vira texto livre.
 */
export function SeletorLocal({
  paises, inicial,
}: {
  paises: Pais[];
  inicial?: { paisCodigo?: string | null; estado?: string | null; cidade?: string | null };
}) {
  const [pais, setPais] = useState(inicial?.paisCodigo ?? "");
  // Listas guardadas com a chave que as gerou; uma chave diferente da atual = ainda carregando.
  const [estadosDe, setEstadosDe] = useState<{ chave: string; lista: Estado[] } | null>(null);
  const [estado, setEstado] = useState(inicial?.estado ?? "");
  const [cidadesDe, setCidadesDe] = useState<{ chave: string; lista: string[] } | null>(null);
  const [cidade, setCidade] = useState(inicial?.cidade ?? "");

  useEffect(() => {
    if (!pais) return;
    let vivo = true;
    fetch(`/api/locais?pais=${pais}`).then((r) => r.json()).then((d) => { if (vivo) setEstadosDe({ chave: pais, lista: d.estados ?? [] }); });
    return () => { vivo = false; };
  }, [pais]);
  const estados = pais && estadosDe?.chave === pais ? estadosDe.lista : null;

  const codigoEstado = estados?.find((e) => e.nome === estado)?.codigo;
  const chaveCidades = pais && codigoEstado ? `${pais}/${codigoEstado}` : "";
  useEffect(() => {
    if (!chaveCidades) return;
    let vivo = true;
    const [p, e] = chaveCidades.split("/");
    fetch(`/api/locais?pais=${p}&estado=${encodeURIComponent(e)}`).then((r) => r.json()).then((d) => { if (vivo) setCidadesDe({ chave: chaveCidades, lista: d.cidades ?? [] }); });
    return () => { vivo = false; };
  }, [chaveCidades]);
  const cidades = chaveCidades && cidadesDe?.chave === chaveCidades ? cidadesDe.lista : null;

  const estadoLivre = estados !== null && estados.length === 0;
  const cidadeLivre = estadoLivre || (cidades !== null && cidades.length === 0);

  return (
    <>
      <label className="campo-rotulo" htmlFor="paisCodigo">País</label>
      <select id="paisCodigo" name="paisCodigo" className="entrada" value={pais} required
        onChange={(e) => { setPais(e.target.value); setEstado(""); setCidade(""); }}>
        <option value="" disabled>Escolha o país</option>
        {paises.map((p) => <option key={p.codigo} value={p.codigo}>{p.nome}</option>)}
      </select>

      <div className="linha-2">
        <div>
          <label className="campo-rotulo" htmlFor="estado">Estado</label>
          {estadoLivre ? (
            <input id="estado" name="estado" className="entrada" value={estado} onChange={(e) => setEstado(e.target.value)} required />
          ) : (
            <select id="estado" name="estado" className="entrada" value={estado} required disabled={!estados}
              onChange={(e) => { setEstado(e.target.value); setCidade(""); }}>
              <option value="" disabled>{pais ? (estados ? "Escolha o estado" : "Carregando…") : "Escolha o país primeiro"}</option>
              {estados?.map((s) => <option key={s.codigo} value={s.nome}>{s.nome}</option>)}
            </select>
          )}
        </div>
        <div>
          <label className="campo-rotulo" htmlFor="cidade">Cidade</label>
          {cidadeLivre ? (
            <input id="cidade" name="cidade" className="entrada" value={cidade} onChange={(e) => setCidade(e.target.value)} required />
          ) : (
            <select id="cidade" name="cidade" className="entrada" value={cidade} required disabled={!cidades}
              onChange={(e) => setCidade(e.target.value)}>
              <option value="" disabled>{estado ? (cidades ? "Escolha a cidade" : "Carregando…") : "Escolha o estado primeiro"}</option>
              {cidades?.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
      </div>
    </>
  );
}
