import { exportTimeEntries, getDateRanges } from "./exportModule";

const main = async () => {
  await exportTimeEntries({
    dateRange: getDateRanges.previousMonth(),
    outputFileName: "output_previous_month.csv",
    periodName: "previous month"
  });
};

main();
