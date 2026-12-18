import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSentenceIpaTokens,
  estimateEnglishIpa,
  getWordIpa,
  lookupWordInstant,
} from './ipaLookup';

test('lookupWordInstant resolves curated glossary words and core words', () => {
  const cup = lookupWordInstant('cup');
  assert.ok(cup);
  assert.equal(cup.phonetic, '/kʌp/');

  const posture = lookupWordInstant('posture');
  assert.ok(posture);
  assert.ok(posture.phonetic.startsWith('/'));

  const pron = lookupWordInstant('because');
  assert.ok(pron);
  assert.equal(pron.phonetic, '/bɪˈkɔːz/');
});

test('getWordIpa falls back gracefully for unknown words', () => {
  const ipa = getWordIpa('presentation');
  assert.ok(ipa.startsWith('/') && ipa.endsWith('/'));
  assert.ok(ipa.includes('ʃən'));
});

test('estimateEnglishIpa handles contractions and punctuation', () => {
  assert.equal(estimateEnglishIpa(''), '');
  const estimated = estimateEnglishIpa('morning!');
  assert.equal(estimated, '/mɔːrnɪŋ/');
});

test('buildSentenceIpaTokens tokenizes an entire subtitle sentence with IPA', () => {
  const tokens = buildSentenceIpaTokens('Good morning, welcome!');
  assert.equal(tokens.length, 3);
  assert.equal(tokens[0].word, 'Good');
  assert.equal(tokens[0].ipa, '/ɡʊd/');
  assert.equal(tokens[1].word, 'morning');
  assert.equal(tokens[1].ipa, '/ˈmɔːr.nɪŋ/');
});

test('getWordIpa formats multi-word phrases with proper word boundaries', () => {
  assert.equal(getWordIpa('life hack'), '/ˈlaɪf hæk/');
  assert.equal(getWordIpa('body language'), '/ˈbɑː.di ˈlæŋ.ɡwɪdʒ/');
  assert.equal(getWordIpa('good morning'), '/ɡʊd ˈmɔːr.nɪŋ/');
});

test('getWordIpa preserves short -ed words like bed and inflected plurals', () => {
  assert.equal(getWordIpa('bed'), '/bed/');
  assert.equal(getWordIpa('smartphones'), '/ˈsmɑːrt.foʊnz/');
});

test('getWordIpa and lookupWordInstant accurately cover everyday, song, and TED words plus inflections', () => {
  assert.equal(getWordIpa('heart'), '/hɑːrt/');
  assert.equal(getWordIpa('secret'), '/ˈsiː.krət/');
  assert.equal(getWordIpa('vulnerable'), '/ˈvʌl.nər.ə.bəl/');
  assert.equal(getWordIpa('resilience'), '/rɪˈzɪl.jəns/');

  const secrets = lookupWordInstant('secrets');
  assert.ok(secrets);
  assert.equal(secrets.phonetic, '/ˈsiː.krəts/');

  const hearts = lookupWordInstant('hearts');
  assert.ok(hearts);
  assert.equal(hearts.phonetic, '/hɑːrts/');

  const remembered = lookupWordInstant('remembered');
  assert.ok(remembered);
  assert.equal(remembered.word, 'remembered');
  assert.equal(remembered.phonetic, '/rɪˈmem.bərd/');
});
