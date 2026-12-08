"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { reduzirImagem } from "@/lib/imagens/reduzir";
import { validarArquivoImagem } from "@/lib/imagens/validar";
import { registrarFoto } from "@/app/receitas/[slug]/fotos/actions";

/** Botão "Eu fiz!" com o envio de foto (sobe direto para o bucket privado e registra como pendente). */
export function EnviarFoto({ receitaId, slug, uid }: { receitaId: number; slug: string; uid: string | null }) {
  const router = useRouter();
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [enviando, setEnviando] = useState(false);

  if (!uid) {
    return <Link className="btn btn-primario" href={`/entrar?volta=${encodeURIComponent(`/receitas/${slug}`)}`}>📸 Eu fiz! Enviar foto</Link>;
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    const arquivo = dados.get("foto");
    const legenda = String(dados.get("legenda") ?? "");
    if (!(arquivo instanceof File)) return setMsg({ erro: "Escolha uma foto." });
    const problema = validarArquivoImagem(arquivo.type, arquivo.size);
    if (problema) return setMsg({ erro: problema });
    setEnviando(true);
    setMsg({});
    try {
      const blob = await reduzirImagem(arquivo);
      const caminho = `${uid}/${crypto.randomUUID()}.jpg`;
      const { error } = await criarClienteNavegador().storage.from("envios").upload(caminho, blob, { contentType: "image/jpeg" });
      if (error) return setMsg({ erro: "Não foi possível enviar a foto. Tente de novo." });
      const r = await registrarFoto(receitaId, caminho, legenda);
      if (r.erro) return setMsg({ erro: r.erro });
      setMsg({ ok: "Foto enviada! Ela aparece aqui depois da revisão." });
      setAberto(false);
      router.refresh();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="enviar-foto">
      <button type="button" className="btn btn-primario" aria-expanded={aberto} aria-controls={`${id}-form`} onClick={() => setAberto((a) => !a)}>
        📸 Eu fiz! Enviar foto
      </button>
      {aberto && (
        <form id={`${id}-form`} className="cartao linho form-foto" onSubmit={enviar} noValidate>
          <label className="campo-rotulo" htmlFor={`${id}-foto`}>Foto do prato</label>
          <input id={`${id}-foto`} name="foto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="entrada" />
          <label className="campo-rotulo" htmlFor={`${id}-legenda`}>Legenda (opcional)</label>
          <input id={`${id}-legenda`} name="legenda" className="entrada" maxLength={140} />
          <button className="btn btn-primario" disabled={enviando} style={{ marginTop: ".8rem" }}>{enviando ? "Enviando…" : "Enviar foto"}</button>
        </form>
      )}
      {msg.erro && <p className="erro" role="alert">{msg.erro}</p>}
      {msg.ok && <p className="sucesso" role="status">{msg.ok}</p>}
    </div>
  );
}
