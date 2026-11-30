# Testes do Atelier Forma (v2.2.1)

Todos os testes usam **contas e dados fictícios** ("Usuária Teste A", "conta-a@exemplo-teste.com"…). Nenhum usa dados reais nem mexe em contas existentes.

## Tipos de teste

| Tipo | Onde | O que prova | Situação |
|---|---|---|---|
| **Automático (lógica)** | `unit/` | Alongamento × limitações, separação de tempo, estimativa de duração, progressão de carga, substituições | Executado — todos passam |
| **Banco real local** | `banco/rls.test.mjs` | Regras de segurança (RLS) com duas contas, versões antigas não sobrescrevem as novas, exclusões não voltam, relógio adiantado corrigido. Roda num PostgreSQL de verdade (PGlite), com o `schema.sql` do projeto | Executado — todos passam |
| **Simulado (interface)** | `e2e/` | App aberto em Safari/WebKit, Chrome e Firefox, em 11 tamanhos de tela, com um Supabase **falso** (`e2e/mock`). Cadastro, treino, cardio, fotos, conflito entre aparelhos, exclusão de foto e de conta, acessibilidade | Executado — todos passam |
| **Real em homologação** | `homologacao/duas-contas.mjs` | Os mesmos cenários de segurança e sincronização contra um Supabase **de verdade**, com duas contas novas | **Preparado, NÃO executado** (falta um projeto de teste) |
| **Aparelho físico** | — | Vibração, som do cronômetro, instalação na tela inicial, dois celulares ao mesmo tempo | **Não executado** (roteiro abaixo) |

## Como rodar

```sh
cd tests
npm install                      # uma vez
npm test                         # lógica + banco local
sh e2e/run-e2e.sh                # interface simulada (precisa de: pip install playwright && playwright install)
```

## Teste real em homologação — o que falta para executar

1. Criar um **projeto Supabase separado só para testes** (nunca o de produção).
2. Rodar `supabase/schema.sql` nele (SQL Editor).
3. Publicar a função `delete-account` nele (ver README principal).
4. Em *Authentication → Providers → Email*, desligar **Confirm email** (só no projeto de teste).
5. Rodar:
   ```sh
   SUPABASE_URL=https://<projeto-de-teste>.supabase.co SUPABASE_ANON_KEY=sb_publishable_... npm run test:homologacao
   ```
O script cria duas contas fictícias, executa ~40 verificações (cadastro, perfil, treino, cargas, alterações, medidas, favoritos, fotos; tentativas da conta A de ler, alterar, apagar, gravar e baixar fotos da conta B; versão antiga, exclusões, relógio adiantado; exclusão de foto e de conta) e, no final, **exclui as duas contas**. Mostra ✓/✗ em cada linha e o total.

## Roteiro para aparelho físico (2 celulares, contas de teste)

1. iPhone (Safari) e Android (Chrome): abrir o endereço, "Adicionar à Tela de Início", abrir pelo ícone.
2. Conta A no iPhone, conta B no Android. Gerar plano, fazer um treino curto com cronômetro (conferir som e vibração no Android; no iPhone só som).
3. Desligar a internet do iPhone, mudar uma carga; mudar a mesma carga no Android online; religar → deve ficar a mudança mais recente.
4. Apagar um treino num aparelho → não pode voltar no outro.
5. Tirar uma foto, apagar → some nos dois aparelhos.
6. Excluir a conta B → login de B não funciona mais; dados de A intactos.

Resultados da última execução: `resultados.md`.
