-- ============================================================================
-- Grou: agendas de CS avaliadas pelo Playbook CS — Sinaleira GROU v4.
--
-- Até aqui as agendas de CS da Grou eram analisadas pela metodologia de
-- vendas (BAN): a nota cobrava orçamento e decisor de quem já é cliente e não
-- media o que o CS faz. Esta migração cria, só para a organização Grou:
--   • o playbook "Playbook CS — Sinaleira GROU v4" (analysis_templates com
--     mode = 'playbook'), com a rubrica do v4: Argumentação apropriada,
--     Ensinamento apropriado e Oferta assertiva, 0 a 10 cada (total 30,
--     convertido para 0-100 na nota); saúde do cliente = cor da sinaleira;
--     os 15 indicadores do v4 como checklist de condução; sinais de risco e
--     de venda; informações a registrar;
--   • quatro tipos de agenda ligados a ele: Onboarding, Acompanhamento,
--     Retenção e Expansão e renovação (a agenda de CS que vira venda), cada um
--     com as regras do momento e o roteiro de perguntas da extensão.
-- Tipos de reunião de CS que a Grou já tenha criado (nome com "CS", "Sucesso
-- do cliente", "Customer Success" ou "Pós-venda") passam a usar o playbook.
--
-- Pode rodar de novo: atualiza o playbook e os tipos sem duplicar. Em
-- instalação sem a Grou, não faz nada.
-- ============================================================================

DO $$
DECLARE
  v_org_id   UUID;
  v_tpl_id   UUID;
  v_sort     INTEGER;
  v_nome     CONSTANT TEXT := 'Playbook CS — Sinaleira GROU v4';

  v_criteria JSONB := $json$[
    {"key":"argumentacao","label":"Argumentação apropriada","max_score":10,"required":true,
     "description":"Usou o argumento certo para o momento do cliente (cor da sinaleira, oscilação do consumo, tempo de licença e carência de 60 dias, histórico) e investigou antes de propor. 9-10: leu a sinaleira, argumento alinhado à cor e à oscilação, tom ajustado ao histórico. 7-8: cor e argumento certos, mas não explorou a oscilação ou o histórico. 5-6: identificou a necessidade, mas a argumentação foi genérica. 3-4: argumento desconectado do cliente (expansão no vermelho, recuperação no verde). 0-2: sem diagnóstico, sem contexto ou argumento errado para o momento."},
    {"key":"ensinamento","label":"Ensinamento apropriado","max_score":10,"required":true,
     "description":"Ensinou algo prático, ligado ao projeto real do cliente e à etapa da jornada, de preferência demonstrando na plataforma e deixando material. 9-10: prático e aplicável, ligado ao projeto, com demonstração na plataforma e material complementar. 7-8: relevante e com material, mas sem demonstração ou sem ligação clara com o projeto. 5-6: expositivo, o cliente saiu com teoria e não com prática. 3-4: repetiu o que já foi ensinado ou ensinou algo fora da etapa do cliente. 0-2: sem ensinamento, só relacionamento."},
    {"key":"oferta","label":"Oferta assertiva","max_score":10,"required":true,
     "description":"Ofertou o conteúdo ou a agenda certa, no momento certo da sinaleira e da jornada, depois do diagnóstico, no máximo 2 ofertas, terminando com link de agenda ou de conteúdo. 9-10: até 2 ofertas, depois de diagnóstico, alinhadas à cor e à etapa, com próximo passo concreto (link). 7-8: oferta certa, mas sem diagnóstico claro antes ou com próximo passo vago. 5-6: conteúdo certo em excesso (3 ou mais) ou sem ligação com o problema do cliente. 3-4: oferta fora de contexto (avançado no onboarding, recuperação no verde). 0-2: sem oferta nem próximo passo, ou oferta totalmente fora de contexto."}
  ]$json$::jsonb;

  v_levels JSONB := $json$[
    {"key":"vermelho","label":"Vermelho","criteria":"Uso crítico ou risco de churn: o cliente diz que não está usando ou que o uso caiu muito, que o PDA não resolveu, que a pessoa responsável saiu, que tem dificuldade de usar, que está sem certificação e parado, ou fala em cancelar ou não renovar. Também: mais de 60 dias sem acesso."},
    {"key":"amarelo","label":"Amarelo","criteria":"Uso irregular ou abaixo do esperado: há algum uso, mas sem projeto claro, com projeto travado ou explorando pouco a plataforma. No onboarding (primeiros 60 dias), começo atrasado: login, usuários ou primeira aplicação ainda pendentes."},
    {"key":"verde","label":"Verde","criteria":"Cliente usando bem e com projeto em andamento, satisfeito, aberto a aprofundar ou expandir. No onboarding (primeiros 60 dias), começo em dia: acessou, criou usuários e já tem o primeiro projeto."}
  ]$json$::jsonb;

  v_playbook JSONB := $json${
    "objetivo":"Cada agenda de CS usa o argumento certo para o momento do cliente (cor da sinaleira, oscilação do consumo e etapa da jornada), ensina algo prático ligado ao projeto real do cliente e termina com no máximo 2 ofertas contextualizadas e um próximo passo concreto, com link de agenda ou de conteúdo.",
    "expansao_comercial":true,
    "boas_praticas":[
      "Argumentação: mencionou a cor da sinaleira ou o histórico de consumo do cliente",
      "Argumentação: argumento alinhado à cor (urgência com cuidado no vermelho, diagnóstico e apoio no amarelo, expansão no verde, boas-vindas no onboarding)",
      "Argumentação: tom ajustado à oscilação (reforço se subindo, investigação se descendo, diagnóstico se oscilando)",
      "Argumentação: respeitou a carência de 60 dias, sem cobrar performance de licença nova ou renovada",
      "Argumentação: investigou antes de propor (pergunta antes da oferta)",
      "Ensinamento: ensinou algo prático e aplicável na reunião",
      "Ensinamento: alinhado à etapa da jornada (onboarding, primeiro sucesso, aprofundamento, consolidação)",
      "Ensinamento: demonstrou na plataforma, não só falou",
      "Ensinamento: deixou material complementar (link, PDF, masterclass, Biblioteca CS)",
      "Ensinamento: ligado ao projeto real do cliente (recrutamento, desenvolvimento ou os dois)",
      "Oferta: precedida de diagnóstico",
      "Oferta: alinhada à cor da sinaleira e à etapa da jornada",
      "Oferta: no máximo 2 conteúdos ou agendas ofertados",
      "Oferta: terminou com link de agenda ou de conteúdo (próximo passo concreto)",
      "Oferta: apresentada como solução para o problema do cliente, não como produto genérico"
    ],
    "evitar":[
      "Cobrar uso ou performance de cliente verde",
      "Falar de novas funcionalidades ou expansão com cliente vermelho sem antes entender o bloqueio",
      "Vender funcionalidade para cliente amarelo sem entender o projeto",
      "Cobrar performance na carência de 60 dias (licença nova ou renovada)",
      "Ofertar conteúdo avançado (TOV, Tendências Grupais, Feedback 360) no onboarding ou para cliente vermelho",
      "Ofertar mais de 2 conteúdos ou agendas na mesma reunião",
      "Encerrar a agenda sem próximo passo agendado ou sem link",
      "Ofertar o Workshop PDA para Líderes sem o pré-requisito, ou argumentar direto com o líder em vez do RH",
      "Apresentar Tendências Grupais, Líder x Liderado ou Compatibilidade com Competências (sem custo, uso ilimitado) como venda",
      "Repetir ensinamento já dado em agenda anterior",
      "Inventar preço, desconto, crédito ou condição comercial fora da política"
    ],
    "sinais":[
      {"key":"cancelamento","label":"Fala em cancelar, não renovar ou trocar de fornecedor","tipo":"risco","description":"Menciona cancelamento, rever o contrato, cortar custos ou avaliar outra ferramenta"},
      {"key":"baixo_uso","label":"Uso baixo ou caindo","tipo":"risco","description":"Conta que usa pouco, parou de usar ou que o consumo caiu"},
      {"key":"sem_certificacao","label":"Sem certificação PDA","tipo":"risco","description":"Quem opera a plataforma não tem a certificação PDA"},
      {"key":"responsavel_saiu","label":"Pessoa responsável saiu ou mudou","tipo":"risco","description":"Quem cuidava do PDA no cliente saiu ou trocou de área"},
      {"key":"nao_resolveu","label":"PDA não resolveu o problema","tipo":"risco","description":"Diz que a plataforma não resolveu o que queriam resolver"},
      {"key":"dificuldade_uso","label":"Dificuldade de uso da plataforma","tipo":"risco","description":"Relata dificuldade técnica, de acesso ou de interpretar relatórios"},
      {"key":"projeto_travado","label":"Projeto parado ou travado","tipo":"atencao","description":"Tem projeto que não chegou à execução ou está parado"},
      {"key":"renovacao","label":"Renovação próxima ou em conversa","tipo":"atencao","description":"Fala do fim da licença, da renovação ou do próximo ciclo"},
      {"key":"uso_crescendo","label":"Uso crescendo ou bons resultados","tipo":"oportunidade","description":"Conta resultados, uso maior ou um projeto que deu certo"},
      {"key":"projeto_recrutamento","label":"Projeto de recrutamento ou seleção","tipo":"oportunidade","description":"Está contratando ou estruturando seleção (Construção de Cargos, compatibilidade)"},
      {"key":"projeto_desenvolvimento","label":"Projeto de desenvolvimento","tipo":"oportunidade","description":"PDI, avaliação, mapeamento de time ou desenvolvimento de pessoas"},
      {"key":"projeto_lideranca","label":"Projeto de liderança","tipo":"oportunidade","description":"Desenvolvimento de líderes: Feedback 360, Líder x Liderado, Workshop PDA para Líderes"},
      {"key":"mais_creditos","label":"Precisa de mais créditos ou licenças","tipo":"oportunidade","description":"Volume maior de avaliações, créditos acabando ou mais usuários"},
      {"key":"novos_times","label":"Expandir para novos times ou unidades","tipo":"oportunidade","description":"Outras áreas, unidades ou empresas do grupo poderiam usar o PDA"},
      {"key":"servicos","label":"Interesse em consultoria, treinamento ou workshop","tipo":"oportunidade","description":"Pede apoio de consultoria, treinamento in company ou o Workshop PDA para Líderes"},
      {"key":"nr1","label":"Interesse em NR-1 e riscos psicossociais","tipo":"oportunidade","description":"Fala de NR-1, saúde mental, riscos psicossociais ou segurança comportamental"},
      {"key":"orcamento","label":"Orçamento ou novo ciclo de investimento","tipo":"oportunidade","description":"Cita verba, planejamento do ano ou investimento previsto em pessoas"},
      {"key":"indicacao","label":"Topa indicar, dar depoimento ou virar case","tipo":"oportunidade","description":"Elogia e abre espaço para indicação, depoimento ou case"}
    ],
    "campos":[
      {"key":"cor_da_sinaleira","label":"Cor da sinaleira","description":"Cor citada ou indicada pelo uso relatado: vermelho, amarelo, verde ou sem dados"},
      {"key":"oscilacao_do_uso","label":"Oscilação do uso","description":"Subindo, descendo, estável ou oscilando, pelo que foi dito"},
      {"key":"etapa_da_jornada","label":"Etapa da jornada","description":"Onboarding (0-60 dias), primeiro sucesso (60-90), aprofundamento (90 dias-6 meses), consolidação (6 meses-1 ano) ou pré-renovação"},
      {"key":"area_de_uso","label":"Área de uso (tag_uso)","description":"recrutamento, desenvolvimento ou recrutamento_e_desenvolvimento"},
      {"key":"certificacao_pda","label":"Certificação PDA","description":"Se quem opera a plataforma tem certificação"},
      {"key":"projeto_atual","label":"Projeto atual do cliente","description":"O projeto em que o cliente usa ou vai usar o PDA"},
      {"key":"ensinamento_da_agenda","label":"Ensinamento da agenda","description":"O que o analista ensinou nesta reunião"},
      {"key":"ofertas_feitas","label":"Ofertas feitas","description":"Masterclasses, treinamentos, materiais ou agendas ofertados"},
      {"key":"proxima_agenda","label":"Próxima agenda","description":"Próximo passo combinado, com data"},
      {"key":"oportunidade_de_venda","label":"Oportunidade de venda","description":"Créditos, licenças, novos times, renovação, consultoria, treinamento ou workshop em conversa"},
      {"key":"valor_estimado","label":"Valor estimado da oportunidade","description":"Valor ou volume citado"},
      {"key":"decisores_e_prazo","label":"Quem decide e prazo","description":"Quem participa da decisão (gestores contam) e até quando"},
      {"key":"responsavel_no_cliente","label":"Responsável no cliente","description":"Nome e cargo de quem conduz o PDA no cliente"}
    ]
  }$json$::jsonb;

  v_regras TEXT := $txt$NOTA E CLASSIFICAÇÃO (rubrica do Playbook CS v4):
- Cada dimensão (Argumentação, Ensinamento, Oferta) vale de 0 a 10, pela rubrica da descrição de cada etapa. O total vai de 0 a 30 e "overall_score" é o total × 100 / 30, arredondado.
- Comece "overall_score_reason" com "X/30 — <classificação>", em que a classificação é: 27-30 Excelente (agenda de alto impacto); 22-26 Bom (eficaz, com oportunidades de melhoria); 16-21 Regular (gaps importantes em ao menos uma dimensão); 10-15 Abaixo do esperado (precisa de feedback estruturado); 0-9 Crítico (sem padrão mínimo de qualidade CS).
- Em "playbook.boas_praticas", devolva os 15 indicadores do v4, cada um com "ok" e a evidência: são os indicadores atendidos e não atendidos.
- A primeira sugestão em "sales_coach.suggestions" é o foco da próxima agenda do analista.
- As três dimensões valem para toda agenda de CS: nunca use "nao_se_aplica" para pular uma delas. Sem ensinamento identificável, Ensinamento fica entre 0 e 2; sem próximo passo, Oferta fica entre 0 e 2.

LEITURA DO MOMENTO DO CLIENTE:
- A cor da sinaleira, a oscilação e o tempo de licença vêm do sistema de CS e quase nunca aparecem como dado na transcrição. Use o que foi dito: o analista citar a cor ou o consumo, o cliente contar como está usando, tempo de contrato, renovação. Se não der para saber o momento do cliente, diga isso na justificativa de Argumentação e avalie se o analista investigou o momento antes de argumentar.
- Carência: nos primeiros 60 dias de licença (nova ou renovada) o argumento é onboarding, certificação PDA, treinamento técnico, criação de usuários, alinhamento de expectativas e primeiros projetos. Cobrar performance nesse período é erro.
- Oscilação: subindo, reforço positivo ("o que está funcionando?"); descendo, investigação ("tem algum projeto travado?"); estável, aprofundamento; oscilando, diagnóstico.
- Vermelho: abertura sem pressão; diagnóstico pelas 4 causas antes de oferecer (sem certificação: cortesia de certificação; responsável saiu: treinamento técnico; PDA não resolveu: Masterclass de Relatórios PDA; dificuldade técnica: treinamento personalizado); nunca encerrar sem próxima ação agendada. Vermelho há mais de 8 semanas pede o Executivo Comercial junto; há mais de 24 semanas, a Diretoria.
- Amarelo: entender o projeto (já aplicaram o PDA? em quantas pessoas? recrutamento ou desenvolvimento? têm certificação?) e orientar: recrutamento, Construção de Cargos; desenvolvimento, PDI, Feedback 360 ou Tendências Grupais; sem direção, perguntar o desafio de gestão de pessoas. A masterclass é o passo natural depois do diagnóstico.
- Verde: reconhecer o bom uso antes de ofertar; oferta de evolução (funcionalidades ainda não usadas, relatórios avançados, Workshop PDA para Líderes) e cases: Gerdau (seleção segura), Suzano (redução de riscos), Origo (mapeamento do time comercial), material de NR-1.

ENSINAMENTO POR ETAPA DA JORNADA:
- Onboarding (0-60 dias): navegar na plataforma, criar usuários e distribuir acessos, aplicar o PDA Assessment, interpretar o relatório de Análise de Perfil; manual técnico, card de criação de usuários, verificação de login.
- Primeiro sucesso (60-90 dias): usar o PDA no projeto do cliente, construir um cargo, gerar compatibilidade de cargo, interpretar o relatório para decidir uma contratação; pedir o briefing do projeto, demonstrar na plataforma, deixar material.
- Aprofundamento (90 dias a 6 meses): recrutamento, Construção de Cargos e ranqueamento por compatibilidade; desenvolvimento, PDI, Feedback 360 e Tendências Grupais; os dois, cruzar perfil e cargo e Compatibilidade com Competências.
- Consolidação e expansão (6 meses a 1 ano): Líder x Liderado, Tendências Grupais, Compatibilidade com Competências, PDA e NR-1, devolutiva em grupo, TOV; Evolução de Perfil a partir de 6 meses.
- Para clientes com mais de 60 dias, espera-se ao menos uma funcionalidade avançada apresentada por agenda, com argumento específico ao contexto.

MATRIZ DE OFERTA (cor x etapa):
- Vermelho, qualquer etapa: Cortesia de Certificação, Treinamento Técnico, Masterclass de Relatórios PDA. Fora de contexto: masterclass de expansão (TOV, Tendências Grupais).
- Amarelo, 60-90 dias: Masterclass de Construção de Cargos ou de PDI, conforme a área de uso. Fora de contexto: Feedback 360 sem projeto de liderança.
- Amarelo, 90 dias a 6 meses: cases de sucesso e agenda de aprofundamento estratégico. Fora de contexto: EAD sem apresentar o contexto.
- Verde, qualquer etapa: relatórios avançados (Tendências Grupais, Líder x Liderado), cases, Workshop PDA para Líderes. Fora de contexto: onboarding básico ou revisão do que o cliente já domina.
- Sem dados (0-60 dias): onboarding, manual técnico, verificação de login, Biblioteca CS. Fora de contexto: qualquer conteúdo avançado antes de o cliente usar.
- Máximo de 2 ofertas por reunião: 1 principal e 1 secundária. A oferta termina com link de agenda ou de conteúdo.
- Tendências Grupais, Líder x Liderado e Compatibilidade com Competências não têm custo e são de uso ilimitado: contam como valor entregue, não como venda.
- Workshop PDA para Líderes só com o pré-requisito: RH como usuário consolidado do PDA, líderes que já tiveram contato com o PDA, cliente verde ou amarelo com projeto de liderança. O argumento é dirigido ao RH.
- Masterclasses: Construção de Cargos (recrutamento, amarelo ou vermelho), Refresh PDA (certificação antiga ou volta de pausa), PDI (desenvolvimento, verde ou amarelo), Feedback 360 (liderança, verde), Relatórios PDA (vermelho, ou amarelo que não explorou), Tendências Grupais (verde com time mapeado), TOV (jovem aprendiz, transição de carreira), Devolutiva em Grupo (muitos colaboradores mapeados), Refresh DG. EADs: Devolutiva de Alto Impacto; Como Recrutar e Contratar com Análise Comportamental; Como Desenvolver Pessoas Analisando Perfis Comportamentais.

QUANDO A AGENDA DE CS VIRA VENDA:
- Agenda de CS pode virar venda: mais créditos ou licenças, novos times ou unidades, renovação, consultoria, treinamentos, Workshop PDA para Líderes. Isso não é desvio do playbook. Avalie dentro de Oferta assertiva: a oferta veio depois do diagnóstico, ligada a uma necessidade dita pelo cliente, no momento certo da sinaleira, com produtos e condições da base de conhecimento e próximo passo com data.
- Registre a oportunidade nos sinais e nos campos "oportunidade_de_venda", "valor_estimado" e "decisores_e_prazo", e coloque o encaminhamento (proposta, reunião com o Executivo Comercial) em "next_steps".
- Gestores e gerentes que participam da decisão contam como decisores. O orçamento costuma ser definido depois da proposta: não tire nota por ele não ter sido confirmado na agenda.
- Não use régua de qualificação de lead novo (BANT, BAN, MEDDIC) nesta avaliação.$txt$;
BEGIN
  SELECT id INTO v_org_id FROM public.organizations WHERE slug = 'grou';
  IF v_org_id IS NULL THEN
    RAISE NOTICE 'Organização grou não encontrada; playbook de CS não criado.';
    RETURN;
  END IF;

  -- ── Playbook ───────────────────────────────────────────────────────────────

  SELECT id INTO v_tpl_id FROM public.analysis_templates
  WHERE org_id = v_org_id AND mode = 'playbook' AND name = v_nome
  LIMIT 1;

  IF v_tpl_id IS NULL THEN
    INSERT INTO public.analysis_templates (
      org_id, name, is_default, persona, methodology_key, methodology_label,
      qualification_criteria, temperature_levels, frameworks, extra_instructions,
      output_language, mode, playbook
    ) VALUES (
      v_org_id, v_nome, false,
      'Você é um especialista em Customer Success da GROU, representante exclusiva do PDA Assessment no Brasil, e avalia as agendas dos analistas de CS pelo Playbook CS Sinaleira v4.',
      'cs_sinaleira_v4', 'Playbook CS Sinaleira v4',
      v_criteria, v_levels, '{"meddic": false, "spin": false, "talk_ratio": true}'::jsonb, v_regras,
      'pt-BR', 'playbook', v_playbook
    ) RETURNING id INTO v_tpl_id;
  ELSE
    UPDATE public.analysis_templates SET
      persona = 'Você é um especialista em Customer Success da GROU, representante exclusiva do PDA Assessment no Brasil, e avalia as agendas dos analistas de CS pelo Playbook CS Sinaleira v4.',
      methodology_key = 'cs_sinaleira_v4',
      methodology_label = 'Playbook CS Sinaleira v4',
      qualification_criteria = v_criteria,
      temperature_levels = v_levels,
      frameworks = '{"meddic": false, "spin": false, "talk_ratio": true}'::jsonb,
      extra_instructions = v_regras,
      playbook = v_playbook,
      updated_at = now()
    WHERE id = v_tpl_id;
  END IF;

  -- ── Tipos de agenda de CS ─────────────────────────────────────────────────

  SELECT COALESCE(MAX(sort_order), 0) INTO v_sort
  FROM public.meeting_types
  WHERE org_id = v_org_id AND key NOT IN ('cs_onboarding', 'cs_acompanhamento', 'cs_retencao', 'cs_expansao');

  INSERT INTO public.meeting_types (org_id, key, label, prompt_context, roteiro, sort_order, is_active, analysis_template_id)
  VALUES
    (v_org_id, 'cs_onboarding', 'CS · Onboarding (0 a 60 dias)',
     $txt$Agenda de onboarding: licença nova ou renovada, dentro da carência de 60 dias (sinaleira sem dados de consumo).
- O argumento certo é boas-vindas, alinhamento de expectativas, treinamento da plataforma, criação de usuários, certificação PDA e primeiros projetos. Cobrar performance ou consumo é erro de Argumentação.
- Ensinamento esperado: navegar na plataforma, criar usuários, aplicar o PDA Assessment, interpretar o relatório de Análise de Perfil.
- Ofertas certas: manual técnico, card de criação de usuários, verificação de login, Biblioteca CS, certificação PDA. Conteúdo avançado (TOV, Tendências Grupais, Feedback 360) é oferta fora de contexto.$txt$,
     $txt$Quais são as expectativas de vocês com o PDA?
Vocês vão usar mais para recrutamento, desenvolvimento ou os dois?
Quem vai operar a plataforma no dia a dia?
Quem opera a plataforma já tem a certificação PDA?
Você conseguiu fazer login na plataforma?
Quantos usuários precisamos criar?
Qual é o primeiro projeto em que vocês vão aplicar o PDA?
Posso já deixar agendado o próximo passo?$txt$,
     v_sort + 1, true, v_tpl_id),

    (v_org_id, 'cs_acompanhamento', 'CS · Acompanhamento (sinaleira)',
     $txt$Agenda de acompanhamento pela sinaleira: gatilho da cadência ou marco da jornada (30 dias, 90 dias, 6 meses).
- O argumento segue a cor e a oscilação do cliente: diagnóstico e apoio no amarelo, aprofundamento e expansão no verde, investigação quando o uso cai.
- Ensinamento esperado conforme a etapa da jornada: primeiro sucesso (60-90 dias), aprofundamento (90 dias a 6 meses) ou consolidação (6 meses a 1 ano), sempre ligado ao projeto do cliente.
- Clientes com mais de 60 dias: ao menos uma funcionalidade avançada apresentada, com argumento específico. Na reunião de 90 dias, definir a área de uso (recrutamento ou desenvolvimento).
- Se o analista usou o marco da jornada ou o e-mail da jornada como gancho, conte a favor em Argumentação.$txt$,
     $txt$Notei como está o uso da plataforma. O que está funcionando?
Vocês estão usando mais para recrutamento, desenvolvimento ou os dois?
Já aplicaram o PDA em quantos profissionais?
Tem algum projeto específico que você gostaria de avançar com a plataforma?
Qual é o maior desafio de gestão de pessoas que você tem agora?
Tem alguma funcionalidade que vocês ainda não exploraram?
Posso te enviar o link para escolher o melhor horário?$txt$,
     v_sort + 2, true, v_tpl_id),

    (v_org_id, 'cs_retencao', 'CS · Retenção (cliente em risco)',
     $txt$Agenda com cliente vermelho, em risco de cancelamento ou no funil de inativação.
- O argumento é de urgência com cuidado: abertura sem pressão e diagnóstico antes de qualquer oferta.
- O diagnóstico passa pelas 4 causas: sem certificação PDA (oferta: cortesia de certificação), pessoa responsável saiu (treinamento técnico), PDA não resolveu o problema (Masterclass de Relatórios PDA), dificuldade de uso (treinamento personalizado). Oferta fora dessa lógica, ou de expansão, é fora de contexto.
- A agenda não pode terminar sem próxima ação agendada. Vermelho há mais de 8 semanas pede o Executivo Comercial junto; há mais de 24 semanas, a Diretoria.
- Se o cliente falar em cancelar ou não renovar, registre o motivo e o que ficou combinado.$txt$,
     $txt$O que está impedindo o uso da plataforma hoje?
Tem algum projeto parado ou algo no contexto da empresa que impactou o uso?
Quem opera a plataforma tem a certificação PDA?
A pessoa responsável pelo PDA na empresa continua a mesma?
O PDA resolveu o problema que vocês queriam resolver?
Alguma parte da plataforma está difícil de usar?
Posso agendar já um horário para o treinamento?$txt$,
     v_sort + 3, true, v_tpl_id),

    (v_org_id, 'cs_expansao', 'CS · Expansão e renovação',
     $txt$Agenda de CS que é, ou vira, conversa comercial: renovação (marco de 10 meses), mais créditos ou licenças, novos times ou unidades, consultoria, treinamentos, Workshop PDA para Líderes.
- Avalie pelo playbook de CS e, dentro de Oferta assertiva, também a condução da venda: necessidade levantada antes da oferta, valor ligado aos resultados que o cliente já teve, produtos e condições da base de conhecimento, quem decide e próximo passo com data (proposta, reunião com o Executivo Comercial).
- Gestores e gerentes que participam da decisão contam como decisores. O orçamento pode ser definido depois da proposta: não tire nota por ele não ter sido confirmado na agenda.
- Expansão com cliente vermelho, ou com problema em aberto, sem antes tratar o problema, é argumento fora do momento.
- Registre a oportunidade em "oportunidade_de_venda", "valor_estimado" e "decisores_e_prazo".$txt$,
     $txt$Como foram os resultados com o PDA até aqui?
Quais projetos vocês querem priorizar no próximo ciclo?
Outros times, unidades ou empresas do grupo poderiam usar o PDA?
Os créditos de hoje atendem o volume que vocês planejam?
Os líderes da empresa têm acesso a esse conhecimento comportamental?
Quem participa da decisão além de você?
Qual é o próximo passo e até quando vocês decidem?$txt$,
     v_sort + 4, true, v_tpl_id)
  ON CONFLICT (org_id, key) DO UPDATE SET
    label = EXCLUDED.label,
    prompt_context = EXCLUDED.prompt_context,
    roteiro = EXCLUDED.roteiro,
    is_active = true,
    analysis_template_id = EXCLUDED.analysis_template_id,
    updated_at = now();

  -- Tipos de CS que a Grou já tinha criado passam a usar o playbook.
  UPDATE public.meeting_types
  SET analysis_template_id = v_tpl_id, updated_at = now()
  WHERE org_id = v_org_id
    AND key NOT IN ('cs_onboarding', 'cs_acompanhamento', 'cs_retencao', 'cs_expansao')
    AND (
      label ~* '(^|[^[:alpha:]])cs([^[:alpha:]]|$)'
      OR key ~* '(^|_)cs(_|$)'
      OR label ~* 'sucesso do cliente|customer success|p[oó]s[- ]?venda'
    );
END;
$$;
