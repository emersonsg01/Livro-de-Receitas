const MAILPIT = "http://127.0.0.1:54324/api/v1";

type Resumo = { ID: string; To: { Address: string }[] };

/** Espera o e-mail chegar no Mailpit local e devolve o primeiro link de verificação do Supabase. */
export async function linkDeConfirmacao(email: string, tentativas = 30): Promise<string> {
  for (let i = 0; i < tentativas; i++) {
    const r = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await r.json()) as { messages: Resumo[] };
    if (messages?.length) {
      const msg = await (await fetch(`${MAILPIT}/message/${messages[0].ID}`)).json();
      const html: string = msg.HTML || msg.Text || "";
      const m = html.match(/https?:\/\/[^"'\s<>]+\/auth\/(?:v1\/verify|confirm)[^"'\s<>]+/);
      if (m) return m[0].replace(/&amp;/g, "&");
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error(`Nenhum e-mail de confirmação para ${email}`);
}
