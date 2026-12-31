import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchParagraphs } from './anchors.js';

const cents = 'Guarde o valor em centavos, como inteiro, e só formate na hora de mostrar.';
const timezone = 'O servidor grava em UTC e o relatório precisa somar no fuso de quem lê.';
const index = 'O banco só usa o índice quando a expressão da consulta é a mesma.';

test('parágrafo que mudou de lugar continua o mesmo', () => {
  assert.deepEqual(matchParagraphs([cents, timezone, index], [index, cents, timezone]), [2, 0, 1]);
});

test('parágrafo com frase corrigida continua o mesmo', () => {
  const edited = 'Guarde o valor em centavos, como inteiro, e formate só na tela.';
  assert.deepEqual(matchParagraphs([cents, timezone], [timezone, edited]), [1, 0]);
});

test('parágrafo reescrito do zero é outro parágrafo', () => {
  assert.deepEqual(matchParagraphs([cents, timezone], [timezone, index]), [1, undefined]);
});

test('parágrafos iguais mantêm a ordem e não dividem a mesma âncora', () => {
  assert.deepEqual(matchParagraphs(['Oi.', cents, 'Oi.'], ['Oi.', 'Oi.', 'Oi.']), [0, 2, undefined]);
});

test('ao dividir um parágrafo, a âncora fica com a parte mais parecida', () => {
  const [first = '', second = ''] = [`${cents} ${cents}`, 'E teste a divisão.'];
  assert.deepEqual(matchParagraphs([`${first} ${second}`], [second, first]), [undefined, 0]);
});
