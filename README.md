# Medicina UFPB

Site independente de estudantes de Medicina da UFPB. Quem quer entrar no curso informa os acertos no ENEM, recebe uma média estimada e aparece em um ranking. Veteranos veem os contatos dos inscritos e publicam fotos.

## Rodar localmente

Requer Node 24 e Docker.

```sh
npm ci
cp .env.example .env.local   # preencha AUTH_SECRET e VETERAN_CODE
docker compose up -d
npm run dev                  # http://localhost:3001
```

Verificações: `npm run lint`, `npm run typecheck`, `npm test`. Com o site no ar e `TEST_ORIGIN=http://localhost:3001` no `.env.local`, rode também `npm run test:site`. Esse teste cria contas; use só um banco descartável.

## Publicar na Vercel

1. Crie um cluster no MongoDB Atlas e um usuário com acesso de leitura e escrita a um único banco.
2. Importe o repositório na Vercel e defina as variáveis de `.env.example`. `APP_ORIGIN` é o endereço público exato, sem barra no fim.
3. Entregue `VETERAN_CODE` somente a estudantes atuais. Trocar o código não remove contas já criadas.

## Estrutura

- `app/`: páginas e rotas HTTP.
- `components/`: interface.
- `lib/server/`: contas, resultados, fotos e acesso ao MongoDB.
- `lib/model/`: modelo treinado e a função que o aplica.
- `tools/train_enem_model.py`: treino a partir dos microdados do Inep.

## Dados guardados

- Nome, e-mail e telefone aparecem só para veteranos.
- Os quatro acertos e a redação esperada ficam guardados com a estimativa e nunca aparecem para outras pessoas.
- Das notas oficiais fica guardada apenas a média; as cinco notas são descartadas.
- Apagar a conta remove perfil, resultados e sessões.

## Modelo da média

Soma de quatro tabelas, uma por área, ajustadas por mínimos quadrados sobre 8.493.693 provas completas de 2023, 2024 e 2025. Há dois conjuntos de tabelas:

- **Com a redação esperada:** estima as quatro notas objetivas e soma um quinto da redação informada.
- **Sem a redação:** estima também a redação típica de quem teve os mesmos acertos.

Cada ano foi previsto por um modelo treinado só com os outros dois. Erro médio absoluto, em pontos:

| Ano testado | Com redação | Com redação, média acima de 750 | Sem redação |
|---|---|---|---|
| 2023 | 10,46 | 4,83 | 27,09 |
| 2024 | 9,21 | 7,95 | 25,05 |
| 2025 | 9,78 | 12,43 | 22,82 |

Limites conhecidos:

- A coluna "com redação" usa a nota verdadeira. Se a pessoa errar a própria redação em 50 pontos, a média muda 10.
- São erros médios, não máximos: parte das provas erra mais de 15 pontos.
- A dificuldade muda a cada edição. Em 2025, acima de 750, o modelo ficou 12,4 pontos abaixo do real, e a faixa de 80% montada sem 2025 acertou só 18% desses casos. A faixa publicada inclui os erros dos três anos.
- Sem a redação não há como chegar a 15 pontos: ela vale um quinto da média, e os acertos dizem pouco sobre ela.

`npm test` recusa um modelo cujo erro médio com redação passe de 15 pontos em um ano não visto.

Para treinar de novo, envie cada tabela de resultados pela entrada padrão:

```sh
7z e -so microdados_enem_2024.zip microdados_enem_2024/DADOS/RESULTADOS_2024.csv \
  | uv run tools/train_enem_model.py extract rows-2024.bin
uv run tools/train_enem_model.py fit lib/model/enem-average.json \
  2023=rows-2023.bin 2024=rows-2024.bin 2025=rows-2025.bin
```

2024 e 2025 vieram dos arquivos do Inep. O servidor do Inep recusou o download de 2023, então esse ano veio de um [espelho público](https://huggingface.co/datasets/Luc4s-Carv/educadados-token) com 3.933.955 linhas, todas bem formadas.

O corte vem da lista da chamada regular publicada pela UFPB em 29/01/2026 (130 nomes): 811,08 no primeiro semestre e 804,80 no segundo, na ampla concorrência.
