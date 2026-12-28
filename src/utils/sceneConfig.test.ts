import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MAX_SCENE_OBJECTS,
  MAX_SCENE_OBJECTS_MAX,
  MAX_SCENE_OBJECTS_MIN,
  SCENE_FALLBACK_BOXES,
  buildSceneOpeningDialogue,
  clampMaxSceneObjects,
} from './sceneConfig.ts';

test('clampMaxSceneObjects enforces 1..8 bounds and defaults cleanly', () => {
  assert.equal(clampMaxSceneObjects(undefined), DEFAULT_MAX_SCENE_OBJECTS);
  assert.equal(clampMaxSceneObjects('abc'), DEFAULT_MAX_SCENE_OBJECTS);
  assert.equal(clampMaxSceneObjects(0), MAX_SCENE_OBJECTS_MIN);
  assert.equal(clampMaxSceneObjects(-5), MAX_SCENE_OBJECTS_MIN);
  assert.equal(clampMaxSceneObjects(1), 1);
  assert.equal(clampMaxSceneObjects(3.6), 4);
  assert.equal(clampMaxSceneObjects(6), 6);
  assert.equal(clampMaxSceneObjects(12), MAX_SCENE_OBJECTS_MAX);
});

test('SCENE_FALLBACK_BOXES provides 8 valid percentage bounding boxes', () => {
  assert.equal(SCENE_FALLBACK_BOXES.length, MAX_SCENE_OBJECTS_MAX);
  for (const [ymin, xmin, ymax, xmax] of SCENE_FALLBACK_BOXES) {
    assert.ok(ymin >= 0 && ymin < ymax && ymax <= 100);
    assert.ok(xmin >= 0 && xmin < xmax && xmax <= 100);
  }
});

test('buildSceneOpeningDialogue prefers custom AI question and falls back gracefully', () => {
  const withCustom = buildSceneOpeningDialogue(
    {
      objects: [
        {
          word: 'cup',
          phonetic: '/kʌp/',
          partOfSpeech: 'danh từ',
          meaningVi: 'cái cốc',
          exampleEn: 'A blue cup is on the desk.',
          exampleVi: 'Một cái cốc xanh ở trên bàn.',
          collocations: ['coffee cup'],
        },
      ],
      storyEn: 'A cup sits on the desk.',
      storyVi: 'Một cái cốc đặt trên bàn.',
      openingQuestionEn: 'What do you usually drink from that cup?',
      openingQuestionVi: 'Bạn thường uống gì bằng cái cốc đó?',
      suggestedReplies: ['I drink coffee.', 'I drink green tea.'],
    },
    1,
  );
  assert.equal(withCustom.questionEn, 'What do you usually drink from that cup?');
  assert.equal(withCustom.questionVi, 'Bạn thường uống gì bằng cái cốc đó?');
  assert.deepEqual(withCustom.suggestedReplies, [
    'I drink coffee.',
    'I drink green tea.',
  ]);

  const fallbackTwo = buildSceneOpeningDialogue(
    {
      objects: [
        {
          word: 'laptop',
          phonetic: '/ˈlæp.tɒp/',
          partOfSpeech: 'danh từ',
          meaningVi: 'máy tính xách tay',
          exampleEn: 'The laptop is open.',
          exampleVi: 'Máy tính đang mở.',
          collocations: [],
        },
        {
          word: 'notebook',
          phonetic: '/ˈnəʊt.bʊk/',
          partOfSpeech: 'danh từ',
          meaningVi: 'quyển sổ tay',
          exampleEn: 'The notebook is yellow.',
          exampleVi: 'Quyển sổ màu vàng.',
          collocations: [],
        },
      ],
      storyEn: 'A workspace scene.',
      storyVi: 'Góc làm việc.',
    },
    2,
  );
  assert.match(fallbackTwo.questionEn, /laptop/i);
  assert.match(fallbackTwo.questionEn, /notebook/i);
  assert.ok(fallbackTwo.suggestedReplies.length >= 2);
});
