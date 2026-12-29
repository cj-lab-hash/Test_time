export function parseTestLog(text) {
  const lines = text.split(/\r?\n/);

  const testSteps = [];
  const runTimes = [];
  const turnaroundTimes = [];

  for (const line of lines) {
    // Extract test step, duration, and cumulative time
    const stepMatch = line.match(
      /^\s*(.+?)\s+([\d.]+)\s*ms\s*\(\s*([\d.]+)\s*ms\s*\)/
    );

    if (stepMatch) {
      testSteps.push({
        name: stepMatch[1].trim(),
        duration: Number(stepMatch[2]),
        cumulative: Number(stepMatch[3]),
      });
    }

    // Extract total test run time
    const runMatch = line.match(
      /Test\s*Run\s*Time\s*[:=]?\s*([\d.]+)\s*ms/i
    );

    if (runMatch) {
      runTimes.push(Number(runMatch[1]));
    }

    // Extract turnaround time
    const turnaroundMatch = line.match(
      /Turn\s*Around\s*Time\s*[:=]?\s*([\d.]+)\s*ms/i
    );

    if (turnaroundMatch) {
      turnaroundTimes.push(Number(turnaroundMatch[1]));
    }
  }

  const average = (values) =>
    values.length
      ? values.reduce((sum, value) => sum + value, 0) /
        values.length
      : 0;

  const avgRunTime = average(runTimes);
  const avgTurnaround = average(turnaroundTimes);

  const totalCycleTime = avgRunTime + avgTurnaround;

  const iph =
    totalCycleTime > 0
      ? 3600000 / totalCycleTime
      : 0;

  return {
    testSteps,
    runTimes,
    turnaroundTimes,
    samples: runTimes.length,
    avgRunTime,
    avgTurnaround,
    totalCycleTime,
    iph,
  };
}