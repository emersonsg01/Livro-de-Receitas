import { test, expect, devices, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";

let frango = 0;
let pendente = 0;
test.beforeAll(async () => {
  const { data } = await clienteAdmin().from("ingredientes").select("id").eq("nome", "frango").single();
  frango = data!.id;
  const { data: p } = await clienteAdmin().from("receitas").select("id").eq("slug", "receita-pendente-exemplo").single();
  pendente = p!.id;
});
const url = (c: string) => c.replace("__FRANGO__", String(frango)).replace("__PENDENTE__", String(pendente));
// Páginas que exigem login (como moderador): formulário, perfil e painel.
const PAGINAS_LOGADO = ["/adicionar", "/perfil", "/admin", "/admin/receitas", "/admin/receitas/__PENDENTE__", "/admin/ingredientes", "/admin/usuarios"];

const TEMAS = ["terracota", "ervas", "especiarias"] as const;
const APARENCIAS = ["claro", "escuro"] as const;
const PAGINAS = ["/", "/entrar", "/cadastro", "/explorar?ing=__FRANGO__", "/receitas/galinhada", "/pratos/arroz-com-frango-pelo-mundo"];

async function fixarTema(page: Page, tema: string, aparencia: string) {
  await page.addInitScript(([t, a]) => {
    localStorage.setItem("lr-tema", t);
    localStorage.setItem("lr-aparencia", a);
  }, [tema, aparencia]);
}

async function semViolacoesDeContraste(page: Page, tema: string, aparencia: string, paginas: string[]) {
  for (const caminho of paginas) {
    await page.goto(url(caminho));
    await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
    await expect(page.locator("html")).toHaveAttribute("data-modo", aparencia);
    // rola como um leitor (dispara os elementos que aparecem ao rolar) e espera as
    // animações/transições finitas terminarem para medir as cores finais
    await page.evaluate(async () => {
      for (let y = 0; y <= document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(100);
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter((a) => a.effect?.getTiming().iterations !== Infinity)
      .map((a) => a.finished.catch(() => {}))));
    const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    const resumo = r.violations.flatMap((v) => v.nodes.map((n) => `${caminho} ${n.target.join(" ")}: ${n.failureSummary}`));
    expect(resumo, resumo.join("\n")).toEqual([]);
  }
}

for (const tema of TEMAS) {
  for (const aparencia of APARENCIAS) {
    test(`contraste AA em ${tema}/${aparencia}`, async ({ page }) => {
      await fixarTema(page, tema, aparencia);
      await semViolacoesDeContraste(page, tema, aparencia, PAGINAS);
    });
    test(`contraste AA logado (moderador) em ${tema}/${aparencia}`, async ({ page }) => {
      const m = await criarUsuarioConfirmado({ perfilCompleto: true, papel: "moderador" });
      // logado, o tema salvo no perfil prevalece sobre o do navegador
      await clienteAdmin().from("profiles").update({ tema, aparencia }).eq("user_id", m.id);
      await fixarTema(page, tema, aparencia);
      await entrar(page, m.email, m.senha);
      await semViolacoesDeContraste(page, tema, aparencia, PAGINAS_LOGADO);
    });
  }
}

test.describe("movimento reduzido", () => {
  test.use({ reducedMotion: "reduce" });
  test("hero sem animações", async ({ page }) => {
    await page.goto("/");
    const n = await page.locator(".hero").evaluate((el) => el.getAnimations({ subtree: true }).length);
    expect(n).toBe(0);
  });
  test("receita, prato e explorar sem animações", async ({ page }) => {
    for (const c of ["/receitas/galinhada", "/pratos/arroz-com-frango-pelo-mundo", "/explorar?ing=__FRANGO__", "/"]) {
      await page.goto(url(c));
      await page.mouse.wheel(0, 2000);
      expect(await page.evaluate(() => document.getAnimations().length), c).toBe(0);
      expect(await page.locator(".revela:not(.visivel)").count(), c).toBe(0);
    }
  });
});

test.describe("celular", () => {
  // iPhone 13 (viewport, escala, toque) no Chromium do projeto
  const iphone: Partial<typeof devices["iPhone 13"]> = { ...devices["iPhone 13"] };
  delete iphone.defaultBrowserType;
  test.use(iphone);
  const semRolagemLateral = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

  test("páginas públicas sem rolagem horizontal", async ({ page }) => {
    for (const caminho of ["/", "/entrar", "/explorar?ing=__FRANGO__", "/receitas/galinhada", "/pratos/arroz-com-frango-pelo-mundo"]) {
      await page.goto(url(caminho));
      expect(await semRolagemLateral(page), caminho).toBe(true);
    }
  });

  test("formulário, perfil e painel sem rolagem horizontal", async ({ page }) => {
    const m = await criarUsuarioConfirmado({ perfilCompleto: true, papel: "moderador" });
    await entrar(page, m.email, m.senha);
    for (const caminho of PAGINAS_LOGADO) {
      await page.goto(url(caminho));
      expect(await semRolagemLateral(page), caminho).toBe(true);
    }
  });

  test("completar perfil sem rolagem horizontal", async ({ page }) => {
    const u = await criarUsuarioConfirmado();
    await entrar(page, u.email, u.senha);
    await expect(page).toHaveURL(/\/completar-perfil/);
    expect(await semRolagemLateral(page)).toBe(true);
  });
});
