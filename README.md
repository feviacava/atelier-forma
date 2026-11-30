# Atelier Forma 2.0 (versão 2.2.1)

Plataforma de treino com login, plano sugerido por regras, registro de carga série por série, modo foco, cronômetro de descanso com som, cardio, evolução (calendário, força, frequência, cargas e medidas) e biblioteca com 69 exercícios desenhados.

Funciona como aplicativo no iPhone (PWA): abre em tela cheia pela tela de início, sem App Store.

---

## Como colocar no ar (uma vez só, cerca de 30 minutos)

Faça pelo computador: subir arquivos pelo celular é bem mais chato.

### 1. Supabase (login e banco de dados)

1. Entre em **supabase.com** → *Start your project* → crie a conta (pode usar a conta do GitHub, do passo 2).
2. *New project*:
   - Name: `atelier-forma`
   - Database password: crie uma senha forte e guarde
   - Region: **South America (São Paulo)**
3. Espere o projeto ficar pronto (1–2 min).
4. No menu da esquerda, abra **SQL Editor** → *New query*, cole todo o conteúdo do arquivo `supabase/schema.sql` e clique em **Run**. Deve aparecer "Success". Isso cria a tabela dos dados e a pasta privada **fotos** (fotos de evolução), com regras para cada pessoa só ver o que é seu.
5. Copie dois valores (o botão **Connect**, no topo do painel, mostra os dois juntos):
   - **Project URL** (algo como `https://abcd1234.supabase.co`) — fica em *Project Settings → Data API*
   - **Publishable key** (começa com `sb_publishable_...`) — fica em *Project Settings → API Keys*. Em projetos antigos ela se chama **anon public** e começa com `eyJ...`; qualquer uma das duas serve.
6. Abra o arquivo `js/config.js` e cole os dois valores entre as aspas:

```js
export const SUPABASE_URL = 'https://abcd1234.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_...';
```

> A chave publicável (ou "anon public") pode ficar no código: as regras do banco (RLS) garantem que cada pessoa só vê os próprios dados. **Nunca** coloque a chave secreta (`sb_secret_...` ou `service_role`).

### 2. GitHub (guarda o código)

1. Crie uma conta em **github.com**.
2. Clique em **+ → New repository**: nome `atelier-forma`, marque **Private**, clique em *Create repository*.
3. Na página do repositório, clique em **uploading an existing file** e arraste **todo o conteúdo** desta pasta (index.html, css, js, icons, supabase, manifest.webmanifest, sw.js, README.md). Clique em *Commit changes*.

### 3. Vercel (deixa o app no ar)

1. Entre em **vercel.com** → *Sign up* → **Continue with GitHub**.
2. *Add New… → Project* → escolha o repositório `atelier-forma` → *Import*.
3. Framework Preset: **Other**. Não mude mais nada. Clique em **Deploy**.
4. Em um minuto aparece o endereço, algo como `https://atelier-forma.vercel.app`.

### 4. Ligar o endereço ao login

No Supabase: **Authentication → URL Configuration**
- *Site URL*: cole o endereço da Vercel
- *Redirect URLs*: adicione o mesmo endereço

**Importante — e-mails do Supabase:** o serviço de e-mail que vem pronto no Supabase serve só para testes: manda no máximo **2 e-mails por hora** e **só para e-mails da equipe do projeto** (o seu). Por isso:

1. Em **Authentication → Sign In / Providers → Email**, **desligue "Confirm email"**. Assim seu pai, o José e qualquer pessoa criam a conta com **e-mail e senha** e já entram, sem precisar abrir e-mail nenhum. ✅ Isso já resolve o login de todo mundo.
2. (Opcional) Para usar **"Entrar com código no e-mail"** (sem senha) e **"Esqueci minha senha"** com outras pessoas, conecte um serviço de e-mail gratuito:
   - Crie conta grátis no **Brevo** (brevo.com, 300 e-mails/dia) → *SMTP & API* → copie servidor, porta, usuário e chave SMTP.
   - No Supabase: **Authentication → Emails → SMTP Settings** → ative *Custom SMTP* e cole os dados (remetente: seu e-mail).
   - Ainda em **Authentication → Emails → Templates → Magic Link**, troque o texto do e-mail por:
     ```
     <h2>Seu código do Atelier Forma</h2>
     <p>Digite este código no app: <strong>{{ .Token }}</strong></p>
     ```
   O código vale por 1 hora. Com isso, o login por código funciona também no app instalado no iPhone.

### 5. Instalar no celular (iPhone e Android)

- **iPhone:** abra o endereço no **Safari** → botão **Compartilhar** → **Adicionar à Tela de Início**. A vibração do cronômetro funciona no iOS 18 ou mais novo.
- **Android:** abra o endereço no **Chrome** → menu **⋮** → **Instalar app** (ou **Adicionar à tela inicial**). Em alguns celulares aparece também um aviso "Instalar" na parte de baixo da tela, e no Perfil do app há o botão **Instalar o Atelier Forma**. A vibração funciona em qualquer Android.

Os dados são os mesmos nos dois: entrando com o mesmo e-mail, tudo aparece no iPhone e no Android.

### 6. Convidar outras pessoas

Mande o endereço. Cada pessoa toca em **Criar conta**, coloca nome, e-mail e uma senha, responde o cadastro inicial e recebe uma sugestão de treino. Ninguém vê os dados de ninguém. Depois, é só entrar com o mesmo e-mail e senha em qualquer aparelho: tudo fica salvo na conta.

---

## Atualizações

Para mudar algo, edite o arquivo no GitHub (ou suba a nova versão). A Vercel publica sozinha em cerca de 1 minuto. Se mudar arquivos, aumente o número em `CACHE` no `sw.js` (ex.: `v2.0.1`) para o iPhone baixar a versão nova.

## Estrutura

```
index.html              página única do app
css/app.css             visual (bordô e cinza quente)
js/config.js            chaves do Supabase
js/app.js               navegação
js/store.js             login, sincronização, cache e fila offline
js/logic.js             progressão de carga, estatísticas, Pollock 7
js/program.js           edição do plano + histórico de mudanças
js/figures.js           desenhos dos exercícios e mapa muscular
js/charts.js            gráficos
js/timer.js             cronômetro de descanso
js/data/                exercícios (ex-lower, ex-upper) e modelos de treino
js/views/               telas
supabase/schema.sql     tabela e regras de segurança
```

## Regras importantes já implementadas

- **Aumento de carga**: só é sugerido quando todas as séries chegam ao topo da faixa de repetições, sem RIR 0 e sem marcar dor, execução ruim ou recuperação ruim. Nunca aumenta sozinho.
- **Carga editável**: cada série vem preenchida com a última carga e a meta de repetições, e tudo pode ser alterado.
- **Substituições** classificadas em Equivalente, Variação e Complementar, cada uma com desenho próprio.
- **Fotos de evolução**: frente, lado e costas por data, com comparação lado a lado. Ficam no Supabase Storage, em pasta privada de cada pessoa, reduzidas para cerca de 200–400 KB cada (o plano gratuito tem 1 GB).
- **Sem internet** na academia: tudo é salvo no aparelho e sincroniza quando a conexão volta.
- **Fotos reais dos exercícios**: 63 exercícios têm foto de início e fim do movimento, vindas do [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (domínio público / Unlicense). Ficam na pasta `img/ex` e são guardadas no aparelho para funcionar sem internet.
- **Vídeo por exercício**: o botão "Abrir" faz uma busca no YouTube; quem colar um link próprio na ficha passa a abrir direto o vídeo escolhido (cada conta guarda os seus).

## Segurança: triagem em três níveis

O app lê os botões de "Dor, limitação ou condição de saúde" e o texto livre do cadastro (entendendo negações como "não tenho hérnia") e classifica:

| Nível | Exemplos | O que o app faz |
|---|---|---|
| Adaptar | dor no joelho/lombar/ombro/punho/quadril, dificuldade de ir ao chão, pouco equilíbrio, pressão alta, artrose | Monta o plano trocando os exercícios que forçam a região e ajustando a dose |
| Recomendar avaliação | doença do coração ou diabetes em quem já treina, hérnia de disco sem sintomas, osteoporose, labirintite, asma, epilepsia, prótese, menos de 16 anos | Monta o plano adaptado e mostra aviso forte para procurar avaliação |
| Pausar até liberação | gestação, dor no peito/desmaio/falta de ar ao esforço, doença do coração ou diabetes em quem está parado(a), hérnia com dor que desce para a perna ou formigamento, cirurgia, fratura ou lesão recente, AVC, tratamento de câncer, trombose, pressão alta não controlada, dor forte | Não gera treino nem sugestões de cardio automáticas até a pessoa confirmar liberação profissional (e anotar as orientações) |

Base: triagem pré-participação do ACSM (Riebe et al., *Med Sci Sports Exerc*, 2015) e recomendações de exercício na gestação (ACOG). Idade e IMC sozinhos nunca bloqueiam nem proíbem movimentos: mudam só a dose (repetições, descanso, ritmo do cardio).

## Compatibilidade testada

Roteiro automático (cadastro, treino com vírgula decimal, cronômetro de descanso, salvar, foto real, voltar do navegador, cardio, medida e dados após recarregar) executado em:
WebKit — o motor do Safari — com perfis de iPhone SE, iPhone 13, iPhone 15 Pro Max, iPad, iPad Pro (paisagem) e Mac; Chromium com Pixel 7, Galaxy S9+, Galaxy Tab S4 e computador; Firefox no computador.

Isso não substitui o teste no aparelho real: vibração, som com a tela bloqueada, instalação na tela de início e notificações só podem ser confirmados num iPhone/Android de verdade.

## Backup, sincronização e recuperação (v2.2)

**Com login (Supabase), os dados ficam na nuvem.** Trocar de celular, reinstalar o app, limpar o navegador ou usar outro aparelho: basta entrar com o mesmo e-mail. Treinos, cargas, medidas, fotos, plano, favoritos e ajustes voltam.

- **Sem internet:** tudo é salvo no aparelho e entra numa fila; quando a conexão volta, a fila é enviada. Se a página for recarregada antes disso, as alterações da fila continuam valendo por cima dos dados do servidor.
- **Dois aparelhos editando a mesma coisa:** cada item guarda a hora da edição. O banco (gatilho `items_keep_newest`) ignora uma versão mais antiga que chegue depois, então um aparelho que ficou offline não apaga uma alteração mais nova feita em outro.
- **Exclusões (v2.2.1):** apagar um treino, medida ou foto grava uma "marca de excluído" com a hora. Assim, um aparelho com a versão antiga não consegue recriar o que foi apagado.
- **Relógio errado no celular:** o app acerta a hora pela hora do servidor (`server_now`), e o banco (gatilho `items_clamp_time`) não aceita horários no futuro.
- **Esqueci a senha:** tela de entrada → "Esqueci a senha" (link por e-mail) ou "Entrar com código".
- **Backup manual:** Perfil → Backup → Baixar backup (arquivo .json, sem as fotos). Para restaurar: Perfil → Backup → Importar backup. Os itens do arquivo são somados/atualizados, nada é apagado.
- **Modo local (sem login):** os dados ficam só naquele navegador. Limpar o navegador apaga tudo: faça backup com frequência.

### Migração para quem já instalou uma versão anterior
Rode de novo o arquivo `supabase/schema.sql` inteiro no SQL Editor do Supabase. Ele é seguro para rodar mais de uma vez: só cria o que falta (o gatilho de sincronização) e não apaga nem altera dados existentes.

### Função de exclusão de conta (obrigatória para "Excluir minha conta")
Para que "Perfil → Excluir minha conta" apague também o login, publique a função do servidor uma vez:
1. Supabase → **Edge Functions** → *Deploy a new function* → *Via Editor*.
2. Nome: `delete-account`. Cole todo o conteúdo de `supabase/functions/delete-account/index.ts` e clique em **Deploy**.
3. Não é preciso colar chave nenhuma: a chave administrativa já existe no servidor da função e **nunca** vai para o app.

Sem a função, o app ainda apaga todos os dados e fotos da pessoa, mas avisa que o login só será removido depois que a função for instalada.

### Testes
A pasta `tests/` tem os testes automáticos, os simulados e o teste real de homologação preparado (ainda não executado). Veja `tests/README.md`.

### Segurança entre usuários
As regras do banco (RLS) foram testadas num PostgreSQL local (PGlite, mesmo motor do Supabase) com duas contas fictícias: uma conta não consegue ver, alterar, apagar, gravar em nome da outra nem acessar as fotos da outra; sem login nada é visível; apagar uma conta não afeta as outras.

### Diagnóstico de erros
Falhas técnicas (sincronização, carregamento, login, armazenamento cheio) ficam registradas só no aparelho, sem nome, e-mail, medidas ou treinos. Em Perfil → Diagnóstico é possível copiar esse relatório para enviar a quem cuida do app.
