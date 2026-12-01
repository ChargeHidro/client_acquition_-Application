import { describe, expect, it } from "vitest";
import { placesFrom } from "./places.ts";

describe("placesFrom", () => {
  it("keeps named places with a usable website and builds an address", () => {
    const places = placesFrom(
      [
        {
          type: "way",
          id: 42,
          tags: {
            name: "Northwind Auto Components",
            website: "www.northwind.example",
            "addr:street": "Sector 8",
            "addr:housenumber": "12",
            "addr:city": "Manesar",
          },
        },
        { type: "node", id: 1, tags: { name: "No Website Works" } },
        { type: "node", id: 2, tags: { website: "https://nameless.example" } },
        { type: "node", id: 3, tags: { name: "Bad Site", website: "not a site" } },
      ],
      10,
    );

    expect(places).toEqual([
      {
        osmId: "way/42",
        name: "Northwind Auto Components",
        website: "https://www.northwind.example/",
        address: "12 Sector 8, Manesar",
      },
    ]);
  });

  it("uses contact:website and the first of several listed sites", () => {
    const [place] = placesFrom(
      [
        {
          type: "node",
          id: 7,
          tags: {
            name: "Contoso",
            "contact:website": "https://contoso.example; https://other.example",
          },
        },
      ],
      10,
    );

    expect(place?.website).toBe("https://contoso.example/");
    expect(place?.address).toBeNull();
  });

  it("keeps one place per site and respects the limit", () => {
    const elements = [
      { type: "node", id: 1, tags: { name: "Plant 1", website: "https://www.fabrikam.example/a" } },
      { type: "node", id: 2, tags: { name: "Plant 2", website: "https://fabrikam.example/b" } },
      { type: "node", id: 3, tags: { name: "Tailspin", website: "https://tailspin.example" } },
      { type: "node", id: 4, tags: { name: "Wingtip", website: "https://wingtip.example" } },
    ];

    expect(placesFrom(elements, 2).map((place) => place.name)).toEqual(["Plant 1", "Tailspin"]);
  });
});
