# O Preço das Casas (precodascasas.pt) — notas para Claude

Site estático (GitHub Pages + Cloudflare). Sem build: os ficheiros HTML são servidos tal como estão.

## Páginas
- `index.html` — homepage (estilo "jornal", old school). A pesquisa leva às páginas de cidade ou a `/comprar?zq=…`
- `precos-por-zona.html` — índice das zonas (cartões com €/m² lidos de `data/habitacao.json` no build + pesquisa → `/comprar?zq=`); todos os links "Preços por zona" apontam para aqui
- `comprar.html` — "Este preço é justo?" (cola-se o anúncio; parsing no browser)
- `vender.html` — "Quanto vale a minha casa?"
- `preco-casas-{lisboa,porto,braga,guimaraes,algarve}.html` — páginas SEO por zona (valores fixos do INE, 2.º trim. 2026)
- `tendencias.html` — "Tendências do mercado": crédito à habitação novo, casas vendidas, avaliação bancária e licenças/fogos concluídos, desenhados no browser por `js/tendencias.js` (fonte em /home/claude/tendencias.js, copiada pelo build) a partir de `data/tendencias.json`. Sinal = variação num ano da média móvel e aceleração face a 3 meses antes
- `minhas-casas.html` — portfólio "As minhas casas": guardado só no navegador (`localStorage.pc_casas` = [{id, nome, q (query string da página Vender), compra:{preco, data}}]); estimativa mensal por casa com `CASAS.estimate` + `CASAS.monthly` (js/casas.js) e `js/minhas-casas.js` (fonte em /home/claude/minhascasas.js). Mensal = R do INE × aval. bancária do concelho (média 3 meses) ÷ média da aval. nos 12 meses da janela do INE; moradias = aval. de moradias; concelhos com <75% de meses → série de Portugal. O bloco "Guardar nas minhas casas" da página Vender é injetado pelo build (`SAVE_JS`)
- `mapa-precos-casas.html` — mapas (vendas €/m² e avaliação bancária) e gráficos de transações (INE 0012785, por NUTS II)
- `privacidade.html`, `404.html`, `sitemap.xml`, `robots.txt`, `CNAME`

## Origem
- As páginas foram geradas a partir do canvas de design (artefacto "Preço das Casas — 3 homepages") e das ferramentas do repositório `dashboard-economia-portugal` (`avaliador-casas.html`, `quanto-vale-a-minha-casa.html`, `js/casas.js`). Ver o CLAUDE.md desse repositório para a metodologia completa (referência INE × características).
- **Sempre que mudar `js/casas.js`, atualizar o `?v=` nos `<script src="/js/casas.js?v=...">` de `comprar.html` e `vender.html`.**
- O script de dados/autocomplete de `comprar.html` e `vender.html` é igual — se mudar um, mudar o outro.

## Telemóvel
- `mapa-precos-casas.html`: os gráficos largos têm versão de telemóvel (`.cd` desktop / `.cm` telemóvel, troca a 640px), gerada por `/home/claude/mapas/page.py` em `mobile.json`; os `<title>` dos SVG passam a `data-tip` com tooltip JS (toque ou rato)
- Inputs a 16px no telemóvel (evita o zoom do iOS)

## Dados
- `data/habitacao.json` — gerado por `scripts/fetch_habitacao.py` no workflow `update-habitacao.yml` (dias 5, 12 e 20; o INE é trimestral; `workflow_dispatch` força)
- As páginas de cidade e de mapas têm os números escritos no HTML (não leem o JSON): quando sair um trimestre novo do INE, regenerar essas páginas.

- `data/avaliacao_mensal.json` — 36 meses de avaliação bancária (INE 0012248) por concelho e Portugal (t/ap/mo), por `scripts/fetch_avaliacao_mensal.py`, passo do workflow `update-habitacao.yml` (incremental; FORCE refaz tudo)
- `data/tendencias.json` — gerado por `scripts/fetch_tendencias.py` no workflow `update-tendencias.yml` (segundas e quintas; só faz commit se houver dados novos): BPstat 12748357 (novos contratos crédito habitação, M€), INE 0012785 (transações PT: H1/H11/H12), 0012248 (avaliação bancária PT mensal), 0010070 (fogos licenciados, 3 meses móveis), 0003841 (fogos concluídos, trimestral). A página lê o JSON → atualiza sozinha

## Analytics e Search Console
- Google Analytics 4: propriedade "O Preço das Casas (precodascasas.pt)" na conta do WhichBrokr, ID `G-7WF6QY5JQG`; tag em todas as páginas com Consent Mode v2 (por defeito `analytics_storage` negado); banner em `js/consent.js` (escolha guardada em `localStorage.pc_consent`); botão para mudar na página de privacidade
- Bing Webmaster Tools: verificado por meta `msvalidate.01` (em `GA_HEAD` do build — não apagar), sitemap submetido
- Search Console: propriedade de domínio `precodascasas.pt` (verificada por TXT na Cloudflare — não apagar), sitemap submetido
- DNS na Cloudflare (conta tudofinance@gmail.com): 4 A para GitHub Pages + CNAME www, em "DNS only"; nameservers na Dynadot → courtney/joel.ns.cloudflare.com

## Ainda por fazer
- Imagem para partilha (og:image)
