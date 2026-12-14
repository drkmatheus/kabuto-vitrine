#!/usr/bin/env node
/**
 * Gera o conteúdo de DEMONSTRAÇÃO do cardápio (culinária japonesa): ilustrações SVG
 * dos pratos em `public/images/catalog/` e, com `--catalog`, o arquivo `public/catalog.json`.
 *
 * As ilustrações são provisórias e marcadas como "imagem ilustrativa". Antes de
 * publicar o site real, substitua-as por fotos autorizadas pelo restaurante e
 * ajuste o catálogo pelo painel. NÃO rode com `--catalog` depois que o painel
 * passar a gerenciar o catálogo: isso sobrescreveria as edições (inclusive
 * produtos criados no painel com foto própria).
 *
 *   node scripts/generate-demo-catalog.mjs            # só imagens
 *   node scripts/generate-demo-catalog.mjs --catalog  # imagens + catalog.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const imagesDir = join(root, 'public', 'images', 'catalog');

// ---------------------------------------------------------------- dados ----

const categories = [
  { id: 'entradas', name: 'Entradas', sortOrder: 1 },
  { id: 'sushis-e-sashimis', name: 'Sushis e Sashimis', sortOrder: 2 },
  { id: 'pratos-quentes', name: 'Pratos Quentes', sortOrder: 3 },
  { id: 'sobremesas', name: 'Sobremesas', sortOrder: 4 },
  { id: 'bebidas', name: 'Bebidas', sortOrder: 5 },
];

/** `art` é a função que desenha o prato; ver `ARTS` abaixo. */
const dishes = [
  { id: 'gyoza', name: 'Gyoza', categoryId: 'entradas', price: 32.9, featured: false,
    description: 'Pastéis japoneses grelhados, recheados com carne suína e legumes.', art: 'gyoza' },
  { id: 'missoshiru', name: 'Missoshiru', categoryId: 'entradas', price: 18.9, featured: false,
    description: 'Sopa de missô com tofu, cebolinha e alga wakame.', art: 'missoshiru' },
  { id: 'combinado-especial', name: 'Combinado Especial', categoryId: 'sushis-e-sashimis', price: 119.9, featured: true,
    description: 'Seleção de nigiris, makis e uramakis servida em tábua.', art: 'combinado' },
  { id: 'sashimi-de-salmao', name: 'Sashimi de Salmão', categoryId: 'sushis-e-sashimis', price: 64.9, featured: true,
    description: 'Fatias finas de salmão fresco, acompanhadas de wasabi e shoyu.', art: 'sashimi' },
  { id: 'uramaki-filadelfia', name: 'Uramaki Filadélfia', categoryId: 'sushis-e-sashimis', price: 42.9, featured: false,
    description: 'Uramakis de salmão com cream cheese, envoltos em gergelim.', art: 'uramaki' },
  { id: 'yakisoba', name: 'Yakisoba', categoryId: 'pratos-quentes', price: 49.9, featured: false,
    description: 'Macarrão salteado com legumes, carne e molho shoyu.', art: 'yakisoba' },
  { id: 'tempura-de-camarao', name: 'Tempurá de Camarão', categoryId: 'pratos-quentes', price: 58.9, featured: false,
    description: 'Camarões e legumes empanados em massa leve e crocante.', art: 'tempura' },
  { id: 'frango-teriyaki', name: 'Frango Teriyaki', categoryId: 'pratos-quentes', price: 52.9, featured: false,
    description: 'Frango grelhado com molho teriyaki, arroz japonês e gergelim.', art: 'teriyaki' },
  { id: 'mochi', name: 'Mochi', categoryId: 'sobremesas', price: 26.9, featured: false,
    description: 'Bolinhos de arroz glutinoso macios, em três sabores.', art: 'mochi' },
  { id: 'harumaki-de-banana', name: 'Harumaki de Banana', categoryId: 'sobremesas', price: 24.9, featured: false,
    description: 'Rolinhos fritos recheados com banana e cobertos com calda de chocolate.', art: 'harumaki' },
  { id: 'cha-verde', name: 'Chá Verde', categoryId: 'bebidas', price: 12.9, featured: false,
    description: 'Chá verde japonês, servido quente ou gelado.', art: 'cha' },
  { id: 'limonada-suica', name: 'Limonada Suíça', categoryId: 'bebidas', price: 16.9, featured: false,
    description: 'Limão tahiti batido com gelo e um toque de hortelã.', art: 'limonada' },
  { id: 'suco-de-laranja', name: 'Suco de Laranja', categoryId: 'bebidas', price: 14.9, featured: false,
    description: 'Laranja espremida na hora, sem açúcar.', art: 'laranja' },
];

// -------------------------------------------------------------- desenho ----

const W = 800;
const H = 600;
const CX = 400;
const CY = 300;

const circle = (cx, cy, r, fill, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const ellipse = (cx, cy, rx, ry, fill, rot = 0, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${rot} ${cx} ${cy})" ${extra}/>`;
const rect = (x, y, w, h, r, fill, rot = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" transform="rotate(${rot} ${x + w / 2} ${y + h / 2})" ${extra}/>`;
const line = (x1, y1, x2, y2, stroke, width, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
const leaf = (cx, cy, rot, fill = '#3F7D3A', s = 1) =>
  `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})"><path d="M0 -26 C 18 -12 18 12 0 26 C -18 12 -18 -12 0 -26 Z" fill="${fill}"/><line x1="0" y1="-20" x2="0" y2="22" stroke="#2A5C27" stroke-width="2"/></g>`;

/** Pequeno gerador pseudo-aleatório: as imagens saem sempre iguais. */
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** Ponto aleatório dentro de um disco de raio `radius` (deslocamento a partir do centro). */
const spot = (rnd, radius) => {
  const a = rnd() * Math.PI * 2;
  const d = Math.sqrt(rnd()) * radius;
  return [Math.cos(a) * d, Math.sin(a) * d];
};

const plate = (cx = CX, cy = CY, r = 215) => `
  ${ellipse(cx + 8, cy + 18, r + 6, r - 6, '#000', 0, 'opacity="0.35"')}
  ${circle(cx, cy, r, 'url(#rim)')}
  ${circle(cx, cy, r - 26, '#F7F2EA')}
  ${circle(cx, cy, r - 30, 'none', 'stroke="#E6DDCF" stroke-width="2"')}`;

// Ingredientes recorrentes da culinária japonesa.
const RICE = '#FBFBF5';
const NORI = '#1F2A25';
const SALMON = '#F0824F';
const SALMON_LIGHT = '#F9A57B';
const WASABI = '#8FBF4A';

/** Nigiri visto de cima: bolinha de arroz coberta por uma fatia (ou faixa de nori). */
const nigiri = (cx, cy, top, topLight, rot = 0, band = false) => `
  <g transform="rotate(${rot} ${cx} ${cy})">
    ${ellipse(cx + 4, cy + 8, 58, 30, '#000', 0, 'opacity="0.28"')}
    ${ellipse(cx, cy + 4, 52, 28, RICE)}
    ${ellipse(cx, cy - 6, 60, 30, top)}
    ${ellipse(cx - 10, cy - 16, 34, 8, topLight, 0, 'opacity="0.75"')}
    ${band ? rect(cx - 11, cy - 38, 22, 66, 4, NORI) : ''}
  </g>`;

/** Maki: alga por fora, arroz e dois recheios. */
const maki = (cx, cy, r, fillA, fillB) => `
  ${circle(cx + 4, cy + 6, r + 2, '#000', 'opacity="0.28"')}
  ${circle(cx, cy, r, NORI)}
  ${circle(cx, cy, r - 8, RICE)}
  ${circle(cx - r * 0.2, cy - r * 0.12, r * 0.28, fillA)}
  ${circle(cx + r * 0.22, cy + r * 0.16, r * 0.2, fillB)}`;

/** Uramaki: arroz por fora, com gergelim, e recheio de salmão e pepino. */
const uramaki = (cx, cy, r, rnd) => {
  let seeds = '';
  for (let i = 0; i < 16; i += 1) {
    const a = rnd() * Math.PI * 2;
    const d = r * (0.72 + rnd() * 0.24);
    seeds += ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3.4, 1.9, i % 3 ? '#EADFB9' : '#3A2A20', rnd() * 180);
  }
  return `${circle(cx + 4, cy + 6, r + 2, '#000', 'opacity="0.28"')}
    ${circle(cx, cy, r, RICE)}${circle(cx, cy, r - 1, 'none', 'stroke="#E4E0D2" stroke-width="2"')}
    ${circle(cx, cy, r * 0.6, NORI)}${circle(cx, cy, r * 0.5, '#F4F0E1')}
    ${circle(cx - r * 0.1, cy - r * 0.08, r * 0.26, SALMON)}${circle(cx + r * 0.17, cy + r * 0.12, r * 0.14, '#7FB069')}
    ${seeds}`;
};

const ARTS = {
  gyoza: () => {
    const gyoza = (cx, cy, rot) => {
      let pleats = '';
      for (let k = 0; k < 7; k += 1) {
        const x = -48 + k * 16;
        const y = -30 + (x * x) / 160;
        pleats += line(x, y, x + 3, y + 10, '#C9A25E', 3);
      }
      return `<g transform="translate(${cx} ${cy}) rotate(${rot})">
        <ellipse cx="4" cy="12" rx="74" ry="26" fill="#000" opacity="0.28"/>
        <path d="M-72 4 C -54 -46, 54 -46, 72 4 C 56 30, -56 30, -72 4 Z" fill="#C98A3C"/>
        <path d="M-68 0 C -50 -40, 50 -40, 68 0 C 52 20, -52 20, -68 0 Z" fill="#F0D79C"/>
        ${pleats}
        <ellipse cx="-10" cy="-8" rx="22" ry="5" fill="#FFF3CF" opacity="0.6"/>
        <ellipse cx="30" cy="10" rx="14" ry="4" fill="#B07A2E" opacity="0.5"/>
      </g>`;
    };
    // Fileira diagonal, de cima para baixo: cada pastel cobre a sombra do anterior.
    let row = '';
    for (let i = 0; i < 5; i += 1) {
      row += gyoza(CX - 40 + (i % 2) * 14, CY - 128 + i * 64, -14);
    }
    return `${plate()}${row}
      ${circle(CX + 140, CY + 100, 48, '#F7F2EA')}${circle(CX + 140, CY + 100, 40, '#2B1409')}
      ${ellipse(CX + 128, CY + 88, 16, 6, '#8A5A3A', -30, 'opacity="0.7"')}
      ${circle(CX + 150, CY + 108, 4, '#D9482F')}${circle(CX + 132, CY + 112, 3, '#D9482F')}
      ${leaf(CX - 160, CY - 110, -30, '#3F7D3A', 0.8)}`;
  },

  missoshiru: () => {
    const r = rng(13);
    let tofu = '';
    [[-70, -40, 10], [20, -70, -15], [60, 10, 25], [-30, 40, -5], [-90, 30, 30], [30, 70, 8]].forEach(([dx, dy, rot]) => {
      tofu += rect(CX + dx - 20, CY + dy - 20, 40, 40, 6, '#00000030', rot) + rect(CX + dx - 20, CY + dy - 22, 40, 40, 6, '#FAF6E8', rot);
    });
    let wakame = '';
    for (let i = 0; i < 7; i += 1) {
      const [dx, dy] = spot(r, 105);
      wakame += ellipse(CX + dx, CY + dy, 30 + r() * 12, 9 + r() * 4, '#2E5E2A', r() * 180);
    }
    let scallions = '';
    for (let i = 0; i < 18; i += 1) {
      const [dx, dy] = spot(r, 115);
      scallions += circle(CX + dx, CY + dy, 6 + r() * 3, 'none', 'stroke="#58A340" stroke-width="3.5"');
    }
    return `${ellipse(CX + 10, CY + 22, 212, 200, '#000', 0, 'opacity="0.4"')}
      ${circle(CX, CY, 205, '#120C0A')}${circle(CX, CY, 196, '#2A1A14')}
      ${circle(CX, CY, 172, '#B5121A')}${circle(CX, CY, 154, '#C98F4A')}
      ${circle(CX, CY, 154, 'none', 'stroke="#7A4E22" stroke-width="3"')}
      ${ellipse(CX - 30, CY - 20, 90, 52, '#D9A86A', -20, 'opacity="0.55"')}
      ${tofu}${wakame}${scallions}
      ${ellipse(CX - 80, CY - 100, 70, 14, '#fff', -35, 'opacity="0.16"')}`;
  },

  combinado: () => {
    const r = rng(5);
    let grain = '';
    for (let i = 0; i < 9; i += 1) grain += line(84, 122 + i * 42, 716, 122 + i * 42 + (i % 2 ? 6 : -6), '#85582F', 2, 'opacity="0.45"');
    return `${rect(78, 104, 660, 420, 34, '#000', 0, 'opacity="0.35"')}
      ${rect(70, 90, 660, 420, 34, '#7A5230')}${rect(82, 102, 636, 396, 26, '#9A6B3E')}${grain}
      ${nigiri(160, 200, SALMON, SALMON_LIGHT, -4)}
      ${nigiri(290, 200, '#B8222B', '#E0575C', 3)}
      ${nigiri(420, 200, '#F3C84B', '#FBE38A', -2, true)}
      ${nigiri(550, 200, '#F1E4D0', '#FFF8EA', 4)}
      ${leaf(665, 190, 35, '#3F7D3A', 1.3)}
      ${maki(150, 335, 38, SALMON, '#7FB069')}${maki(238, 335, 38, '#B8222B', '#F3C84B')}${maki(326, 335, 38, '#F3C84B', '#7FB069')}
      ${uramaki(450, 335, 40, r)}${uramaki(538, 335, 40, r)}${uramaki(626, 335, 40, r)}
      ${[0, 1, 2, 3].map((i) => ellipse(150 + i * 26, 440 + (i % 2) * 8, 34, 18, i % 2 ? '#F3A9B0' : '#F8C3C7', i * 25 - 20)).join('')}
      ${ellipse(380, 440, 38, 25, WASABI)}${ellipse(370, 432, 18, 8, '#B6DB78', -20, 'opacity="0.8"')}
      ${circle(560, 440, 40, '#F7F2EA')}${circle(560, 440, 32, '#2B1409')}${ellipse(550, 430, 14, 5, '#8A5A3A', -30, 'opacity="0.7"')}`;
  },

  sashimi: () => {
    const r = rng(17);
    let daikon = '';
    for (let i = 0; i < 40; i += 1) {
      const [dx, dy] = spot(r, 120);
      daikon += line(CX + dx, CY + 20 + dy * 0.6, CX + dx + (r() - 0.5) * 70, CY + 20 + dy * 0.6 + (r() - 0.5) * 50, '#E6E0CC', 3);
    }
    let slices = '';
    for (let i = 0; i < 7; i += 1) {
      const a = ((-150 + i * 20) * Math.PI) / 180;
      const x = CX + 100 * Math.cos(a);
      const y = CY + 60 + 85 * Math.sin(a);
      const rot = (a * 180) / Math.PI + 90;
      slices += `<g transform="translate(${x} ${y}) rotate(${rot})">
        <rect x="-40" y="-54" width="80" height="108" rx="26" fill="#000" opacity="0.22" transform="translate(4 6)"/>
        <rect x="-40" y="-54" width="80" height="108" rx="26" fill="${SALMON}"/>
        <rect x="-33" y="-47" width="66" height="94" rx="20" fill="${SALMON_LIGHT}" opacity="0.85"/>
        <line x1="-20" y1="-36" x2="-13" y2="38" stroke="#FCD9C2" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
        <line x1="6" y1="-40" x2="15" y2="40" stroke="#FCD9C2" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
      </g>`;
    }
    return `${plate()}${daikon}${slices}
      ${ellipse(CX + 120, CY + 118, 36, 24, WASABI)}${ellipse(CX + 110, CY + 110, 16, 7, '#B6DB78', -20, 'opacity="0.8"')}
      ${leaf(CX - 130, CY + 120, 70, '#3F7D3A', 1.2)}`;
  },

  uramaki: () => {
    const r = rng(19);
    // Oito peças em anel (raio 118 + 44 cabe no miolo claro do prato, de raio 185).
    let pieces = '';
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      pieces += uramaki(CX + 118 * Math.cos(a), CY + 118 * Math.sin(a), 44, r);
    }
    return `${plate()}${pieces}
      ${[0, 1, 2].map((i) => ellipse(CX - 24 + i * 22, CY - 4 + (i % 2) * 8, 26, 14, i % 2 ? '#F3A9B0' : '#F8C3C7', i * 22 - 20)).join('')}
      ${ellipse(CX + 12, CY + 28, 22, 15, WASABI)}`;
  },

  yakisoba: () => {
    const r = rng(31);
    let noodles = '';
    for (let i = 0; i < 40; i += 1) {
      const [dx, dy] = spot(r, 110);
      const x = CX + dx - 55;
      const y = CY + dy;
      noodles += `<path d="M${x} ${y} C ${x + 36} ${y - 34}, ${x + 72} ${y + 34}, ${x + 110} ${y}" fill="none" stroke="${i % 2 ? '#D6A24E' : '#C48A36'}" stroke-width="9" stroke-linecap="round" transform="rotate(${r() * 180} ${x + 55} ${y})"/>`;
    }
    let veg = '';
    for (let i = 0; i < 18; i += 1) {
      const [dx, dy] = spot(r, 112);
      veg += line(CX + dx, CY + dy, CX + dx + (r() - 0.5) * 50, CY + dy + (r() - 0.5) * 36, '#B7D98B', 6);
    }
    let carrot = '';
    for (let i = 0; i < 9; i += 1) {
      const [dx, dy] = spot(r, 108);
      carrot += rect(CX + dx, CY + dy, 20, 8, 3, '#EE8A2B', r() * 180);
    }
    let meat = '';
    for (let i = 0; i < 6; i += 1) {
      const [dx, dy] = spot(r, 100);
      meat += ellipse(CX + dx, CY + dy, 22, 13, '#6B3B22', r() * 180) + ellipse(CX + dx - 4, CY + dy - 3, 10, 4, '#8E5530', r() * 180, 'opacity="0.7"');
    }
    let scallion = '';
    for (let i = 0; i < 12; i += 1) {
      const [dx, dy] = spot(r, 105);
      scallion += circle(CX + dx, CY + dy, 6, 'none', 'stroke="#58A340" stroke-width="3.5"');
    }
    return `${plate()}${noodles}${veg}${carrot}${meat}${scallion}
      ${[0, 1, 2, 3, 4].map((i) => line(CX - 20 + i * 8, CY - 30 + i * 5, CX - 8 + i * 8, CY - 4 + i * 5, '#C7372A', 4)).join('')}
      ${leaf(CX + 170, CY - 120, 50, '#3F7D3A', 0.8)}`;
  },

  tempura: () => {
    const shrimp = (cx, cy, rot) => `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(0.85)">
      <ellipse cx="4" cy="14" rx="92" ry="30" fill="#000" opacity="0.25"/>
      <path d="M-90 0 C -60 -46, 40 -50, 80 -8 C 92 4, 86 26, 66 28 C 20 42, -60 36, -90 0 Z" fill="#D9A04A"/>
      <path d="M-82 0 C -56 -38, 36 -42, 72 -8 C 82 2, 78 20, 62 22 C 18 34, -54 30, -82 0 Z" fill="#E8B65C"/>
      ${[-60, -35, -10, 15, 40].map((x, k) => circle(x, -6 + (k % 2) * 10, 6, '#F6D488', 'opacity="0.8"')).join('')}
      <g transform="translate(92 6)">
        <ellipse cx="14" cy="-12" rx="22" ry="8" fill="#E2562B" transform="rotate(-25 14 -12)"/>
        <ellipse cx="18" cy="2" rx="24" ry="8" fill="#EA6A36"/>
        <ellipse cx="14" cy="16" rx="22" ry="8" fill="#E2562B" transform="rotate(25 14 16)"/>
      </g>
    </g>`;
    return `${plate()}
      ${rect(CX - 135, CY - 112, 270, 224, 8, '#F4EEDD', -5)}
      ${shrimp(CX - 55, CY - 74, -6)}${shrimp(CX - 50, CY + 2, 4)}${shrimp(CX - 58, CY + 78, -3)}
      ${circle(CX + 92, CY - 80, 26, '#F2A33A')}${circle(CX + 92, CY - 80, 18, '#F6D488')}
      ${circle(CX + 96, CY - 22, 24, '#F2A33A')}${circle(CX + 96, CY - 22, 16, '#F6D488')}
      ${rect(CX + 62, CY + 18, 66, 20, 10, '#4E9A3E', 25)}
      ${circle(CX + 98, CY + 76, 34, '#F7F2EA')}${circle(CX + 98, CY + 76, 28, '#8A5A2E')}${circle(CX + 98, CY + 76, 12, '#F8F4E6')}`;
  },

  teriyaki: () => {
    const r = rng(37);
    let sesame = '';
    for (let i = 0; i < 26; i += 1) {
      const [dx, dy] = spot(r, 66);
      sesame += ellipse(CX - 80 + dx, CY + 20 + dy, 3.4, 1.9, i % 3 ? '#EADFB9' : '#3A2A20', r() * 180);
    }
    let chicken = '';
    [[40, -60, -15], [110, -10, 20], [30, 40, 5], [110, 70, -25]].forEach(([dx, dy, rot]) => {
      chicken += rect(CX + dx - 6, CY + dy - 4, 96, 64, 24, '#00000040', rot) +
        rect(CX + dx - 10, CY + dy - 10, 96, 64, 24, '#7A3B1B', rot) +
        rect(CX + dx, CY + dy - 2, 70, 38, 16, '#A55A2B', rot, 'opacity="0.8"') +
        ellipse(CX + dx + 24, CY + dy + 6, 22, 6, '#D49A5E', rot - 10, 'opacity="0.6"');
    });
    return `${plate()}
      ${circle(CX - 74, CY + 30, 88, '#000', 'opacity="0.2"')}${circle(CX - 80, CY + 20, 86, RICE)}${circle(CX - 80, CY + 20, 86, 'none', 'stroke="#E4E0D2" stroke-width="3"')}
      ${sesame}
      ${[0, 1, 2, 3, 4, 5].map((i) => circle(CX - 100 + i * 14, CY - 6 + (i % 2) * 22, 6, 'none', 'stroke="#58A340" stroke-width="3.5"')).join('')}
      ${chicken}
      ${[[-20, -118], [8, -132], [-4, -100], [28, -112], [-34, -96]].map(([dx, dy]) => circle(CX + dx, CY + dy, 23, '#4E8B3A')).join('')}
      ${[[-12, -124], [16, -110], [-26, -104]].map(([dx, dy]) => circle(CX + dx, CY + dy, 9, '#6AAE50')).join('')}`;
  },

  mochi: () => {
    const mochi = (cx, cy, fill, tint) => `
      ${ellipse(cx + 5, cy + 12, 66, 58, '#000', 0, 'opacity="0.28"')}
      ${circle(cx, cy, 64, tint)}${circle(cx, cy - 2, 60, fill)}
      ${ellipse(cx - 18, cy - 24, 28, 12, '#fff', -25, 'opacity="0.55"')}
      ${[[-30, 10], [20, 22], [30, -20], [-10, 34], [0, -34]].map(([dx, dy]) => circle(cx + dx, cy + dy, 2.2, '#fff', 'opacity="0.7"')).join('')}`;
    return `${plate()}${leaf(CX, CY + 20, 80, '#4C8F42', 6)}
      ${mochi(CX - 95, CY + 25, '#FFFFFF', '#E9E4DA')}
      ${mochi(CX + 70, CY - 35, '#F8CBD6', '#EBAEBE')}
      ${mochi(CX + 62, CY + 95, '#C9E5B0', '#A9CC8E')}`;
  },

  harumaki: () => {
    const roll = (cy, rot) => `<g transform="rotate(${rot} ${CX} ${cy})">
      ${rect(CX - 120, cy - 28, 250, 76, 36, '#000', 0, 'opacity="0.28"')}
      ${rect(CX - 130, cy - 38, 260, 76, 36, '#CF8A2F')}
      ${rect(CX - 120, cy - 30, 240, 52, 26, '#E9B25A')}
      ${rect(CX - 100, cy - 24, 150, 10, 5, '#F7D58E', 0, 'opacity="0.8"')}
      ${ellipse(CX + 128, cy, 14, 36, '#F6E6A6')}${ellipse(CX + 128, cy, 8, 22, '#E8C566')}
      <path d="M${CX - 100} ${cy - 20} q 14 -24 28 0 t 28 0 t 28 0 t 28 0 t 28 0 t 28 0 t 28 0" fill="none" stroke="#3A1C10" stroke-width="6" stroke-linecap="round" opacity="0.9"/>
    </g>`;
    return `${plate()}${roll(CY - 90, -8)}${roll(CY + 5, 4)}${roll(CY + 98, -4)}
      ${circle(CX + 150, CY - 130, 24, '#F6E6A6')}${circle(CX + 150, CY - 130, 10, '#E8C566')}
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => circle(CX - 140 + i * 36, CY - 150 + ((i * 7) % 5) * 4, 2.6, '#fff', 'opacity="0.8"')).join('')}
      ${leaf(CX - 170, CY + 130, 60, '#3F7D3A', 0.9)}`;
  },

  cha: () => `${ellipse(CX + 10, CY + 24, 212, 200, '#000', 0, 'opacity="0.4"')}
      ${circle(CX, CY, 205, 'url(#rim)')}${circle(CX, CY, 188, '#F1EADC')}
      ${circle(CX, CY, 150, 'url(#rim)')}${circle(CX, CY, 138, '#EFE8DA')}
      ${circle(CX, CY, 122, '#8FA94E')}${circle(CX, CY, 108, '#A5BF62')}${circle(CX - 24, CY - 28, 62, '#BCD580', 'opacity="0.55"')}
      ${circle(CX, CY, 122, 'none', 'stroke="#6F8A3B" stroke-width="3" opacity="0.7"')}
      ${ellipse(CX - 46, CY - 52, 38, 12, '#fff', -35, 'opacity="0.35"')}
      ${leaf(CX + 255, CY - 130, 60, '#4C8F42', 1.1)}${leaf(CX - 255, CY + 140, -50, '#4C8F42', 0.9)}`,

  limonada: () => {
    let slices = '';
    [[-50, -30], [40, 20], [-10, 55]].forEach(([dx, dy], n) => {
      slices += circle(CX + dx, CY + dy, 48, '#9BC53D') + circle(CX + dx, CY + dy, 40, '#D9EC8B');
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4 + n;
        slices += line(CX + dx, CY + dy, CX + dx + Math.cos(a) * 38, CY + dy + Math.sin(a) * 38, '#B9D95F', 3);
      }
    });
    return `${ellipse(CX + 10, CY + 24, 212, 200, '#000', 0, 'opacity="0.4"')}
      ${circle(CX, CY, 205, '#CFE6D4', 'opacity="0.55"')}${circle(CX, CY, 190, '#A9D98B')}${circle(CX, CY, 170, '#C7E8A3')}
      ${slices}${leaf(CX + 70, CY - 70, 30, '#3F9C45')}${leaf(CX - 90, CY + 60, -60, '#3F9C45', 0.9)}
      ${line(CX + 60, CY - 190, CX + 130, CY + 20, '#E5484D', 12)}`;
  },

  laranja: () => {
    let seg = '';
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI * 2) / 10;
      seg += line(CX + 70, CY - 20, CX + 70 + Math.cos(a) * 44, CY - 20 + Math.sin(a) * 44, '#FFD08A', 4);
    }
    return `${ellipse(CX + 10, CY + 24, 212, 200, '#000', 0, 'opacity="0.4"')}
      ${circle(CX, CY, 205, '#FFE6C4', 'opacity="0.5"')}${circle(CX, CY, 190, '#F28A1C')}${circle(CX, CY, 170, '#F7A33A')}
      ${circle(CX - 40, CY - 50, 60, '#FFC06A', 'opacity="0.55"')}
      ${circle(CX + 70, CY - 20, 62, '#F08A00')}${circle(CX + 70, CY - 20, 52, '#FFB04A')}${seg}
      ${line(CX - 60, CY - 190, CX - 120, CY + 30, '#2B8A57', 12)}`;
  },
};

function renderSvg(dish) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <title>${dish.name} (imagem ilustrativa)</title>
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#2E1D1D"/><stop offset="1" stop-color="#0B0909"/></radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBF7F0"/><stop offset="1" stop-color="#CFC4B3"/></linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${ARTS[dish.art]()}
  <text x="${W - 18}" y="${H - 16}" text-anchor="end" font-family="Arial, sans-serif" font-size="17" fill="#F6EDE0" opacity="0.8">imagem ilustrativa</text>
</svg>
`;
}

// ---------------------------------------------------------------- saída ----

mkdirSync(imagesDir, { recursive: true });
for (const dish of dishes) {
  writeFileSync(join(imagesDir, `${dish.id}.svg`), renderSvg(dish));
}
console.log(`${dishes.length} ilustrações escritas em ${imagesDir}`);

if (process.argv.includes('--catalog')) {
  const catalog = {
    categories,
    products: dishes.map((d, index) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      categoryId: d.categoryId,
      imagePath: `/images/catalog/${d.id}.svg`,
      price: d.price,
      sortOrder: index + 1,
      published: true,
      featured: d.featured,
    })),
  };
  // Mesmo formato que a Pages Function grava: indentado e com quebra de linha final.
  writeFileSync(join(root, 'public', 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
  console.log('public/catalog.json escrito');
}
