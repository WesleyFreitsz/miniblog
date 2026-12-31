A busca por e-mail tinha índice e mesmo assim lia a tabela inteira. O índice e a consulta eram estes:

```sql
create index on usuarios (email);

select * from usuarios where lower(email) = 'ana@exemplo.com';
```

O índice guarda `email` em ordem. A consulta pergunta por `lower(email)`, que é outro valor. O Postgres não tem como saber que uma ordem serve para a outra, então ele lê linha por linha.

O `explain` mostra isso logo no começo:

```sql
explain select * from usuarios where lower(email) = 'ana@exemplo.com';
-- Seq Scan on usuarios
```

Dá para resolver de dois jeitos. O primeiro é indexar a própria expressão, com `create index on usuarios (lower(email))`. O segundo é gravar o e-mail já em minúsculas e comparar a coluna direto. Este blog usa o segundo.

O mesmo acontece com `date(criado_em)`, `preco * 2` e `like '%termo'`. Se a coluna aparece dentro de uma conta, desconfie.

Só não saia criando índice por causa de um `Seq Scan` numa tabela de teste com vinte linhas. Ali ler tudo é mais barato, e o banco sabe disso. Meça com um volume parecido com o de produção.
