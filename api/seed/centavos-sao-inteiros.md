Abra o console do navegador e some `0.1 + 0.2`. O resultado é `0.30000000000000004`. O computador não errou: 0,1 não tem representação exata em binário, do mesmo jeito que um terço não tem em decimal.

Quase sempre essa sobra some no arredondamento. O problema é quando o valor cai bem no meio. `1.005 * 100` dá `100.49999999999999`, e `Math.round` transforma isso em 100. Faltou um centavo, e ninguém vai achar de onde ele saiu.

## Guarde o centavo

R$ 19,90 vira `1990`, um inteiro. Soma e subtração de inteiros são exatas no JavaScript até 9 quatrilhões, o que dá uns 90 trilhões de reais.

Divisão continua exigindo uma decisão. R$ 100,00 em três parcelas dá 3333 centavos para cada uma e sobra um. Alguém paga esse centavo, e o código precisa dizer quem:

```ts
function split(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const rest = total % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < rest ? 1 : 0));
}

split(10000, 3); // [3334, 3333, 3333]
```

## Formate no fim

Só a tela precisa saber que existe vírgula:

```ts
const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
real.format(1990 / 100); // R$ 19,90
```

A divisão por 100 aqui não faz mal, porque o resultado vai para os olhos de alguém e nunca volta para a conta.
