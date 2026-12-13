import { roadKey } from '../src/render/sprites';

describe('choosing road pieces', () => {
  it('joins a road to the roads next to it', () => {
    const map = [
      '.....',
      '.===.',
      '..=..',
    ];
    expect(roadKey(map, 1, 1)).toBe('e'); // dead end
    expect(roadKey(map, 2, 1)).toBe('esw'); // T-junction
    expect(roadKey(map, 2, 2)).toBe('ns'); // runs on over the bottom edge
  });

  it('a road runs off the map only where it goes straight on to the edge', () => {
    const map = [
      '===',
      '...',
    ];
    expect(roadKey(map, 0, 0)).toBe('ew');
    expect(roadKey(map, 1, 0)).toBe('ew'); // no arm up over the top edge
  });

  it('a road two squares wide is two straight roads, not a ladder of crossroads', () => {
    const map = [
      '..==..',
      '..==..',
      '======',
      '..==..',
    ];
    expect(roadKey(map, 2, 1)).toBe('ns');
    expect(roadKey(map, 3, 1)).toBe('ns');
    // where a road crosses the pair, everything joins
    expect(roadKey(map, 2, 2)).toBe('nesw');
    expect(roadKey(map, 3, 2)).toBe('nesw');
  });

  it('a short road crossing a wide one still joins both halves', () => {
    const map = [
      '..==..',
      '.====.',
      '..==..',
    ];
    expect(roadKey(map, 1, 1)).toBe('e');
    expect(roadKey(map, 2, 1)).toBe('nesw');
    expect(roadKey(map, 4, 1)).toBe('w');
  });
});
