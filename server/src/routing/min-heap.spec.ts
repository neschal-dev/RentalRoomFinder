import { describe, expect, it } from 'vitest';
import { MinHeap } from './min-heap.js';

describe('MinHeap', () => {
  it('returns items from the smallest priority to the largest', () => {
    const heap = new MinHeap<string>();
    heap.push('B', 7);
    heap.push('A', 2);
    heap.push('C', 5);
    expect(heap.pop()).toEqual({ item: 'A', priority: 2 });
    expect(heap.pop()).toEqual({ item: 'C', priority: 5 });
    expect(heap.pop()).toEqual({ item: 'B', priority: 7 });
  });

  it('returns undefined when empty', () => {
    expect(new MinHeap<number>().pop()).toBeUndefined();
  });

  it('counts its items', () => {
    const heap = new MinHeap<number>();
    expect(heap.size).toBe(0);
    heap.push(1, 1);
    heap.push(2, 2);
    expect(heap.size).toBe(2);
    heap.pop();
    expect(heap.size).toBe(1);
  });

  it('keeps items with equal priority', () => {
    const heap = new MinHeap<string>();
    heap.push('x', 3);
    heap.push('y', 3);
    expect(heap.size).toBe(2);
    expect([heap.pop()?.item, heap.pop()?.item].sort()).toEqual(['x', 'y']);
  });

  it('sorts 1000 random priorities correctly, even with pushes between pops', () => {
    const heap = new MinHeap<number>();
    const seen: number[] = [];
    let seed = 12345;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % 10000;
    };
    for (let i = 0; i < 1000; i++) {
      heap.push(i, random());
      if (i % 3 === 0) seen.push(heap.pop()!.priority);
    }
    // everything still in the heap comes out in order
    const rest: number[] = [];
    while (heap.size > 0) rest.push(heap.pop()!.priority);
    expect([...rest].sort((a, b) => a - b)).toEqual(rest);
    // and the total number of items is right
    expect(seen.length + rest.length).toBe(1000);
  });
});
