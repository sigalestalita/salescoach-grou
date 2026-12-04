# Coach de atendimento: playbooks

O Sales Coach avalia reuniões de venda por uma **metodologia de qualificação**
(BANT, SPICED, MEDDIC...). Times que não vendem, como Customer Success,
suporte, onboarding e renovação, precisam de outra régua: o **playbook** da
empresa para aquele tipo de conversa. Esta é a versão do coach para eles.

## Como funciona

| | Vendas (metodologia) | Atendimento (playbook) |
|---|---|---|
| O que a IA mede | Qualificação da oportunidade | Aderência ao playbook |
| Nota | Score geral | Aderência ao playbook (0–100, pelo peso das etapas) |
| Faixas | Temperatura (frio → muito quente) | Saúde do cliente (crítico → promotor) |
| Critérios | Critérios da metodologia | Etapas do playbook, com peso e "obrigatória" |
| Extras | MEDDIC, SPIN, talk ratio | Sinais (risco, oportunidade, atenção), boas práticas, o que evitar, informações a registrar, compromissos |
| Coach ao vivo | Próxima pergunta de qualificação, objeções | Etapa que falta, sinal de risco, dúvida do cliente, compromisso com prazo |

O que decide a régua é o **tipo de reunião**: cada tipo aponta para uma
metodologia ou para um playbook (Configurações → Tipos de reunião). Um tipo
"Onboarding" ligado ao playbook de onboarding faz toda reunião desse tipo, da
extensão ou enviada pelo app, ser avaliada pelo playbook.

## Configurar (admin)

Configurações → **Playbooks de atendimento**:

1. **Novo playbook** a partir de um modelo: Onboarding, Check-in de
   acompanhamento, Revisão de resultados (QBR), Renovação, Expansão de conta
   (upsell e cross-sell), Atendimento de suporte, Recuperação de cliente em
   risco. Ou **Montar a partir do nosso
   playbook**: cole o texto do playbook do time e a IA estrutura em etapas,
   sinais e faixas de saúde (função `suggest-playbook`), usando também a base
   de conhecimento. Nada é salvo antes da revisão.
2. Ajuste objetivo, etapas (peso e obrigatória), boas práticas, o que evitar,
   sinais, informações a registrar, faixas de saúde e regras da operação.
3. Ao salvar um playbook novo, o tipo de reunião com o mesmo nome já nasce
   ligado a ele (dá para desmarcar).

A base de conhecimento continua valendo: a IA confere se as respostas dadas
ao cliente batem com os documentos da empresa.

## Base de conhecimento por área

Cada documento da base tem uma área (`knowledge_documents.area`): `vendas`,
`atendimento` ou `ambos` (o padrão, e o valor dos documentos que já existiam).
Reuniões de venda usam `vendas` + `ambos`; conversas avaliadas por playbook,
`atendimento` + `ambos`. O filtro vale para a análise (`analyze-meeting`), o
coach ao vivo (`live-coach`) e o roleplay; as sugestões de metodologia e de
perfis de lead e o gerador de argumentos usam `vendas` + `ambos`. Produtos &
Serviços (`knowledge_items`) valem para as duas áreas. A regra mora em
`knowledgeAreaFor` e `docMatchesArea` (`_shared/analysis-template.ts`) e no RPC
`knowledge_docs_preview(_org_id, _chars, _area)`.

## CS que também vende (upsell e cross-sell)

Em carteiras em que o CS cuida da expansão, o playbook tem a opção **"Nesta
conversa o time também vende"** (`playbook.expansao_comercial`). Com ela:

- a análise e o coach ao vivo usam os documentos das **duas** áreas (preço,
  portfólio e materiais de venda entram);
- o prompt deixa de dizer "não é venda" e avalia se a oferta veio na hora
  certa, ligada a uma necessidade dita pelo cliente, com preços e condições da
  base;
- o coach ao vivo pode sugerir a oferta quando o cliente abre espaço (categoria
  `oferta`), nunca com o cliente insatisfeito ou com problema em aberto.

O modelo **Expansão de conta (upsell e cross-sell)** já vem com a opção
ligada, assim como o de Renovação. A IA que monta o playbook a partir do texto
do time também marca a opção quando o material fala em venda para a carteira.

## Onde está no código

| O quê | Onde |
|---|---|
| Banco: `analysis_templates.mode` e `.playbook`, `analysis_results.playbook_result` | `supabase/migrations/20261028090000_playbooks_atendimento.sql` |
| Banco: área dos documentos da base | `supabase/migrations/20261029090000_base_por_area.sql` |
| Prompt da análise por playbook | `supabase/functions/_shared/analysis-template.ts` (`buildPlaybookPrompt`) |
| Análise | `supabase/functions/analyze-meeting` |
| Coach ao vivo | `supabase/functions/live-coach` |
| Sugestão de playbook pela IA | `supabase/functions/suggest-playbook`, `_shared/playbook-suggestion.ts` |
| Modelos prontos | `src/lib/playbook.ts` |
| Tela de configuração | `src/components/settings/PlaybookSettings.tsx` |
| Resultado da reunião | `src/components/MeetingAnalysisView.tsx` |
| Painel por área | `src/pages/Dashboard.tsx`, `meetingArea` e `isAtRisk` em `src/lib/methodology.ts` |
| Testes | `src/test/playbook.test.ts`, `src/test/base-area.test.ts` |

O playbook mora na mesma tabela das metodologias e reaproveita as colunas:
etapas em `qualification_criteria` e faixas de saúde em `temperature_levels`.
Por isso o resto do sistema (temperatura na lista de agendas, filtros,
compartilhamento) funciona sem mudança, com os rótulos de saúde.

## Painel por área

O Dashboard separa **Vendas** e **Atendimento** (a aba aparece quando a empresa
tem playbook). A área de cada reunião vem da análise; sem análise ainda, do
tipo de reunião. Em Atendimento: aderência média, clientes em risco (metade
pior das faixas de saúde), saúde dos clientes, etapas médias por playbook,
sinais detectados (risco, oportunidade, atenção) e aderência por pessoa.

## CRM

As conversas de atendimento vão para o negócio do CRM como as de venda, com os
próprios dados (Configurações → Integração com CRM, grupo "Conversas de
atendimento"): aderência ao playbook, saúde do cliente, playbook usado, sinais
de risco, oportunidades, etapas não cumpridas, compromissos, pendências do
cliente, como o cliente saiu e cada **informação a registrar** dos playbooks
(ex.: data de go-live, responsável no cliente). O botão "Criar campos do
atendimento" cria esses campos no CRM e já faz o mapeamento. A anotação e a
tarefa também são criadas, com o texto de atendimento (aderência, saúde,
etapas, sinais, compromissos). Dados de venda (nota, temperatura, critérios,
dores) não saem de conversa de atendimento, e vice-versa; resumo, próximo
passo, datas, fala e link saem das duas.

## Grou: Playbook CS — Sinaleira v4

A Grou avalia as agendas de CS pelo **Playbook CS — Sinaleira GROU v4**, criado
pela migração `20261204120000_playbook_cs_grou_v4.sql` (só para a organização
`grou`; pode rodar de novo, atualiza sem duplicar).

- **Nota**: as 3 dimensões da rubrica do v4 são as etapas do playbook,
  Argumentação apropriada, Ensinamento apropriado e Oferta assertiva, 0 a 10
  cada. A nota da agenda é o total sobre 30 convertido para 0-100 (27/30 = 90),
  e a justificativa abre com "X/30 — Excelente | Bom | Regular | Abaixo do
  esperado | Crítico".
- **Saúde do cliente** = cor da sinaleira: vermelho, amarelo, verde. Só o
  vermelho conta como cliente em risco no painel.
- **Condução**: os 15 indicadores do v4 (5 por dimensão), cada um atendido ou
  não, com a evidência.
- **Sinais**: as 4 causas do vermelho (sem certificação, responsável saiu, PDA
  não resolveu, dificuldade de uso), cancelamento, uso caindo e os de venda
  (mais créditos ou licenças, novos times, serviços, renovação, orçamento).
- **Agenda de CS que vira venda**: o playbook tem expansão comercial ligada; a
  venda é avaliada dentro de Oferta assertiva, a oportunidade vai para os
  campos `oportunidade_de_venda`, `valor_estimado` e `decisores_e_prazo`, e
  gestores contam como decisores, sem tirar nota por orçamento a confirmar.
- **Tipos de agenda** ligados ao playbook, cada um com as regras do momento e
  o roteiro de perguntas da extensão: `cs_onboarding` (CS · Onboarding, 0 a 60
  dias), `cs_acompanhamento` (CS · Acompanhamento pela sinaleira),
  `cs_retencao` (CS · Retenção, cliente em risco) e `cs_expansao` (CS ·
  Expansão e renovação). Tipos de CS que já existiam (nome com "CS", "Sucesso
  do cliente", "Customer Success" ou "Pós-venda") também passam a usar o
  playbook.

A cor da sinaleira e o tempo de licença vêm do sistema de CS e não chegam ao
Sales Coach: a IA julga pelo que foi dito na agenda e, quando não dá para saber
o momento do cliente, diz isso e avalia se o analista investigou antes de
argumentar.
