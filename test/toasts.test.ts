import { describe, expect, it } from "vitest";
import {
  TOAST_LIMIT,
  dropToast,
  pushToast,
  toastLifetime,
  type Toast,
} from "../src/lib/toasts";

const toast = (id: number): Toast => ({ id, tone: "success", title: `t${id}` });

describe("toast list", () => {
  it("keeps only the newest few", () => {
    let list: Toast[] = [];
    for (let id = 1; id <= TOAST_LIMIT + 2; id++)
      list = pushToast(list, toast(id));
    expect(list.map((t) => t.id)).toEqual([3, 4, 5]);
  });
  it("drops one toast by id", () => {
    expect(dropToast([toast(1), toast(2)], 1).map((t) => t.id)).toEqual([2]);
  });
  it("leaves errors up longer than info", () => {
    expect(toastLifetime("error")).toBeGreaterThan(toastLifetime("info"));
  });
});
