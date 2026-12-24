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
- Os quatro acertos ficam guardados com a estimativa e nunca aparecem para outras pessoas.
- Das notas oficiais fica guardada apenas a média; as cinco notas são descartadas.
- Apagar a conta remove perfil, resultados e sessões.

## Modelo da média

Soma de quatro tabelas, uma por área, ajustadas por mínimos quadrados sobre 5.924.503 provas completas de 2024 e 2025. Treinado só em 2024 e testado em 2025:

| Medida | Todos | Estimativa acima de 700 |
|---|---|---|
| Erro médio | 23,36 pontos | 19,12 pontos |
| Viés | -4,99 | 6,92 |
| Acerto da faixa de 80% | 80,2% | 55,4% |

Chutar sempre a média geral erraria 69,55 pontos. Como a faixa treinada em um só ano falhou nas notas altas, a faixa publicada usa os erros cruzados dos dois anos. Ela ainda não foi testada em um terceiro ano. A redação não entra no cálculo, então sua variação faz parte da faixa.

Para treinar de novo:

```sh
uv run tools/train_enem_model.py extract 2024 microdados_enem_2024.zip rows-2024.bin
uv run tools/train_enem_model.py extract 2025 microdados_enem_2025.zip rows-2025.bin
uv run tools/train_enem_model.py fit rows-2024.bin rows-2025.bin lib/model/enem-average.json
```
