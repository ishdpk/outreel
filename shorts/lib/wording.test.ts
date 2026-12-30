import assert from 'node:assert/strict';
import { test } from 'node:test';

import { wordingProblems } from './wording.ts';

test('lines an AI would write are noticed', () => {
  for (const line of [
    'Savor the moment', 'Let every sip feel like home, slow and warm', 'Not just a pizza, a feeling', 'A symphony of flavors', 'Where smoke meets fire',
    'Crispy, golden, delicious', 'Hot. Fresh. Ready.', 'Pure comfort', 'Golden hour hits different', 'The city awaits', 'Steam rising — then silence', 'A hidden gem',
  ]) assert.ok(wordingProblems([line]).length > 0, line);
});

test('lines a person would text are left alone', () => {
  for (const line of [
    "Me: I'm not even hungry", 'Okay but look at that crust', "Yeah, dinner's sorted", "You said you'd be back by dinner", 'Ok, the cheese though', 'Coffee first, then people',
    'Still thinking about this', "Somebody's getting the last slice", 'Okay, one more bridge', null,
  ]) assert.deepEqual(wordingProblems([line]), [], String(line));
});

test('two lines that start alike are noticed', () => {
  assert.match(wordingProblems(['You said one slice', null, 'you lied']).join(), /More than one line starts with "you"/);
});
