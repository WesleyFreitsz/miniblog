Um relatório de vendas fechava certo à tarde e errado à noite. Quem abria às 20h via o total do dia. Quem abria às 22h via só a última hora.

O dia de hoje era calculado assim:

```ts
const today = new Date().toISOString().slice(0, 10);
```

`toISOString` devolve a data em UTC. São Paulo está três horas atrás, então às 21h daqui já é meia-noite lá. A partir desse minuto, o código procura as vendas de amanhã.

A primeira correção que aparece é somar três horas na mão. Ela dura até alguém abrir o sistema em Manaus, que está uma hora atrás de São Paulo, ou até o horário de verão voltar.

O conserto é guardar o instante em UTC e decidir o dia na hora de perguntar, com o fuso de quem pergunta:

```sql
select sum(total_centavos)
from vendas
where (criada_em at time zone 'America/Sao_Paulo')::date = '2026-09-10';
```

Se a tabela for grande, calcule o começo e o fim do dia naquele fuso e compare `criada_em` com os dois. Assim o banco consegue usar o índice da coluna.

Depois escreva o teste com o relógio em 21h30. É nesse horário que o erro existe.
