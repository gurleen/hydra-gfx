import { api, expect, test, uid } from "./helpers";

test("data bus: publish via REST, readable via REST, surfaced in the status strip", async ({ control }) => {
  const feedId = `score_${uid()}`;

  await api.data.publish(feedId, { home: 4, away: 2 });

  const got = await api.data.get(feedId);
  expect(got.data).toEqual({ home: 4, away: 2 });
  expect(got.rev).toBe(1);

  // Status strip polls feeds and shows id + staleness.
  await expect(control.getByText("FEEDS", { exact: true })).toBeVisible();
  await expect(control.getByText(feedId)).toBeVisible({ timeout: 10_000 });
});
