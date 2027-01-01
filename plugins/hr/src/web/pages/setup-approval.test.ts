import { describe, expect, it } from "vitest";
import type { PersonBrief, PersonRow } from "../../shared/contracts.js";
import { wordsFor } from "../words.js";
import { linePeople } from "./setup-approval.js";

const MINHO: PersonBrief = { id: "0190a1b2-minho", login: "minho", name: "Minho Kim" };
const JIHYE: PersonBrief = { id: "0190a1b2-jihye", login: "jihye", name: null };
const GONE: PersonBrief = { id: "0190a1b2-gone", login: "gone", name: "Dae Park" };
const ERASED: PersonBrief = {
  id: "0190a1b2-erased",
  login: "removed member",
  name: null,
  erased: true,
};

const row = (person: PersonBrief, status: PersonRow["status"] = "active"): PersonRow => ({
  person,
  status,
  record: null,
  manager: null,
  annual: null,
});

describe("whom an approval line may ask, and how it names whom it asks", () => {
  const report = { people: [row(MINHO), row(JIHYE), row(GONE, "deactivated")] };
  const config = { people: [MINHO, GONE, ERASED] };

  it("offers whoever is active, and nobody who is out", () => {
    const { choices } = linePeople(config, report, wordsFor("en"));
    expect(choices).toEqual([MINHO, JIHYE]);
  });

  it("names whoever the line asks already by name or login, never by a piece of their id", () => {
    const { label } = linePeople(config, report, wordsFor("en"));
    expect(label(MINHO.id)).toBe("Minho Kim");
    expect(label(JIHYE.id)).toBe("jihye");
  });

  it("says of someone deactivated or erased since that they are, in the reader's language", () => {
    expect(linePeople(config, report, wordsFor("en")).label(GONE.id)).toBe(
      "Dae Park (deactivated)",
    );
    expect(linePeople(config, report, wordsFor("ko")).label(GONE.id)).toBe("Dae Park (비활성)");
    expect(linePeople(config, report, wordsFor("en")).label(ERASED.id)).toBe("A removed member");
  });

  it("leaves an id HR can say nothing of as its beginning, past one page of people", () => {
    const unknown = { id: "0190ffff-beyond", login: "0190ffff-beyond", name: null };
    const { label } = linePeople({ people: [unknown] }, report, wordsFor("en"));
    expect(label(unknown.id)).toBe("0190ffff");
    expect(label("0190eeee-nowhere")).toBe("0190eeee");
  });
});
