/**
 * Gera os ícones do app instalável (PWA) a partir de um desenho em SVG com as cores do tema Terracota.
 * Uso: npx tsx scripts/gerar-icones.ts (os PNGs gerados são versionados).
 */
import sharp from "sharp";

// Cores do tema Terracota (src/styles/temas.css): --primary, --surface, --accent, --text.
const COR = { fundo: "#A84B29", papel: "#FFFBF5", destaque: "#E0A526", tinta: "#3A2A20" };

/** Livro aberto com uma colher; `margem` encolhe o desenho para a área segura do ícone "maskable". */
function desenho(margem: number): string {
  const e = 1 - margem * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${margem ? 0 : 112}" fill="${COR.fundo}"/>
  <g transform="translate(${256 - 256 * e} ${256 - 256 * e}) scale(${e})">
    <path d="M96 150c56-22 112-22 160 8v214c-48-30-104-30-160-8z" fill="${COR.papel}"/>
    <path d="M416 150c-56-22-112-22-160 8v214c48-30 104-30 160-8z" fill="${COR.papel}" opacity=".92"/>
    <path d="M256 158v214" stroke="${COR.tinta}" stroke-width="6" opacity=".35"/>
    <g stroke="${COR.tinta}" stroke-width="8" stroke-linecap="round" opacity=".45">
      <path d="M128 196c32-10 64-10 96 4M128 234c32-10 64-10 96 4M128 272c32-10 64-10 96 4"/>
    </g>
    <ellipse cx="338" cy="232" rx="34" ry="44" fill="${COR.destaque}"/>
    <rect x="330" y="268" width="16" height="96" rx="8" fill="${COR.destaque}"/>
  </g>
</svg>`;
}

async function png(svg: string, lado: number, destino: string) {
  await sharp(Buffer.from(svg)).resize(lado, lado).png().toFile(destino);
  console.log(`ok ${destino}`);
}

async function main() {
  await png(desenho(0), 192, "public/icones/icone-192.png");
  await png(desenho(0), 512, "public/icones/icone-512.png");
  await png(desenho(0.1), 512, "public/icones/icone-maskable-512.png");
  await png(desenho(0), 32, "src/app/icon.png");
  await png(desenho(0.06), 180, "src/app/apple-icon.png");
}

main();
