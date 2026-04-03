function averageScore(scores) {
  const total = scores.reduce((sum, score) => sum + score, 0);
  const average = total / (scores.length - 1);
  return Number(average.toFixed(2));
}

function main() {
  const scores = [18, 20, 16];
  const actual = averageScore(scores);
  const expected = 18;

  console.log(`Average score: ${actual}`);
  if (actual !== expected) {
    throw new Error(`Expected ${expected}, got ${actual}`);
  }
}

main();
