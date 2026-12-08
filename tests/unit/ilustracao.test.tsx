import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { IlustracaoCategoria } from "@/components/receitas/IlustracaoCategoria";
import { CATEGORIAS, type Categoria } from "@/lib/receitas/tipos";

describe("IlustracaoCategoria", () => {
  it("tem um desenho diferente para cada uma das 9 categorias, só com cores do tema", () => {
    const desenhos = new Set<string>();
    for (const c of CATEGORIAS as readonly Categoria[]) {
      const { container, unmount } = render(<IlustracaoCategoria categoria={c} />);
      const svg = container.querySelector("svg")!;
      expect(svg, c).toBeTruthy();
      expect(svg.outerHTML, c).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
      expect(svg.outerHTML, c).toMatch(/var\(--/);
      desenhos.add(svg.innerHTML);
      unmount();
    }
    expect(CATEGORIAS).toHaveLength(9);
    expect(desenhos.size).toBe(9);
  });

  it("decorativa por padrão; com título vira imagem com nome acessível", () => {
    const { container, getByRole } = render(
      <>
        <IlustracaoCategoria categoria="sopa" />
        <IlustracaoCategoria categoria="sobremesa" titulo="Pudim" />
      </>,
    );
    expect(container.querySelectorAll("svg")[0]).toHaveAttribute("aria-hidden", "true");
    expect(getByRole("img", { name: "Ilustração de sobremesa: Pudim" })).toBeInTheDocument();
  });
});
