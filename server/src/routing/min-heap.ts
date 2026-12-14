// A min-heap: a list that always hands back the item with the SMALLEST priority first.
//
// It is stored as a flat array that stands for a tree. The item at position i has its two children
// at positions 2i+1 and 2i+2, and its parent at (i-1)/2 (rounded down). The rule that keeps it
// working: every parent has a priority smaller than or equal to its children's. So the smallest
// item is always at position 0, and pushing or popping only fixes one branch of the tree,
// which is O(log n) work instead of searching the whole list.
export class MinHeap<T> {
  private readonly items: T[] = [];
  private readonly priorities: number[] = [];

  // How many items are waiting in the heap.
  get size(): number {
    return this.items.length;
  }

  // Adds an item. It goes at the end, then swaps upwards with its parent while it is smaller.
  push(item: T, priority: number): void {
    this.items.push(item);
    this.priorities.push(priority);
    this.moveUp(this.items.length - 1);
  }

  // Removes and returns the item with the smallest priority, or undefined when the heap is empty.
  // The last item takes the top spot, then swaps downwards with its smaller child until in order.
  pop(): { item: T; priority: number } | undefined {
    if (this.items.length === 0) return undefined;
    const top = { item: this.items[0], priority: this.priorities[0] };
    const lastItem = this.items.pop() as T;
    const lastPriority = this.priorities.pop() as number;
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.priorities[0] = lastPriority;
      this.moveDown(0);
    }
    return top;
  }

  private moveUp(position: number): void {
    while (position > 0) {
      const parent = (position - 1) >> 1;
      if (this.priorities[parent] <= this.priorities[position]) break;
      this.swap(parent, position);
      position = parent;
    }
  }

  private moveDown(position: number): void {
    const count = this.items.length;
    for (;;) {
      const left = 2 * position + 1;
      const right = left + 1;
      let smallest = position;
      if (left < count && this.priorities[left] < this.priorities[smallest])
        smallest = left;
      if (right < count && this.priorities[right] < this.priorities[smallest])
        smallest = right;
      if (smallest === position) break;
      this.swap(position, smallest);
      position = smallest;
    }
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.priorities[a], this.priorities[b]] = [
      this.priorities[b],
      this.priorities[a],
    ];
  }
}
