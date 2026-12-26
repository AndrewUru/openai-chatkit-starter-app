import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCoverImagePrompt, COVER_STYLES, coverHeadline, coverPhotoQuery, coverScene, pickCoverStyle,
} from "../lib/cover-art.ts";

const DIRECTION = 'TEXTO EN PORTADA: "Tu caché miente"\nBUSCAR FOTO: "rusty railway switch"\nUn guardagujas desvía un tren.';

test("does not repeat a recent style, even when every style was used", () => {
  const avoid = [];
  for (let index = 0; index < COVER_STYLES.length; index += 1) {
    const { id } = pickCoverStyle(avoid);
    assert.equal(avoid.includes(id), false);
    avoid.unshift(id);
  }
  for (let index = 0; index < 50; index += 1) assert.notEqual(pickCoverStyle(avoid).id, avoid[0]);
});

test("splits the direction into headline, photo search and scene", () => {
  for (const direction of [DIRECTION, DIRECTION.replaceAll("\n", " ")]) {
    assert.equal(coverHeadline(direction), "Tu caché miente");
    assert.equal(coverPhotoQuery(direction), "rusty railway switch");
    assert.equal(coverScene(direction), "Un guardagujas desvía un tren.");
  }
  assert.equal(coverHeadline("Una escena sin etiquetas"), "");
  assert.equal(coverPhotoQuery("Una escena sin etiquetas"), "Una escena sin etiquetas");
});

test("only styles with a headline ask for text", () => {
  for (const style of COVER_STYLES) {
    const prompt = buildCoverImagePrompt(DIRECTION, style);
    assert.equal(prompt.includes("Tu caché miente"), style.headline !== null);
    assert.equal(prompt.includes("rusty railway"), false);
  }
});
