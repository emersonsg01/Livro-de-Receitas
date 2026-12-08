import { test, expect, devices, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { criarUsuarioConfirmado, entrar } from "./apoio/usuarios";

const TEMAS = ["terracota", "ervas", "especiarias"] as const;
const APARENCIAS = ["claro", "escuro"] as const;
const PAGINAS = ["/", "/entrar", "/cadastro"];

async function fixarTema(page: Page, tema: string, aparencia: string) {
  await page.addInitScript(([t, a]) => {
    localStorage.setItem("lr-tema", t);
    localStorage.setItem("lr-aparencia", a);
  }, [tema, aparencia]);
}

for (const tema of TEMAS) {
  for (const aparencia of APARENCIAS) {
    test(`contraste AA em ${tema}/${aparencia}`, async ({ page }) => {
      await fixarTema(page, tema, aparencia);
      for (const caminho of PAGINAS) {
        await page.goto(caminho);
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
});

test.describe("celular", () => {
  // iPhone 13 (viewport, escala, toque) no Chromium do projeto
  const iphone: Partial<typeof devices["iPhone 13"]> = { ...devices["iPhone 13"] };
  delete iphone.defaultBrowserType;
  test.use(iphone);
  const semRolagemLateral = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

  test("páginas públicas sem rolagem horizontal", async ({ page }) => {
    for (const caminho of ["/", "/entrar"]) {
      await page.goto(caminho);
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
