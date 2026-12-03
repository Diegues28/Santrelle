# Coordenação de Projetos — painel de produção

## Referência
Tela criada com base no arquivo **PLANILHA COORDENAÇÃO DE PROJETOS 2706.xlsx**, aba Planilha1. O formato original é uma tabela segmentada por etapas, com legendas: **Aguardando clientes**, **Tarefa a iniciar**, **Trabalhando nos clientes**, **Tarefa concluída**, **Já com terceirizado de render**, **Tarefa finalizada, aguardando reunião**.

As colunas da nova página incluem **Etapa, Equipe, Cliente / projeto, Prazo de contrato, Prazo considerado, Período que estará trabalhando, Data de início, Data de término, Observação, Status**. O botão **Detalhar** expande o acompanhamento específico da fase.

## Marcos por fase extraídos da planilha
- **Levantamento:** início/término da digitalização, revisão, correção, conclusão.
- **Estudo preliminar:** início/término criação/modelagem, conferência da modelagem, início/conclusão render, revisão do render, conclusão da apresentação e apresentação.
- **Anteprojeto:** detalhamentos/especificações, revisão das plantas, envio para a loja, correção dos orçamentos, preenchimento/revisão da planilha, alterações gerais, planilha finalizada e apresentação pronta, revisão final, apresentação, visita às lojas.
- **Projeto executivo:** início, análise interna, início/conclusão da compatibilização da marcenaria, análise interna final, conclusão, apresentação, início/término de revisão após apresentação.
- **Planejamento de obra:** início, análise interna de cronogramas e conclusão.
- **Caderno final:** início, análise interna e conclusão.
- **Briefing e outras etapas do escritório:** acompanhamento de acordo com as subetapas efetivamente cadastradas no projeto.

Os marcos suportam data e indicador de conclusão próprios, além de período de trabalho e observações.

## Vínculo com o aplicativo
A nova aba **Coordenação de Projetos** aparece na navegação lateral, entre Painel Geral e Projetos Ativos.

Não se criam clientes ou etapas duplicados. A página lê a lista central de `projects`, `projectSteps(p)`, `projectSubOwner(p,i,j)`, `p.schedule` e `registrationContractDays(step)`. Quando um responsável muda na ficha ou na equipe, a coordenação reflete a alteração.

Os campos de acompanhamento específicos são armazenados em `project.coordination[stage.name]` (status, período de trabalho, período início/fim, observações e marcos), enquanto o prazo considerado adicional é `step.coordinationConsideredDays`. Edições chamam `save()`, usando o sincronizador já existente para o workspace Supabase. Alterações de responsável por subetapa usam a função `setProjectSubOwner` já existente.

Os períodos de execução informados nesta visão **não recalculam automaticamente os prazos contratuais**: cronogramas oficiais permanecem editáveis na ficha e no planejamento do projeto. A data de início/término da linha começa com o planejamento oficial quando o acompanhamento individual ainda não definiu um período próprio.

## Filtros e permissões
Filtros para cliente, etapa, status e (para administradores) responsável. Administradores veem todas as etapas; funcionários comuns veem apenas fases com subetapas sob sua responsabilidade, de acordo com o e-mail da conta e o cadastro da Equipe. O filtro de visualização não substitui RLS no workspace compartilhado.

## O que não foi implementado
O arquivo XLSX **foi usado como referência**, mas **não há edição em tempo real no XLSX enviado** nem atualização de uma planilha externa no OneDrive/Google Sheets. A fonte de dados é o aplicativo com Supabase. A visualização também não importou os dados históricos dos clientes que constam apenas no arquivo.

## Testes
Sintaxe JavaScript, renderização da visão com projetos fictícios, filtros de administradora/colaboradora, alterações de observação/status/prazo considerado e marcação de atividades foram testados em ambiente de execução simulado. Não foram realizados testes ponta a ponta com sessão real no GitHub Pages; nenhum projeto real foi modificado na implantação.
