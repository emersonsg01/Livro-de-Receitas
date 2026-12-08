"use client";

import { useId, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { reduzirImagem } from "@/lib/imagens/reduzir";
import { extrairDaFoto, type ResultadoCamera } from "@/app/adicionar/camera-actions";

type Lida = Extract<ResultadoCamera, { ok: true }>;

/**
 * "Fotografar página": tira (ou escolhe) a foto de uma página de livro, sobe para a pasta privada do
 * usuário e pede à IA para ler a receita. O resultado preenche o formulário.
 */
export function CameraReceita({ uid, aoLer }: { uid: string; aoLer: (r: Lida) => void }) {
  const id = useId();
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string>();
  const [aviso, setAviso] = useState<string>();

  async function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    if (!arquivo.type.startsWith("image/")) return setErro("Escolha uma foto (JPG, PNG ou HEIC).");
    setErro(undefined);
    setAviso(undefined);
    setLendo(true);
    try {
      // 1568 px no maior lado: o tamanho que a IA usa; mais que isso só gasta upload.
      const blob = await reduzirImagem(arquivo, 1568);
      if (blob.type !== "image/jpeg") return setErro("Não conseguimos preparar esta foto neste aparelho. Tente uma foto JPG.");
      const chave = `${uid}/scan-${crypto.randomUUID()}.jpg`;
      const { error } = await criarClienteNavegador().storage.from("envios").upload(chave, blob, { contentType: "image/jpeg" });
      if (error) return setErro("Não foi possível enviar a foto. Tente de novo.");
      const r = await extrairDaFoto(`envios/${chave}`);
      if (!r.ok) return setErro(r.erro);
      if (r.outras > 0) setAviso(`A foto tem mais ${r.outras} receita(s); envie uma de cada vez.`);
      aoLer(r);
    } catch {
      setErro("Não foi possível ler a foto agora. Tente de novo em instantes.");
    } finally {
      setLendo(false);
    }
  }

  return (
    <div className="camera-receita cartao linho">
      <input
        id={`${id}-foto`} type="file" accept="image/*" capture="environment" className="sr-only camera-input"
        onChange={escolher} disabled={lendo} aria-describedby={`${id}-ajuda`}
      />
      <label className="btn btn-sec camera-botao" htmlFor={`${id}-foto`}>📷 Fotografar página</label>
      <p className="meta" id={`${id}-ajuda`}>
        Fotografe a página de um livro de receitas: a gente lê e preenche o formulário para você conferir.
      </p>
      {lendo && (
        <div className="camera-lendo" role="status">
          <span className="laser" aria-hidden="true" />
          Lendo a receita…
        </div>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
    </div>
  );
}
