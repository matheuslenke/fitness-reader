import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

process.env.TZ = "America/Sao_Paulo";
const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());

const checkins = await server.ssrLoadModule("/src/lib/checkins.ts");
const storage = await server.ssrLoadModule("/src/lib/storage.ts");
const { dateKey } = await server.ssrLoadModule("/src/lib/utils.ts");
const { parseHash, toHash } = await server.ssrLoadModule("/src/lib/router.ts");

const session = (startedAt, extra = {}) => ({
  id: startedAt, seriesId: "s1", group: "A", status: "finished",
  startedAt, finishedAt: startedAt, exercises: [], ...extra,
});
const exercise = (id, name = id) => ({ id, name, videoUrl: "", sets: "2", reps: "10, 8", group: "A" });
const baseSnapshot = (extra = {}) => ({
  ...storage.buildDefaultSnapshot(),
  series: [{
    id: "s1", name: "Ciclo", startDate: "2026-11-01", endDate: "2026-12-31", status: "active",
    exerciseWeights: {}, exercisesByGroup: { A: [exercise("x")], B: [exercise("y")], C: [exercise("z")] },
  }],
  ...extra,
});

test("a late-night workout belongs to the local day it started", () => {
  assert.equal(dateKey(new Date("2026-11-29T01:30:00Z")), "2026-11-28");
  const days = checkins.groupSessionsByDay([
    session("2026-11-29T01:30:00Z", { finishedAt: "2026-12-05T12:00:00Z" }),
  ]);
  assert.deepEqual([...days.keys()], ["2026-11-28"]);
});

test("only finished sessions count, and two in one day count once", () => {
  const days = checkins.groupSessionsByDay([
    session("2026-11-10T12:00:00Z"),
    session("2026-11-10T20:00:00Z", { group: "B" }),
    session("2026-11-11T12:00:00Z", { status: "ongoing" }),
    session("2026-11-12T12:00:00Z", { status: "canceled" }),
  ]);
  assert.equal(checkins.countMonthCheckins(days, "2026-11"), 1);
  assert.equal(days.has("2026-11-12"), false);
});

test("month weeks start on Monday and cover every day once", () => {
  for (const [month, length] of [["2026-02", 28], ["2026-11", 30], ["2027-08", 31]]) {
    const weeks = checkins.getMonthWeeks(month);
    assert.ok(weeks.every((week) => checkins.parseKey(week[0]).getDay() === 1));
    assert.equal(weeks.flat().filter((key) => key.startsWith(month)).length, length);
  }
  assert.equal(checkins.shiftMonth("2026-12", 1), "2027-01");
});

test("the week streak survives an empty current week but not a gap", () => {
  const days = checkins.groupSessionsByDay([
    session("2026-12-16T12:00:00Z"), session("2026-12-09T12:00:00Z"), session("2026-11-25T12:00:00Z"),
  ]);
  assert.equal(checkins.getWeekStreak(days, "2026-12-23"), 2);
  assert.equal(checkins.getWeekStreak(days, "2026-12-30"), 0);
});

test("the next workout follows the last one, even if left open, and wraps around", () => {
  const { series } = baseSnapshot();
  assert.equal(checkins.getNextGroup(series[0], []), "A");
  assert.equal(checkins.getNextGroup(series[0], [session("2026-12-01T12:00:00Z", { group: "B" })]), "C");
  assert.equal(checkins.getNextGroup(series[0], [
    session("2026-12-03T12:00:00Z", { group: "A", status: "canceled" }),
    session("2026-12-02T12:00:00Z", { group: "C" }),
  ]), "A");
  assert.equal(checkins.getNextGroup(series[0], [
    session("2026-12-02T12:00:00Z", { group: "B", status: "ongoing" }),
    session("2026-12-01T12:00:00Z", { group: "A" }),
  ]), "C");
});

test("rest prescriptions become seconds", () => {
  assert.equal(checkins.parseRestSeconds("90 seg"), 90);
  assert.equal(checkins.parseRestSeconds("1 min"), 60);
  assert.equal(checkins.parseRestSeconds("60s"), 60);
  assert.equal(checkins.parseRestSeconds("Livre"), 0);
  assert.equal(checkins.parseRestSeconds(null), 0);
});

test("completing every set completes the exercise and records its heaviest load on the workout day", () => {
  let snapshot = storage.createSession(baseSnapshot(), "s1", "A");
  const { id } = snapshot.sessions[0];
  snapshot = storage.moveSession(snapshot, id, "2026-12-10");
  snapshot = storage.updateSessionSets(snapshot, id, "x", [
    { repetitions: 10, completed: true, weight: 20 }, { repetitions: 8, completed: false, weight: 30 },
  ]);
  assert.equal(snapshot.sessions[0].exercises[0].status, "pending");
  assert.equal(snapshot.sessions[0].exercises[0].weight, 20);
  snapshot = storage.updateSessionSets(snapshot, id, "x", [
    { repetitions: 10, completed: true, weight: 20 }, { repetitions: 8, completed: true, weight: 30 },
  ]);
  snapshot = storage.updateSessionStatus(snapshot, id, "finished");
  assert.deepEqual(snapshot.series[0].exerciseWeights.x, [{ date: "2026-12-10", weight: 30 }]);

  const next = storage.createSession(snapshot, "s1", "A").sessions[0];
  assert.deepEqual(next.exercises[0].setProgress.map((set) => set.weight), [20, 30]);
});

test("a new cycle starts from the last load of the same exercise in an older one", () => {
  const snapshot = baseSnapshot();
  snapshot.series.push({
    id: "old", name: "Antigo", startDate: "2026-07-01", endDate: "2026-08-01", status: "completed",
    exerciseWeights: { oldX: [{ date: "2026-07-20", weight: 42 }] },
    exercisesByGroup: { 1: [exercise("oldX", " X ")] },
  });
  assert.equal(storage.createSession(snapshot, "s1", "A").sessions[0].exercises[0].weight, 42);
});

test("manual check-ins land on the chosen day, and removing can be undone", () => {
  let snapshot = storage.addManualCheckin(baseSnapshot(), { date: "2026-12-02", seriesId: "s1", group: "B" });
  const [added] = snapshot.sessions;
  assert.equal(checkins.getSessionDay(added), "2026-12-02");
  snapshot = storage.updateSessionStatus(snapshot, added.id, "canceled");
  assert.equal(checkins.groupSessionsByDay(snapshot.sessions).size, 0);
  assert.deepEqual(storage.restoreSession(snapshot, added).sessions[0], added);
});

test("the weekly goal survives a round trip through normalization", () => {
  const snapshot = storage.ensureAppSnapshot(storage.setWeeklyGoal(baseSnapshot(), 3));
  assert.equal(checkins.getWeeklyGoal(snapshot, snapshot.series[0]), 3);
});

test("routes round trip and unknown hashes open today", () => {
  for (const route of [{ page: "calendar", day: "2026-12-02" }, { page: "workout", seriesId: "s 1", group: "A/B" }]) {
    assert.deepEqual(parseHash(toHash(route)), route);
  }
  assert.deepEqual(parseHash("#access_token=abc"), { page: "today" });
  assert.deepEqual(parseHash("#/%E0%A4%A"), { page: "today" });
});
