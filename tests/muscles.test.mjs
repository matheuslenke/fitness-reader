import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());
const { getTrainedMuscles, getWorkoutMuscles, rankMuscles } = await server.ssrLoadModule("/src/lib/muscles.ts");
const { getSessionTotals } = await server.ssrLoadModule("/src/lib/checkins.ts");
const { MUSCLES_ON_MAP } = await server.ssrLoadModule("/src/components/BodyMap.tsx");
const { findModel3D } = await server.ssrLoadModule("/src/lib/models3d.ts");
const { defaultTemplateLibrary } = await server.ssrLoadModule("/src/data/exercises.ts");

const exercise = (name, sets = "3") => ({ id: name, name, sets, reps: "10", group: "A", videoUrl: "" });

test("a workout counts sets per muscle, and helpers count partially", () => {
  const load = getWorkoutMuscles([exercise("Supino reto na barra", "4")]);
  assert.equal(load.get("Peito"), 4);
  assert.ok(load.get("Tríceps") < 4);
  assert.equal(rankMuscles(load)[0].muscle, "Peito");
});

test("without known exercises, the plan's focus lights the map", () => {
  const load = getWorkoutMuscles([exercise("Exercício inventado")], "Costas e Tríceps");
  assert.deepEqual([...load.keys()], ["Dorsais", "Meio das costas", "Tríceps"]);
  assert.equal(getWorkoutMuscles([exercise("Exercício inventado")]).size, 0);
});

test("every muscle of the bundled exercises is drawn on the body map", () => {
  for (const template of defaultTemplateLibrary.templates)
    for (const group of template.groups)
      for (const { name } of group.exercises)
        for (const { label } of findModel3D(name)?.muscles ?? []) assert.ok(MUSCLES_ON_MAP.has(label), label);
});

test("trained muscles count only finished sets since the given day", () => {
  const set = (completed) => ({ repetitions: 10, completed, weight: 20 });
  const session = (startedAt, status = "finished") => ({
    id: startedAt, seriesId: "s", group: "A", status, startedAt, finishedAt: null,
    exercises: [{ exerciseId: "x", weight: 30, status: "completed", setProgress: [set(true), { ...set(true), weight: null }, set(false)] }],
  });
  const snapshot = {
    series: [{ id: "s", exercisesByGroup: { A: [{ ...exercise("Supino reto na barra"), id: "x" }] } }],
    sessions: [session("2026-12-10T12:00:00Z"), session("2026-11-01T12:00:00Z"), session("2026-12-11T12:00:00Z", "ongoing")],
  };
  assert.equal(getTrainedMuscles(snapshot, "2026-12-01").get("Peito"), 2);
  assert.deepEqual(getSessionTotals(snapshot.sessions[0]), { sets: 2, volume: 500 });
});
