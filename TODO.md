# Skatyng

## Contexto

Quero criar um protótipo de jogo 3D usando apenas: https://threejs.org/, typescript 7.1, CSS, tailwindcss v4, browsers (principalmente chromium) e bun 1.5. Todo esse projeto, 100% deve ser desenvolvido em ingles.

O jogo será inspirado no jogo Subway Surfers, com a mesma filosofia de game design, de um skatista, descendo uma montanha, com 3 lanes, podendo pular ou abaixar, pegando pontos, perks durante a run, e o roleplay principal vai ser chegar o mais longe possível, sem cair/bater com o skate, com um histórico das corridas e distancias percorridas pelo jogador.

Gostaria que os assets visuais 3D fossem parecidas com o Subway Surfers -> Colorful Stylized 3D

Use tailwindcss v4 para agilizar a criação das interfaces do jogo, menus, HUD e CSS para os detalhes mais específicos quando necessário.

## GIT

- Salve esse projeto aqui: https://github.com/AlexGalhardo/skatyng

## Tarefas

1. Pesquisa

- Faça uma pesquisa na web sobre essas ferramentas de desenvolvimento, melhores práticas, e principalmente o game design sobre jogos estilo Subway Surfers.

2. Brainstorming

- Use a skill grill-me e me pergunte dúvidas, sugestões técnicas e de game design, etc sobre o jogo.

3. GDD & Documentação

- Crie uma pasta docs/ aqui na raiz com:
    - docs/gdd.md -> documente toda a filosofia de game design e detalhes técnicos do jogo para os agentes de IA sempre terem contexto sobre o jogo.
    - docs/brainstorming.md -> documente decisões do brainstorming da tarefa 2
    - docs/web-research.md -> documente a pesquisa web que vc fez na tarefa 1
    - crie outras documentações dentro dessa pasta que você julgar necessário para a evolução desse projeto a longo prazo.
- Crie a pasta .agents/ com skills/ rules/ workflows/ que vc julgar necessário
- Use semver e keepachangelog seguindo esse padrão de releases: https://github.com/AlexGalhardo/stuarty/releases
- crie o .editorconfig com identação de 1 tab = 4 espaços
- Use as ferramentas nativas do bun 1.5 o máximo possível (bun test, bun fmt, bun check, bun lint, bun compile, etc). So use nodejs quando o bun não der suporte nativo ainda.

4. ROADMAP.md

- Crie um arquivo na raiz chamado ROADMAP.md com um plano inicial de desenvolvimento desse jogo
    - Separe o desenvolvimento do jogo em fases: Fase I, II, III, etc
    - Separe as fases em tarefas principais, subtarefas, com checklists auditaveis e testes verificaveis

5. Crie o arquivo na raiz chamado STATUS.md e vai atualizando ele de tempos em tempos durante fases importantes do desenvolvimento. Esse arquivo será o principal que os agentes de I.A vão ler no inicio de cada sessão para pegar contexto e retormar o desenvolvimento de onde parou.

6. Comece o desenvolvimento do jogo.
