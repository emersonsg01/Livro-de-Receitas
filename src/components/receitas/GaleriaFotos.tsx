type Foto = { id: number; url: string; legenda: string | null };

/** Fotos aprovadas (públicas) e, para o dono, as próprias pendentes (URL assinada). */
export function GaleriaFotos({ titulo, aprovadas, pendentes = [] }: { titulo: string; aprovadas: Foto[]; pendentes?: Foto[] }) {
  return (
    <section aria-labelledby="tit-fotos-receita">
      <h2 id="tit-fotos-receita" style={{ margin: "2rem 0 .8rem" }}>Fotos de quem fez</h2>
      {aprovadas.length || pendentes.length ? (
        <div className="galeria">
          {pendentes.map((f) => (
            <figure key={`p${f.id}`} className="g pendente">
              <img src={f.url} alt={f.legenda ?? "Sua foto"} />
              <figcaption><span className="selo">Aguardando revisão</span></figcaption>
            </figure>
          ))}
          {aprovadas.map((f) => (
            <figure key={f.id} className="g">
              <img src={f.url} alt={f.legenda ?? `Foto de ${titulo}`} loading="lazy" />
              {f.legenda && <figcaption>{f.legenda}</figcaption>}
            </figure>
          ))}
        </div>
      ) : <p className="meta">Ainda não há fotos. Seja o primeiro!</p>}
    </section>
  );
}
