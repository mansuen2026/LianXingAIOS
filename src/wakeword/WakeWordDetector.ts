export class WakeWordDetector {
  detect(transcript: string, wakePhrase: string, sensitivity: number): boolean {
    const candidate = normalize(transcript);
    const phrase = normalize(wakePhrase);
    if (!candidate || !phrase) return false;
    if (candidate.includes(phrase)) return true;
    if (phrase.length <= 3) return false;
    return bestWindowSimilarity(candidate, phrase) >= sensitivity;
  }
}

function normalize(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu, "");
}

function bestWindowSimilarity(candidate: string, phrase: string): number {
  if (candidate.length <= phrase.length) return similarity(candidate, phrase);
  let best = 0;
  for (let index = 0; index <= candidate.length - phrase.length; index += 1) {
    best = Math.max(best, similarity(candidate.slice(index, index + phrase.length), phrase));
  }
  return best;
}

function similarity(left: string, right: string): number {
  const rows = Array.from({ length: left.length + 1 }, (_, index) => index);
  for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
    let diagonal = rows[0];
    rows[0] = rightIndex;
    for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
      const previous = rows[leftIndex];
      rows[leftIndex] = Math.min(
        rows[leftIndex] + 1,
        rows[leftIndex - 1] + 1,
        diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
      diagonal = previous;
    }
  }
  return 1 - rows[left.length] / Math.max(left.length, right.length);
}
