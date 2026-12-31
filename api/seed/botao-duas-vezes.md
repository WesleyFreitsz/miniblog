A pessoa clica em pagar, o sinal do ônibus cai e a tela fica parada. Ela clica de novo. O servidor recebeu os dois pedidos e cobrou os dois.

{{botao}}

O servidor precisa reconhecer que é o mesmo pedido. O navegador gera uma chave quando a tela de pagamento abre e manda essa mesma chave em toda tentativa:

```ts
const key = crypto.randomUUID();

fetch('/api/pagamentos', {
  method: 'POST',
  headers: { 'Idempotency-Key': key },
  body,
});
```

No banco, a chave é única. A segunda tentativa não insere nada, e o servidor devolve o resultado da primeira:

```sql
insert into pagamentos (chave, valor_centavos)
values ($1, $2)
on conflict (chave) do nothing;
```

Repare que não existe um `select` antes perguntando se a chave já foi usada. Dois pedidos simultâneos fariam a pergunta juntos e ouviriam "não" juntos. A restrição no banco só deixa um passar.

Falta um cuidado: grave o pagamento como pendente antes de chamar a operadora do cartão. Se o processo morrer no meio, a linha pendente mostra o que precisa ser conferido.
