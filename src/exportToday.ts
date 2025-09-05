import { exportTimeEntries, getDateRanges } from "./exportModule";

const main = async () => {
  await exportTimeEntries({
    dateRange: getDateRanges.today(),
    outputFileName: "output_today.csv",
    periodName: "today"
  });
};

main();
