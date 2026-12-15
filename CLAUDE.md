# O Preço das Casas (precodascasas.pt) — notas para Claude

Site estático (GitHub Pages + Cloudflare). Sem build: os ficheiros HTML são servidos tal como estão.

## Páginas
- `index.html` — homepage (estilo "jornal", old school). A pesquisa leva às páginas de cidade ou a `/comprar?zq=…`
- `comprar.html` — "Este preço é justo?" (cola-se o anúncio; parsing no browser)
- `vender.html` — "Quanto vale a minha casa?"
- `preco-casas-{lisboa,porto,braga,guimaraes,algarve}.html` — páginas SEO por zona (valores fixos do INE, 2.º trim. 2026)
- `mapa-precos-casas.html` — mapas (vendas €/m² e avaliação bancária) e gráficos de transações (INE 0012785, por NUTS II)
- `privacidade.html`, `404.html`, `sitemap.xml`, `robots.txt`, `CNAME`

## Origem
- As páginas foram geradas a partir do canvas de design (artefacto "Preço das Casas — 3 homepages") e das ferramentas do repositório `dashboard-economia-portugal` (`avaliador-casas.html`, `quanto-vale-a-minha-casa.html`, `js/casas.js`). Ver o CLAUDE.md desse repositório para a metodologia completa (referência INE × características).
- **Sempre que mudar `js/casas.js`, atualizar o `?v=` nos `<script src="/js/casas.js?v=...">` de `comprar.html` e `vender.html`.**
- O script de dados/autocomplete de `comprar.html` e `vender.html` é igual — se mudar um, mudar o outro.

## Dados
- `data/habitacao.json` — gerado por `scripts/fetch_habitacao.py` no workflow `update-habitacao.yml` (dias 5, 12 e 20; o INE é trimestral; `workflow_dispatch` força)
- As páginas de cidade e de mapas têm os números escritos no HTML (não leem o JSON): quando sair um trimestre novo do INE, regenerar essas páginas.

## Ainda por fazer
- Google Analytics / Search Console próprios (o GA do dashboard foi removido)
- Imagem para partilha (og:image)
- Email de contacto na página de privacidade (`[O SEU EMAIL]`)
