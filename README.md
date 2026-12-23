# astrologos

Mapa astrológico em português do Brasil, com **leitura em linguagem simples**, rodas zodiacais e PDF, para **ano solar**, **ano civil** (mês a mês ou semana a semana), **mês solar**, **semana**, **dia** e **mapa natal**. O programa não chama nenhum LLM: os textos da leitura são fixos, e ele também entrega um JSON estruturado e um prompt em Markdown para quem quiser enviar a um modelo de linguagem.

O recorte central é o **ano solar** — do retorno solar exato até o próximo retorno —, dividido em 12 meses solares iguais (1/12 do ano), alinhados à profecção mensal. A partir dele são derivados a semana de calendário (segunda a domingo) e o dia local (00:00–24:00), com hora opcional para gerar o mapa do instante.

## Telas

Os prints usam dados fictícios (a ficha de [`examples/ficha-exemplo.json`](examples/ficha-exemplo.json)).

**Formulário e resultado do ano civil**

![Formulário preenchido e leitura do ano civil, com botões de PDF e impressão](docs/tela-resultado.jpg)

**Roda dupla: mapa natal por dentro, céu do mês por fora**

![Roda zodiacal dupla do mês de janeiro](docs/roda-dupla.jpg)

**Leitura do mês: Amor, Dinheiro e Trabalho**

![Blocos de Amor, Dinheiro e Trabalho e os principais trânsitos do mês](docs/leitura-mes.jpg)

## Requisitos e instalação

- Node.js 20 ou superior (desenvolvido e testado com Node 26).
- npm.

```bash
npm install
npm run build      # compila o CLI/servidor e o front-end web
npm test           # suíte Vitest (CLI, API local e interface)
npm run typecheck  # checagem de tipos do backend e do front-end
```

Para usar a interface web local depois do build:

```bash
npm run web        # http://localhost:3000
```

Para rodar o CLI sem compilar:

```bash
npm run dev -- natal --nascimento examples/ficha-exemplo.json --stdout
```

Depois do build:

```bash
node dist/cli.js natal --nascimento examples/ficha-exemplo.json --stdout
# ou, se instalado/linkado:
npx astrologos natal --nascimento examples/ficha-exemplo.json --stdout
```

## Comandos

Todos os comandos exigem `--nascimento <arquivo>` com a ficha de nascimento.

| Comando | O que gera |
| --- | --- |
| `natal` | Mapa natal em JSON e prompt de leitura do mapa natal. |
| `ano [--ano <aaaa>]` | Ano solar completo (retorno solar a retorno solar), com 12 meses em `detalhes.meses`, prompt anual e 12 prompts mensais. Sem `--ano`, usa o ano corrente no fuso de leitura. |
| `ano-civil [--ano <aaaa>] [--semanas]` | Ano do calendário (janeiro a dezembro), reunindo os dois anos solares que o cruzam, mês a mês ou, com `--semanas`, semana a semana. |
| `mes [--data <aaaa-mm-dd>]` | Mês solar (1/12 do ano solar) que ocupa a maior parte do dia local informado. |
| `semana [--data <aaaa-mm-dd>]` | Semana de calendário (segunda a domingo) recortada ao ano solar da data de referência. |
| `dia [--data <aaaa-mm-dd>] [--hora <hh:mm[:ss]>] [--utc-offset <minutos>]` | Dia inteiro no fuso de leitura e, com `--hora`, o mapa do instante. |

### Opções

Comuns a todos os comandos:

| Opção | Descrição |
| --- | --- |
| `--nascimento <arquivo>` | **Obrigatória.** Ficha de nascimento em JSON. |
| `--fuso <iana>` | Fuso IANA usado para as janelas de leitura (semana, dia, horas locais e textos). Padrão: o fuso da ficha de nascimento. |
| `--config <arquivo>` | JSON de orbes personalizados. Padrão: orbes internos. |
| `--out <diretorio>` | Grava os arquivos no diretório informado. |
| `--stdout` | Imprime o JSON na saída padrão; não grava os arquivos padrão. |
| `--prompt` | Imprime o prompt na saída padrão; não grava os arquivos padrão. |

`--stdout` e `--prompt` são mutuamente exclusivos. Sem `--out`, `--stdout` ou `--prompt`, os arquivos são gravados em `./saida/...`.

Específicas:

| Comando | Opção | Descrição |
| --- | --- | --- |
| `ano` | `--ano <aaaa>` | Ano de aniversário que inicia o ano solar (quatro dígitos). |
| `ano-civil` | `--ano <aaaa>` | Ano do calendário (padrão: ano atual). |
| `ano-civil` | `--semanas` | Divide o ano em semanas em vez de meses. |
| `ano`, `dia` | `--local-lat <graus>`, `--local-lon <graus>`, `--local-nome <nome>` | Sobrescrevem o local do mapa do retorno solar (e do mapa do instante no `dia`). Latitude e longitude devem ser informadas juntas. Padrão: local de nascimento. |
| `mes`, `semana`, `dia` | `--data <aaaa-mm-dd>` | Data de referência. Padrão: hoje no fuso de leitura. |
| `dia` | `--hora <hh:mm[:ss]>` | Hora local para gerar o mapa do instante. |
| `dia` | `--utc-offset <minutos>` | Desambigua horas locais repetidas no fim do horário de verão (ex.: `-240` ou `-300`). |

### Arquivos gerados

| Comando | Diretório padrão | Arquivos |
| --- | --- | --- |
| `natal` | `saida/natal/` | `natal.json`, `prompt-natal.md` |
| `ano` | `saida/ano-<ano>/` | `ano.json`, `prompt-ano.md`, `prompt-mes-01.md` … `prompt-mes-12.md` |
| `ano-civil` | `saida/ano-civil-<ano>/` | `ano-civil.json`, `prompt-ano-civil.md` |
| `mes` | `saida/mes-solar-<ano>-<mm>/` | `mes.json`, `prompt-mes.md` |
| `semana` | `saida/semana-<aaaa-mm-dd>/` | `semana.json`, `prompt-semana.md` |
| `dia` | `saida/dia-<aaaa-mm-dd>/` | `dia.json`, `prompt-dia.md` |

## Interface web local

Além do CLI, o projeto inclui uma interface web amigável em React + Vite + TypeScript, servida por um backend Express local que reaproveita a mesma biblioteca de cálculos.

```bash
npm run build      # gera dist/ (CLI + servidor) e web/dist/ (front-end)
npm run web        # sobe o servidor em http://localhost:3000
```

O servidor escuta por padrão em `127.0.0.1:3000`. É possível alterar com `HOST` e `PORT` (por exemplo, `PORT=8080 npm run web`). A interface não tem autenticação, banco de dados nem deploy: roda somente na sua máquina.

### O que a interface oferece

- **Dados de nascimento** com nome opcional, data, hora exata, local e fuso horário.
- **Localização por mapa + busca**: mapa Leaflet com tiles do OpenStreetMap, busca de endereços pelo Nominatim, clique no mapa, marcador arrastável e botão “Usar minha localização”.
- **Fuso automático**: o fuso IANA é derivado das coordenadas com `tz-lookup` (offline) e pode ser ajustado manualmente.
- **Horário de verão**: horários inexistentes (início do horário de verão) são bloqueados com aviso; horários ambíguos (fim do horário de verão) mostram as duas ocorrências para escolha explícita antes de gerar.
- **Recortes**: mapa natal, ano solar (com os 12 meses), ano civil (em *Ver o ano*, mês a mês ou semana a semana), mês solar, semana e dia (com hora opcional para o mapa do instante).
- **Local do retorno solar / do mapa do instante**: por padrão o local de nascimento; pode ser alterado em um segundo mapa e busca.
- **Fuso de leitura** e opções de local em “Opções avançadas”.
- **Resultados** em cinco abas:
  - **Leitura** (aberta por padrão): interpretação em linguagem simples (veja [Leitura em linguagem simples](#leitura-em-linguagem-simples)).
  - **Mapa astral**: roda em SVG com signos, casas Placidus, planetas, graus, movimento retrógrado, ângulos (ASC/DSC/MC/FC) e aspectos coloridos, com tabelas de posições. Fora do mapa natal a roda é dupla: seu mapa por dentro e o céu do período por fora. Um seletor troca entre o natal e o mapa do recorte (retorno solar, cada mês ou semana, instante). Cada roda pode ser baixada em **SVG** ou **PDF** (página A4).
  - **Resumo**: período, profecções, retorno solar, meses em acordeão, mapa do instante, planetas, ângulos, casas, aspectos, eventos exatos e trânsitos ativos.
  - **JSON**: documento completo formatado, com copiar e baixar.
  - **Prompts**: prompt principal e, no ano solar, prompts mensais 1–12 selecionáveis, com copiar e baixar individualmente.
- **Gerar PDF** e **Imprimir**, no topo do resultado (veja [PDF e impressão](#pdf-e-impressão)).
- **Persistência local**: a última ficha e as preferências de recorte ficam em `localStorage` (`astrologos:ficha:v1`); JSON, prompts e mapas gerados não são armazenados. O botão “Limpar dados salvos” remove a ficha do navegador.

### Como a interface se conecta ao backend

O front-end nunca chama o Nominatim diretamente nem executa cálculos astrológicos: ele conversa apenas com a API local.

| Endpoint | Função |
| --- | --- |
| `GET /api/health` | Verificação simples do servidor. |
| `GET /api/geocode?q=` | Proxy de busca do Nominatim, com `User-Agent` próprio, cache em memória e limite de aproximadamente 1 requisição por segundo. Retorna também o fuso derivado das coordenadas. |
| `GET /api/reverse?lat=&lon=` | Geocodificação reversa para clique/arraste no mapa, com nome do local e fuso. |
| `POST /api/time/validate` | Classifica data/hora/fuso como `ok`, `nonexistent` ou `ambiguous`, devolvendo os offsets possíveis. |
| `POST /api/generate` | Recebe ficha, recorte e opções; devolve `documento` (JSON), prompts e nomes de arquivo. |

Erros da API voltam em português no formato `{ "erro": { "codigo": "...", "mensagem": "..." } }`, sem stack trace.

### Desenvolvimento da interface

```bash
npm run dev:web    # backend em :3001 + Vite em :5173 (proxy /api)
npm run build:web  # apenas o build do front-end em web/dist/
npm run web        # servidor de produção local em :3000
```

O código do front-end fica em `web/src/` (componentes em `web/src/components/`), e o servidor local em `src/server/` (`app.ts`, `geocoding.ts`, `index.ts`). A roda zodiacal é gerada em `web/src/chart-svg.ts` e exportada em `web/src/chart-export.ts` (SVG puro e PDF A4 rasterizado no navegador via `jspdf`); o PDF da leitura é montado em `web/src/reading-export.ts`. Os tipos do JSON são importados de `src/dto.ts` para evitar duplicação.

> O cálculo astrológico e a validação de DST funcionam offline. Já os tiles do mapa e a busca/reverse geocoding precisam de internet, pois usam os serviços públicos do OpenStreetMap e do Nominatim.

## Ficha de nascimento

Exemplo em [`examples/ficha-exemplo.json`](examples/ficha-exemplo.json):

```json
{
  "nome": "Pessoa de Exemplo",
  "data": "1990-05-15",
  "hora": "14:30",
  "fuso": "America/Sao_Paulo",
  "latitude": -23.5505,
  "longitude": -46.6333,
  "local": "São Paulo, SP"
}
```

- `data` (`aaaa-mm-dd`), `hora` (`hh:mm` ou `hh:mm:ss`), `fuso` (IANA), `latitude` e `longitude` são obrigatórios; `nome` e `local` são opcionais.
- O nascimento não pode estar no futuro.
- A hora de nascimento é obrigatória e deve ser exata. `latitude` precisa estar entre -89.5 e 89.5; `longitude`, entre -180 e 180.
- `utcOffsetMinutes` (opcional, em minutos) permite desambiguar uma hora de nascimento repetida no fim do horário de verão. Sem ele, uma hora ambígua é rejeitada.
- Horários inexistentes (saltos do horário de verão) são sempre rejeitados com mensagem explícita.
- O fuso da ficha é usado para interpretar `data`/`hora`; `--fuso` muda apenas o fuso de leitura das janelas e dos textos.

## Orbes

Exemplo em [`examples/orbes-exemplo.json`](examples/orbes-exemplo.json). Os valores abaixo já são os padrões:

```json
{
  "natal": {
    "conjuncao": 8,
    "oposicao": 8,
    "trigono": 7,
    "quadratura": 7,
    "sextil": 5,
    "bonusLuminar": 2
  },
  "transito": {
    "conjuncao": 6,
    "oposicao": 6,
    "trigono": 5,
    "quadratura": 5,
    "sextil": 3,
    "bonusLuminar": 1
  }
}
```

- Todos os campos são opcionais no arquivo; os ausentes herdam o padrão. Orbes devem estar entre 0 e 30; `bonusLuminar`, entre 0 e 20.
- `bonusLuminar` é somado ao orbe quando o aspecto envolve Sol ou Lua (no perfil `natal`, entre dois pontos do mapa natal; no perfil `transito`, quando o corpo transitante é o Sol ou o alvo natal é Sol ou Lua).
- `natal` rege os aspectos do mapa natal, do retorno solar e dos mapas de instante; `transito` rege os aspectos das lunulações com o mapa natal e as janelas de trânsitos ativos.

## Regras de cálculo

### Base astrológica

- **Zodíaco tropical geocêntrico**, longitudes eclípticas aparentes da data. A Lua é geocêntrica.
- **Casas Placidus (mapa e leitura)**: a roda, a tabela de posições e a leitura usam Placidus quando definido (fora dos círculos polares). Um planeta a até 8° antes de um ângulo, ou 5° antes das demais cúspides, conta na casa seguinte. No JSON: `casaPlacidus` e `cuspidesPlacidus`. Profecções, trânsitos, eventos e prompts continuam em Whole Sign.
- **Casas Whole Sign**: a casa 1 é o signo inteiro do Ascendente; as casas 1–12 são os 12 signos consecutivos a partir dele. Ascendente, Descendente, Meio do Céu e Fundo do Céu são calculados normalmente e usados como pontos de aspectos e trânsitos.
- **Regência tradicional**: Áries/Marte, Touro/Vênus, Gêmeos/Mercúrio, Câncer/Lua, Leão/Sol, Virgem/Mercúrio, Libra/Vênus, Escorpião/Marte, Sagitário/Júpiter, Capricórnio/Saturno, Aquário/Saturno, Peixes/Júpiter.
- **Aspectos maiores**: conjunção (0°), sextil (60°/300°), quadratura (90°/270°), trígono (120°/240°) e oposição (180°). Menores ficam fora do MVP.
- **Efeméride**: [`astronomy-engine`](https://www.npmjs.com/package/astronomy-engine) (MIT). Não há cálculo próprio de longitudes planetárias.

### Ano solar e profecções

- O **ano de aniversário** `Y` é o ano civil do aniversário: `--ano 2026` usa o retorno solar mais próximo do aniversário em 2026. A idade é `Y - anoNascimento`.
- No ano do nascimento (`Y === anoNascimento`), o ano solar começa no instante exato do nascimento, com idade 0.
- O ano solar começa no **retorno solar exato** (instante em que o Sol volta à longitude natal) e termina no retorno seguinte.
- O mapa do retorno solar é calculado no **local de nascimento** por padrão, sobrescrevível por `--local-*`.
- **Profecção anual**: casa `(idade % 12) + 1`; signo = signo do Ascendente natal avançado `idade` signos; senhor = regente tradicional desse signo.
- **Profecção mensal**: o ano solar é dividido em 12 períodos iguais em tempo (1/12 da duração em ms). O mês 1 começa no retorno solar com a casa/signo da profecção anual; cada mês seguinte avança uma casa/signo. Os meses são contíguos e sem lacunas.

### Recortes

- **Mês (`mes --data`)**: retorna o bloco mensal do ano solar que ocupa a **maior parte do dia local** da data de referência. Em dia de virada, o mês escolhido é o que tem mais horas dentro daquele dia.
- **Semana (`semana --data`)**: semana de calendário de **segunda a domingo** no fuso de leitura, recortada ao ano solar que contém a data de referência (início do dia local, ou o instante do nascimento se anterior). Pode atravessar uma virada de mês solar e mostrar **dois senhores mensais**; se atravessar o retorno solar, a semana é limitada ao ano solar da referência. `detalhes.semanaCalendario` guarda a semana completa de calendário, mesmo quando o período é recortado.
- **Dia (`dia --data`)**: janela `[00:00, 24:00)` no fuso de leitura (23 h ou 25 h em dias de mudança de horário de verão). Se o dia atravessar o retorno solar, inclui os **dois anos solares** e as duas profecções (anual e mensal) vigentes, sem duplicar eventos ou trânsitos ativos. No dia do nascimento, a janela começa no instante do nascimento.
- **Dia com `--hora`**: além do dia inteiro, gera `detalhes.mapaDoInstante` (planetas, Asc/MC, casas Whole Sign, aspectos) no local de retorno (ou no local de nascimento) e as profecções vigentes naquele instante. Sem `--hora`, `detalhes.mapaDoPeriodo` traz o céu do meio do dia.
- **Ano civil (`ano-civil --ano`)**: de 1º de janeiro a 31 de dezembro no fuso de leitura (no ano do nascimento, a partir dele), reunindo eventos e trânsitos dos anos solares que o cruzam, sem duplicar. Com `--semanas`, as semanas vão de segunda a domingo; a primeira e a última são recortadas ao ano.
- **Céu do período** (no local de retorno): `mes` e `semana` trazem `detalhes.mapaDoPeriodo`, calculado no começo do período. `ano-civil` e `ano` trazem `detalhes.mapasDoRecorte`, um céu por mês do calendário (dia 1º), por semana ou por mês solar. A roda dupla liga os dois mapas com os aspectos maiores até 3° de orbe.
- **DST**: horários locais inexistentes são rejeitados. Horários ambíguos (repetidos no fim do horário de verão) são rejeitados sem `--utc-offset` (ou `utcOffsetMinutes` na ficha) e resolvidos explicitamente com ele.

### Eventos e trânsitos

- **Eventos exatos do ano solar**:
  - `retornoSolar`: um por ano solar, no início do período.
  - `luaNova` / `luaCheia`: lunulações (Lua em conjunção ou oposição ao Sol), com aspectos maiores da Lua natal para os pontos natais.
  - `ingresso`: mudanças de signo de Sol a Plutão (diretas e retrógradas).
  - `estacao`: estações (mudança de direção) de Mercúrio a Plutão.
  - `transitoExato`: acertos exatos de trânsitos de Sol a Plutão (sem Lua) sobre planetas natais, Ascendente e Meio do Céu. Múltiplos acertos do mesmo grupo (`corpo|alvo|aspecto|deslocamento`) por retrogradação são numerados (`acertoNumero`/`totalAcertos`).
- **Trânsitos ativos**: janelas de orbe de Sol a Plutão sobre os mesmos pontos natais, com fronteiras refinadas por bisseção e busca expandida (até 8000 dias). Cada janela registra:
  - o recorte dentro do período (`inicio`/`fim`) e a janela completa (`janelaCompleta*`), com indicadores de atividade antes/depois do período;
  - `acertosNoPeriodo` (acertos exatos dentro do recorte) e `acertosNaJanela` (todos os acertos da janela completa, inclusive fora do período).
- A Lua entra apenas em lunulações, não como corpo transitante diário.

## Estrutura do JSON

As chaves são em português. Documento natal (`tipo: "natal"`) e visões (`tipo: "ano" | "civil" | "mes" | "semana" | "dia"`) compartilham os campos de base:

| Campo | Conteúdo |
| --- | --- |
| `versaoSchema` | Versão do formato (`"1.0"`). |
| `tipo` | `natal`, `ano`, `civil`, `mes`, `semana` ou `dia`. |
| `geradoEm` | Instante de geração em UTC. |
| `proveniencia` | Efeméride e versão, regras, orbes efetivos, versão de tz/ICU etc. |
| `fusoLeitura` | Fuso IANA usado nas janelas e textos. |
| `nascimento` | Ficha normalizada, com instantes UTC/local, offset e coordenadas. |
| `periodo` | Presente nas visões: tipo, rótulo, início/fim UTC e local, duração em dias, dados do recorte. |
| `mapaNatal` | Mapa natal em DTO (corpos, ângulos, casas, aspectos). Presente nas visões. |
| `profeccoes` | `{ anuais, mensais }` com profecções vigentes e seus intervalos. Presente nas visões. |
| `eventos` | Eventos exatos do período, ordenados cronologicamente e com IDs únicos. |
| `transitosAtivos` | Janelas de trânsitos ativos recortadas ao período. |
| `detalhes` | Campos específicos do tipo (ver abaixo). |

Específicos:

- **natal**: `mapaNatal` na raiz; sem `periodo`, `profeccoes`, `eventos` ou `transitosAtivos`.
- **ano**: `detalhes.retornoSolar` (instante, local, mapa do retorno, profecção) e `detalhes.meses` (12 visões mensais completas). `profeccoes.anuais` tem 1 item; `profeccoes.mensais`, 12.
- **civil**: `detalhes.mapasDoRecorte` (ids `mes-01`… ou `sem-01`…); profecções dos dois anos solares.
- **mes**: `detalhes.numeroMes` e `detalhes.totalMeses`; 1 profecção anual e 1 mensal.
- **semana**: `detalhes.semanaCalendario` com a semana completa de segunda a domingo.
- **dia**: `detalhes.horaInformada` (booleano) e, quando há hora, `detalhes.mapaDoInstante` com instante, local, mapa, profecções vigentes e posições natais no céu do instante.

O JSON Schema (draft 2020-12) está em [`schemas/visao.schema.json`](schemas/visao.schema.json) e é validado nos testes com Ajv. Ele aceita o documento natal ou qualquer uma das cinco visões, com regras condicionais por `tipo` (por exemplo, 12 meses no ano, `mapaDoInstante` obrigatório quando `horaInformada` é `true`).

### Exemplo rápido

```bash
# Mapa natal em JSON na tela
npx tsx src/cli.ts natal --nascimento examples/ficha-exemplo.json --stdout

# Ano solar de 2026 (idade 36 no exemplo) gravado em ./saida/ano-2026
npx tsx src/cli.ts ano --nascimento examples/ficha-exemplo.json --ano 2026

# Dia do retorno solar com o mapa das 08:00 em São Paulo
npx tsx src/cli.ts dia --nascimento examples/ficha-exemplo.json \
  --data 2026-05-15 --hora 08:00 --stdout

# Semana que atravessa a virada de mês solar (dois senhores mensais)
npx tsx src/cli.ts semana --nascimento examples/ficha-exemplo.json \
  --data 2026-06-14 --prompt
```

## Prompts

Cada JSON tem um prompt em Markdown em português do Brasil, sem chamadas a LLM:

- `prompt-natal.md`: mapa natal, regras e instruções de leitura.
- `prompt-ano.md`: panorama do ano, retorno solar e profecção anual, meses solares mês a mês, trânsitos ativos e instruções.
- `prompt-ano-civil.md`: o ano de janeiro a dezembro, com pedido de panorama e orientação mês a mês.
- `prompt-mes-01.md` … `prompt-mes-12.md`: recorte mensal com profecções, eventos exatos, trânsitos ativos e instruções.
- `prompt-mes.md`, `prompt-semana.md`, `prompt-dia.md`: prompts dos recortes isolados. O prompt mensal isolado é idêntico ao prompt mensal correspondente do ano.

Os prompts apenas descrevem os fatos calculados; a interpretação é responsabilidade do modelo que os receber.

## Leitura em linguagem simples

A interface web abre na aba **Leitura**, para quem não conhece astrologia. Ela é montada a partir dos fatos calculados, com textos fixos e sem chamadas a LLM. O CLI não mostra essa leitura. São tendências simbólicas, para reflexão: não é previsão garantida nem orientação médica, financeira ou jurídica.

| Recorte | O que a leitura mostra |
| --- | --- |
| Mapa natal | 12 temas e um retrato geral. |
| Ano civil | Um bloco por mês ou semana, só com datas do próprio trecho: roda, resumo, foco, **Amor**, **Dinheiro**, **Trabalho** e os principais trânsitos. Não inclui os temas natais. |
| Ano solar, mês, semana e dia | Foco do período, principais trânsitos (no ano solar, também os 12 meses) e os temas natais. |

Onde editar os textos:

| Arquivo | Conteúdo |
| --- | --- |
| `src/interpretation.ts` | Signos, casas, trânsitos e montagem da leitura. |
| `src/areas.ts` | Amor, Dinheiro e Trabalho. |
| `src/temas.ts` | Os 12 temas natais. |
| `src/textos-casas.ts`, `src/textos-aspectos.ts` | Planeta em cada casa e pares de planetas. |

### PDF e impressão

No topo do resultado, **Gerar PDF** baixa a leitura, com a roda de cada mês ou semana começando em página nova, e **Imprimir** manda a leitura para a impressora. O arquivo se chama `mapa astrologos <primeiro nome> <tipo>.pdf`, em que o tipo é `mensal`, `semanal`, `anual`, `diario` ou `natal`. Semana a semana, o ano passa de 50 páginas.

## Limitações do MVP

- Apenas zodíaco tropical geocêntrico e regência tradicional.
- Só casas Placidus (roda e leitura) e Whole Sign (profecções, trânsitos, eventos e prompts); sem Koch ou outros sistemas.
- Sem Lilith (Lua Negra).
- Sem Chiron, asteroides, nodos lunares, eclipses, aspectos menores ou trânsitos diários da Lua.
- Sem chamada integrada a LLM: a interface e o CLI entregam apenas fatos e prompts.
- Há um único estilo visual de mapa.
- Nas rodas mensais e semanais, o céu é o do começo do trecho; a Lua e os planetas rápidos mudam ao longo dele.
- Orbes personalizados continuam disponíveis apenas pelo CLI (`--config`) e pela API; a interface web usa os orbes padrão.
- Sem autenticação, banco de dados, deploy público ou funcionamento offline do mapa.
- A precisão dos dados depende da efeméride `astronomy-engine` e da base de fusos IANA/ICU do Node.

## Desenvolvimento

```bash
npm run typecheck
npm test
npm run build
node dist/cli.js natal --nascimento examples/ficha-exemplo.json --stdout
npm run web   # interface local em http://localhost:3000
```

A API pública também pode ser usada diretamente em TypeScript a partir de [`src/index.ts`](src/index.ts) (`createAstroContext`, `buildYearView`, `buildMonthView`, `buildWeekView`, `buildDayView`, `renderYearPrompts` etc.).

## Proveniência

Cada JSON inclui `proveniencia` com o nome e a versão da efemeride, o identificador do conjunto de regras (`tropical-geocentrico-whole-sign-regencia-tradicional-v1`), os orbes efetivamente aplicados e as versões de fuso horário/ICU do runtime. Os testes verificam, entre outros pontos, Ascendente/MC geometricamente, retorno solar, profecções, janelas de orbes, DST e o schema JSON.
