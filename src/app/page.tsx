export default function Inicio() {
  return (
    <section className="hero" aria-labelledby="titulo-inicio">
      <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
      <span className="ingrediente-voa" aria-hidden="true" style={{ right: "34%", top: "12%" }}>🍅</span>
      <span className="ingrediente-voa" aria-hidden="true" style={{ right: "6%", top: "14%", animationDelay: "-2s" }}>🌿</span>
      <span className="ingrediente-voa" aria-hidden="true" style={{ right: "26%", bottom: "10%", animationDelay: "-4s", fontSize: "1.6rem" }}>🧄</span>
      <div className="vapor" aria-hidden="true"><i /><i /><i /></div>
      <div className="prato-hero" aria-hidden="true">🥘</div>
      <h1 id="titulo-inicio">O que dá pra cozinhar com <em className="serif">o que você tem?</em></h1>
      <p className="lead">Marque os ingredientes da sua cozinha e descubra receitas — e as versões do mesmo prato pelo mundo.</p>
      <div className="busca-ing">
        <label htmlFor="busca-ingrediente">Seus ingredientes</label>
        <div className="campo-busca">
          <span aria-hidden="true">🔍</span>
          <input id="busca-ingrediente" placeholder="Digite um ingrediente… (ex.: mandioca, aipim, macaxeira)" disabled />
        </div>
        <p className="meta">A busca por ingredientes chega em breve.</p>
      </div>
    </section>
  );
}
