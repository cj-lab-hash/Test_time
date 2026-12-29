function parseCsvLine(line) {
  const values = [];
  let value = "";
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];

    if (character === '"') {
      if (insideQuotes && line[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === "," && !insideQuotes) {
      values.push(value.trim());
      value = "";
    } else {
      value += character;
    }
  }

  values.push(value.trim());
  return values;
}

export async function loadDeclaredDatabase() {
  const response = await fetch("/Declared_Test_Time.csv");

  if (!response.ok) {
    throw new Error("Database file not found");
  }

  const text = await response.text();

  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);

  const headers = parseCsvLine(lines[0]);

  const database = lines.slice(1)
    .filter(line => line.trim())
    .map(line => {
      const values = parseCsvLine(line);

      const row = Object.fromEntries(
        headers.map((header, index) => [
          header,
          values[index]?.trim() ?? ""
        ])
      );

      return {
        partNumber: row.PartNumber,
        condition: row.TestCondition,
        insertionTime: Number(row.InsertionTime),
        enabledSites: row.EnabledSites === undefined || row.EnabledSites === ""
          ? 1
          : Number(row.EnabledSites)
      };
    });

  console.log("Loaded Database:", database);

  return database;
}

export function getUniqueTestConditions(database) {
  return [...new Set(
    database
      .map(row => row.condition?.trim())
      .filter(Boolean)
  )];
}

export function getTestConditionsForPart(database, partNumber) {
  const normalize = value =>
    String(value ?? "")
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

  const normalizedPart = normalize(partNumber);

  if (!normalizedPart) {
    return [];
  }

  const conditions = database
    .filter(row => {
      const normalizedPattern = normalize(row.partNumber);

      if (!normalizedPattern.includes("*")) {
        return normalizedPattern === normalizedPart;
      }

      const [prefix = "", suffix = ""] = normalizedPattern.split("*", 2);

      return normalizedPart.startsWith(prefix)
        && normalizedPart.endsWith(suffix);
    })
    .map(row => row.condition?.trim())
    .filter(Boolean);

  return [...new Set(conditions)];
}

export function findDeclaredTime(
  database,
  partNumber,
  condition
) {
  const normalize = value =>
    String(value ?? "")
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

  const normalizedPart = normalize(partNumber);
  const normalizedCondition = normalize(condition);

  const exactRecord = database.find(row =>
    normalize(row.partNumber) === normalizedPart &&
    normalize(row.condition) === normalizedCondition
  );

  if (exactRecord && Number.isFinite(exactRecord.insertionTime)
      && exactRecord.insertionTime > 0) {
    console.log("Searching:", {
      partNumber,
      condition,
      record: exactRecord,
      matchType: "exact"
    });

    return exactRecord.insertionTime;
  }

  const wildcardRecord = database.find(row => {
    const normalizedPattern = normalize(row.partNumber);

    if (!normalizedPattern.includes("*")) {
      return false;
    }

    if (normalize(row.condition) !== normalizedCondition) {
      return false;
    }

    const [prefix = "", suffix = ""] = normalizedPattern.split("*", 2);

    return normalizedPart.startsWith(prefix)
      && normalizedPart.endsWith(suffix);
  });

  console.log("Searching:", {
    partNumber,
    condition,
    record: wildcardRecord,
    matchType: wildcardRecord ? "wildcard" : "none"
  });

  return wildcardRecord && Number.isFinite(wildcardRecord.insertionTime)
    && wildcardRecord.insertionTime > 0
      ? wildcardRecord.insertionTime
      : null;
}

export function getEnabledSites(database, partNumber, condition) {
  const normalize = value =>
    String(value ?? "")
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

  const normalizedPart = normalize(partNumber);
  const normalizedCondition = normalize(condition);

  if (!normalizedPart || !normalizedCondition) {
    return 1;
  }

  const exactRecord = database.find(row =>
    normalize(row.partNumber) === normalizedPart &&
    normalize(row.condition) === normalizedCondition
  );

  if (exactRecord) {
    return Number.isFinite(exactRecord.enabledSites)
      && exactRecord.enabledSites > 0
      ? exactRecord.enabledSites
      : 1;
  }

  const wildcardRecord = database.find(row => {
    const normalizedPattern = normalize(row.partNumber);

    if (!normalizedPattern.includes("*")
        || normalize(row.condition) !== normalizedCondition) {
      return false;
    }

    const [prefix = "", suffix = ""] = normalizedPattern.split("*", 2);

    return normalizedPart.startsWith(prefix)
      && normalizedPart.endsWith(suffix);
  });

  return wildcardRecord
      && Number.isFinite(wildcardRecord.enabledSites)
      && wildcardRecord.enabledSites > 0
    ? wildcardRecord.enabledSites
    : 1;
}