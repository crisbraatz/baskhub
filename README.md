# BaskHub

PWA em português para registrar partidas de basquete amador. React, TypeScript e Vite, sem backend. Os dados ficam no localStorage da origem, na chave `baskhub.v1`.

## Desenvolvimento

Use Node.js 24 ou 26 e npm.

```sh
npm ci
npm run dev
```

Abra o endereço informado pelo Vite com o caminho `/baskhub/`. Para testar o service worker e o cache offline, use o build de produção.

```sh
npm test
npm run build
npm run preview -- --host localhost --port 4173 --strictPort
```

Em outro terminal, instale o Chromium do Playwright na primeira execução e rode o teste de navegador com o preview em funcionamento.

```sh
npx playwright install chromium
npm run test:browser
```

O teste usa um perfil temporário. Exercita o modo offline, a retomada de uma partida, a troca de orientação, a atribuição de pontos, o campeonato e as dimensões dos arquivos PNG.

## GitHub Pages

A base do Vite e o escopo do manifesto são `/baskhub/`. Em Settings → Pages, selecione GitHub Actions. O workflow em `.github/workflows/pages.yml` testa e publica `dist/` nos pushes para main ou em execução manual. URL prevista https://crisbraatz.github.io/baskhub/.

Para instalar, abra o site pelo celular via HTTPS e use o menu do navegador ou Compartilhar → Adicionar à Tela de Início. Aguarde a primeira carga completa com internet antes de sair para a quadra.

## Uso

- O relógio começa pausado. Toque no relógio para começar a registrar cestas. Os botões de pontuação ficam bloqueados durante a pausa. Cestas reiniciam a posse. Toque no indicador da posse para reiniciar manualmente.
- O botão de menu pausa o jogo e permite salvar e sair, encerrar ou cancelar. Se apenas fechar a aba com o relógio rodando, o tempo transcorrido será computado ao retomar, até a primeira interrupção.
- O limite de faltas gera um aviso. A pessoa responsável pela partida define a consequência em quadra.
- Em Corrigir, confirme o lance que quer desfazer ou adicione cestas sem horário. É possível alterar o autor pelo histórico de lances antes de confirmar o resultado.
- Você pode começar sem atletas ou com uma lista parcial. Ao registrar pontos, o app mostra apenas os atletas em quadra do time que marcou. Se o time não tiver nomes cadastrados, a cesta fica sem autor.
- Arraste pela alça de um atleta para movê-lo para outro time ou solte sobre um colega para trocar os dois de lugar. Um toque na alça abre as mesmas opções. No 1×1 a escalação é manual.
- O sorteio balanceado compara distribuições aleatórias com base nos atributos selecionados. É uma aproximação. Sem critérios, o sorteio é livre.
- Competições aceitam de 2 a 16 times. Na classificação, o desempate usa saldo de pontos, pontos feitos e ordem inicial. No mata-mata, os primeiros classificados recebem as vagas diretas. Cada rodada é encerrada antes da próxima. O tempo extra tem duração inicial de dois minutos.
- Use uma aba por partida. O salvamento é local. Limpar os dados do site remove o histórico. Faça backup nas configurações antes de trocar de aparelho, navegador ou endereço. O localhost e o GitHub Pages têm armazenamentos separados.
- Voz, tela cheia, vibração e manutenção da tela ligada dependem do sistema e das permissões do navegador. Alertas em segundo plano podem ser suspensos pelo sistema.

## Estrutura

- `src/game.ts` contém as regras e os algoritmos de sorteio e competição. Os cenários estão em `src/game.test.ts`.
- `src/Setup.tsx`, `src/Editor.tsx` e `src/Live.tsx` cuidam da configuração, dos atletas e do placar.
- `src/store.ts` persiste os dados. `src/backup.ts` valida importações.
- `src/poster.ts` renderiza imagens localmente via Canvas.
- `ball.mjs` gera a ilustração da bola já incluída em public. Não é necessário rodá-lo no build.

## Perfil e memória

A página inicial mostra as cinco últimas partidas. Toque na marca para voltar ao início. A aba Jogos e Ver tudo abrem a lista completa. O sorteio de atletas fica na configuração dos dois modos. A lista de atletas usa as iniciais ou o número cadastrado. Editar ou remover alguém da lista preserva os elencos registrados e os resultados anteriores.

Escolha meta de pontos, minutos ou ambos. A posse opcional dura 24 segundos. Cada time pode pedir um tempo por período se o recurso estiver ativo. A quinta falta coletiva do período gera um aviso. Jogos com relógio têm um, dois ou quatro períodos e desempate por cesta de ouro ou tempo extra. Com Vencer por 2, a partida continua até haver dois pontos de vantagem. O banco fica disponível em 3×3 e 5×5.

Em Configurações, abra Gerenciar histórico. O arquivo baskhub.json contém o estado local em formato JSON, versão 2. A importação também aceita o formato anterior. Arraste o arquivo ou toque para selecioná-lo. Após validar os dados, o app pede confirmação para substituir a memória atual. Não há envio dos dados para um servidor.

O nome do atleta precisa incluir sobrenome. A camisa é opcional e tem até dois dígitos. Homônimos precisam de camisas diferentes, mesmo quando os nomes variam apenas em maiúsculas, espaços ou acentos. Cada número é exclusivo, inclusive entre atletas desativados. O app trata 7 e 07 como o mesmo número.

Desativar um atleta preserva suas partidas e estatísticas. Para usá-lo de novo, abra Filtros, marque Mostrar desativados e toque em Aplicar filtros. No cartão do atleta, toque em Reativar.

Cada navegador pode manter um campeonato ativo por vez. Para liberar a criação de outro, conclua o atual.

Em Gerenciar histórico, Zerar histórico apaga as partidas e os campeonatos, incluindo os que estiverem em andamento, após confirmação. Por padrão, os atletas ficam cadastrados com as estatísticas zeradas. Marque Apagar também os atletas para excluir todos os cadastros, inclusive os desativados. As preferências são mantidas.
