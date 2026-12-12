import { EDGE, sideAt } from '../src/ui/aim';

describe('choosing the side to attack from', () => {
  it('pointing near an edge picks that side', () => {
    expect(sideAt(0.05, 0.5)).toEqual([-1, 0]); // left
    expect(sideAt(0.95, 0.5)).toEqual([1, 0]); // right
    expect(sideAt(0.5, 0.05)).toEqual([0, -1]); // top
    expect(sideAt(0.5, 0.95)).toEqual([0, 1]); // bottom
  });

  it('near a corner, the closer edge wins', () => {
    expect(sideAt(0.02, 0.15)).toEqual([-1, 0]);
    expect(sideAt(0.15, 0.02)).toEqual([0, -1]);
    expect(sideAt(0.9, 0.97)).toEqual([0, 1]);
  });

  it('the middle of the tile leaves the choice to the game', () => {
    expect(sideAt(0.5, 0.5)).toBeNull();
    expect(sideAt(0.5 + EDGE * 0.9, 0.5 - EDGE * 0.9)).toBeNull();
  });
});
