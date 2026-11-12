# CSHabitat Renovation Hub — Manual de Formação e Guia Operacional

Bem-vindo ao **CSHabitat Renovation Hub**. Este sistema é uma solução digital cloud-ready desenvolvida para substituir folhas de cálculo manuais de obras por uma plataforma interativa, reativa e bilíngue de gestão de reformas e empreitadas residenciais e comerciais.

---

## 1. Visão Geral e Filosofia do Sistema

O **Renovation Hub** centraliza todos os custos de capital, atribuições de empreiteiros, mapas de trabalhos e documentação de suporte (orçamentos de fornecedores, faturas, recibos e fichas de especificações técnicas).

```mermaid
flowchart TD
    Hub["O Hub de Renovação (Painel Geral)"] --> Gen["Mapas Gerais\n(Construção, Ferragens, Iluminação)"]
    Hub --> FFE["Mapas FF&E\n(Banheiros, Cozinhas, Estar, Quartos)"]
    Hub --> Fin["Mapas de Acabamentos\n(Pinturas, Azulejos, Revestimentos, Sancas)"]
    
    Gen --> Tasks["Tarefas e Linhas de Trabalho"]
    FFE --> Tasks
    Fin --> Tasks
    
    Tasks --> Calc["Motor Reativo de Cálculos\n(Totais, Desvios, % Utilizada, Zonas)"]
    Calc --> Hub
    
    Tasks --> Docs["Gaveta de Anexos e Links\n(Orçamentos, Faturas, URLs Técnicas)"]
```

### Perfis de Utilizadores
- **Gestores de Projeto e Arquitetos Coordenadores:** Monitorizam em tempo real o desvio orçamental (Orçado vs. Real), aprovam encomendas e validam as fases de conclusão da obra.
- **Empreiteiros Gerais e Encarregados de Obra:** Consultam o mapa de trabalhos em dispositivos móveis, inspecionam o caderno de encargos e verificam as referências dos desenhos técnicos no local.
- **Designers de Interiores e Gestores de Aprovisionamento (FF&E):** Gerem mobiliário, iluminação, loiças sanitárias e acabamentos, anexando cotações e prazos de entrega de fornecedores.
- **Clientes / Promotores:** Acedem a uma visão transparente e atualizada do investimento global, saldos orçamentais remanescentes e progresso da obra.

---

## 2. Navegação e Motor Bilíngue

A aplicação dispõe de um motor de localização nativo que suporta **Português (PT)** e **Inglês (EN)** em todos os ecrãs, estados de tarefas, nomes de itens e descrições técnicas.

### Comandos do Cabeçalho Superior
- **Alternador de Vista:** Alterna entre o **Painel Geral** (O Hub de Renovação) e os **Mapas de Trabalhos** (Linhas de Especificação por Trade).
- **Seletor de Idioma (`PT 🇵🇹` / `EN 🇬🇧`):** Clique no botão no canto superior direito para alternar instantaneamente. Toda a interface, descrições de despesas e tarefas adaptam-se de imediato.
- **Estado da Sincronização Cloud:** Mostra a ligação ativa ao Firebase Firestore e à persistência local em cache.
- **Restaurar Dados Iniciais (`↺`):** Repõe a base de dados para o estado inicial de referência extraído das folhas de cálculo da obra.

---

## 3. O Painel Geral (The Renovation Hub)

O painel central fornece uma radiografia completa da saúde financeira e da distribuição espacial dos custos.

### 3.1. Painel de Identificação do Projeto e Cliente
- Mostra o nome do empreendimento, morada da obra, contactos telefónicos e de faturação do cliente e moeda em vigor (€).

### 3.2. Matriz de Navegação da Folha de Cálculo
Replica a estrutura em 3 colunas presente no ficheiro original:
1. **Geral (General):** *Construção (Build)*, *Ferragens (Hardware)*, *Iluminação (Lighting)*.
2. **Móveis, Utensílios e Equipamentos:** *Banheiro FF&E*, *Cozinha FF&E*, *Mobiliário Estar*, *Mobiliário Quartos*.
3. **Acabamentos (Finishes):** *Acabamentos Banheiro*, *Acabamentos Cozinha*, *Acabamentos Estar*, *Acabamentos Quartos*.

> Clique em qualquer botão **`IR →`** para navegar diretamente para o mapa de trabalhos dessa especialidade com os filtros já ativados.

### 3.3. Cartões Financeiros Principais
1. **Orçamento Total Previsto:** Projeção orçamental base calculada a partir de todas as estimativas de custo aprovadas.
2. **Custo Real Total:** Montante total faturado, adjudicado ou gasto nas várias especialidades.
3. **Diferença de Custo:**
   $$\text{Diferença de Custo} = \text{Orçamento Previsto} - \text{Custo Real}$$
   - Apresenta um distintivo verde **▼ Dentro do Orçamento** quando existe saldo remanescente.
   - Apresenta um distintivo vermelho **▲ Acima do Orçamento** caso os custos ultrapassem a dotação inicial.
4. **% Orçamento Utilizado:** Medidor visual que indica a percentagem consumida do teto financeiro.
5. **Maior Centro de Custo:** Identifica automaticamente a trade ou divisão com maior peso orçamental.
6. **Custo da Área em Foco:** Menu dropdown interativo que permite consultar no momento o valor despendido em qualquer divisão ou especialidade sem sair do painel central.

### 3.4. Tabela de Resumo Geral
- Confronto linha a linha das 11 categorias de despesa.
- Colunas: *Categoria*, *Orçamento Previsto*, *Custo Real*, *% Orçamento Utilizado* (com barra de progresso colorida) e *Orçamento Restante*.
- Botão direto para inspecionar o mapa detalhado da trade correspondente.

### 3.5. Resumos por Zona e Desdobramentos por Divisão
- **Resumo por Categoria:** Valores acumulados nas macro-famílias: *FF&E*, *Mobiliário*, *Acabamentos*, *Construção* e *Ferragens & Iluminação*.
- **Resumo por Zona:** Distribuição do capital investido por área física: *Construção*, *Cozinha e Copa*, *Instalações Sanitárias*, *Quartos e Suítes* e *Estar e Jantar*.
- **Desdobramentos Detalhados (Separadores):**
  - **Construção (11 Fases):** Canteiro, Demolições, Fundações, Telhado, Janelas, Estruturas Internas, Canalização, Eletricidade, AVAC, Exteriores e Conclusão.
  - **Divisões FF&E:** Lavabo, Suíte Principal, Banheiros 1 a 3, Cozinha, Despensa e Lavandaria.
  - **Divisões de Mobiliário:** Sala de Jantar, Sala de Estar, Escritório, Suíte e Quartos.
  - **Divisões de Acabamentos:** Tintas, pavimentos, azulejos e sancas para cada espaço.

---

## 4. Mapas de Trabalhos e Modo de Cartões Móveis

A vista de **Mapas de Trabalhos** é o motor de execução operacional da obra.

### 4.1. Separadores de Categoria e Barra Resumo
- Alterne entre as 11 especialidades no topo da página.
- A barra resumo contextualiza de imediato o *Orçamento Previsto*, *Custo Real*, *Saldo Restante* e *% Consumida* da trade em análise.

### 4.2. Pesquisa em Tempo Real e Filtros
- **Barra de Pesquisa:** Localize qualquer item por nome, descrição, fornecedor, marca, código de produto ou referência de desenho.
- **Filtro de Divisão / Secção:** Filtre por divisão ou fase específica (ex.: *Demolição*, *Lustres Pendentes*, *Lavabo*).
- **Filtro de Estado:** Acompanhe o ciclo de vida das tarefas:
  - `Não Iniciado` — Em fase de cotação ou planeamento.
  - `Em Curso` — Trabalhos de construção ou montagem no terreno.
  - `Encomendado` — Ordem de compra emitida ao fornecedor.
  - `Entregue` — Materiais rececionados e conferidos em obra.
  - `Concluído` — Instalado, ensaiado e aceite pela fiscalização.

### 4.3. Vista de Tabela para Computador (Desktop)
Otimizada para orçamentistas e coordenadores de obra:
- Apresenta descrições completas, referências de desenhos (ex.: `A-102`), quantidades, preços unitários e empreiteiros.
- Contador de Documentos e Links: clique para aceder à **Gaveta de Anexos**.
- Botões de edição e remoção rápida de linhas.

### 4.4. Vista em Cartões para Dispositivos Móveis (Mobile)
Desenvolvida para encarregados e técnicos em visita à obra com telemóvel ou tablet:
- Carrossel deslizante apresentando um cartão de tarefa com controlos táteis.
- Destaque claro dos valores orçados vs. reais.
- Descrição técnica expandida com um clique.
- Faixa horizontal de miniaturas para navegar facilmente entre tarefas da lista.
- Acesso com um toque às plantas técnicas, cotações e faturas anexadas.

---

## 5. Gestão de Orçamentos, Faturas e Links (Gaveta Lateral)

Cada tarefa dispõe de uma gaveta lateral deslizante dedicada à gestão documental.

### 5.1. Adicionar Links de Fornecedores e Catálogos
1. Abra a gaveta de qualquer tarefa.
2. No campo **Adicionar URL do Fornecedor / Ficha**, cole o link da loja ou do catálogo técnico (ex.: `https://www.farrow-ball.com` ou `https://www.porcelanosa.com`).
3. Clique em **Adicionar Link**. O link fica imediatamente disponível com um ícone de abertura direta noutra janela.

### 5.2. Carregar Orçamentos e Recibos
1. Selecione o tipo de documento no alternador superior:
   - **Orçamentos:** Cotações comerciais, mapas de quantidades cotados, faturas pró-forma.
   - **Recibos / Faturas:** Comprovativos de pagamento, faturas finais, guias de transporte.
2. Arraste e solte o ficheiro para dentro da zona tracejada, ou clique para explorar as pastas do seu computador/telemóvel.
3. Formatos suportados: `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp` (até 25MB por ficheiro).
4. Acompanhe a barra de progresso até atingir os 100%.

### 5.3. Visualização e Gestão de Documentos
- **Separadores de Filtro:** Alterne a visualização entre **Todos**, **Orçamentos** ou **Recibos**.
- **Pré-visualização de Imagens:** Fotos e digitalizações mostram uma miniatura com zoom.
- **Ficheiros PDF:** Identificados com o ícone de documento, tamanho exato (ex.: `1.8 MB`) e data/hora do carregamento.
- **Abrir Pré-visualização:** Permite inspecionar o documento em ecrã inteiro.
- **Eliminar (`🗑`):** Remove o ficheiro e atualiza os registos do projeto após confirmação.

---

## 6. Referência das Fórmulas Matemáticas

O motor de cálculo da aplicação implementa rigorosamente as fórmulas das folhas de cálculo de referência:

| Métrica | Expressão Matemática |
| :--- | :--- |
| **Orçamento Total Previsto** | $$\sum_{c \in \text{Categorias}} c.\text{proposedBudget}$$ |
| **Custo Real Total** | $$\sum_{t \in \text{Tarefas}} t.\text{actualCost}$$ |
| **Diferença de Custo (Margem)** | $$\text{Orçamento Previsto} - \text{Custo Real}$$ |
| **% Orçamento Utilizado** | $$\frac{\text{Custo Real Total}}{\text{Orçamento Total Previsto}} \times 100$$ |
| **Saldo da Categoria** | $$c.\text{proposedBudget} - \sum_{t \in \text{Tarefas}_c} t.\text{actualCost}$$ |
| **Macro-Grupo FF&E** | $$\text{Custo}_{\text{bathroom-ffe}} + \text{Custo}_{\text{kitchen-ffe}}$$ |
| **Macro-Grupo Mobiliário** | $$\text{Custo}_{\text{living-furniture}} + \text{Custo}_{\text{bedroom-furniture}}$$ |
| **Macro-Grupo Acabamentos** | $$\text{Custo}_{\text{bathroom-finishes}} + \text{Custo}_{\text{kitchen-finishes}} + \text{Custo}_{\text{living-finishes}} + \text{Custo}_{\text{bedroom-finishes}}$$ |
| **Ferragens e Iluminação** | $$\text{Custo}_{\text{hardware}} + \text{Custo}_{\text{lighting}}$$ |
| **Zona da Cozinha** | $$\text{Custo}_{\text{kitchen-ffe}} + \text{Custo}_{\text{kitchen-finishes}}$$ |
| **Zona dos Banheiros** | $$\text{Custo}_{\text{bathroom-ffe}} + \text{Custo}_{\text{bathroom-finishes}}$$ |

---

## 7. Perguntas Frequentes e Resolução de Problemas

### P: A aplicação funciona em modo offline ou sem credenciais do Firebase configuradas?
> Sim. A aplicação integra um mecanismo de fallback local em IndexedDB/LocalStorage. Se não existirem chaves de API no ficheiro `.env`, a aplicação armazena todas as alterações no browser, simula uploads de documentos e mantém a persistência total entre sessões. Assim que as credenciais forem adicionadas, faz a transição transparente para o Firestore e Firebase Storage.

### P: Como posso repor os dados após efetuar testes de simulação de custos?
> Clique no botão **Restaurar Dados Iniciais (`↺`)** no cabeçalho superior. A base de dados será reconfigurada para os valores originais do caderno de encargos da folha de cálculo.

### P: Como posso imprimir ou exportar os mapas para enviar aos empreiteiros?
> Utilize a funcionalidade de impressão do browser (`Ctrl + P` / `Cmd + P`). A interface adapta-se para um formato limpo, gerando um documento PDF sem elementos desnecessários da barra de navegação, pronto para distribuição técnica.
