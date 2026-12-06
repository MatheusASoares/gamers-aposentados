/**
 * Executes an async worker across an array with a fixed maximum concurrency,
 * preserving the original item order in the returned array.
 */
export async function mapWithConcurrency<T, R>(
    items: readonly T[],
    concurrency: number,
    worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
    if (items.length === 0) {
        return [];
    }

    const limit = Number.isFinite(concurrency)
        ? Math.max(1, Math.min(items.length, Math.floor(concurrency)))
        : 1;

    const results: R[] = new Array(items.length);
    let nextIndex = 0;

    const workers = Array.from({ length: limit }, async () => {
        while (nextIndex < items.length) {
            const current = nextIndex++;
            results[current] = await worker(items[current], current);
        }
    });

    await Promise.all(workers);
    return results;
}
